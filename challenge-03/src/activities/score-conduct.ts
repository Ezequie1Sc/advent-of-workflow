import { WorkflowActivityContext } from "@dapr/dapr";
import { ConductInput } from "../types/models";

export function scoreConduct(
  _context: WorkflowActivityContext,
  input: ConductInput,
): number {
  return input.deeds.reduce((score, deed) => score + deed.points, 0);
}
