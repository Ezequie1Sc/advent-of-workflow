import express, {
  ErrorRequestHandler,
  Express,
  Request,
  RequestHandler,
  Response,
} from "express";
import { HistoryEvent, RerunWorkflowFromEventOptions } from "@dapr/dapr";
import { WorkflowRuntimeStatus } from "@dapr/dapr";
import { WorkflowState } from "@dapr/dapr";
import {
  GO_NO_GO_EVENT,
  LAUNCH_STAGE_WORKFLOW,
  launchSequenceWorkflow,
} from "./workflows/launch-sequence";
import {
  LaunchInput,
  LaunchProgress,
  LaunchResult,
  RerunRequest,
} from "./types/models";

type WorkflowStateSnapshot = Pick<
  WorkflowState,
  "instanceId" | "runtimeStatus" | "customStatus" | "serializedOutput"
>;

export interface WorkflowManagementClient {
  scheduleNewWorkflow(
    workflow: string,
    input: unknown,
    instanceId: string,
  ): Promise<string>;
  getWorkflowState(
    instanceId: string,
    getInputsAndOutputs: boolean,
  ): Promise<WorkflowStateSnapshot | undefined>;
  getWorkflowHistory(instanceId: string): Promise<HistoryEvent[]>;
  suspendWorkflow(instanceId: string): Promise<void>;
  resumeWorkflow(instanceId: string): Promise<void>;
  terminateWorkflow(instanceId: string): Promise<void>;
  raiseEvent(
    instanceId: string,
    eventName: string,
    eventPayload: unknown,
  ): Promise<void>;
  purgeWorkflow(instanceId: string): Promise<boolean>;
  rerunWorkflowFromEvent(
    sourceInstanceId: string,
    eventId: number,
    options?: RerunWorkflowFromEventOptions,
  ): Promise<string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isLaunchInput(value: unknown): value is LaunchInput {
  if (!isRecord(value)) return false;
  return (
    typeof value.missionId === "string" &&
    value.missionId.trim().length > 0 &&
    Array.isArray(value.stages) &&
    value.stages.length > 0 &&
    value.stages.every(
      (stage) => typeof stage === "string" && stage.trim().length > 0,
    ) &&
    Number.isSafeInteger(value.holdSeconds) &&
    Number(value.holdSeconds) > 0
  );
}

function isRerunRequest(value: unknown): value is RerunRequest {
  if (!isRecord(value)) return false;
  return (
    Number.isSafeInteger(value.eventId) &&
    Number(value.eventId) >= 0 &&
    (value.newInstanceId === undefined ||
      (typeof value.newInstanceId === "string" &&
        value.newInstanceId.trim().length > 0))
  );
}

function parseSerialized(value: string | undefined): unknown {
  return value === undefined ? undefined : (JSON.parse(value) as unknown);
}

function statusUrl(req: Request, instanceId: string): string {
  return `${req.protocol}://${req.get("host")}/status/${encodeURIComponent(instanceId)}`;
}

function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function isNotFoundError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? error.code : undefined;
  const name = "name" in error ? error.name : undefined;
  return (
    code === 5 ||
    code === "NOT_FOUND" ||
    name === "NotFoundError" ||
    (error instanceof Error && /\bnot found\b/i.test(error.message))
  );
}

function errorHandler(): ErrorRequestHandler {
  return (error: unknown, _req, res, _next) => {
    if (res.headersSent) return;
    const notFound = isNotFoundError(error);
    res.status(notFound ? 404 : 500).json({
      error: error instanceof Error ? error.message : String(error),
    });
  };
}

function summarizeHistoryEvent(event: HistoryEvent): Record<string, unknown> {
  const { eventType } = event;
  switch (eventType.case) {
    case "childWorkflowInstanceCreated":
      return {
        eventId: event.eventId,
        type: eventType.case,
        workflow: eventType.value.name,
        input: parseSerialized(eventType.value.input),
      };
    case "taskScheduled":
      return {
        eventId: event.eventId,
        type: eventType.case,
        activity: eventType.value.name,
      };
    default:
      return { eventId: event.eventId, type: eventType.case };
  }
}

function isRerunPoint(event: HistoryEvent): boolean {
  return (
    event.eventType.case === "taskScheduled" ||
    event.eventType.case === "timerCreated" ||
    event.eventType.case === "childWorkflowInstanceCreated"
  );
}

export function createApp(client: WorkflowManagementClient): Express {
  const app = express();
  app.use(express.json());

  app.post(
    "/start",
    asyncRoute(async (req, res) => {
      const requestBody: unknown = req.body;
      if (!isRecord(requestBody)) {
        res.status(400).json({ error: "Invalid launch input" });
        return;
      }

      const { instanceId: requestedInstanceId, ...inputValue } = requestBody;
      if (!isLaunchInput(inputValue)) {
        res.status(400).json({ error: "Invalid launch input" });
        return;
      }
      if (
        requestedInstanceId !== undefined &&
        (typeof requestedInstanceId !== "string" ||
          requestedInstanceId.trim().length === 0)
      ) {
        res
          .status(400)
          .json({ error: "instanceId must be a non-empty string" });
        return;
      }
      const instanceId =
        requestedInstanceId ??
        `mission-control-${inputValue.missionId
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, "-")}-${Date.now()}`;
      const scheduledInstanceId = await client.scheduleNewWorkflow(
        "launch-sequence",
        inputValue,
        instanceId,
      );
      res.status(202).json({
        instanceId: scheduledInstanceId,
        statusUrl: statusUrl(req, scheduledInstanceId),
      });
    }),
  );

  app.get(
    "/status/:instanceId",
    asyncRoute(async (req, res) => {
      const instanceId = String(req.params.instanceId);
      const state = await client.getWorkflowState(instanceId, true);
      if (!state) {
        res.status(404).json({ error: "Instance not found" });
        return;
      }
      res.json({
        instanceId: state.instanceId,
        runtimeStatus: state.runtimeStatus,
        customStatus: parseSerialized(state.customStatus) as
          LaunchProgress | undefined,
        output: parseSerialized(state.serializedOutput) as
          LaunchResult | undefined,
      });
    }),
  );

  app.post(
    "/pause/:instanceId",
    asyncRoute(async (req, res) => {
      const instanceId = String(req.params.instanceId);
      await client.suspendWorkflow(instanceId);
      res.status(202).json({ instanceId, status: "suspended" });
    }),
  );

  app.post(
    "/resume/:instanceId",
    asyncRoute(async (req, res) => {
      const instanceId = String(req.params.instanceId);
      await client.resumeWorkflow(instanceId);
      res.status(202).json({ instanceId, status: "running" });
    }),
  );

  app.post(
    "/terminate/:instanceId",
    asyncRoute(async (req, res) => {
      const instanceId = String(req.params.instanceId);
      await client.terminateWorkflow(instanceId);
      res.status(202).json({ instanceId, status: "terminated" });
    }),
  );

  app.post(
    "/raise-event/:instanceId",
    asyncRoute(async (req, res) => {
      const body: unknown = req.body;
      const decision = isRecord(body) ? body.decision : undefined;
      if (decision !== "go" && decision !== "no-go") {
        res.status(400).json({ error: "decision must be 'go' or 'no-go'" });
        return;
      }
      const instanceId = String(req.params.instanceId);
      await client.raiseEvent(instanceId, GO_NO_GO_EVENT, { decision });
      res.status(202).json({ instanceId, eventName: GO_NO_GO_EVENT, decision });
    }),
  );

  app.get(
    "/history/:instanceId",
    asyncRoute(async (req, res) => {
      const instanceId = String(req.params.instanceId);
      const history = await client.getWorkflowHistory(instanceId);
      res.json({
        instanceId,
        events: history.map(summarizeHistoryEvent),
      });
    }),
  );

  app.post(
    "/rerun/:instanceId",
    asyncRoute(async (req, res) => {
      const body: unknown = req.body;
      if (!isRerunRequest(body)) {
        res.status(400).json({
          error: "eventId must be a non-negative integer",
        });
        return;
      }
      const sourceInstanceId = String(req.params.instanceId);
      const sourceState = await client.getWorkflowState(sourceInstanceId, true);
      if (!sourceState) {
        res.status(404).json({ error: "Instance not found" });
        return;
      }
      if (sourceState.runtimeStatus !== WorkflowRuntimeStatus.COMPLETED) {
        res
          .status(409)
          .json({ error: "Only completed instances can be rerun" });
        return;
      }
      const history = await client.getWorkflowHistory(sourceInstanceId);
      if (
        !history.some(
          (event) => event.eventId === body.eventId && isRerunPoint(event),
        )
      ) {
        res.status(404).json({ error: "Rerun event not found" });
        return;
      }
      if (
        body.newInstanceId !== undefined &&
        body.newInstanceId === sourceInstanceId
      ) {
        res.status(400).json({
          error: "newInstanceId must differ from the source instance",
        });
        return;
      }

      const options: RerunWorkflowFromEventOptions = {};
      if (body.newInstanceId !== undefined) {
        options.newInstanceId = body.newInstanceId;
      }
      const instanceId = await client.rerunWorkflowFromEvent(
        sourceInstanceId,
        body.eventId,
        options,
      );
      res.status(202).json({
        sourceInstanceId,
        instanceId,
        statusUrl: statusUrl(req, instanceId),
      });
    }),
  );

  app.post(
    "/purge/:instanceId",
    asyncRoute(async (req, res) => {
      const instanceId = String(req.params.instanceId);
      const purged = await client.purgeWorkflow(instanceId);
      if (!purged) {
        res.status(404).json({ error: "Instance not found or not purged" });
        return;
      }
      res.json({ instanceId, purged });
    }),
  );

  app.use(errorHandler());
  return app;
}
