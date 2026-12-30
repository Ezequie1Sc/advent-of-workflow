import express from "express";
import { DaprWorkflowClient, WorkflowRuntime } from "@dapr/dapr";
import { planRegion, checkAirspace } from "./activities";
import { routeV1 } from "./v1";
import { routeV2, regionWorkflow } from "./v2";
import { RouteInput, REGION_LEGS } from "./models";

async function start(): Promise<void> {
  const release = process.env.ROUTE_RELEASE === "v1" ? "v1" : "v2";
  const runtime = new WorkflowRuntime();

  runtime
    .registerWorkflowByName("route-planner-v1", routeV1)
    .registerActivityWithName("plan-region", planRegion);

  if (release === "v2") {
    runtime
      .registerWorkflowByName("route-planner-v2", routeV2)
      .registerWorkflowByName("region-planning", regionWorkflow)
      .registerActivityWithName("check-airspace", checkAirspace);
  }

  for (let attempt = 1; attempt <= 30; attempt++) {
    try {
      await runtime.start();
      break;
    } catch (error) {
      if (attempt === 30) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  const client = new DaprWorkflowClient();
  const app = express();
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ release });
  });

  app.post("/start", async (req, res) => {
    const body = req.body as Partial<RouteInput> & {
      instanceId?: string;
    };

    if (
      !body ||
      typeof body.routeId !== "string" ||
      !Array.isArray(body.regions) ||
      body.regions.length === 0 ||
      !body.regions.every((region) => Object.hasOwn(REGION_LEGS, region))
    ) {
      res.status(400).json({ error: "Invalid route input" });
      return;
    }

    const instanceId = body.instanceId ?? `route-${release}-${Date.now()}`;

    const workflowName = `route-planner-${release}`;

    await client.scheduleNewWorkflow(
      workflowName,
      { routeId: body.routeId, regions: body.regions },
      instanceId,
    );

    res.status(202).json({ instanceId, workflowName });
  });

  app.post("/dispatch/:instanceId", async (req, res) => {
    const instanceId = String(req.params.instanceId);
    await client.raiseEvent(instanceId, "dispatch", {});
    res.status(202).json({ instanceId, event: "dispatch" });
  });

  app.get("/status/:instanceId", async (req, res) => {
    const state = await client.getWorkflowState(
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
      customStatus: state.customStatus
        ? JSON.parse(state.customStatus)
        : undefined,
      output: state.serializedOutput
        ? JSON.parse(state.serializedOutput)
        : undefined,
    });
  });

  app.listen(5109, "0.0.0.0", () => {
    console.log(`Challenge 09 — ${release} listening on 5109`);
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
