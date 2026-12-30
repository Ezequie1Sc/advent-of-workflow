import { WorkflowRuntimeStatus } from "@dapr/dapr";
import { StationPlanInput } from "../../src/types/models";

describe("Challenge 05 real Dapr integration", () => {
  const baseUrl = process.env.CHALLENGE_05_URL ?? "http://127.0.0.1:5105";
  const instanceId = `district-relay-integration-${Date.now()}`;
  const input: StationPlanInput = {
    planId: "PLAN-24",
    districts: [
      { district: "north-ridge", households: 120 },
      { district: "glacier-bay", households: 75 },
      { district: "aurora-flats", households: 210 },
    ],
  };

  test("runs each district as a child workflow and aggregates its results", async () => {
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
        planId: "PLAN-24",
        districts: [
          {
            district: "north-ridge",
            households: 120,
            sleighLoads: 3,
            manifestId: "MAN-north-ridge",
          },
          {
            district: "glacier-bay",
            households: 75,
            sleighLoads: 2,
            manifestId: "MAN-glacier-bay",
          },
          {
            district: "aurora-flats",
            households: 210,
            sleighLoads: 5,
            manifestId: "MAN-aurora-flats",
          },
        ],
        totalHouseholds: 405,
        totalSleighLoads: 10,
      },
      completed: true,
    });

    for (const [index, district] of input.districts.entries()) {
      const childId = `${instanceId}-district-${index + 1}`;
      const response = await fetch(`${baseUrl}/status/${childId}`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        instanceId: childId,
        runtimeStatus: WorkflowRuntimeStatus.COMPLETED,
        output: {
          district: district.district,
          households: district.households,
          sleighLoads: Math.ceil(district.households / 50),
          manifestId: `MAN-${district.district}`,
        },
      });
    }
  }, 60000);
});
