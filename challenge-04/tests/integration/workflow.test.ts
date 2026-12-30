import { MonitorInput, MonitorResult } from "../../src/types/models";
import { WorkflowRuntimeStatus } from "@dapr/dapr";

describe("Challenge 04 real Dapr integration", () => {
  const baseUrl = process.env.CHALLENGE_04_URL ?? "http://127.0.0.1:5104";
  const instanceId = `comet-telemetry-integration-${Date.now()}`;
  const input: MonitorInput = {
    reindeer: "Comet",
    cycle: 1,
    cycleBudget: 6,
    alerts: [],
  };

  test("continues as new until Comet is flight-ready and preserves alerts", async () => {
    const startResponse = await fetch(`${baseUrl}/start`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, instanceId }),
    });
    expect(startResponse.status).toBe(202);
    expect(await startResponse.json()).toEqual({ instanceId });

    const waitResponse = await fetch(`${baseUrl}/wait/${instanceId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ timeout: 45 }),
    });
    expect(waitResponse.status).toBe(200);

    const result = await waitResponse.json();
    expect(result).toEqual({
      instanceId,
      runtimeStatus: WorkflowRuntimeStatus.COMPLETED,
      output: {
        cyclesRun: 4,
        alertCount: 2,
        alerts: [
          { cycle: 2, metric: "heartRate", value: 91 },
          { cycle: 3, metric: "harnessTension", value: 455 },
        ],
        status: "flight-ready",
      } satisfies MonitorResult,
      completed: true,
    });

    const statusResponse = await fetch(`${baseUrl}/status/${instanceId}`);
    expect(statusResponse.status).toBe(200);
    expect(await statusResponse.json()).toEqual({
      instanceId,
      runtimeStatus: WorkflowRuntimeStatus.COMPLETED,
      output: {
        cyclesRun: 4,
        alertCount: 2,
        alerts: [
          { cycle: 2, metric: "heartRate", value: 91 },
          { cycle: 3, metric: "harnessTension", value: 455 },
        ],
        status: "flight-ready",
      },
    });
  }, 60000);
});
