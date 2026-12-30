import { ConductInput, NiceListResult } from "../../src/types/models";

describe("Challenge 03 real Dapr integration", () => {
  const baseUrl = process.env.CHALLENGE_03_URL ?? "http://127.0.0.1:5103";
  const input: ConductInput = {
    childId: "C-104",
    child: "Bo",
    deeds: [
      { deed: "shared sledge", points: 20 },
      { deed: "fed reindeer", points: 15 },
      { deed: "snowball at elf", points: -10 },
      { deed: "tidied workshop", points: 25 },
    ],
  };

  async function startWorkflow(instanceId: string): Promise<void> {
    const response = await fetch(`${baseUrl}/start`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, instanceId }),
    });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ instanceId });
  }

  async function waitForOutput(instanceId: string): Promise<NiceListResult> {
    const response = await fetch(`${baseUrl}/wait/${instanceId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ timeout: 30 }),
    });
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.completed).toBe(true);
    return result.output as NiceListResult;
  }

  test("uses the operator event and the durable timeout on separate instances", async () => {
    const runA = `nice-list-integration-a-${Date.now()}`;
    await startWorkflow(runA);

    const eventResponse = await fetch(`${baseUrl}/raise-event/${runA}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ verdict: "naughty" }),
    });
    expect(eventResponse.status).toBe(202);
    expect(await eventResponse.json()).toEqual({ status: "event_raised" });

    await expect(waitForOutput(runA)).resolves.toEqual({
      childId: "C-104",
      child: "Bo",
      score: 50,
      band: "grey",
      verdict: "naughty",
      decidedBy: "operator",
      giftBudget: 0,
    });

    const runB = `nice-list-integration-b-${Date.now()}`;
    await startWorkflow(runB);
    await expect(waitForOutput(runB)).resolves.toEqual({
      childId: "C-104",
      child: "Bo",
      score: 50,
      band: "grey",
      verdict: "nice",
      decidedBy: "timeout",
      giftBudget: 100,
    });
  }, 45000);
});
