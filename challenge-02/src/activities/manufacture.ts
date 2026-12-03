import { WorkflowActivityContext } from "@dapr/dapr";
import { ManufactureResult } from "../types/models";

const TOY_CATALOG: Readonly<
  Record<string, { weightGrams: number; defective: boolean }>
> = {
  TRAIN: { weightGrams: 1200, defective: false },
  DOLL: { weightGrams: 450, defective: false },
  KITE: { weightGrams: 300, defective: false },
  ROBOT: { weightGrams: 2100, defective: false },
  YOYO: { weightGrams: 80, defective: true },
  DRUM: { weightGrams: 950, defective: false },
  BLOCKS: { weightGrams: 600, defective: false },
  PUZZLE: { weightGrams: 350, defective: false },
};

export async function manufacture(
  _context: WorkflowActivityContext,
  toy: string,
): Promise<ManufactureResult> {
  const item = TOY_CATALOG[toy];
  if (!item) {
    return { toy, weightGrams: 0, defective: true };
  }
  return { toy, weightGrams: item.weightGrams, defective: item.defective };
}
