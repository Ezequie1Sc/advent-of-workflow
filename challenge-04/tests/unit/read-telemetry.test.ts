import { WorkflowActivityContext } from "@dapr/dapr";
import { readTelemetry } from "../../src/activities/read-telemetry";

const context = {} as WorkflowActivityContext;

describe("read-telemetry activity", () => {
  test.each([
    [1, { heartRate: 62, harnessTension: 310, flightReady: false }],
    [2, { heartRate: 91, harnessTension: 320, flightReady: false }],
    [3, { heartRate: 70, harnessTension: 455, flightReady: false }],
    [4, { heartRate: 66, harnessTension: 300, flightReady: true }],
  ])("returns Comet's cycle %i reading", (cycle, reading) => {
    expect(readTelemetry(context, { reindeer: "Comet", cycle })).toEqual(
      reading,
    );
  });

  test("rejects telemetry rows that are not in the official table", () => {
    expect(() =>
      readTelemetry(context, { reindeer: "Comet", cycle: 5 }),
    ).toThrow("No telemetry is available for Comet in cycle 5");
    expect(() =>
      readTelemetry(context, { reindeer: "Dasher", cycle: 1 }),
    ).toThrow("No telemetry is available for Dasher");
  });
});
