import { ManufactureResult } from "../../src/types/models";
import { buildCrateManifest } from "../../src/workflows/assemble-crate";

describe("Challenge 02 manifest aggregation", () => {
  test("builds official manifest from activity results", () => {
    const results: ManufactureResult[] = [
      { toy: "TRAIN", weightGrams: 1200, defective: false },
      { toy: "DOLL", weightGrams: 450, defective: false },
      { toy: "KITE", weightGrams: 300, defective: false },
      { toy: "ROBOT", weightGrams: 2100, defective: false },
      { toy: "YOYO", weightGrams: 80, defective: true },
      { toy: "DRUM", weightGrams: 950, defective: false },
    ];
    expect(buildCrateManifest("CR-7", results)).toEqual({
      crateId: "CR-7",
      totalToys: 6,
      successfullyBuilt: 5,
      defectiveToys: ["YOYO"],
      totalWeightGrams: 5000,
    });
  });
});
