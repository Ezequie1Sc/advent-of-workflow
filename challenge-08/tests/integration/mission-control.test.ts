import { WorkflowRuntimeStatus } from "@dapr/dapr";
import {
  GoNoGoDecision,
  LaunchInput,
  LaunchResult,
} from "../../src/types/models";

interface LaunchStatus {
  instanceId: string;
  runtimeStatus: WorkflowRuntimeStatus;
  customStatus?: { phase?: string };
  output?: LaunchResult | null;
}

interface HistoryResponse {
  events: Array<{
    eventId: number;
    type: string;
    input?: { stage?: string };
  }>;
}

const baseUrl = process.env.CHALLENGE_08_URL ?? "http://127.0.0.1:5108";

async function post(path: string, body?: unknown): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers:
      body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function getStatus(instanceId: string): Promise<LaunchStatus> {
  const response = await fetch(`${baseUrl}/status/${instanceId}`);
  if (!response.ok)
    throw new Error(`Status request failed: ${response.status}`);
  return (await response.json()) as LaunchStatus;
}

async function waitForStatus(
  instanceId: string,
  predicate: (status: LaunchStatus) => boolean,
  timeoutMs = 45_000,
): Promise<LaunchStatus> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const status = await getStatus(instanceId);
    if (predicate(status)) return status;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for workflow ${instanceId}`);
}

describe("Challenge 08 real Dapr integration", () => {
  test("runs, suspends, resumes, raises go-no-go, reruns from ignite and purges test instances", async () => {
    const instanceId = `mission-control-integration-${Date.now()}`;
    const rerunId = `${instanceId}-rerun`;
    const input: LaunchInput & { instanceId: string } = {
      missionId: "XMAS-26",
      stages: ["fuel", "align-gyros", "warm-engines"],
      holdSeconds: 2,
      instanceId,
    };

    const startResponse = await post("/start", input);
    expect(startResponse.status).toBe(202);
    const started = (await startResponse.json()) as {
      instanceId: string;
      statusUrl: string;
    };
    expect(started.instanceId).toBe(instanceId);
    expect(started.statusUrl).toContain(`/status/${instanceId}`);

    expect((await fetch(started.statusUrl)).status).toBe(200);
    await waitForStatus(
      instanceId,
      (status) => status.customStatus?.phase === "hold",
    );

    expect((await post(`/pause/${instanceId}`)).status).toBe(202);
    const suspended = await waitForStatus(
      instanceId,
      (status) => status.runtimeStatus === WorkflowRuntimeStatus.SUSPENDED,
    );
    expect(suspended.customStatus?.phase).toBe("hold");
    expect((await post(`/resume/${instanceId}`)).status).toBe(202);

    await waitForStatus(
      instanceId,
      (status) => status.customStatus?.phase === "awaiting-go-no-go",
    );
    const decision: GoNoGoDecision = { decision: "go" };
    expect((await post(`/raise-event/${instanceId}`, decision)).status).toBe(
      202,
    );

    const completed = await waitForStatus(
      instanceId,
      (status) => status.runtimeStatus === WorkflowRuntimeStatus.COMPLETED,
    );
    const expectedOutput: LaunchResult = {
      missionId: "XMAS-26",
      status: "launched",
      stagesCompleted: 4,
    };
    expect(completed.output).toEqual(expectedOutput);

    const sourceHistoryResponse = await fetch(
      `${baseUrl}/history/${instanceId}`,
    );
    const sourceHistory =
      (await sourceHistoryResponse.json()) as HistoryResponse;
    const igniteEvent = sourceHistory.events.find(
      (event) =>
        event.type === "childWorkflowInstanceCreated" &&
        event.input?.stage === "ignite",
    );
    expect(igniteEvent).toBeDefined();
    expect(sourceHistory.events.map((event) => event.type)).toEqual(
      expect.arrayContaining([
        "timerCreated",
        "executionSuspended",
        "executionResumed",
        "eventRaised",
      ]),
    );

    const rerunResponse = await post(`/rerun/${instanceId}`, {
      eventId: igniteEvent?.eventId,
      newInstanceId: rerunId,
    });
    expect(rerunResponse.status).toBe(202);
    expect(await rerunResponse.json()).toMatchObject({
      sourceInstanceId: instanceId,
      instanceId: rerunId,
    });

    const rerunCompleted = await waitForStatus(
      rerunId,
      (status) => status.runtimeStatus === WorkflowRuntimeStatus.COMPLETED,
    );
    expect(rerunCompleted.output).toEqual(expectedOutput);

    for (const completedId of [instanceId, rerunId]) {
      const purgeResponse = await post(`/purge/${completedId}`);
      expect(purgeResponse.status).toBe(200);
      expect(await purgeResponse.json()).toEqual({
        instanceId: completedId,
        purged: true,
      });
    }
  }, 90_000);

  test("terminates a launch waiting for its go-no-go event", async () => {
    const instanceId = `mission-control-terminate-${Date.now()}`;
    const response = await post("/start", {
      missionId: "XMAS-26-ABORT",
      stages: ["fuel"],
      holdSeconds: 1,
      instanceId,
    });
    expect(response.status).toBe(202);

    await waitForStatus(
      instanceId,
      (status) => status.customStatus?.phase === "awaiting-go-no-go",
    );
    expect((await post(`/terminate/${instanceId}`)).status).toBe(202);
    const terminated = await waitForStatus(
      instanceId,
      (status) => status.runtimeStatus === WorkflowRuntimeStatus.TERMINATED,
    );
    expect(terminated.output).toBeNull();
    expect((await post(`/purge/${instanceId}`)).status).toBe(200);
  }, 30_000);

  test("scrubs a launch on no-go without creating an ignite child", async () => {
    const instanceId = `mission-control-scrub-${Date.now()}`;
    const response = await post("/start", {
      missionId: "XMAS-26-SCRUB",
      stages: ["fuel"],
      holdSeconds: 1,
      instanceId,
    });
    expect(response.status).toBe(202);

    await waitForStatus(
      instanceId,
      (status) => status.customStatus?.phase === "awaiting-go-no-go",
    );
    expect(
      (await post(`/raise-event/${instanceId}`, { decision: "no-go" })).status,
    ).toBe(202);
    const completed = await waitForStatus(
      instanceId,
      (status) => status.runtimeStatus === WorkflowRuntimeStatus.COMPLETED,
    );
    expect(completed.output).toEqual({
      missionId: "XMAS-26-SCRUB",
      status: "scrubbed",
      stagesCompleted: 1,
    });

    const historyResponse = await fetch(`${baseUrl}/history/${instanceId}`);
    const history = (await historyResponse.json()) as HistoryResponse;
    expect(
      history.events.some(
        (event) =>
          event.type === "childWorkflowInstanceCreated" &&
          event.input?.stage === "ignite",
      ),
    ).toBe(false);
    expect((await post(`/purge/${instanceId}`)).status).toBe(200);
  }, 30_000);
});
