import express, { Request, Response } from "express";
import {
  DaprWorkflowClient,
  TaskTimeoutError,
  WorkflowRuntime,
  WorkflowRuntimeStatus,
} from "@dapr/dapr";
import { readTelemetry } from "./activities/read-telemetry";
import { MonitorInput, TelemetryAlert } from "./types/models";
import { reindeerTelemetryArrayWorkflow } from "./workflows/reindeer-telemetry-array";

function isTelemetryAlert(value: unknown): value is TelemetryAlert {
  if (typeof value !== "object" || value === null) return false;
  const alert = value as Record<string, unknown>;
  return (
    Number.isInteger(alert.cycle) &&
    typeof alert.cycle === "number" &&
    (alert.metric === "heartRate" || alert.metric === "harnessTension") &&
    typeof alert.value === "number" &&
    Number.isFinite(alert.value)
  );
}

function isMonitorInput(
  value: unknown,
): value is MonitorInput & { instanceId?: string } {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Record<string, unknown>;
  return (
    typeof input.reindeer === "string" &&
    Number.isInteger(input.cycle) &&
    typeof input.cycle === "number" &&
    input.cycle > 0 &&
    Number.isInteger(input.cycleBudget) &&
    typeof input.cycleBudget === "number" &&
    input.cycleBudget > 0 &&
    Array.isArray(input.alerts) &&
    input.alerts.every(isTelemetryAlert) &&
    (input.instanceId === undefined || typeof input.instanceId === "string")
  );
}

async function start(): Promise<void> {
  const app = express();
  app.use(express.json());

  const workflowRuntime = new WorkflowRuntime();
  const workflowClient = new DaprWorkflowClient();
  workflowRuntime
    .registerWorkflowByName(
      "reindeer-telemetry-array",
      reindeerTelemetryArrayWorkflow,
    )
    .registerActivityWithName("read-telemetry", readTelemetry);

  app.post("/start", async (req: Request, res: Response) => {
    if (!isMonitorInput(req.body)) {
      res.status(400).json({ error: "Invalid reindeer telemetry input" });
      return;
    }

    const { instanceId: requestedInstanceId, ...input } = req.body;
    const instanceId =
      requestedInstanceId ??
      `reindeer-telemetry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      await workflowClient.scheduleNewWorkflow(
        "reindeer-telemetry-array",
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

  const port = Number(process.env.APP_PORT ?? 5104);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Challenge 04 listening on ${port}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
