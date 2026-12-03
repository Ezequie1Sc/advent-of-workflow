import express, { Request, Response } from "express";
import {
  DaprWorkflowClient,
  WorkflowRuntime,
  WorkflowRuntimeStatus,
} from "@dapr/dapr";
import { extractWishes } from "./activities/extract-wishes";
import { checkNiceList } from "./activities/check-nice-list";
import { assignGift } from "./activities/assign-gift";
import { processLetterWorkflow } from "./workflows/process-letter";

async function start(): Promise<void> {
  const app = express();
  app.use(express.json());

  const workflowRuntime = new WorkflowRuntime();
  const workflowClient = new DaprWorkflowClient();

  workflowRuntime
    .registerWorkflowByName("process-letter", processLetterWorkflow)
    .registerActivityWithName("extract-wishes", extractWishes)
    .registerActivityWithName("check-nice-list", checkNiceList)
    .registerActivityWithName("assign-gift", assignGift);

  app.post("/start", async (req: Request, res: Response) => {
    try {
      const instanceId =
        typeof req.body.instanceId === "string"
          ? req.body.instanceId
          : `letter-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const input = {
        letterId: req.body.letterId,
        child: req.body.child,
        text: req.body.text,
      };
      await workflowClient.scheduleNewWorkflow(
        "process-letter",
        input,
        instanceId,
      );
      res.status(202).json({ instanceId });
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  });

  app.get("/status/:instanceId", async (req: Request, res: Response) => {
    const instanceId = String(req.params.instanceId);
    const state = await workflowClient.getWorkflowState(instanceId, true);
    if (!state) {
      res.status(404).json({ error: "Instance not found" });
      return;
    }
    res.json({
      instanceId: state.instanceId,
      runtimeStatus: state.runtimeStatus,
      serializedInput: state.serializedInput,
      serializedOutput: state.serializedOutput,
    });
  });

  app.post("/wait/:instanceId", async (req: Request, res: Response) => {
    const instanceId = String(req.params.instanceId);
    const timeout =
      typeof req.body.timeout === "number" ? req.body.timeout : 30;
    const state = await workflowClient.waitForWorkflowCompletion(
      instanceId,
      true,
      timeout,
    );
    res.json({
      instanceId,
      runtimeStatus: state?.runtimeStatus,
      output: state?.serializedOutput
        ? JSON.parse(state.serializedOutput)
        : undefined,
      completed: state?.runtimeStatus === WorkflowRuntimeStatus.COMPLETED,
    });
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
  const port = Number(process.env.APP_PORT ?? 5101);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Challenge 01 listening on ${port}`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
