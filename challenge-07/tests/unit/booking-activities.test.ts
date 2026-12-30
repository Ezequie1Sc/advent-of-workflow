import { WorkflowActivityContext } from "@dapr/dapr";
import {
  PilotUnavailableError,
  assignPilot,
  reserveSleighBay,
  reserveStock,
  reserveWrappingLine,
} from "../../src/activities/booking-activities";

const context = {} as WorkflowActivityContext;

describe("sleigh booking activities", () => {
  test("reserves the first three booking resources", () => {
    expect(
      reserveStock(context, {
        bookingId: "BK-12",
        toy: "TRAIN",
        quantity: 40,
      }),
    ).toBe("40 TRAIN reserved for BK-12");
    expect(
      reserveWrappingLine(context, {
        bookingId: "BK-12",
        wrappingLine: "WL-2",
      }),
    ).toBe("WL-2 reserved for BK-12");
    expect(
      reserveSleighBay(context, {
        bookingId: "BK-12",
        sleighBay: "BAY-4",
      }),
    ).toBe("BAY-4 reserved for BK-12");
  });

  test("fails pilot assignment with the dedicated error when unavailable", () => {
    expect(() =>
      assignPilot(context, {
        bookingId: "BK-12",
        pilot: "Rudolph",
        pilotAvailable: false,
      }),
    ).toThrow(PilotUnavailableError);
  });
});
