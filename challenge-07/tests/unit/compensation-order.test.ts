import { getCompensationOrder } from "../../src/workflows/sleigh-bay-rollback";

describe("sleigh reservation compensation order", () => {
  test("releases only completed reservations in reverse order", () => {
    expect(
      getCompensationOrder([
        "reserve-stock",
        "reserve-wrapping-line",
        "reserve-sleigh-bay",
      ]),
    ).toEqual(["release-sleigh-bay", "release-wrapping-line", "release-stock"]);
  });

  test("does not compensate a step that did not complete", () => {
    expect(getCompensationOrder(["reserve-stock"])).toEqual(["release-stock"]);
  });
});
