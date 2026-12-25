import { describe, expect, it } from "vitest";
import {
  hasEntityChoices,
  hasEntityQuestions,
  offeredEntities,
  questionsWithout,
  userNames,
  withEntityChosen,
  withSlotChosen,
} from "./entity-questions";
import type { EntityQuestions } from "./types";

const NONE: EntityQuestions = {
  entities: [],
  slots: [],
  templates: [],
  offers: [],
  unclearWidgets: [],
  tooMany: false,
};

const PHOTO = { name: "Label", leftOutWith: ["1", "2"] };
const OTHER_PHOTO = { name: "Label", leftOutWith: ["3"] };
const TEXT = { name: "Label", leftOutWith: [] };

const QUESTIONS: EntityQuestions = {
  ...NONE,
  entities: [
    {
      id: "sensor.a",
      exists: false,
      usedBy: [PHOTO, OTHER_PHOTO, TEXT],
      fits: [0, 1],
      unknownFilter: false,
    },
    {
      id: "sensor.b",
      exists: false,
      usedBy: [PHOTO],
      fits: [],
      unknownFilter: false,
    },
  ],
  templates: [
    { template: "{{ a }}", usedBy: [PHOTO], entities: [], unclear: true },
  ],
  offers: [
    ["sensor.x", "sensor.y"],
    ["sensor.y", "sensor.z"],
  ],
};

describe("the questions about the entities of a file", () => {
  it("are asked when there is one of any kind", () => {
    expect(hasEntityQuestions(NONE)).toBe(false);
    expect(hasEntityQuestions(QUESTIONS)).toBe(true);
    expect(
      hasEntityQuestions({ ...NONE, templates: QUESTIONS.templates })
    ).toBe(true);
    expect(hasEntityQuestions({ ...NONE, unclearWidgets: ["a"] })).toBe(true);
    expect(hasEntityQuestions({ ...NONE, tooMany: true })).toBe(true);
  });

  it("are not all choices", () => {
    expect(hasEntityChoices(QUESTIONS)).toBe(true);
    expect(hasEntityChoices({ ...QUESTIONS, entities: [] })).toBe(false);
  });

  it("name each element once", () => {
    const names = [PHOTO, TEXT, { ...TEXT, name: "Hall" }];
    expect(userNames(names)).toEqual(["Label", "Hall"]);
  });

  it("offer what fits every use, or everything", () => {
    expect(offeredEntities(QUESTIONS, [0, 1])).toEqual(["sensor.y"]);
    expect(offeredEntities(QUESTIONS, [0])).toEqual(["sensor.x", "sensor.y"]);
    expect(offeredEntities(QUESTIONS, [])).toBeUndefined();
  });

  it("leave out what only an image that is not imported uses", () => {
    // The other elements have the same name, but not the same address.
    const { entities, templates } = questionsWithout(QUESTIONS, new Set(["2"]));

    expect(entities).toEqual([
      { ...QUESTIONS.entities[0], usedBy: [OTHER_PHOTO, TEXT] },
    ]);
    expect(templates).toEqual([]);
    expect(questionsWithout(QUESTIONS, new Set())).toEqual(QUESTIONS);
  });
});

describe("the choices for a file", () => {
  const choices = { entities: { "sensor.a": "sensor.x" }, slots: {} };

  it("leave out an entity that stays the one of the file", () => {
    const kept = { entities: {}, slots: {} };

    for (const chosen of [undefined, "sensor.a"]) {
      expect(withEntityChosen(choices, { id: "sensor.a", chosen })).toEqual(
        kept
      );
    }
    expect(choices.entities).toEqual({ "sensor.a": "sensor.x" });
  });

  it("have the entities of each slot, and nothing for an empty one", () => {
    const filled = withSlotChosen(choices, { id: "1", chosen: ["sensor.b"] });

    expect(filled.slots).toEqual({ 1: ["sensor.b"] });
    expect(withSlotChosen(filled, { id: "1", chosen: [] })).toEqual(choices);
  });
});
