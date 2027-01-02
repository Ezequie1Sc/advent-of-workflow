import {
  Toy,
  TOY_WEIGHTS,
  summarizeCrate,
  summarizeBatch,
} from "../../src/models";
import { assemblyAttemptKey } from "../../src/activities";

function assembleCrate(crateId: string, toys: Toy[]) {
  return summarizeCrate(
    crateId,
    toys.map((toy) => ({
      toy,
      weightGrams: TOY_WEIGHTS[toy],
    })),
  );
}

describe("Batch assembly", () => {
  const c1 = assembleCrate("C1", ["TRAIN", "DOLL", "KITE", "ROBOT"]);

  const c2 = assembleCrate("C2", ["DRUM", "BLOCKS", "PUZZLE", "DOLL"]);

  const c3 = assembleCrate("C3", ["ROBOT", "TRAIN", "BLOCKS", "KITE"]);

  test("calculates C1 weight", () => {
    expect(c1.totalWeightGrams).toBe(4050);
  });

  test("calculates C2 weight", () => {
    expect(c2.totalWeightGrams).toBe(2350);
  });

  test("calculates C3 weight", () => {
    expect(c3.totalWeightGrams).toBe(4200);
  });

  test("calculates batch totals", () => {
    const result = summarizeBatch("BATCH-19", [c1, c2, c3]);

    expect(result.totalItemCount).toBe(12);
    expect(result.totalWeightGrams).toBe(10600);
  });

  test("preserves crate input order", () => {
    const result = summarizeBatch("BATCH-19", [c1, c2, c3]);

    expect(result.crates.map((crate) => crate.crateId)).toEqual([
      "C1",
      "C2",
      "C3",
    ]);
  });

  test("keeps child instance IDs URL-safe in persisted state keys", () => {
    const key = assemblyAttemptKey("batch-19:0001", "ROBOT");

    expect(key).toBe("assembly-attempt:YmF0Y2gtMTk6MDAwMQ:ROBOT");
    expect(key).not.toContain("%");
  });
});
