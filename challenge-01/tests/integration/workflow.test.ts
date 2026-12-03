describe("Challenge 01 real Dapr integration", () => {
  const baseUrl = process.env.CHALLENGE_01_URL ?? "http://127.0.0.1:5101";

  test("completes the official letter through Dapr Workflow", async () => {
    const instanceId = `letter-integration-${Date.now()}`;
    const start = await fetch(`${baseUrl}/start`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        instanceId,
        letterId: "L-0042",
        child: "Ada",
        text: "Dear Santa, I would like a Bicycle, a Chemistry Set and a puppy. Love, Ada",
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
      letterId: "L-0042",
      child: "Ada",
      wishes: ["BIK", "CHM", "PUP"],
      niceScore: 92,
      giftCode: "GIFT-BIK-0042",
    });
  });
});
