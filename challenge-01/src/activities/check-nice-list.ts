import { WorkflowActivityContext } from "@dapr/dapr";
import { NiceListResult, WishesResult } from "../types/models";

const NICE_SCORES: Readonly<Record<string, number>> = {
  Ada: 92,
  Bo: 50,
  Cy: 31,
};

export async function checkNiceList(
  _context: WorkflowActivityContext,
  input: WishesResult,
): Promise<NiceListResult> {
  const niceScore = NICE_SCORES[input.child] ?? 0;
  return { ...input, niceScore };
}
