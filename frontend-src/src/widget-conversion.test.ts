import { describe, expect, it } from "vitest";
import {
  containerItem,
  dashboardWith,
  primitiveDefinitions,
  primitiveItem,
  textItem,
  widgetItem,
} from "./test-support";
import type { StudioItem } from "./types";
import {
  conversionFailure,
  conversionQuestion,
  replaceWithGroup,
} from "./widget-conversion";

const groupOf = (children: StudioItem[]) =>
  containerItem("Living room", children, { grouped: true });

/** A curve as an Inklet draws it: each line begins where the one before it ends. */
const curveOf = (lines: number): StudioItem[] =>
  Array.from({ length: lines }, (_, at) =>
    primitiveItem("line", `c${at}`, {
      x_start: at,
      y_start: at % 5,
      x_end: at + 1,
      y_end: (at + 1) % 5,
    })
  );

/** Marks of a scale: lines beside each other that never meet. */
const marksOf = (lines: number): StudioItem[] =>
  Array.from({ length: lines }, (_, at) =>
    primitiveItem("line", `m${at}`, {
      x_start: 10,
      y_start: at * 4,
      x_end: 20,
      y_end: at * 4,
    })
  );

const linesAndTexts = (lines: number, texts: number): StudioItem[] => [
  ...Array.from({ length: lines }, (_, at) => primitiveItem("line", `l${at}`)),
  ...Array.from({ length: texts }, (_, at) => textItem(`t${at}`)),
];

describe("the question before an Inklet becomes elements", () => {
  it("names the Inklet and says how many elements it becomes", () => {
    const question = conversionQuestion(groupOf(linesAndTexts(2, 12)));

    expect(question.heading).toBe("Convert “Living room” to elements?");
    expect(question.body).toBe(
      "It becomes a group of 14 elements that you can edit one by one. " +
        "The values stay as they are now. You can undo this."
    );
  });

  it("speaks of one element", () => {
    const { body } = conversionQuestion(groupOf([textItem()]));

    expect(body).toBe(
      "It becomes a group with one element that you can edit. " +
        "The values stay as they are now. You can undo this."
    );
  });

  it("counts elements in containers too", () => {
    const inner = containerItem("inner", linesAndTexts(0, 2));
    const { body } = conversionQuestion(groupOf([textItem(), inner]));

    expect(body).toContain("a group of 3 elements");
  });

  it("warns of the many lines of a curve, and only of those", () => {
    const warning = "The curve becomes many short lines.";
    const bodyOf = (...parts: StudioItem[][]) =>
      conversionQuestion(groupOf(parts.flat())).body;

    expect(bodyOf(curveOf(45), linesAndTexts(0, 6))).toContain(warning);
    // Most of a chart can be something else, such as its scale and its bars.
    expect(bodyOf(marksOf(20), curveOf(13), linesAndTexts(0, 30))).toContain(
      warning
    );
    expect(bodyOf(curveOf(45))).not.toContain(warning);
    // The scale of a Thermometer, and a long list with a line between its rows.
    expect(bodyOf(marksOf(36), linesAndTexts(0, 17))).not.toContain(warning);
    expect(bodyOf(marksOf(10), linesAndTexts(0, 50))).not.toContain(warning);
  });

  it("does not promise that a picture from an address stays the same", () => {
    const image = primitiveItem("dlimg", "photo", { url: "/local/a.png" });
    const { body } = conversionQuestion(groupOf([textItem(), image]));

    expect(body).toContain(
      "The values stay as they are now. Only an image that is loaded from an address can still change."
    );
  });

  it("says that the group still appears and disappears with its template", () => {
    const sentence =
      "Its expression for “Visible” stays, so it can still appear and disappear.";
    const group = groupOf([textItem()]);
    const withTemplate = {
      ...group,
      expressions: { visible: "{{ is_state('binary_sensor.door', 'on') }}" },
    };

    expect(conversionQuestion(withTemplate).body).toContain(sentence);
    expect(conversionQuestion(group).body).not.toContain(sentence);
  });
});

describe("why an Inklet cannot become elements", () => {
  const said = (code: string, details: Record<string, unknown> = {}) =>
    conversionFailure(
      {
        code,
        message: "in the words of the backend",
        translation_placeholders: { name: "Clock", ...details },
      },
      "Clock",
      primitiveDefinitions
    );
  const notStorable = (details: Record<string, unknown>) =>
    said("cannot_be_stored", details);

  it("asks for sources that were never chosen, or that are gone", () => {
    expect(said("sources_missing")).toBe(
      "Choose the sources of “Clock” first. There is nothing to convert yet."
    );
    expect(said("sources_missing", { sources: "sensor.a, sensor.b" })).toBe(
      "“Clock” cannot be converted, because Home Assistant does not have sensor.a, sensor.b. Choose other sources first."
    );
  });

  it("does not show the id of a device or another source inside Home Assistant", () => {
    const general =
      "“Clock” cannot be converted, because one of its sources is gone. Choose another one first.";
    const id = "0f3a9c2b7d6e4f10a1b2c3d4e5f60718";

    expect(said("sources_missing", { sources: id })).toBe(general);
    const both = said("sources_missing", { sources: `sensor.a, ${id}` });
    expect(both).toContain("does not have sensor.a.");
    expect(both).not.toContain(id);
  });

  it("says that no answer came, whatever the browser calls it", () => {
    const noAnswer =
      "No answer came, so “Clock” was not converted. Try again once Home Assistant is back.";
    for (const error of [{ code: 3, message: "Connection lost" }, undefined]) {
      expect(conversionFailure(error, "Clock", [])).toBe(noAnswer);
    }
  });

  it("gives the numbers", () => {
    expect(said("too_many_elements", { count: 423, room: 180 })).toBe(
      "“Clock” has 423 elements. This dashboard has room for 180."
    );
    expect(said("too_slow", { seconds: 20 })).toContain("20 seconds");
    expect(notStorable({ reason: "too_deep", maximum: 8 })).toContain("8");
  });

  it("names the element and its field as the panel does", () => {
    const details = { element: "text", field: "size", value: 300 };
    expect(
      notStorable({
        ...details,
        reason: "out_of_range",
        minimum: 6,
        maximum: 256,
      })
    ).toBe(
      "“Clock” cannot be converted. “Size” of an element of the type “Text” would be 300. It can only be from 6 to 256."
    );
    expect(notStorable({ ...details, reason: "invalid_field" })).toBe(
      "“Clock” cannot be converted. An element of the type “Text” cannot store its “Size”."
    );
  });

  it("keeps the words of the package for a type that no element has", () => {
    expect(notStorable({ reason: "unknown_type", element: "hologram" })).toBe(
      "“Clock” cannot be converted. There is no element of the type “hologram”."
    );
  });

  it.each([
    [{ reason: "looks_different", element: "text" }, "Text"],
    [{ reason: "looks_different" }, "would look different"],
    [{ reason: "cannot_be_drawn", element: "text" }, "Text"],
    [{ reason: "live_data", element: "plot" }, "new data"],
    [{ reason: "template", field: "visible" }, "{{ … }}"],
    [{ reason: "other_layout" }, "container"],
    [{ reason: "invalid_dashboard" }, "dashboard"],
    [{ reason: "something new" }, "in the words of the backend"],
  ])("has a sentence for %o", (details, part) => {
    expect(notStorable(details)).toContain(part);
  });

  it("says that there is nothing, and passes any other failure on", () => {
    expect(said("nothing_to_convert")).toBe(
      "“Clock” draws nothing now, so there is nothing to convert."
    );
    expect(said("preview_failed")).toBe("in the words of the backend");
    expect(conversionFailure({ code: "preview_failed" }, "Clock", [])).toBe(
      "“Clock” could not be converted"
    );
  });
});

describe("the group", () => {
  it("takes the place of the Inklet, also in a container", () => {
    const inside = widgetItem("inside");
    const box = containerItem("box", [textItem("a"), inside, textItem("b")]);
    const dashboard = dashboardWith([widgetItem("first"), box]);
    const group = containerItem("inside", [textItem("c")], { grouped: true });

    replaceWithGroup(dashboard.items, group);

    expect(dashboard.items[0].id).toBe("first");
    expect(box.children.map(({ id }) => id)).toEqual(["a", "inside", "b"]);
    expect(box.children[1]).toBe(group);
  });
});
