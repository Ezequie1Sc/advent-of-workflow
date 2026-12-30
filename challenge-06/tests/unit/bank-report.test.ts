import { TubeTestResult } from "../../src/types/models";
import { buildBankReport } from "../../src/workflows/vacuum-tube-bank";

describe("vacuum tube bank report", () => {
  test("totals attempts and lists worn tubes in input order", () => {
    const tubes: TubeTestResult[] = [
      { tubeId: "T1", attempts: 3 },
      { tubeId: "T2", attempts: 1 },
      { tubeId: "T3", attempts: 2 },
      { tubeId: "T4", attempts: 1 },
      { tubeId: "T5", attempts: 3 },
      { tubeId: "T6", attempts: 1 },
    ];

    expect(
      buildBankReport("B-3", tubes, {
        status: "failed",
        reason: "supplier closed",
      }),
    ).toEqual({
      bankId: "B-3",
      tubes,
      totalAttempts: 11,
      wornTubes: ["T1", "T3", "T5"],
      wornCount: 3,
      replacementOrder: { status: "failed", reason: "supplier closed" },
    });
  });
});
