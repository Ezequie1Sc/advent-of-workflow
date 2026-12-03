import { Task, TWorkflow, WorkflowContext } from "@dapr/dapr";
import { CrateInput, CrateManifest, ManufactureResult } from "../types/models";

export function buildCrateManifest(
  crateId: string,
  results: ManufactureResult[],
): CrateManifest {
  const defectiveToys = results
    .filter((result) => result.defective)
    .map((result) => result.toy);
  const usable = results.filter((result) => !result.defective);

  return {
    crateId,
    totalToys: results.length,
    successfullyBuilt: usable.length,
    defectiveToys,
    totalWeightGrams: usable.reduce(
      (total, result) => total + result.weightGrams,
      0,
    ),
  };
}

export const assembleCrateWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  crate: CrateInput,
): AsyncGenerator<unknown, CrateManifest, unknown> {
  const tasks: Task<ManufactureResult>[] = [];

  for (const toy of crate.toys) {
    tasks.push(ctx.callActivity<ManufactureResult>("manufacture", toy));
  }

  const results = (yield ctx.whenAll(tasks)) as unknown as ManufactureResult[];
  return buildCrateManifest(crate.crateId, results);
};
