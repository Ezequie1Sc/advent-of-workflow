import { TaskTimeoutError, TWorkflow, WorkflowContext } from "@dapr/dapr";
import {
  ConductBand,
  ConductInput,
  DecisionSource,
  NiceListResult,
  Verdict,
  VerdictEvent,
} from "../types/models";

export const GREY_BAND_TIMEOUT_SECONDS = 10;

export function classifyScore(score: number): ConductBand {
  if (score < 40) return "naughty";
  if (score <= 60) return "grey";
  return "nice";
}

export const niceListTerminalWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: ConductInput,
): AsyncGenerator<unknown, NiceListResult, unknown> {
  const score = (yield ctx.callActivity<number>(
    "score-conduct",
    input,
  )) as number;
  const band = classifyScore(score);
  let verdict: Verdict;
  let decidedBy: DecisionSource;

  if (band === "grey") {
    try {
      const event = (yield ctx.waitForExternalEvent<VerdictEvent>("verdict", {
        timeoutInSeconds: GREY_BAND_TIMEOUT_SECONDS,
      })) as VerdictEvent;
      if (event?.verdict !== "nice" && event?.verdict !== "naughty") {
        throw new Error("The verdict event must contain 'nice' or 'naughty'");
      }
      verdict = event.verdict;
      decidedBy = "operator";
    } catch (error) {
      if (!(error instanceof TaskTimeoutError)) throw error;
      verdict = "nice";
      decidedBy = "timeout";
    }
  } else {
    verdict = band;
    decidedBy = "score";
  }

  return {
    childId: input.childId,
    child: input.child,
    score,
    band,
    verdict,
    decidedBy,
    giftBudget: verdict === "nice" ? 100 : 0,
  };
};
