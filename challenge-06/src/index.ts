import express, { Request, Response } from "express";
import {
  DaprWorkflowClient,
  TaskTimeoutError,
  WorkflowRuntime,
  WorkflowRuntimeStatus,
} from "@dapr/dapr";
import { orderReplacement } from "./activities/order-replacement";
import { testTube } from "./activities/test-tube";
import { BankInput } from "./types/models";
import { vacuumTubeBankWorkflow } from "./workflows/vacuum-tube-bank";

function isBankInput(
  value: unknown,
): value is BankInput & { instanceId?: string } {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Record<string, unknown>;
  if (
    typeof input.bankId !== "string" ||
    input.bankId.trim().length === 0 ||
    !Array.isArray(input.tubes) ||
    input.tubes.length === 0 ||
    typeof input.supplier !== "string" ||
    (input.instanceId !== undefined && typeof input.instanceId !== "string")
  ) {
    return false;
  }

  const tubesValid = input.tubes.every((tube: unknown) => {
    if (typeof tube !== "object" || tube === null) return false;
    const entry = tube as Record<string, unknown>;
    return (
      typeof entry.tubeId === "string" &&
      entry.tubeId.trim().length > 0 &&
      typeof entry.failFirst === "number" &&
      Number.isInteger(entry.failFirst) &&
      entry.failFirst >= 0
    );
  });
  if (!tubesValid) return false;

  const tubeIds = input.tubes.map((tube: { tubeId: string }) => tube.tubeId);
  return new Set(tubeIds).size === tubeIds.length;
}

async function start(): Promise<void> {
  const app = express();
  app.use(express.json());

  const workflowRuntime = new WorkflowRuntime();
  const workflowClient = new DaprWorkflowClient();
  workflowRuntime
    .registerWorkflowByName("vacuum-tube-bank", vacuumTubeBankWorkflow)
    .registerActivityWithName("test-tube", testTube)
    .registerActivityWithName("order-replacement", orderReplacement);

  app.post("/start", async (req: Request, res: Response) => {
    if (!isBankInput(req.body)) {
      res.status(400).json({ error: "Invalid vacuum tube bank input" });
      return;
    }

    const { instanceId: requestedInstanceId, ...input } = req.body;
    const instanceId =
      requestedInstanceId ??
      `vacuum-bank-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      await workflowClient.scheduleNewWorkflow(
        "vacuum-tube-bank",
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

  const port = Number(process.env.APP_PORT ?? 5106);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Challenge 06 listening on ${port}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
