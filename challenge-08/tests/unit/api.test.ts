import { WorkflowRuntimeStatus, HistoryEvent } from "@dapr/dapr";
import { AddressInfo, Server } from "node:net";
import { createApp, WorkflowManagementClient } from "../../src/api";

const instanceId = "mission-control-unit";

function childWorkflowEvent(eventId: number, stage: string): HistoryEvent {
  return {
    eventId,
    eventType: {
      case: "childWorkflowInstanceCreated",
      value: {
        name: "launch-stage",
        input: JSON.stringify({ stage }),
      },
    },
  } as unknown as HistoryEvent;
}

function createClient(): jest.Mocked<WorkflowManagementClient> {
  return {
    scheduleNewWorkflow: jest.fn().mockResolvedValue(instanceId),
    getWorkflowState: jest.fn().mockResolvedValue({
      instanceId,
      runtimeStatus: WorkflowRuntimeStatus.COMPLETED,
      customStatus: JSON.stringify({ phase: "completed" }),
      serializedOutput: JSON.stringify({
        missionId: "XMAS-26",
        status: "launched",
        stagesCompleted: 4,
      }),
    }),
    getWorkflowHistory: jest
      .fn()
      .mockResolvedValue([childWorkflowEvent(9, "ignite")]),
    suspendWorkflow: jest.fn().mockResolvedValue(undefined),
    resumeWorkflow: jest.fn().mockResolvedValue(undefined),
    terminateWorkflow: jest.fn().mockResolvedValue(undefined),
    raiseEvent: jest.fn().mockResolvedValue(undefined),
    purgeWorkflow: jest.fn().mockResolvedValue(true),
    rerunWorkflowFromEvent: jest.fn().mockResolvedValue(`${instanceId}-rerun`),
  };
}

describe("Challenge 08 management API", () => {
  let client: jest.Mocked<WorkflowManagementClient>;
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    client = createClient();
    server = createApp(client).listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  });

  async function send(
    path: string,
    method: "GET" | "POST",
    body?: unknown,
  ): Promise<Response> {
    return fetch(`${baseUrl}${path}`, {
      method,
      headers:
        body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  test("starts asynchronously and returns a status URL", async () => {
    const response = await send("/start", "POST", {
      missionId: "XMAS-26",
      stages: ["fuel", "align-gyros", "warm-engines"],
      holdSeconds: 30,
      instanceId,
    });

    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({
      instanceId,
      statusUrl: `http://127.0.0.1:${new URL(baseUrl).port}/status/${instanceId}`,
    });
    expect(client.scheduleNewWorkflow).toHaveBeenCalledWith(
      "launch-sequence",
      {
        missionId: "XMAS-26",
        stages: ["fuel", "align-gyros", "warm-engines"],
        holdSeconds: 30,
      },
      instanceId,
    );
  });

  test("rejects invalid launch input before scheduling", async () => {
    const response = await send("/start", "POST", {
      missionId: "XMAS-26",
      stages: [],
      holdSeconds: 30,
    });
    expect(response.status).toBe(400);
    expect(client.scheduleNewWorkflow).not.toHaveBeenCalled();
  });

  test("returns status and history through the workflow client", async () => {
    const status = await send(`/status/${instanceId}`, "GET");
    expect(status.status).toBe(200);
    expect(await status.json()).toEqual({
      instanceId,
      runtimeStatus: WorkflowRuntimeStatus.COMPLETED,
      customStatus: { phase: "completed" },
      output: {
        missionId: "XMAS-26",
        status: "launched",
        stagesCompleted: 4,
      },
    });

    const history = await send(`/history/${instanceId}`, "GET");
    expect(await history.json()).toEqual({
      instanceId,
      events: [
        {
          eventId: 9,
          type: "childWorkflowInstanceCreated",
          workflow: "launch-stage",
          input: { stage: "ignite" },
        },
      ],
    });
  });

  test("uses workflow management methods for pause, resume, terminate and event", async () => {
    expect((await send(`/pause/${instanceId}`, "POST")).status).toBe(202);
    expect((await send(`/resume/${instanceId}`, "POST")).status).toBe(202);
    expect((await send(`/terminate/${instanceId}`, "POST")).status).toBe(202);

    const eventResponse = await send(`/raise-event/${instanceId}`, "POST", {
      decision: "go",
    });
    expect(eventResponse.status).toBe(202);
    expect(client.suspendWorkflow).toHaveBeenCalledWith(instanceId);
    expect(client.resumeWorkflow).toHaveBeenCalledWith(instanceId);
    expect(client.terminateWorkflow).toHaveBeenCalledWith(instanceId);
    expect(client.raiseEvent).toHaveBeenCalledWith(instanceId, "go-no-go", {
      decision: "go",
    });
  });

  test("reruns a completed instance from an eligible child-workflow event", async () => {
    const response = await send(`/rerun/${instanceId}`, "POST", {
      eventId: 9,
      newInstanceId: `${instanceId}-rerun`,
    });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({
      sourceInstanceId: instanceId,
      instanceId: `${instanceId}-rerun`,
      statusUrl: `http://127.0.0.1:${new URL(baseUrl).port}/status/${instanceId}-rerun`,
    });
    expect(client.rerunWorkflowFromEvent).toHaveBeenCalledWith(instanceId, 9, {
      newInstanceId: `${instanceId}-rerun`,
    });
  });

  test("rejects reruns from ineligible event IDs and running instances", async () => {
    client.getWorkflowHistory.mockResolvedValueOnce([]);
    const invalidEvent = await send(`/rerun/${instanceId}`, "POST", {
      eventId: 101,
    });
    expect(invalidEvent.status).toBe(404);

    client.getWorkflowState.mockResolvedValueOnce({
      instanceId,
      runtimeStatus: WorkflowRuntimeStatus.RUNNING,
      customStatus: undefined,
      serializedOutput: undefined,
    });
    const runningInstance = await send(`/rerun/${instanceId}`, "POST", {
      eventId: 9,
    });
    expect(runningInstance.status).toBe(409);
    expect(client.rerunWorkflowFromEvent).not.toHaveBeenCalled();
  });

  test("purges only when the workflow client confirms deletion", async () => {
    const response = await send(`/purge/${instanceId}`, "POST");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ instanceId, purged: true });
    expect(client.purgeWorkflow).toHaveBeenCalledWith(instanceId);

    client.purgeWorkflow.mockResolvedValueOnce(false);
    expect((await send(`/purge/${instanceId}`, "POST")).status).toBe(404);
  });
});
