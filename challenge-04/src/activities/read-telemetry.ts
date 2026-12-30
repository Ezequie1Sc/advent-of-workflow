import { WorkflowActivityContext } from "@dapr/dapr";
import { Telemetry, TelemetryInput } from "../types/models";

const cometTelemetry: readonly Telemetry[] = [
  { heartRate: 62, harnessTension: 310, flightReady: false },
  { heartRate: 91, harnessTension: 320, flightReady: false },
  { heartRate: 70, harnessTension: 455, flightReady: false },
  { heartRate: 66, harnessTension: 300, flightReady: true },
];

export function readTelemetry(
  _context: WorkflowActivityContext,
  input: TelemetryInput,
): Telemetry {
  if (input.reindeer !== "Comet") {
    throw new Error(`No telemetry is available for ${input.reindeer}`);
  }

  const reading = cometTelemetry[input.cycle - 1];
  if (!reading) {
    throw new Error(
      `No telemetry is available for ${input.reindeer} in cycle ${input.cycle}`,
    );
  }

  return reading;
}
