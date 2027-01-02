import { DaprClient, WorkflowActivityContext } from "@dapr/dapr";
import {
  PaintInput,
  PaintedToy,
  QualityCheckInput,
  QualityCheckResult,
  paintAttemptKey,
  parseAttemptCount,
  runQualityCheck,
} from "./models";

const STATE_STORE = "statestore";
const WORKSHOP_APP_ID = "southern-workshop";
const daprClient = new DaprClient();

export class TransientPaintError extends Error {
  constructor(toy: string) {
    super(`Transient paint failure for ${toy}`);
    this.name = "TransientPaintError";
  }
}

export async function paint(
  context: WorkflowActivityContext,
  input: PaintInput,
): Promise<PaintedToy> {
  const key = paintAttemptKey(context.getWorkflowInstanceId(), input.toy);
  const previous = await daprClient.state.get(STATE_STORE, key);
  const attempts = parseAttemptCount(previous) + 1;
  const saved = await daprClient.state.save(STATE_STORE, [
    { key, value: attempts },
  ]);
  if (saved.error) {
    throw new Error(`Unable to persist paint attempt for ${input.toy}`, {
      cause: saved.error,
    });
  }

  if (input.toy === "KITE" && attempts === 1) {
    throw new TransientPaintError(input.toy);
  }

  return {
    toy: input.toy,
    colour: input.colour,
    paintedBy: WORKSHOP_APP_ID,
    attempts,
  };
}

export function qualityCheck(
  _context: WorkflowActivityContext,
  input: QualityCheckInput,
): QualityCheckResult {
  return runQualityCheck(input.toys, input.requestedColour);
}
