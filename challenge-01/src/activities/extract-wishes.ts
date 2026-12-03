import { WorkflowActivityContext } from "@dapr/dapr";
import { LetterInput, WishesResult } from "../types/models";

const WISH_CATALOG = [
  { keyword: "bicycle", code: "BIK" },
  { keyword: "chemistry set", code: "CHM" },
  { keyword: "kite", code: "KIT" },
  { keyword: "puppy", code: "PUP" },
] as const;

export async function extractWishes(
  _context: WorkflowActivityContext,
  letter: LetterInput,
): Promise<WishesResult> {
  const normalizedText = letter.text.toLocaleLowerCase();
  const wishes = WISH_CATALOG.filter(({ keyword }) =>
    normalizedText.includes(keyword),
  ).map(({ code }) => code);

  return {
    letterId: letter.letterId,
    child: letter.child,
    wishes,
  };
}
