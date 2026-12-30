import express, { Request, Response } from "express";
import {
  DaprWorkflowClient,
  TaskTimeoutError,
  WorkflowRuntime,
  WorkflowRuntimeStatus,
} from "@dapr/dapr";
import { scoreConduct } from "./activities/score-conduct";
import {
  GREY_BAND_TIMEOUT_SECONDS,
  niceListTerminalWorkflow,
} from "./workflows/nice-list-terminal";
import { ConductInput } from "./types/models";

function isConductInput(
  value: unknown,
): value is ConductInput & { instanceId?: string } {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Record<string, unknown>;
  return (
    typeof input.childId === "string" &&
    typeof input.child === "string" &&
    (input.instanceId === undefined || typeof input.instanceId === "string") &&
    Array.isArray(input.deeds) &&
    input.deeds.every(
      (deed: unknown) =>
        typeof deed === "object" &&
        deed !== null &&
        typeof (deed as Record<string, unknown>).deed === "string" &&
        typeof (deed as Record<string, unknown>).points === "number" &&
        Number.isFinite((deed as Record<string, number>).points),
    )
  );
}

async function start(): Promise<void> {
  const app = express();
  app.use(express.json());

  const workflowRuntime = new WorkflowRuntime();
  const workflowClient = new DaprWorkflowClient();
  workflowRuntime
    .registerWorkflowByName("nice-list-terminal", niceListTerminalWorkflow)
    .registerActivityWithName("score-conduct", scoreConduct);

  app.post("/start", async (req: Request, res: Response) => {
    if (!isConductInput(req.body)) {
      res.status(400).json({ error: "Invalid child conduct input" });
      return;
    }

    const instanceId =
      typeof req.body.instanceId === "string"
        ? req.body.instanceId
        : `nice-list-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      await workflowClient.scheduleNewWorkflow(
        "nice-list-terminal",
        req.body,
        instanceId,
      );
      res.status(202).json({ instanceId });
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  });

  app.post("/raise-event/:instanceId", async (req: Request, res: Response) => {
    const verdict: unknown = req.body?.verdict;
    if (verdict !== "nice" && verdict !== "naughty") {
      res.status(400).json({ error: "verdict must be 'nice' or 'naughty'" });
      return;
    }
    try {
      await workflowClient.raiseEvent(
        String(req.params.instanceId),
        "verdict",
        { verdict },
      );
      res.status(202).json({ status: "event_raised" });
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  });

  app.get("/status/:instanceId", async (req: Request, res: Response) => {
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
  });

  app.post("/wait/:instanceId", async (req: Request, res: Response) => {
    const requestedTimeout =
      typeof req.body?.timeout === "number" ? req.body.timeout : 30;
    if (!Number.isFinite(requestedTimeout) || requestedTimeout <= 0) {
      res.status(400).json({ error: "timeout must be a positive number" });
      return;
    }
    try {
      const state = await workflowClient.waitForWorkflowCompletion(
        String(req.params.instanceId),
        true,
        requestedTimeout,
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

  const port = Number(process.env.APP_PORT ?? 5103);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Challenge 03 listening on ${port}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
