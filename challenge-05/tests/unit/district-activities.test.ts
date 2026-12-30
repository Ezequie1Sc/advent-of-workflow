import { WorkflowActivityContext } from "@dapr/dapr";
import {
  allocateCapacity,
  loadRoster,
  sealManifest,
} from "../../src/activities/district-activities";

const context = {} as WorkflowActivityContext;

describe("district delivery activities", () => {
  test("load-roster returns the household count from its input", () => {
    expect(
      loadRoster(context, { district: "north-ridge", households: 120 }),
    ).toBe(120);
  });

  test.each([
    [120, 3],
    [75, 2],
    [210, 5],
    [100, 2],
    [0, 0],
  ])(
    "allocate-capacity rounds %i households up to %i sleigh loads",
    (households, sleighLoads) => {
      expect(allocateCapacity(context, households)).toBe(sleighLoads);
    },
  );

  test("seal-manifest formats the district manifest ID", () => {
    expect(sealManifest(context, "north-ridge")).toBe("MAN-north-ridge");
  });
});
