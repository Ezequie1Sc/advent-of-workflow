import { DaprClient, WorkflowActivityContext } from "@dapr/dapr";
import { Region, RegionPlan, getRegionPlan } from "./models";

const dapr = new DaprClient();

export async function planRegion(
  _context: WorkflowActivityContext,
  region: Region,
): Promise<RegionPlan> {
  return getRegionPlan(region);
}

export async function checkAirspace(
  context: WorkflowActivityContext,
  _routeId: string,
): Promise<"clear"> {
  const instanceId = context.getWorkflowInstanceId();
  const key = `airspace-attempt:${encodeURIComponent(instanceId)}`;

  const previous = await dapr.state.get("statestore", key);
  const attempts = Number(previous ?? 0) + 1;

  if (!Number.isSafeInteger(attempts) || attempts < 1) {
    throw new Error("Invalid persisted attempt count");
  }

  const result = await dapr.state.save("statestore", [
    { key, value: attempts },
  ]);

  if (result.error) {
    throw new Error("Unable to persist airspace attempt");
  }

  if (attempts === 1) {
    throw new Error("Transient airspace check failure");
  }

  return "clear";
}
