import {
  isShipmentConfirmedEvent,
  isShipmentInput,
  paintAttemptKey,
  parseAttemptCount,
  runQualityCheck,
} from "../../src/models";

describe("shipment models", () => {
  test("accepts the official shipment input", () => {
    expect(
      isShipmentInput({
        shipmentId: "SH-21",
        toys: ["TRAIN", "DOLL", "KITE"],
        colour: "red",
      }),
    ).toBe(true);
  });

  test("rejects unsupported toys and empty colour", () => {
    expect(
      isShipmentInput({
        shipmentId: "SH-21",
        toys: ["ROBOT"],
        colour: "red",
      }),
    ).toBe(false);
    expect(
      isShipmentInput({
        shipmentId: "SH-21",
        toys: ["KITE"],
        colour: " ",
      }),
    ).toBe(false);
  });

  test("validates carrier event payload", () => {
    expect(isShipmentConfirmedEvent({ carrier: "polar-express" })).toBe(true);
    expect(isShipmentConfirmedEvent({ carrier: "" })).toBe(false);
  });

  test("builds stable URL-safe state keys unique by instance and toy", () => {
    const key = paintAttemptKey("shipment:SH-21:0001", "KITE");

    expect(key).toBe("paint-attempt:c2hpcG1lbnQ6U0gtMjE6MDAwMQ:KITE");
    expect(key).not.toContain("%");
    expect(paintAttemptKey("other-instance", "KITE")).not.toBe(key);
    expect(paintAttemptKey("shipment:SH-21:0001", "TRAIN")).not.toBe(key);
  });

  test("parses valid counters and rejects invalid stored state", () => {
    expect(parseAttemptCount(2)).toBe(2);
    expect(parseAttemptCount("3")).toBe(3);
    expect(parseAttemptCount(undefined)).toBe(0);
    expect(() => parseAttemptCount(-1)).toThrow(
      "Stored paint attempt count is not a non-negative integer",
    );
  });

  test("quality check passes only when all toys have the requested colour", () => {
    expect(
      runQualityCheck(
        [
          {
            toy: "TRAIN",
            colour: "red",
            paintedBy: "southern-workshop",
            attempts: 1,
          },
          {
            toy: "KITE",
            colour: "red",
            paintedBy: "southern-workshop",
            attempts: 2,
          },
        ],
        "red",
      ),
    ).toEqual({ passed: true, checkedBy: "southern-workshop" });

    expect(
      runQualityCheck(
        [
          {
            toy: "KITE",
            colour: "blue",
            paintedBy: "southern-workshop",
            attempts: 1,
          },
        ],
        "red",
      ).passed,
    ).toBe(false);
  });
});
