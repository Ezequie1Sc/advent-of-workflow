import { classifyScore } from "../../src/workflows/nice-list-terminal";

describe("Nice List score bands", () => {
  test.each([
    [39, "naughty"],
    [40, "grey"],
    [60, "grey"],
    [61, "nice"],
  ] as const)("classifies score %i as %s", (score, band) => {
    expect(classifyScore(score)).toBe(band);
  });
});
