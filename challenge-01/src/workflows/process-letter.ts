import { TWorkflow, WorkflowContext } from "@dapr/dapr";
import {
  GiftAssignment,
  LetterInput,
  NiceListResult,
  WishesResult,
} from "../types/models";

export const processLetterWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  letter: LetterInput,
): AsyncGenerator<unknown, GiftAssignment, unknown> {
  const wishes = (yield ctx.callActivity(
    "extract-wishes",
    letter,
  )) as unknown as WishesResult;
  const score = (yield ctx.callActivity(
    "check-nice-list",
    wishes,
  )) as unknown as NiceListResult;
  const assignment = (yield ctx.callActivity(
    "assign-gift",
    score,
  )) as unknown as GiftAssignment;
  return assignment;
};
