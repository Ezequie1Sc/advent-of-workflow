import express from "express";
import { DaprWorkflowClient, WorkflowRuntime } from "@dapr/dapr";
import { assemble } from "./activities";
import { batchWorkflow, crateWorkflow } from "./workflows";
import { BatchInput, TOY_WEIGHTS } from "./models";

async function start(): Promise<void> {
  const runtime = new WorkflowRuntime();

  runtime
    .registerWorkflowByName("batch-assembly", batchWorkflow)
    .registerWorkflowByName("crate-assembly", crateWorkflow)
    .registerActivityWithName("assemble", assemble);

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
    res.json({ status: "ready", challenge: 10 });
  });

  app.post("/start", async (req, res) => {
    const body = req.body as Partial<BatchInput> & {
      instanceId?: string;
    };

    if (
      !body ||
      typeof body.batchId !== "string" ||
      !Array.isArray(body.crates) ||
      body.crates.length === 0 ||
      !body.crates.every(
        (crate) =>
          crate &&
          typeof crate.crateId === "string" &&
          Array.isArray(crate.toys) &&
          crate.toys.length > 0 &&
          crate.toys.every((toy) => Object.hasOwn(TOY_WEIGHTS, toy)),
      )
    ) {
      res.status(400).json({ error: "Invalid batch input" });
      return;
    }

    const instanceId = body.instanceId ?? `batch-${Date.now()}`;

    await client.scheduleNewWorkflow(
      "batch-assembly",
      { batchId: body.batchId, crates: body.crates },
      instanceId,
    );

    res.status(202).json({
      instanceId,
      workflowName: "batch-assembly",
    });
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
      output: state.serializedOutput
        ? JSON.parse(state.serializedOutput)
        : undefined,
    });
  });

  app.listen(5110, "0.0.0.0", () => {
    console.log("Challenge 10 listening on 5110");
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
