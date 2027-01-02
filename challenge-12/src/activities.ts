import { WorkflowActivityContext } from "@dapr/dapr";
import {
  calculateFuel,
  calculateSleighPlan,
  createDistrictManifest,
  DistrictInput,
  DistrictResult,
  FuelSleighInput,
  FuelSleighResult,
  SleighPlan,
} from "./models";

export function planDistrict(
  _context: WorkflowActivityContext,
  input: DistrictInput,
): SleighPlan {
  return calculateSleighPlan(input);
}

export function createManifest(
  _context: WorkflowActivityContext,
  plan: SleighPlan,
): DistrictResult {
  return createDistrictManifest(plan);
}

export function fuelSleigh(
  _context: WorkflowActivityContext,
  input: FuelSleighInput,
): FuelSleighResult {
  return calculateFuel(input);
}
