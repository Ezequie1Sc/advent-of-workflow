import { parseAttemptCount } from "../../src/activities/test-tube";

describe("test-tube state count parsing", () => {
  test.each([undefined, null, ""])(
    "starts a missing count at zero",
    (value) => {
      expect(parseAttemptCount(value)).toBe(0);
    },
  );

  test.each([0, 2, "3"])("accepts persisted non-negative integers", (value) => {
    expect(parseAttemptCount(value)).toBe(Number(value));
  });

  test.each([-1, 1.5, "invalid", {}])(
    "rejects invalid persisted counts",
    (value) => {
      expect(() => parseAttemptCount(value)).toThrow(
        "Stored tube attempt count is not a non-negative integer",
      );
    },
  );
});
