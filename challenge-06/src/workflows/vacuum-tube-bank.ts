import { RetryPolicy, Task, TWorkflow, WorkflowContext } from "@dapr/dapr";
import {
  BankInput,
  BankReport,
  ReplacementInput,
  ReplacementOrderResult,
  TubeTestResult,
} from "../types/models";

export const TEST_TUBE_RETRY_POLICY: RetryPolicy = {
  firstRetryInterval: 1,
  maxNumberOfAttempts: 3,
  backoffCoefficient: 2,
  maxRetryInterval: 2,
};

export function buildBankReport(
  bankId: string,
  tubes: TubeTestResult[],
  replacementOrder: ReplacementOrderResult,
): BankReport {
  const wornTubes = tubes
    .filter((tube) => tube.attempts > 1)
    .map((tube) => tube.tubeId);

  return {
    bankId,
    tubes,
    totalAttempts: tubes.reduce((total, tube) => total + tube.attempts, 0),
    wornTubes,
    wornCount: wornTubes.length,
    replacementOrder,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export const vacuumTubeBankWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: BankInput,
) {
  const testTasks: Task<TubeTestResult>[] = input.tubes.map((tube) =>
    ctx.callActivity<TubeTestResult>("test-tube", tube, {
      retryPolicy: TEST_TUBE_RETRY_POLICY,
    }),
  );
  const tubeResults = (yield ctx.whenAll(testTasks)) as TubeTestResult[];
  const wornTubes = tubeResults
    .filter((tube) => tube.attempts > 1)
    .map((tube) => tube.tubeId);

  let replacementOrder: ReplacementOrderResult;
  try {
    replacementOrder = (yield ctx.callActivity<ReplacementOrderResult>(
      "order-replacement",
      { wornTubes, supplier: input.supplier } satisfies ReplacementInput,
    )) as ReplacementOrderResult;
  } catch (error) {
    if (!errorMessage(error).includes("supplier closed")) throw error;
    replacementOrder = { status: "failed", reason: "supplier closed" };
  }

  return buildBankReport(input.bankId, tubeResults, replacementOrder);
};
