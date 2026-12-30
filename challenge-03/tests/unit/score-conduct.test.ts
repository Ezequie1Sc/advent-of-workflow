import { WorkflowActivityContext } from "@dapr/dapr";
import { scoreConduct } from "../../src/activities/score-conduct";
import { ConductInput } from "../../src/types/models";

const context = {} as WorkflowActivityContext;

describe("score-conduct activity", () => {
  test("sums the deed points from the input", () => {
    const input: ConductInput = {
      childId: "C-104",
      child: "Bo",
      deeds: [
        { deed: "shared sledge", points: 20 },
        { deed: "fed reindeer", points: 15 },
        { deed: "snowball at elf", points: -10 },
        { deed: "tidied workshop", points: 25 },
      ],
    };

    expect(scoreConduct(context, input)).toBe(50);
  });

  test("returns zero for no deeds", () => {
    expect(
      scoreConduct(context, { childId: "C-0", child: "No deeds", deeds: [] }),
    ).toBe(0);
  });
});
