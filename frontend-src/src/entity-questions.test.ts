import { describe, expect, it } from "vitest";
import {
  hasEntityQuestions,
  imagesLeftOut,
  offeredEntities,
  questionsWithout,
} from "./entity-questions";
import type { EntityQuestions } from "./types";

const NONE: EntityQuestions = {
  entities: [],
  slots: [],
  templates: [],
  offers: [],
};

const QUESTIONS: EntityQuestions = {
  entities: [
    { id: "sensor.a", exists: false, usedBy: ["photo", "text"], fits: [0, 1] },
    { id: "sensor.b", exists: false, usedBy: ["photo"], fits: [] },
  ],
  slots: [],
  templates: [
    { template: "{{ a }}", usedBy: ["photo"], entities: [], unclear: true },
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
  });

  it("offer what fits every use, or everything", () => {
    expect(offeredEntities(QUESTIONS, [0, 1])).toEqual(["sensor.y"]);
    expect(offeredEntities(QUESTIONS, [0])).toEqual(["sensor.x", "sensor.y"]);
    expect(offeredEntities(QUESTIONS, [])).toBeUndefined();
  });

  it("leave out what only an image that is not imported uses", () => {
    const address = {
      id: "1",
      address: "https://photos.example/a.png",
      servers: [],
      serverUnknown: false,
      template: false,
      images: ["photo"],
      widgets: ["card"],
    };
    const report = {
      missingWidgets: [],
      missingFonts: [],
      webAddresses: [address, { ...address, id: "2", images: ["other"] }],
      gridLost: false,
    };
    const gone = imagesLeftOut(report, new Set(["1"]));

    expect([...gone]).toEqual(["photo"]);
    const left = questionsWithout(QUESTIONS, gone);
    expect(left.entities).toEqual([
      { id: "sensor.a", exists: false, usedBy: ["text"], fits: [0, 1] },
    ]);
    expect(left.templates).toEqual([]);
    expect(questionsWithout(QUESTIONS, new Set())).toEqual(QUESTIONS);
  });
});
