import { TWorkflow } from "@dapr/dapr";
import { LaunchStageInput, LaunchStageResult } from "../types/models";

export const launchStageWorkflow: TWorkflow = (
  _context,
  input: LaunchStageInput,
) => {
  return {
    stage: input.stage,
    status: "complete",
  } satisfies LaunchStageResult;
};
