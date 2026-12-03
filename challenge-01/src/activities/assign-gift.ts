import { WorkflowActivityContext } from "@dapr/dapr";
import { GiftAssignment, NiceListResult } from "../types/models";

export async function assignGift(
  _context: WorkflowActivityContext,
  input: NiceListResult,
): Promise<GiftAssignment> {
  const digits = input.letterId.match(/\d+/g)?.join("") ?? "";
  const giftCode =
    input.niceScore >= 70 && input.wishes.length > 0
      ? `GIFT-${input.wishes[0]}-${digits}`
      : `COAL-${digits}`;

  return {
    letterId: input.letterId,
    child: input.child,
    wishes: input.wishes,
    niceScore: input.niceScore,
    giftCode,
  };
}
