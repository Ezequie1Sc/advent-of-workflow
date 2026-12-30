import { WorkflowRuntimeStatus } from "@dapr/dapr";
import { BookingInput } from "../../src/types/models";

describe("Challenge 07 real Dapr integration", () => {
  const baseUrl = process.env.CHALLENGE_07_URL ?? "http://127.0.0.1:5107";
  const instanceId = `sleigh-rollback-integration-${Date.now()}`;
  const input: BookingInput = {
    bookingId: "BK-12",
    toy: "TRAIN",
    quantity: 40,
    wrappingLine: "WL-2",
    sleighBay: "BAY-4",
    pilot: "Rudolph",
    pilotAvailable: false,
  };

  test("retries pilot assignment and compensates completed steps in reverse order", async () => {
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
    expect(await waitResponse.json()).toEqual({
      instanceId,
      runtimeStatus: WorkflowRuntimeStatus.COMPLETED,
      output: {
        bookingId: "BK-12",
        status: "compensated",
        failedStep: "assign-pilot",
        failureReason: "pilot unavailable",
        completedSteps: [
          "reserve-stock",
          "reserve-wrapping-line",
          "reserve-sleigh-bay",
        ],
        compensations: [
          "release-sleigh-bay",
          "release-wrapping-line",
          "release-stock",
        ],
        compensationsRun: 3,
      },
      completed: true,
    });
  }, 60000);
});
