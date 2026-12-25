import { beforeEach, describe, expect, it } from "vitest";
import { DashboardPictures } from "./dashboard-pictures";
import { dashboardWith } from "./test-support";
import type { Dashboard, DashboardPicture } from "./types";

const named = (id: string, changes: Partial<Dashboard> = {}): Dashboard => ({
  ...dashboardWith(),
  id,
  name: id,
  createdAt: "sunday",
  updatedAt: "monday",
  ...changes,
});

const NOTHING: DashboardPicture = {
  picture: null,
  display: null,
  isCurrent: false,
};
const DISPLAY = dashboardWith().display;
const current = (picture: string, display = DISPLAY): DashboardPicture => ({
  picture,
  display,
  isCurrent: true,
});
const older = (picture: string): DashboardPicture => ({
  ...current(picture),
  isCurrent: false,
});

/** A request that the backend has not answered yet, such as `draw kitchen`. */
interface Question {
  text: string;
  answer: (answer: DashboardPicture) => void;
  fail: () => void;
}

let questions: Question[];
let changes: number;
let pictures: DashboardPictures;

const asked = (): string[] => questions.map(({ text }) => text);

/** Lets everything that waits for an answer go on. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

const take = (text: string): Question => {
  const index = questions.findIndex((question) => question.text === text);
  if (index < 0) throw new Error(`${text} is not among ${asked().join()}`);
  return questions.splice(index, 1)[0];
};

const answer = async (text: string, found: DashboardPicture): Promise<void> => {
  take(text).answer(found);
  await settle();
};

const fail = async (text: string): Promise<void> => {
  take(text).fail();
  await settle();
};

beforeEach(() => {
  questions = [];
  changes = 0;
  pictures = new DashboardPictures(
    (dashboardId, draw) =>
      new Promise((resolve, reject) => {
        questions.push({
          text: `${draw ? "draw" : "find"} ${dashboardId}`,
          answer: resolve,
          fail: () => reject(new Error("no such font")),
        });
      }),
    () => {
      changes += 1;
    }
  );
  pictures.update([named("a"), named("b"), named("c"), named("d")]);
});

describe("the pictures of the list", () => {
  it("are asked for only when their card is seen", async () => {
    expect(asked()).toEqual([]);

    pictures.see(["a", "b"]);
    expect(asked()).toEqual(["find a", "find b"]);

    pictures.see(["a", "b", "c"]);
    expect(asked()).toEqual(["find a", "find b", "find c"]);
  });

  it("are drawn one at a time in the order of the cards, once all are looked up", async () => {
    pictures.see(["b", "a", "c"]);
    await answer("find a", NOTHING);
    await answer("find c", NOTHING);
    expect(asked()).toEqual(["find b"]);
    await answer("find b", NOTHING);

    expect(asked()).toEqual(["draw b"]);
    await answer("draw b", current("B"));
    expect(asked()).toEqual(["draw a"]);
    await answer("draw a", current("A"));
    expect(asked()).toEqual(["draw c"]);
    await answer("draw c", current("C"));

    expect(asked()).toEqual([]);
    expect([...pictures.shown]).toEqual([
      ["b", "B"],
      ["a", "A"],
      ["c", "C"],
    ]);
    expect(changes).toBe(3);
  });

  it("are not drawn again when they are current", async () => {
    pictures.see(["a"]);
    await answer("find a", current("A"));

    expect(asked()).toEqual([]);
    expect(pictures.shown.get("a")).toBe("A");
  });

  it("show an older one until the new one is there", async () => {
    pictures.see(["a"]);
    await answer("find a", older("old"));
    expect(pictures.shown.get("a")).toBe("old");
    await answer("draw a", current("new"));

    expect(pictures.shown.get("a")).toBe("new");
  });

  it("skip a card that is out of view before its turn, until it is back", async () => {
    pictures.see(["a", "b", "c"]);
    for (const id of ["a", "b", "c"]) await answer(`find ${id}`, NOTHING);
    pictures.see(["c"]);
    await answer("draw a", current("A"));

    expect(asked()).toEqual(["draw c"]);
    await answer("draw c", current("C"));
    expect(asked()).toEqual([]);

    pictures.see(["a", "b", "c"]);
    expect(asked()).toEqual(["draw b"]);
  });

  it("go on with the next card after a failure, and try again at the next visit", async () => {
    pictures.see(["a", "b", "c"]);
    await answer("find a", older("old"));
    await fail("find b");
    await answer("find c", NOTHING);
    await fail("draw a");

    expect(asked()).toEqual(["draw c"]);
    await answer("draw c", current("C"));
    expect(asked()).toEqual([]);
    expect([...pictures.shown.keys()]).toEqual(["a", "c"]);

    pictures.leave();
    pictures.see(["a", "b"]);
    expect(asked()).toEqual(["find a", "find b"]);
  });
});

describe("a change of a dashboard", () => {
  it("asks for its picture again and drops the answer for the old version", async () => {
    pictures.see(["a"]);
    await answer("find a", NOTHING);
    pictures.update([named("a", { updatedAt: "tuesday" })]);
    expect(asked()).toEqual(["draw a", "find a"]);
    await answer("find a", older("tuesday, earlier"));
    // Still one at a time.
    expect(asked()).toEqual(["draw a"]);
    await answer("draw a", current("monday"));

    expect(pictures.shown.get("a")).toBe("tuesday, earlier");
    await answer("draw a", current("tuesday"));
    expect(pictures.shown.get("a")).toBe("tuesday");
  });

  it("keeps the older picture, but not on a display of another shape", async () => {
    pictures.see(["a", "b", "c"]);
    for (const id of ["a", "b", "c"]) await answer(`find ${id}`, current(id));
    const { display } = named("a");
    pictures.update([
      named("a", { updatedAt: "tuesday" }),
      named("b", {
        updatedAt: "tuesday",
        display: { ...display, width: display.width + 1 },
      }),
      named("c", {
        updatedAt: "tuesday",
        display: { ...display, rotation: 180 },
      }),
    ]);

    expect([...pictures.shown.keys()]).toEqual(["a"]);
    await answer("find a", NOTHING);
    expect(pictures.shown.get("a")).toBe("a");
  });

  it("is not shown on the old display when another panel turned it", async () => {
    const { width, height } = DISPLAY;
    const turned = { ...DISPLAY, width: height, height: width };
    const upsideDown = { ...DISPLAY, rotation: 180 as const };
    pictures.see(["a", "b", "c"]);
    await answer("find a", current("turned", turned));
    await answer("find b", current("upside down", upsideDown));
    await answer("find c", older("old"));
    await answer("draw c", current("turned", turned));

    expect(asked()).toEqual([]);
    expect([...pictures.shown]).toEqual([["c", "old"]]);
  });

  it("asks nothing when only the list is another one", async () => {
    pictures.see(["a"]);
    await answer("find a", current("A"));
    const { shown } = pictures;
    pictures.update([named("a"), named("z")]);

    expect(asked()).toEqual([]);
    expect(pictures.shown).toEqual(shown);
  });

  it("asks again when the widgets were loaded again, and voids the answers from before", async () => {
    pictures.askAgain();
    expect(asked()).toEqual([]);

    pictures.see(["a", "b"]);
    await answer("find a", current("A"));
    const before = take("find b");
    pictures.askAgain();
    expect(asked()).toEqual(["find a", "find b"]);
    before.answer(current("too early"));
    await settle();

    expect([...pictures.shown.values()]).toEqual(["A"]);
  });

  it("forgets a deleted one, also while it is drawn", async () => {
    pictures.see(["a", "b"]);
    await answer("find a", current("A"));
    await answer("find b", NOTHING);
    pictures.update([named("c")]);
    await answer("draw b", current("B"));

    expect(pictures.shown.size).toBe(0);
    pictures.update([named("a"), named("b")]);
    expect(pictures.shown.size).toBe(0);
  });
});

describe("leaving the list", () => {
  it("stops the queue and drops the answers that are on their way", async () => {
    pictures.see(["a", "b", "c"]);
    await answer("find a", NOTHING);
    await answer("find b", NOTHING);
    await answer("find c", NOTHING);
    pictures.leave();
    pictures.update([named("a"), named("b", { updatedAt: "tuesday" })]);
    await answer("draw a", current("A"));

    expect(asked()).toEqual([]);
    expect(pictures.shown.size).toBe(0);
  });

  it("keeps the pictures for the next visit, which looks them up again", async () => {
    pictures.see(["a"]);
    await answer("find a", current("A"));
    pictures.leave();
    expect(pictures.shown.get("a")).toBe("A");

    pictures.see(["a"]);
    expect(asked()).toEqual(["find a"]);
  });

  it("does not let the next visit draw before the last drawing ends", async () => {
    pictures.see(["a"]);
    await answer("find a", NOTHING);
    pictures.leave();
    pictures.see(["b"]);
    await answer("find b", NOTHING);
    expect(asked()).toEqual(["draw a"]);

    await answer("draw a", current("A"));
    expect(asked()).toEqual(["draw b"]);
    expect(pictures.shown.size).toBe(0);
  });
});
