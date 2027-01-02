export const TOY_WEIGHTS = {
  TRAIN: 1200,
  DOLL: 450,
  KITE: 300,
  ROBOT: 2100,
  DRUM: 950,
  BLOCKS: 600,
  PUZZLE: 350,
} as const;

export type Toy = keyof typeof TOY_WEIGHTS;

export interface CrateInput {
  crateId: string;
  toys: Toy[];
}

export interface BatchInput {
  batchId: string;
  crates: CrateInput[];
}

export interface AssemblyResult {
  toy: Toy;
  weightGrams: number;
}

export interface CrateResult {
  crateId: string;
  itemCount: number;
  totalWeightGrams: number;
}

export function summarizeCrate(
  crateId: string,
  items: AssemblyResult[],
): CrateResult {
  return {
    crateId,
    itemCount: items.length,
    totalWeightGrams: items.reduce((sum, item) => sum + item.weightGrams, 0),
  };
}

export function summarizeBatch(batchId: string, crates: CrateResult[]) {
  return {
    batchId,
    crates,
    totalItemCount: crates.reduce((sum, crate) => sum + crate.itemCount, 0),
    totalWeightGrams: crates.reduce(
      (sum, crate) => sum + crate.totalWeightGrams,
      0,
    ),
  };
}
