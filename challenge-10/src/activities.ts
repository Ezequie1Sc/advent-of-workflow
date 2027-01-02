import { DaprClient, WorkflowActivityContext } from "@dapr/dapr";
import { Toy, TOY_WEIGHTS, AssemblyResult } from "./models";

const dapr = new DaprClient();

export function assemblyAttemptKey(instanceId: string, toy: Toy): string {
  const instanceKey = Buffer.from(instanceId, "utf8").toString("base64url");
  return `assembly-attempt:${instanceKey}:${toy}`;
}

export async function assemble(
  context: WorkflowActivityContext,
  toy: Toy,
): Promise<AssemblyResult> {
  const instanceId = context.getWorkflowInstanceId();
  const key = assemblyAttemptKey(instanceId, toy);

  const previous = await dapr.state.get("statestore", key);
  const attempts = Number(previous ?? 0) + 1;

  if (!Number.isSafeInteger(attempts) || attempts < 1) {
    throw new Error("Invalid persisted attempt count");
  }

  const result = await dapr.state.save("statestore", [
    { key, value: attempts },
  ]);

  if (result.error) {
    throw new Error("Unable to persist assembly attempt");
  }

  if (toy === "ROBOT" && attempts === 1) {
    throw new Error("Transient ROBOT assembly failure");
  }

  return {
    toy,
    weightGrams: TOY_WEIGHTS[toy],
  };
}
