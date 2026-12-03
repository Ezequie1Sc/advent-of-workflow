describe("Challenge 02 real Dapr integration", () => {
  const baseUrl = process.env.CHALLENGE_02_URL ?? "http://127.0.0.1:5102";

  test("completes the official crate through Dapr Workflow", async () => {
    const instanceId = `crate-integration-${Date.now()}`;
    const start = await fetch(`${baseUrl}/start`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        instanceId,
        crateId: "CR-7",
        toys: ["TRAIN", "DOLL", "KITE", "ROBOT", "YOYO", "DRUM"],
      }),
    });
    expect(start.status).toBe(202);

    const wait = await fetch(`${baseUrl}/wait/${instanceId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ timeout: 30 }),
    });
    expect(wait.status).toBe(200);
    const result = await wait.json();
    expect(result.completed).toBe(true);
    expect(result.output).toEqual({
      crateId: "CR-7",
      totalToys: 6,
      successfullyBuilt: 5,
      defectiveToys: ["YOYO"],
      totalWeightGrams: 5000,
    });
  });
});
