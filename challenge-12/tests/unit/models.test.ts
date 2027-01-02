import {
  calculateFuel,
  calculateSleighPlan,
  createDistrictManifest,
  isGoNoGoEvent,
  isLaunchInput,
} from "../../src/models";

describe("launch input validation", () => {
  it("accepts the official input", () => {
    expect(
      isLaunchInput({
        launchId: "XMAS-EVE-26",
        districts: [
          { district: "north-ridge", households: 120 },
          { district: "glacier-bay", households: 75 },
          { district: "aurora-flats", households: 210 },
        ],
      }),
    ).toBe(true);
  });

  it("rejects non-positive household counts", () => {
    expect(
      isLaunchInput({
        launchId: "XMAS-EVE-26",
        districts: [{ district: "north-ridge", households: 0 }],
      }),
    ).toBe(false);
  });
});

describe("district planning activities", () => {
  it.each([
    ["north-ridge", 120, 3],
    ["glacier-bay", 75, 2],
    ["aurora-flats", 210, 5],
  ])("plans %s based on household count", (district, households, loads) => {
    const plan = calculateSleighPlan({
      district: String(district),
      households: Number(households),
    });

    expect(plan.sleighLoads).toBe(loads);
    expect(createDistrictManifest(plan)).toEqual({
      district,
      sleighLoads: loads,
      manifestId: `MAN-${district}`,
    });
  });
});

describe("hangar fuel activity", () => {
  it("calculates fuel from the number of sleigh loads", () => {
    expect(calculateFuel({ totalSleighLoads: 10 })).toEqual({
      fuelKg: 900,
      fueledBy: "hangar",
    });
  });
});

describe("go-no-go event validation", () => {
  it("accepts go and rejects no-go", () => {
    expect(isGoNoGoEvent({ decision: "go" })).toBe(true);
    expect(isGoNoGoEvent({ decision: "no-go" })).toBe(false);
  });
});
