import {
  createTelemetryAlerts,
  getMonitorStatus,
} from "../../src/workflows/reindeer-telemetry-array";

describe("reindeer telemetry alert and stop rules", () => {
  test("raises an alert only when a reading is above its threshold", () => {
    expect(
      createTelemetryAlerts(2, {
        heartRate: 85,
        harnessTension: 401,
        flightReady: false,
      }),
    ).toEqual([{ cycle: 2, metric: "harnessTension", value: 401 }]);
  });

  test("records both over-threshold readings in metric order", () => {
    expect(
      createTelemetryAlerts(3, {
        heartRate: 91,
        harnessTension: 455,
        flightReady: false,
      }),
    ).toEqual([
      { cycle: 3, metric: "heartRate", value: 91 },
      { cycle: 3, metric: "harnessTension", value: 455 },
    ]);
  });

  test("prefers flight-ready when the budget is also exhausted", () => {
    expect(getMonitorStatus(true, 6, 6)).toBe("flight-ready");
    expect(getMonitorStatus(false, 6, 6)).toBe("budget-exhausted");
    expect(getMonitorStatus(false, 5, 6)).toBeUndefined();
  });
});
