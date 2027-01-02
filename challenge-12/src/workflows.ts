import { TWorkflow, WorkflowContext } from "@dapr/dapr";
import type { RetryPolicy } from "@dapr/dapr";
import {
  DistrictInput,
  DistrictResult,
  FuelSleighResult,
  isGoNoGoEvent,
  LaunchInput,
  LaunchResult,
  SleighPlan,
} from "./models";

export const LAUNCH_WORKFLOW_NAME = "launch-workflow";
export const DISTRICT_WORKFLOW_NAME = "district-workflow";
export const GO_NO_GO_EVENT = "go-no-go";
export const HANGAR_APP_ID = "hangar";

export const FUEL_RETRY_POLICY: RetryPolicy = {
  firstRetryInterval: 1,
  maxNumberOfAttempts: 3,
  backoffCoefficient: 2,
};

export const districtWorkflow: TWorkflow = async function* (
  context: WorkflowContext,
  input: DistrictInput,
) {
  const plan: SleighPlan = yield context.callActivity("plan-district", input);
  const manifest: DistrictResult = yield context.callActivity(
    "create-manifest",
    plan,
  );
  return manifest;
};

export const launchWorkflow: TWorkflow = async function* (
  context: WorkflowContext,
  input: LaunchInput,
) {
  context.setCustomStatus({ phase: "planning-districts" });
  const districtTasks = input.districts.map((district) =>
    context.callChildWorkflow<DistrictInput, DistrictResult>(
      DISTRICT_WORKFLOW_NAME,
      district,
    ),
  );
  const districtResults = (yield context.whenAll(
    districtTasks,
  )) as DistrictResult[];

  const totalSleighLoads = districtResults.reduce(
    (total, district) => total + district.sleighLoads,
    0,
  );
  context.setCustomStatus({ phase: "fueling-sleigh" });
  const fuel: FuelSleighResult = yield context.callActivity(
    "fuel-sleigh",
    { totalSleighLoads },
    {
      targetAppId: HANGAR_APP_ID,
      retryPolicy: FUEL_RETRY_POLICY,
    },
  );

  context.setCustomStatus({ phase: "awaiting-go-no-go" });
  const decision: unknown = yield context.waitForExternalEvent(GO_NO_GO_EVENT);
  if (!isGoNoGoEvent(decision)) {
    throw new Error("Launch requires a go decision");
  }

  context.setCustomStatus({ phase: "launched" });
  return {
    launchId: input.launchId,
    districts: districtResults,
    totalSleighLoads,
    fuelKg: fuel.fuelKg,
    fueledBy: fuel.fueledBy,
    status: "launched",
  } satisfies LaunchResult;
};
