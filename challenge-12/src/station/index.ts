import express from "express";
import {
  DaprWorkflowClient,
  WorkflowRuntime,
  WorkflowRuntimeStatus,
} from "@dapr/dapr";
import { isGoNoGoEvent, isLaunchInput } from "../models";
import {
  GO_NO_GO_EVENT,
  LAUNCH_WORKFLOW_NAME,
  DISTRICT_WORKFLOW_NAME,
  districtWorkflow,
  launchWorkflow,
} from "../workflows";
import { createManifest, planDistrict } from "../activities";

function parseJson(value: string | undefined): unknown {
  return value === undefined ? undefined : JSON.parse(value);
}

async function start(): Promise<void> {
  const workflowRuntime = new WorkflowRuntime();
  workflowRuntime
    .registerWorkflowByName(LAUNCH_WORKFLOW_NAME, launchWorkflow)
    .registerWorkflowByName(DISTRICT_WORKFLOW_NAME, districtWorkflow)
    .registerActivityWithName("plan-district", planDistrict)
    .registerActivityWithName("create-manifest", createManifest);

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

  const workflowClient = new DaprWorkflowClient();
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ready", appId: "station" });
  });

  app.post("/start", async (req, res) => {
    const body: unknown = req.body;
    if (!isLaunchInput(body)) {
      res.status(400).json({ error: "Invalid launch input" });
      return;
    }

    const input = { launchId: body.launchId, districts: body.districts };
    const instanceId = `launch-${body.launchId.toLowerCase()}-${Date.now()}`;
    const scheduledInstanceId = await workflowClient.scheduleNewWorkflow(
      LAUNCH_WORKFLOW_NAME,
      input,
      instanceId,
    );
    res.status(202).json({
      instanceId: scheduledInstanceId,
      workflowName: LAUNCH_WORKFLOW_NAME,
    });
  });

  app.get("/status/:instanceId", async (req, res) => {
    const instanceId = String(req.params.instanceId);
    const state = await workflowClient.getWorkflowState(instanceId, true);
    if (!state) {
      res.status(404).json({ error: "Instance not found" });
      return;
    }
    res.json({
      instanceId: state.instanceId,
      workflowName: state.name,
      runtimeStatus: state.runtimeStatus,
      customStatus: state.getCustomStatus(),
      output: state.getOutput(),
    });
  });

  app.post("/pause/:instanceId", async (req, res) => {
    const instanceId = String(req.params.instanceId);
    await workflowClient.suspendWorkflow(instanceId, "Manual evidence pause");
    res.json({ instanceId, action: "paused" });
  });

  app.post("/resume/:instanceId", async (req, res) => {
    const instanceId = String(req.params.instanceId);
    await workflowClient.resumeWorkflow(instanceId, "Manual evidence resume");
    res.json({ instanceId, action: "resumed" });
  });

  app.post("/raise-event/:instanceId", async (req, res) => {
    const payload: unknown = req.body;
    if (!isGoNoGoEvent(payload)) {
      res.status(400).json({ error: "Only a go decision is accepted" });
      return;
    }
    const instanceId = String(req.params.instanceId);
    await workflowClient.raiseEvent(instanceId, GO_NO_GO_EVENT, payload);
    res.status(202).json({
      instanceId,
      eventName: GO_NO_GO_EVENT,
      decision: payload.decision,
    });
  });

  app.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      console.error(error);
      res.status(500).json({ error: "Workflow management request failed" });
    },
  );

  app.listen(5121, "0.0.0.0", () => {
    console.log("Station listening on 5121");
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
