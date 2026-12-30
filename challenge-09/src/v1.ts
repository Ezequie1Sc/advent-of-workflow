import { TWorkflow, WorkflowContext } from "@dapr/dapr";
import { RouteInput, RegionPlan, buildRouteResult } from "./models";

export const routeV1: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: RouteInput,
) {
  ctx.setCustomStatus({ phase: "awaiting-dispatch", version: "v1" });
  yield ctx.waitForExternalEvent("dispatch");

  const regions: RegionPlan[] = [];

  for (const region of input.regions) {
    const result = (yield ctx.callActivity<RegionPlan>(
      "plan-region",
      region,
    )) as RegionPlan;
    regions.push(result);
  }

  ctx.setCustomStatus({ phase: "completed", version: "v1" });
  return buildRouteResult(input, "v1", regions);
};
