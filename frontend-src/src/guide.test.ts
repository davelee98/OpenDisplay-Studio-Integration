import { describe, expect, it } from "vitest";
import { freshDashboard } from "./dashboards";
import {
  beginGuide,
  canChooseSources,
  canRedraw,
  guideButtons,
  hasStarter,
  isConfirming,
  isOffered,
  previousStep,
  stepNumber,
  withDevices,
  withDisplay,
  withoutDevice,
  withStarter,
  type Guide,
  type GuideAction,
} from "./guide";
import type {
  Dashboard,
  DashboardImport,
  Display,
  DisplayDevice,
  EntityQuestions,
  Starter,
} from "./types";

const deviceWith = (values: Partial<DisplayDevice> = {}): DisplayDevice => ({
  id: "hall",
  name: "Hall",
  manufacturer: null,
  model: null,
  width: 800,
  height: 480,
  palette: "bwr",
  colors: ["black", "white", "red"],
  ...values,
});
const HALL = deviceWith();
const KITCHEN = deviceWith({ id: "kitchen", width: 296, height: 128 });

const DRAFT = freshDashboard("en", "custom", "12");

const guideWith = (
  values: Partial<Guide> = {},
  devices: DisplayDevice[] = [HALL]
): Guide => ({ ...beginGuide(1, DRAFT, devices), ...values });

const starterFor = (
  id: string,
  { language, display }: Dashboard = guideWith().draft
): Starter => ({
  id,
  icon: "mdi:home",
  name: id,
  description: "",
  mode: "basic",
  picture: null,
  file: { dashboard: { language, display } },
});

const questionsWith = (
  values: Partial<EntityQuestions> = {}
): Guide["questions"] => ({
  report: {} as DashboardImport["report"],
  entities: {
    entities: [],
    slots: [],
    templates: [],
    offers: [],
    unclearWidgets: [],
    tooMany: false,
    ...values,
  },
});
const WITH_SLOT = questionsWith({ slots: [{} as never] });
const WITH_WORDS_ONLY = questionsWith({ unclearWidgets: ["old"] });

const withoutLink: Display = guideWith({}, []).draft.display;
const unlinked = (values: Partial<Guide> = {}): Guide =>
  withDisplay(guideWith(values), withoutLink);

/** The buttons in their order; the main one is marked, and those of no use now. */
const buttonsOf = (guide: Guide): string[] =>
  guideButtons(guide).map(
    ({ action, isMain, isDisabled }) =>
      `${action}${isMain ? "!" : ""}${isDisabled ? " (off)" : ""}`
  );

const PICTURE = { imageUrl: "data:,", sourcePrompts: [] };
const RESULT: Guide["result"] = { type: "success", text: "Sent" };

describe("the start of the guide", () => {
  it("has the first display chosen, and the language and clock of the user", () => {
    const { step, draft } = guideWith({}, [HALL, KITCHEN]);

    expect(step).toBe("display");
    expect(draft.display).toMatchObject({ deviceId: "hall", width: 800 });
    expect(draft).toMatchObject({ language: "en", timeFormat: "12" });
  });

  it("has a size to go on with when there is no display", () => {
    const guide = guideWith({}, []);

    expect(guide.draft.display.deviceId).toBeNull();
    expect(buttonsOf(guide)).toEqual(["without-display!"]);
  });

  it("takes over a display that was chosen elsewhere", () => {
    const display = { ...withoutLink, width: 333 };

    expect(beginGuide(2, DRAFT, [HALL], display).draft.display).toBe(display);
  });
});

describe("the steps", () => {
  it("are three for the user, with the sources in the second", () => {
    const steps = ["display", "starter", "sources", "send"] as const;

    expect(steps.map((step) => stepNumber(guideWith({ step })))).toEqual([
      1, 2, 2, 3,
    ]);
  });

  it("lead back the way they came", () => {
    const back = (values: Partial<Guide>) => previousStep(guideWith(values));

    expect(back({ step: "starter" })).toBe("display");
    expect(back({ step: "sources" })).toBe("starter");
    expect(back({ step: "send", questions: WITH_SLOT })).toBe("sources");
    expect(back({ step: "send", questions: questionsWith() })).toBe("starter");
  });

  it("wait for a starter that is made for the display", () => {
    const starter = starterFor("morning");
    const ready = guideWith({ step: "starter", starter });
    const turned = withDisplay(ready, {
      ...ready.draft.display,
      width: 480,
      height: 800,
    });

    expect(hasStarter(ready)).toBe(true);
    expect(buttonsOf(ready)).toEqual(["back", "empty", "next!"]);
    expect(hasStarter(turned)).toBe(false);
    expect(buttonsOf(turned)).toEqual(["back", "empty", "next! (off)"]);
  });

  it("offer only an empty dashboard and the way back when no starter fits", () => {
    const guide = guideWith({ step: "starter" });

    expect(buttonsOf(guide)).toEqual(["back", "empty", "next! (off)"]);
  });
});

describe("what can be skipped", () => {
  it("is the display, also when there is one", () => {
    const guide = guideWith();
    const skipped = withoutDevice(guide);

    expect(buttonsOf(guide)).toEqual(["without-display", "next!"]);
    expect(skipped.draft.display.deviceId).toBeNull();
    expect(skipped.draft.display.profileId).not.toBe("custom");
  });

  it("keeps the size the user picked instead of a display", () => {
    const guide = withDisplay(guideWith(), { ...withoutLink, width: 333 });

    expect(withoutDevice(guide)).toBe(guide);
  });

  it("is not a size that cannot be", () => {
    const guide = withDisplay(guideWith(), { ...withoutLink, width: 0 });

    expect(buttonsOf(guide)).toEqual(["without-display! (off)"]);
  });

  it("are the sources, when there is one to choose", () => {
    const sources = { step: "sources" } as const;

    expect(buttonsOf(guideWith({ ...sources, questions: WITH_SLOT }))).toEqual([
      "back",
      "skip-sources",
      "next!",
    ]);
    expect(
      buttonsOf(guideWith({ ...sources, questions: WITH_WORDS_ONLY }))
    ).toEqual(["back", "next!"]);
  });

  it("is the sending", () => {
    const guide = guideWith({ step: "send", picture: PICTURE });

    expect(buttonsOf(guide)).toEqual(["back", "keep", "send!"]);
  });
});

describe("the last step", () => {
  const send = { step: "send", picture: PICTURE } as const;

  it("only keeps the dashboard without a display", () => {
    expect(buttonsOf(unlinked(send))).toEqual(["back", "keep!"]);
  });

  it("sends nothing that could not be drawn, and draws it again", () => {
    const failed = guideWith({ step: "send", error: "No fonts" });

    expect(buttonsOf(failed)).toEqual(["back", "keep", "send! (off)"]);
    expect(canRedraw(failed)).toBe(true);
    expect(canRedraw({ ...failed, work: "drawing" })).toBe(false);
    expect(canRedraw(guideWith(send))).toBe(false);
  });

  it.each(["storing", "sending"] as const)(
    "changes nothing while %s",
    (work) => {
      const guide = guideWith({ ...send, work, questions: WITH_SLOT });

      expect(isConfirming(guide)).toBe(true);
      expect(buttonsOf(guide)).toEqual([
        "back (off)",
        "keep (off)",
        "send! (off)",
      ]);
      expect(canChooseSources(guide)).toBe(false);
    }
  );

  it("has no way back once the dashboard is stored", () => {
    const stored = guideWith({ ...send, stored: DRAFT, questions: WITH_SLOT });

    expect(buttonsOf(stored)).toEqual(["open", "try-again!"]);
    expect(buttonsOf({ ...stored, result: RESULT })).toEqual(["open", "done!"]);
    expect(canChooseSources(stored)).toBe(false);
  });

  it("does not ask for another send first when nobody knows of this one", () => {
    const unsure = guideWith({
      ...send,
      stored: DRAFT,
      result: { type: "warning", text: "No answer came" },
      isSendUnsure: true,
    });

    expect(buttonsOf(unsure)).toEqual(["try-again", "open", "done!"]);
  });

  it("offers another try when the display is not kept up to date", () => {
    const notKept = guideWith({
      ...send,
      stored: DRAFT,
      result: RESULT,
      keepError: "No answer came",
    });

    expect(buttonsOf(notKept)).toEqual(["try-again", "open", "done!"]);
    expect(buttonsOf({ ...notKept, work: "storing" })[0]).toBe(
      "try-again (off)"
    );
  });

  it("leads to the sources if there is one to choose", () => {
    const sources = (questions: Guide["questions"]) =>
      canChooseSources(guideWith({ ...send, questions }));

    expect(sources(WITH_SLOT)).toBe(true);
    expect(sources(WITH_WORDS_ONLY)).toBe(false);
  });
});

describe("a press on a button", () => {
  it("counts only while the button can be pressed", () => {
    const ready = guideWith({ step: "send", picture: PICTURE });
    const stored = { ...ready, stored: DRAFT };
    const offers = (guide: Guide, actions: GuideAction[]) =>
      actions.filter((action) => isOffered(guide, action));

    expect(offers(ready, ["send", "keep", "try-again"])).toEqual([
      "send",
      "keep",
    ]);
    expect(offers({ ...ready, work: "storing" }, ["send", "keep"])).toEqual([]);
    expect(offers(stored, ["send", "keep", "back", "try-again"])).toEqual([
      "try-again",
    ]);
    expect(offers(ready, ["look-again", "redraw"])).toEqual([]);
    expect(offers(guideWith(), ["look-again"])).toEqual(["look-again"]);
  });
});

describe("the choices", () => {
  const chosen = { entities: { "sensor.a": "sensor.b" }, slots: {} };
  const guide = {
    ...withStarter(guideWith(), starterFor("morning")),
    choices: chosen,
  };

  it("stay for the same starter, also on another display", () => {
    const turned = starterFor("morning", withoutDevice(guide).draft);

    expect(withStarter(guide, turned)).toMatchObject({
      starter: turned,
      choices: chosen,
    });
  });

  it("stay while the starters of another display are asked for", () => {
    const waiting = withStarter(guide, undefined);

    expect(withStarter(waiting, starterFor("morning")).choices).toBe(chosen);
  });

  it("go with another starter", () => {
    expect(withStarter(guide, starterFor("evening")).choices).toEqual({
      entities: {},
      slots: {},
    });
  });
});

describe("the displays after another look", () => {
  it("change nothing while the chosen one is as it was", () => {
    const guide = guideWith({ step: "send" });

    expect(withDevices(guide, [KITCHEN, HALL], true)).toBe(guide);
  });

  it("bring the first one that is found, and its step", () => {
    const guide = guideWith({ step: "starter" }, []);
    const found = withDevices(guide, [KITCHEN], false);

    expect(found.step).toBe("display");
    expect(found.draft.display.deviceId).toBe("kitchen");
    expect(found.displayRound).toBe(guide.displayRound + 1);
  });

  it("leave the size that was picked although there were displays", () => {
    const guide = unlinked({ step: "starter" });

    expect(withDevices(guide, [HALL, KITCHEN], true)).toBe(guide);
  });

  it("replace a display that is gone, or go on with a size", () => {
    const guide = guideWith({ step: "send" });
    const other = withDevices(guide, [KITCHEN], true);
    const none = withDevices(guide, [], true);

    expect([other.step, other.draft.display.deviceId]).toEqual([
      "display",
      "kitchen",
    ]);
    expect([none.step, none.draft.display.deviceId]).toEqual(["display", null]);
  });

  it("bring the new size and colors of the chosen one", () => {
    const guide = guideWith({ step: "send" });
    const changed = deviceWith({ width: 400, height: 300, palette: "bw" });
    const next = withDevices(guide, [KITCHEN, changed], true);

    expect(next.step).toBe("display");
    expect(next.draft.display).toMatchObject({
      deviceId: "hall",
      width: 400,
      height: 300,
      palette: "bw",
    });
  });

  it("do not take a turned display for a changed one", () => {
    const { display } = guideWith().draft;
    const turned = {
      ...display,
      width: 480,
      height: 800,
      rotation: 90,
    } as const;
    const guide = withDisplay(guideWith({ step: "starter" }), turned);

    expect(withDevices(guide, [HALL], true)).toBe(guide);
  });
});
