import { WorkflowActivityContext } from "@dapr/dapr";
import { DistrictInput } from "../types/models";

export function loadRoster(
  _context: WorkflowActivityContext,
  input: DistrictInput,
): number {
  return input.households;
}

export function allocateCapacity(
  _context: WorkflowActivityContext,
  households: number,
): number {
  return Math.ceil(households / 50);
}

export function sealManifest(
  _context: WorkflowActivityContext,
  district: string,
): string {
  return `MAN-${district}`;
}
