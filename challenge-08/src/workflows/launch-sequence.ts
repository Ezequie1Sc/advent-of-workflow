import { TWorkflow, WorkflowContext } from "@dapr/dapr";
import {
  GoNoGoDecision,
  LaunchInput,
  LaunchProgress,
  LaunchResult,
  LaunchStageResult,
} from "../types/models";

export const GO_NO_GO_EVENT = "go-no-go";
export const LAUNCH_STAGE_WORKFLOW = "launch-stage";

export const launchSequenceWorkflow: TWorkflow = async function* (
  context: WorkflowContext,
  input: LaunchInput,
) {
  let stagesCompleted = 0;

  for (const [index, stage] of input.stages.entries()) {
    context.setCustomStatus({ phase: "stage", stage } satisfies LaunchProgress);
    const result: LaunchStageResult = yield context.callChildWorkflow(
      LAUNCH_STAGE_WORKFLOW,
      { stage },
    );
    if (result.stage !== stage || result.status !== "complete") {
      throw new Error(`Launch stage did not complete: ${stage}`);
    }
    stagesCompleted += 1;

    if (index < input.stages.length - 1) {
      context.setCustomStatus({
        phase: "hold",
        stage,
      } satisfies LaunchProgress);
      const timerFireAt = new Date(
        context.getCurrentUtcDateTime().getTime() + input.holdSeconds * 1000,
      );
      yield context.createTimer(timerFireAt);
    }
  }

  context.setCustomStatus({
    phase: "awaiting-go-no-go",
  } satisfies LaunchProgress);
  const event: GoNoGoDecision =
    yield context.waitForExternalEvent(GO_NO_GO_EVENT);

  if (event.decision === "no-go") {
    context.setCustomStatus({
      phase: "completed",
    } satisfies LaunchProgress);
    return {
      missionId: input.missionId,
      status: "scrubbed",
      stagesCompleted,
    } satisfies LaunchResult;
  }

  if (event.decision !== "go") {
    throw new Error(`Invalid ${GO_NO_GO_EVENT} decision`);
  }

  context.setCustomStatus({ phase: "igniting" } satisfies LaunchProgress);
  const ignition: LaunchStageResult = yield context.callChildWorkflow(
    LAUNCH_STAGE_WORKFLOW,
    { stage: "ignite" },
  );
  if (ignition.stage !== "ignite" || ignition.status !== "complete") {
    throw new Error("Launch ignition did not complete");
  }

  stagesCompleted += 1;
  context.setCustomStatus({ phase: "completed" } satisfies LaunchProgress);
  return {
    missionId: input.missionId,
    status: "launched",
    stagesCompleted,
  } satisfies LaunchResult;
};
