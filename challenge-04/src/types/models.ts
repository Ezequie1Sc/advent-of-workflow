export interface TelemetryInput {
  reindeer: string;
  cycle: number;
}

export interface Telemetry {
  heartRate: number;
  harnessTension: number;
  flightReady: boolean;
}

export type AlertMetric = "heartRate" | "harnessTension";

export interface TelemetryAlert {
  cycle: number;
  metric: AlertMetric;
  value: number;
}

export interface MonitorInput {
  reindeer: string;
  cycle: number;
  cycleBudget: number;
  alerts: TelemetryAlert[];
}

export type MonitorStatus = "flight-ready" | "budget-exhausted";

export interface MonitorResult {
  cyclesRun: number;
  alertCount: number;
  alerts: TelemetryAlert[];
  status: MonitorStatus;
}
