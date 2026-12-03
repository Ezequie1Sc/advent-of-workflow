import { WorkflowActivityContext } from "@dapr/dapr";
import { manufacture } from "../../src/activities/manufacture";

const context = {} as WorkflowActivityContext;

describe("Challenge 02 manufacture activity", () => {
  test("returns individual toy properties", async () => {
    expect(await manufacture(context, "TRAIN")).toEqual({
      toy: "TRAIN",
      weightGrams: 1200,
      defective: false,
    });
  });

  test("represents YOYO defects in the result instead of throwing", async () => {
    await expect(manufacture(context, "YOYO")).resolves.toEqual({
      toy: "YOYO",
      weightGrams: 80,
      defective: true,
    });
  });

  test("returns all catalogue entries correctly", async () => {
    const cases = [
      ["TRAIN", 1200, false],
      ["DOLL", 450, false],
      ["KITE", 300, false],
      ["ROBOT", 2100, false],
      ["YOYO", 80, true],
      ["DRUM", 950, false],
      ["BLOCKS", 600, false],
      ["PUZZLE", 350, false],
    ] as const;
    for (const [toy, weightGrams, defective] of cases) {
      expect(await manufacture(context, toy)).toEqual({
        toy,
        weightGrams,
        defective,
      });
    }
  });
});
