import { DaprClient, WorkflowActivityContext } from "@dapr/dapr";
import { TestTubeInput, TubeTestResult } from "../types/models";

const STATE_STORE = "statestore";
const daprClient = new DaprClient();

export class FlickeringTubeError extends Error {
  constructor(tubeId: string, attempt: number) {
    super(`Tube ${tubeId} failed attempt ${attempt}`);
    this.name = "FlickeringTubeError";
  }
}

export function parseAttemptCount(value: unknown): number {
  if (value === undefined || value === null || value === "") return 0;

  const attempts =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim().length > 0
        ? Number(value)
        : Number.NaN;

  if (!Number.isSafeInteger(attempts) || attempts < 0) {
    throw new Error("Stored tube attempt count is not a non-negative integer");
  }
  return attempts;
}

export async function testTube(
  context: WorkflowActivityContext,
  input: TestTubeInput,
): Promise<TubeTestResult> {
  const instanceId = context.getWorkflowInstanceId();
  const key = `tube-attempt:${encodeURIComponent(instanceId)}:${encodeURIComponent(input.tubeId)}`;
  const previousAttempts = parseAttemptCount(
    await daprClient.state.get(STATE_STORE, key),
  );
  const attempts = previousAttempts + 1;
  const saved = await daprClient.state.save(STATE_STORE, [
    { key, value: attempts },
  ]);
  if (saved.error) {
    throw new Error(`Unable to save tube attempt count for ${input.tubeId}`, {
      cause: saved.error,
    });
  }

  if (attempts <= input.failFirst) {
    throw new FlickeringTubeError(input.tubeId, attempts);
  }

  return { tubeId: input.tubeId, attempts };
}
