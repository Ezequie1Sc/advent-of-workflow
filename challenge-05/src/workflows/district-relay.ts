import { Task, TWorkflow, WorkflowContext } from "@dapr/dapr";
import {
  DistrictInput,
  DistrictPlan,
  StationPlan,
  StationPlanInput,
} from "../types/models";

export function buildStationPlan(
  planId: string,
  districts: DistrictPlan[],
): StationPlan {
  return {
    planId,
    districts,
    totalHouseholds: districts.reduce(
      (total, district) => total + district.households,
      0,
    ),
    totalSleighLoads: districts.reduce(
      (total, district) => total + district.sleighLoads,
      0,
    ),
  };
}

export const districtRelayWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: StationPlanInput,
) {
  const childTasks: Task<DistrictPlan>[] = input.districts.map(
    (district: DistrictInput, index: number) =>
      ctx.callChildWorkflow<DistrictInput, DistrictPlan>(
        "district-delivery",
        district,
        `${ctx.getWorkflowInstanceId()}-district-${index + 1}`,
      ),
  );
  const districtPlans = (yield ctx.whenAll(childTasks)) as DistrictPlan[];
  return buildStationPlan(input.planId, districtPlans);
};
