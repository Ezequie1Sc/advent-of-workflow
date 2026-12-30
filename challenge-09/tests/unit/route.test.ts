import { buildRouteResult, getRegionPlan } from "../../src/models";

describe("Route planning", () => {
  test("returns the official region capacity", () => {
    expect(getRegionPlan("north").legs).toBe(4);
    expect(getRegionPlan("east").legs).toBe(3);
    expect(getRegionPlan("south").legs).toBe(5);
    expect(getRegionPlan("west").legs).toBe(2);
  });

  test.each(["v1", "v2"] as const)(
    "calculates seven legs using %s",
    (version) => {
      const result = buildRouteResult(
        { routeId: "R-9", regions: ["north", "east"] },
        version,
        [getRegionPlan("north"), getRegionPlan("east")],
      );
      expect(result.totalLegs).toBe(7);
      expect(result.version).toBe(version);
    },
  );
});
