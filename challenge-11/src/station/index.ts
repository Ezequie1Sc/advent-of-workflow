import express from "express";
import { DaprWorkflowClient, WorkflowRuntime } from "@dapr/dapr";
import {
  isShipmentConfirmedEvent,
  isShipmentInput,
  ShipmentInput,
} from "../models";
import {
  SHIPMENT_CONFIRMED_EVENT,
  SHIPMENT_WORKFLOW_NAME,
  shipmentWorkflow,
} from "../workflows";

function parseJson(value: string | undefined): unknown {
  return value === undefined ? undefined : JSON.parse(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function start(): Promise<void> {
  const workflowRuntime = new WorkflowRuntime();
  workflowRuntime.registerWorkflowByName(
    SHIPMENT_WORKFLOW_NAME,
    shipmentWorkflow,
  );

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
    if (!isShipmentInput(body)) {
      res.status(400).json({ error: "Invalid shipment input" });
      return;
    }
    let requestedInstanceId = `shipment-${body.shipmentId.toLowerCase()}-${Date.now()}`;
    if (isRecord(body) && body.instanceId !== undefined) {
      if (
        typeof body.instanceId !== "string" ||
        body.instanceId.trim().length === 0
      ) {
        res
          .status(400)
          .json({ error: "instanceId must be a non-empty string" });
        return;
      }
      requestedInstanceId = body.instanceId;
    }
    const input: ShipmentInput = {
      shipmentId: body.shipmentId,
      toys: body.toys,
      colour: body.colour,
    };
    const instanceId = await workflowClient.scheduleNewWorkflow(
      SHIPMENT_WORKFLOW_NAME,
      input,
      requestedInstanceId,
    );
    res.status(202).json({ instanceId, workflowName: SHIPMENT_WORKFLOW_NAME });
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
      runtimeStatus: state.runtimeStatus,
      customStatus: parseJson(state.customStatus),
      output: parseJson(state.serializedOutput),
    });
  });

  app.post("/raise-event/:instanceId", async (req, res) => {
    const payload: unknown = req.body;
    if (!isShipmentConfirmedEvent(payload)) {
      res.status(400).json({ error: "Invalid shipment confirmation payload" });
      return;
    }
    const instanceId = String(req.params.instanceId);
    await workflowClient.raiseEvent(
      instanceId,
      SHIPMENT_CONFIRMED_EVENT,
      payload,
    );
    res.status(202).json({
      instanceId,
      eventName: SHIPMENT_CONFIRMED_EVENT,
      carrier: payload.carrier,
    });
  });

  app.listen(5111, "0.0.0.0", () => {
    console.log("Station listening on 5111");
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
