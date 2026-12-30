import { TWorkflow, WorkflowContext } from "@dapr/dapr";
import {
  AlertMetric,
  MonitorInput,
  MonitorResult,
  MonitorStatus,
  Telemetry,
  TelemetryAlert,
} from "../types/models";

export const TELEMETRY_INTERVAL_SECONDS = 2;

export function createTelemetryAlerts(
  cycle: number,
  telemetry: Telemetry,
): TelemetryAlert[] {
  const alerts: TelemetryAlert[] = [];
  const metrics: [AlertMetric, number, number][] = [
    ["heartRate", telemetry.heartRate, 85],
    ["harnessTension", telemetry.harnessTension, 400],
  ];

  for (const [metric, value, threshold] of metrics) {
    if (value > threshold) alerts.push({ cycle, metric, value });
  }

  return alerts;
}

export function getMonitorStatus(
  flightReady: boolean,
  cycle: number,
  cycleBudget: number,
): MonitorStatus | undefined {
  if (flightReady) return "flight-ready";
  if (cycle === cycleBudget) return "budget-exhausted";
  return undefined;
}

export const reindeerTelemetryArrayWorkflow: TWorkflow = async function* (
  ctx: WorkflowContext,
  input: MonitorInput,
) {
  const telemetry = (yield ctx.callActivity<Telemetry>("read-telemetry", {
    reindeer: input.reindeer,
    cycle: input.cycle,
  })) as Telemetry;
  const alerts = [
    ...input.alerts,
    ...createTelemetryAlerts(input.cycle, telemetry),
  ];
  const status = getMonitorStatus(
    telemetry.flightReady,
    input.cycle,
    input.cycleBudget,
  );

  if (status) {
    const result: MonitorResult = {
      cyclesRun: input.cycle,
      alertCount: alerts.length,
      alerts,
      status,
    };
    return result;
  }

  yield ctx.createTimer(TELEMETRY_INTERVAL_SECONDS);
  ctx.continueAsNew(
    {
      ...input,
      cycle: input.cycle + 1,
      alerts,
    },
    false,
  );
};
