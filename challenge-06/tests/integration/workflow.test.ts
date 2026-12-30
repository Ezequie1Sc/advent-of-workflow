import { WorkflowRuntimeStatus } from "@dapr/dapr";
import { BankInput } from "../../src/types/models";

describe("Challenge 06 real Dapr integration", () => {
  const baseUrl = process.env.CHALLENGE_06_URL ?? "http://127.0.0.1:5106";
  const instanceId = `vacuum-bank-integration-${Date.now()}`;
  const input: BankInput = {
    bankId: "B-3",
    tubes: [
      { tubeId: "T1", failFirst: 2 },
      { tubeId: "T2", failFirst: 0 },
      { tubeId: "T3", failFirst: 1 },
      { tubeId: "T4", failFirst: 0 },
      { tubeId: "T5", failFirst: 2 },
      { tubeId: "T6", failFirst: 0 },
    ],
    supplier: "closed",
  };

  test("retries tube tests, fans in and records the non-retried order failure", async () => {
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
        bankId: "B-3",
        tubes: [
          { tubeId: "T1", attempts: 3 },
          { tubeId: "T2", attempts: 1 },
          { tubeId: "T3", attempts: 2 },
          { tubeId: "T4", attempts: 1 },
          { tubeId: "T5", attempts: 3 },
          { tubeId: "T6", attempts: 1 },
        ],
        totalAttempts: 11,
        wornTubes: ["T1", "T3", "T5"],
        wornCount: 3,
        replacementOrder: { status: "failed", reason: "supplier closed" },
      },
      completed: true,
    });
  }, 60000);
});
