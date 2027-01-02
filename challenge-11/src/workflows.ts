import { TWorkflow, WorkflowContext } from "@dapr/dapr";
import type { RetryPolicy, Task } from "@dapr/dapr";
import {
  PaintedToy,
  QualityCheckResult,
  ShipmentConfirmedEvent,
  ShipmentInput,
  ShipmentProgress,
  ShipmentResult,
  isShipmentConfirmedEvent,
} from "./models";

export const SOUTHERN_WORKSHOP_APP_ID = "southern-workshop";
export const SHIPMENT_CONFIRMED_EVENT = "shipment-confirmed";
export const SHIPMENT_WORKFLOW_NAME = "shipment-workflow";
export const CONFIRMATION_TIMEOUT_SECONDS = 60;

export const PAINT_RETRY_POLICY: RetryPolicy = {
  firstRetryInterval: 1,
  maxNumberOfAttempts: 3,
  backoffCoefficient: 2,
};

export const shipmentWorkflow: TWorkflow = async function* (
  context: WorkflowContext,
  input: ShipmentInput,
) {
  context.setCustomStatus({ phase: "painting" } satisfies ShipmentProgress);
  const paintTasks = input.toys.map((toy) =>
    context.callActivity<PaintedToy>(
      "paint",
      { toy, colour: input.colour },
      {
        targetAppId: SOUTHERN_WORKSHOP_APP_ID,
        retryPolicy: PAINT_RETRY_POLICY,
      },
    ),
  );
  const paintedToys = (yield context.whenAll(paintTasks)) as PaintedToy[];

  context.setCustomStatus({
    phase: "awaiting-shipment-confirmed",
  } satisfies ShipmentProgress);
  const eventTask = context.waitForExternalEvent<ShipmentConfirmedEvent>(
    SHIPMENT_CONFIRMED_EVENT,
  );
  const timerTask = context.createTimer(
    new Date(
      context.getCurrentUtcDateTime().getTime() +
        CONFIRMATION_TIMEOUT_SECONDS * 1000,
    ),
  );
  const winner = (yield context.whenAny([
    eventTask,
    timerTask,
  ])) as Task<unknown>;

  let carrier = "unconfirmed";
  if (winner === eventTask) {
    const event = eventTask.getResult();
    if (!isShipmentConfirmedEvent(event)) {
      throw new Error(`Invalid ${SHIPMENT_CONFIRMED_EVENT} event payload`);
    }
    carrier = event.carrier;
    timerTask.cancel();
  } else {
    eventTask.cancel();
  }

  context.setCustomStatus({
    phase: "quality-check",
  } satisfies ShipmentProgress);
  const quality: QualityCheckResult = yield context.callActivity(
    "quality-check",
    { toys: paintedToys, requestedColour: input.colour },
    { targetAppId: SOUTHERN_WORKSHOP_APP_ID },
  );

  return {
    shipmentId: input.shipmentId,
    toys: paintedToys,
    paintAttempts: paintedToys.reduce((sum, toy) => sum + toy.attempts, 0),
    carrier,
    passed: quality.passed,
    checkedBy: quality.checkedBy,
  } satisfies ShipmentResult;
};
