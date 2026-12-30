import { WorkflowActivityContext } from "@dapr/dapr";
import { ReplacementInput, ReplacementOrderResult } from "../types/models";

export class SupplierClosedError extends Error {
  constructor() {
    super("supplier closed");
    this.name = "SupplierClosedError";
  }
}

export function orderReplacement(
  _context: WorkflowActivityContext,
  input: ReplacementInput,
): ReplacementOrderResult {
  if (input.supplier === "closed") throw new SupplierClosedError();
  return { status: "ordered" };
}
