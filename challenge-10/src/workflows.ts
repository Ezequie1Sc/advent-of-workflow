import { TWorkflow, WorkflowContext, RetryPolicy } from "@dapr/dapr";

import {
  AssemblyResult,
  BatchInput,
  CrateInput,
  CrateResult,
  summarizeCrate,
  summarizeBatch,
} from "./models";

const ASSEMBLY_RETRY_POLICY: RetryPolicy = {
  firstRetryInterval: 1,
  maxNumberOfAttempts: 3,
  backoffCoefficient: 2,
};

export const crateWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: CrateInput,
) {
  const tasks = input.toys.map((toy) =>
    ctx.callActivity<AssemblyResult>("assemble", toy, {
      retryPolicy: ASSEMBLY_RETRY_POLICY,
    }),
  );

  const results = (yield ctx.whenAll(tasks)) as AssemblyResult[];

  return summarizeCrate(input.crateId, results);
};

export const batchWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: BatchInput,
) {
  const tasks = input.crates.map((crate) =>
    ctx.callChildWorkflow<CrateInput, CrateResult>("crate-assembly", crate),
  );

  const results = (yield ctx.whenAll(tasks)) as CrateResult[];

  return summarizeBatch(input.batchId, results);
};
