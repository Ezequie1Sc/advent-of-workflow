import express, { Request, Response } from "express";
import {
  DaprWorkflowClient,
  TaskTimeoutError,
  WorkflowRuntime,
  WorkflowRuntimeStatus,
} from "@dapr/dapr";
import {
  assignPilot,
  releaseSleighBay,
  releaseStock,
  releaseWrappingLine,
  reserveSleighBay,
  reserveStock,
  reserveWrappingLine,
} from "./activities/booking-activities";
import { BookingInput } from "./types/models";
import { sleighBayRollbackWorkflow } from "./workflows/sleigh-bay-rollback";

function isBookingInput(
  value: unknown,
): value is BookingInput & { instanceId?: string } {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Record<string, unknown>;
  return (
    typeof input.bookingId === "string" &&
    input.bookingId.trim().length > 0 &&
    typeof input.toy === "string" &&
    input.toy.trim().length > 0 &&
    typeof input.quantity === "number" &&
    Number.isInteger(input.quantity) &&
    input.quantity > 0 &&
    typeof input.wrappingLine === "string" &&
    input.wrappingLine.trim().length > 0 &&
    typeof input.sleighBay === "string" &&
    input.sleighBay.trim().length > 0 &&
    typeof input.pilot === "string" &&
    input.pilot.trim().length > 0 &&
    typeof input.pilotAvailable === "boolean" &&
    (input.instanceId === undefined || typeof input.instanceId === "string")
  );
}

async function start(): Promise<void> {
  const app = express();
  app.use(express.json());

  const workflowRuntime = new WorkflowRuntime();
  const workflowClient = new DaprWorkflowClient();
  workflowRuntime
    .registerWorkflowByName("sleigh-bay-rollback", sleighBayRollbackWorkflow)
    .registerActivityWithName("reserve-stock", reserveStock)
    .registerActivityWithName("reserve-wrapping-line", reserveWrappingLine)
    .registerActivityWithName("reserve-sleigh-bay", reserveSleighBay)
    .registerActivityWithName("assign-pilot", assignPilot)
    .registerActivityWithName("release-stock", releaseStock)
    .registerActivityWithName("release-wrapping-line", releaseWrappingLine)
    .registerActivityWithName("release-sleigh-bay", releaseSleighBay);

  app.post("/start", async (req: Request, res: Response) => {
    if (!isBookingInput(req.body)) {
      res.status(400).json({ error: "Invalid sleigh booking input" });
      return;
    }

    const { instanceId: requestedInstanceId, ...input } = req.body;
    const instanceId =
      requestedInstanceId ??
      `sleigh-booking-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      await workflowClient.scheduleNewWorkflow(
        "sleigh-bay-rollback",
        input,
        instanceId,
      );
      res.status(202).json({ instanceId });
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  });

  app.get("/status/:instanceId", async (req: Request, res: Response) => {
    try {
      const state = await workflowClient.getWorkflowState(
        String(req.params.instanceId),
        true,
      );
      if (!state) {
        res.status(404).json({ error: "Instance not found" });
        return;
      }
      res.json({
        instanceId: state.instanceId,
        runtimeStatus: state.runtimeStatus,
        output: state.serializedOutput
          ? JSON.parse(state.serializedOutput)
          : undefined,
      });
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  });

  app.post("/wait/:instanceId", async (req: Request, res: Response) => {
    const timeout =
      typeof req.body?.timeout === "number" ? req.body.timeout : 30;
    if (!Number.isFinite(timeout) || timeout <= 0) {
      res.status(400).json({ error: "timeout must be a positive number" });
      return;
    }

    try {
      const state = await workflowClient.waitForWorkflowCompletion(
        String(req.params.instanceId),
        true,
        timeout,
      );
      res.json({
        instanceId: req.params.instanceId,
        runtimeStatus: state?.runtimeStatus,
        output: state?.serializedOutput
          ? JSON.parse(state.serializedOutput)
          : undefined,
        completed: state?.runtimeStatus === WorkflowRuntimeStatus.COMPLETED,
      });
    } catch (error) {
      if (error instanceof TaskTimeoutError) {
        res.status(408).json({ error: "Workflow completion wait timed out" });
        return;
      }
      res.status(500).json({ error: String(error) });
    }
  });

  let runtimeReady = false;
  for (let attempt = 1; attempt <= 30 && !runtimeReady; attempt += 1) {
    try {
      await workflowRuntime.start();
      runtimeReady = true;
    } catch (error) {
      if (attempt === 30) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  const port = Number(process.env.APP_PORT ?? 5107);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Challenge 07 listening on ${port}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
