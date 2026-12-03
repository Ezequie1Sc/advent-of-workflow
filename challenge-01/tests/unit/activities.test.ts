import { extractWishes } from "../../src/activities/extract-wishes";
import { checkNiceList } from "../../src/activities/check-nice-list";
import { assignGift } from "../../src/activities/assign-gift";
import { WorkflowActivityContext } from "@dapr/dapr";

const context = {} as WorkflowActivityContext;

describe("Challenge 01 activities", () => {
  test("extracts wishes case-insensitively in catalogue order", async () => {
    const result = await extractWishes(context, {
      letterId: "L-0042",
      child: "Ada",
      text: "puppy, BICYCLE and CHEMISTRY SET",
    });
    expect(result.wishes).toEqual(["BIK", "CHM", "PUP"]);
  });

  test("propagates wishes and adds Ada's score", async () => {
    const wishes = await extractWishes(context, {
      letterId: "L-0042",
      child: "Ada",
      text: "Dear Santa, Bicycle, Chemistry Set, puppy",
    });
    expect(await checkNiceList(context, wishes)).toMatchObject({
      wishes: ["BIK", "CHM", "PUP"],
      niceScore: 92,
    });
  });

  test("assigns gift and preserves leading zeros", async () => {
    const wishes = await extractWishes(context, {
      letterId: "L-0042",
      child: "Ada",
      text: "Bicycle, Chemistry Set and Puppy",
    });
    const score = await checkNiceList(context, wishes);
    expect(await assignGift(context, score)).toMatchObject({
      giftCode: "GIFT-BIK-0042",
      niceScore: 92,
    });
  });

  test("assigns coal below 70", async () => {
    const wishes = await extractWishes(context, {
      letterId: "L-0007",
      child: "Cy",
      text: "Kite",
    });
    const score = await checkNiceList(context, wishes);
    expect((await assignGift(context, score)).giftCode).toBe("COAL-0007");
  });

  test("returns official Ada output", async () => {
    const wishes = await extractWishes(context, {
      letterId: "L-0042",
      child: "Ada",
      text: "Dear Santa, I would like a Bicycle, a Chemistry Set and a puppy. Love, Ada",
    });
    const score = await checkNiceList(context, wishes);
    expect(await assignGift(context, score)).toEqual({
      letterId: "L-0042",
      child: "Ada",
      wishes: ["BIK", "CHM", "PUP"],
      niceScore: 92,
      giftCode: "GIFT-BIK-0042",
    });
  });
});
