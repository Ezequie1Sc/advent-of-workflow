export interface BookingInput {
  bookingId: string;
  toy: string;
  quantity: number;
  wrappingLine: string;
  sleighBay: string;
  pilot: string;
  pilotAvailable: boolean;
}

export type ReservationStep =
  | "reserve-stock"
  | "reserve-wrapping-line"
  | "reserve-sleigh-bay"
  | "assign-pilot";

export type CompensationStep =
  "release-stock" | "release-wrapping-line" | "release-sleigh-bay";

export interface StockInput {
  bookingId: string;
  toy: string;
  quantity: number;
}

export interface WrappingLineInput {
  bookingId: string;
  wrappingLine: string;
}

export interface SleighBayInput {
  bookingId: string;
  sleighBay: string;
}

export interface PilotAssignmentInput {
  bookingId: string;
  pilot: string;
  pilotAvailable: boolean;
}

export interface BookingResult {
  bookingId: string;
  status: "booked" | "compensated";
  failedStep?: ReservationStep;
  failureReason?: string;
  completedSteps: ReservationStep[];
  compensations: CompensationStep[];
  compensationsRun: number;
}
