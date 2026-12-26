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
        "They show the values of now and no longer change. You can undo this."
    );
  });

  it("speaks of one element", () => {
    const { body } = conversionQuestion(groupOf([textItem()]));

    expect(body).toContain("a group with one element that you can edit.");
  });

  it("counts elements in containers too", () => {
    const inner = containerItem("inner", linesAndTexts(0, 2));
    const { body } = conversionQuestion(groupOf([textItem(), inner]));

    expect(body).toContain("a group of 3 elements");
  });

  it("warns of the many lines of a curve, and only of those", () => {
    const warning = "The curve becomes many short lines.";
    const bodyOf = (lines: number, texts: number) =>
      conversionQuestion(groupOf(linesAndTexts(lines, texts))).body;

    expect(bodyOf(45, 6)).toContain(warning);
    // Few elements, or a long list with a line between its rows.
    expect(bodyOf(45, 5)).not.toContain(warning);
    expect(bodyOf(10, 50)).not.toContain(warning);
  });

  it("does not promise that a picture from an address stays the same", () => {
    const image = primitiveItem("dlimg", "photo", { url: "/local/a.png" });
    const { body } = conversionQuestion(groupOf([textItem(), image]));

    expect(body).not.toContain("no longer change");
    expect(body).toContain(
      "They show the values of now. Only an image that is loaded from an address can still change."
    );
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
    expect(conversionFailure(undefined, "Clock", [])).toBe(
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
