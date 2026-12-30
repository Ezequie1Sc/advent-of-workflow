import { DistrictPlan } from "../../src/types/models";
import { buildStationPlan } from "../../src/workflows/district-relay";

describe("station-wide plan aggregation", () => {
  test("preserves child result order and totals the child results", () => {
    const childResults: DistrictPlan[] = [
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
    ];

    expect(buildStationPlan("PLAN-24", childResults)).toEqual({
      planId: "PLAN-24",
      districts: childResults,
      totalHouseholds: 405,
      totalSleighLoads: 10,
    });
  });
});
