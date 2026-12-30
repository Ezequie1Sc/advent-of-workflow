import { RetryPolicy, TWorkflow, WorkflowContext } from "@dapr/dapr";
import { Region, RegionPlan, RouteInput, buildRouteResult } from "./models";

export const AIRSPACE_RETRY_POLICY: RetryPolicy = {
  firstRetryInterval: 1,
  maxNumberOfAttempts: 2,
  backoffCoefficient: 2,
};

export const regionWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  region: Region,
) {
  return (yield ctx.callActivity<RegionPlan>(
    "plan-region",
    region,
  )) as RegionPlan;
};

export const routeV2: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: RouteInput,
) {
  ctx.setCustomStatus({ phase: "awaiting-dispatch", version: "v2" });
  yield ctx.waitForExternalEvent("dispatch");

  const regions: RegionPlan[] = [];

  for (const region of input.regions) {
    const result = (yield ctx.callChildWorkflow<Region, RegionPlan>(
      "region-planning",
      region,
    )) as RegionPlan;
    regions.push(result);
  }

  const airspace: string = yield ctx.callActivity<string>(
    "check-airspace",
    input.routeId,
    { retryPolicy: AIRSPACE_RETRY_POLICY },
  );

  ctx.setCustomStatus({ phase: "completed", version: "v2" });

  return {
    ...buildRouteResult(input, "v2", regions),
    airspace,
  };
};
