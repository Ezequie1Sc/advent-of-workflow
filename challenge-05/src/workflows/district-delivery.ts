import { TWorkflow, WorkflowContext } from "@dapr/dapr";
import { DistrictInput, DistrictPlan } from "../types/models";

export const districtDeliveryWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: DistrictInput,
) {
  const households = (yield ctx.callActivity<number>(
    "load-roster",
    input,
  )) as number;
  const sleighLoads = (yield ctx.callActivity<number>(
    "allocate-capacity",
    households,
  )) as number;
  const manifestId = (yield ctx.callActivity<string>(
    "seal-manifest",
    input.district,
  )) as string;

  const result: DistrictPlan = {
    district: input.district,
    households,
    sleighLoads,
    manifestId,
  };
  return result;
};
