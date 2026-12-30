import { RetryPolicy, TWorkflow, WorkflowContext } from "@dapr/dapr";
import {
  BookingInput,
  BookingResult,
  CompensationStep,
  PilotAssignmentInput,
  ReservationStep,
  SleighBayInput,
  StockInput,
  WrappingLineInput,
} from "../types/models";

export const RESERVATION_RETRY_POLICY: RetryPolicy = {
  firstRetryInterval: 1,
  maxNumberOfAttempts: 3,
  backoffCoefficient: 2,
  maxRetryInterval: 2,
};

const compensationFor: Record<
  Exclude<ReservationStep, "assign-pilot">,
  CompensationStep
> = {
  "reserve-stock": "release-stock",
  "reserve-wrapping-line": "release-wrapping-line",
  "reserve-sleigh-bay": "release-sleigh-bay",
};

export function getCompensationOrder(
  completedSteps: ReservationStep[],
): CompensationStep[] {
  return [...completedSteps]
    .reverse()
    .filter(
      (step): step is Exclude<ReservationStep, "assign-pilot"> =>
        step !== "assign-pilot",
    )
    .map((step) => compensationFor[step]);
}

interface FailureDetailsCarrier extends Error {
  errorMessage?: unknown;
  failureDetails?: { errorMessage?: unknown };
}

function getFailureReason(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const workflowError = error as FailureDetailsCarrier;
  if (typeof workflowError.failureDetails?.errorMessage === "string") {
    return workflowError.failureDetails.errorMessage;
  }
  if (typeof workflowError.errorMessage === "string") {
    return workflowError.errorMessage;
  }
  return workflowError.message;
}

function compensationInput(
  step: CompensationStep,
  input: BookingInput,
): StockInput | WrappingLineInput | SleighBayInput {
  switch (step) {
    case "release-stock":
      return {
        bookingId: input.bookingId,
        toy: input.toy,
        quantity: input.quantity,
      };
    case "release-wrapping-line":
      return {
        bookingId: input.bookingId,
        wrappingLine: input.wrappingLine,
      };
    case "release-sleigh-bay":
      return { bookingId: input.bookingId, sleighBay: input.sleighBay };
  }
}

export const sleighBayRollbackWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: BookingInput,
) {
  const completedSteps: ReservationStep[] = [];
  let currentStep: ReservationStep = "reserve-stock";

  try {
    const stockInput: StockInput = {
      bookingId: input.bookingId,
      toy: input.toy,
      quantity: input.quantity,
    };
    yield ctx.callActivity("reserve-stock", stockInput, {
      retryPolicy: RESERVATION_RETRY_POLICY,
    });
    completedSteps.push("reserve-stock");

    currentStep = "reserve-wrapping-line";
    const wrappingInput: WrappingLineInput = {
      bookingId: input.bookingId,
      wrappingLine: input.wrappingLine,
    };
    yield ctx.callActivity("reserve-wrapping-line", wrappingInput, {
      retryPolicy: RESERVATION_RETRY_POLICY,
    });
    completedSteps.push("reserve-wrapping-line");

    currentStep = "reserve-sleigh-bay";
    const sleighBayInput: SleighBayInput = {
      bookingId: input.bookingId,
      sleighBay: input.sleighBay,
    };
    yield ctx.callActivity("reserve-sleigh-bay", sleighBayInput, {
      retryPolicy: RESERVATION_RETRY_POLICY,
    });
    completedSteps.push("reserve-sleigh-bay");

    currentStep = "assign-pilot";
    const pilotInput: PilotAssignmentInput = {
      bookingId: input.bookingId,
      pilot: input.pilot,
      pilotAvailable: input.pilotAvailable,
    };
    yield ctx.callActivity("assign-pilot", pilotInput, {
      retryPolicy: RESERVATION_RETRY_POLICY,
    });

    completedSteps.push("assign-pilot");
    return {
      bookingId: input.bookingId,
      status: "booked",
      completedSteps,
      compensations: [],
      compensationsRun: 0,
    } satisfies BookingResult;
  } catch (error) {
    const compensationOrder = getCompensationOrder(completedSteps);
    const compensationsRun: CompensationStep[] = [];

    for (const step of compensationOrder) {
      yield ctx.callActivity(step, compensationInput(step, input));
      compensationsRun.push(step);
    }

    return {
      bookingId: input.bookingId,
      status: "compensated",
      failedStep: currentStep,
      failureReason: getFailureReason(error),
      completedSteps,
      compensations: compensationsRun,
      compensationsRun: compensationsRun.length,
    } satisfies BookingResult;
  }
};
