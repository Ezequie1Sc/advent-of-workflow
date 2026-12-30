import { WorkflowActivityContext } from "@dapr/dapr";
import {
  PilotAssignmentInput,
  SleighBayInput,
  StockInput,
  WrappingLineInput,
} from "../types/models";

export class PilotUnavailableError extends Error {
  constructor() {
    super("pilot unavailable");
    this.name = "PilotUnavailableError";
  }
}

export function reserveStock(
  _context: WorkflowActivityContext,
  input: StockInput,
): string {
  return `${input.quantity} ${input.toy} reserved for ${input.bookingId}`;
}

export function reserveWrappingLine(
  _context: WorkflowActivityContext,
  input: WrappingLineInput,
): string {
  return `${input.wrappingLine} reserved for ${input.bookingId}`;
}

export function reserveSleighBay(
  _context: WorkflowActivityContext,
  input: SleighBayInput,
): string {
  return `${input.sleighBay} reserved for ${input.bookingId}`;
}

export function assignPilot(
  _context: WorkflowActivityContext,
  input: PilotAssignmentInput,
): string {
  if (!input.pilotAvailable) throw new PilotUnavailableError();
  return `${input.pilot} assigned to ${input.bookingId}`;
}

export function releaseStock(
  _context: WorkflowActivityContext,
  input: StockInput,
): string {
  return `Stock released for ${input.bookingId}`;
}

export function releaseWrappingLine(
  _context: WorkflowActivityContext,
  input: WrappingLineInput,
): string {
  return `Wrapping line released for ${input.bookingId}`;
}

export function releaseSleighBay(
  _context: WorkflowActivityContext,
  input: SleighBayInput,
): string {
  return `Sleigh bay released for ${input.bookingId}`;
}
