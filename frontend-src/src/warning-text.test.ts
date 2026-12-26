import { afterEach, describe, expect, it } from "vitest";
import { applyLanguage } from "./i18n";
import type { LayoutAxis, RenderWarning, SizeWarning } from "./types";
import { warningKey, warningText } from "./warning-text";

const shortage = (
  code: SizeWarning["code"],
  axis: LayoutAxis
): RenderWarning => ({
  code,
  itemId: "w",
  itemName: "Weather",
  axis,
  available: 60,
  required: 100,
  excess: 40,
});
const item = { itemId: "w", itemName: "Weather" };
const missing = (entity: string): RenderWarning => ({
  ...item,
  code: "entity_missing",
  field: "value",
  entity,
});

afterEach(() => applyLanguage("en"));

describe("the text of a warning", () => {
  it.each<[string, LayoutAxis, string]>([
    ["en", "height", "Weather: the content needs 40 px more height"],
    ["en", "width", "Weather: the content needs 40 px more width"],
    ["de", "height", "Weather: Der Inhalt braucht 40 px mehr Höhe"],
    ["de", "width", "Weather: Der Inhalt braucht 40 px mehr Breite"],
    ["pl", "height", "Weather: zawartość potrzebuje o 40 px więcej wysokości"],
    ["pl", "width", "Weather: zawartość potrzebuje o 40 px więcej szerokości"],
  ])("says in %s how much %s the content lacks", (language, axis, text) => {
    applyLanguage(language);

    expect(warningText(shortage("content_overflow", axis))).toBe(text);
  });

  it("says how large a widget has to be", () => {
    expect(warningText(shortage("below_minimum_size", "width"))).toBe(
      "Weather: the widget needs a width of 100 px and has 60 px"
    );
  });

  it("tells the text of an element from the content of a widget", () => {
    expect(warningText(shortage("text_overflow", "height"))).toBe(
      "Weather: the text needs 40 px more height"
    );
  });

  it("says that parts are missing when a size warning explains it", () => {
    const warning: RenderWarning = {
      ...shortage("content_overflow", "height"),
      partsDropped: true,
    } as RenderWarning;

    expect(warningText(warning)).toBe(
      "Weather: the content needs 40 px more height. Some parts are not drawn."
    );
  });

  it.each([
    [
      { ...item, code: "from_the_future" },
      "Weather: unknown hint from_the_future",
    ],
    [{ code: "from_the_future" }, "Unknown hint from_the_future"],
    [{ ...item, code: "text_overflow" }, "Weather: unknown hint text_overflow"],
    [{ ...item, code: "frame_empty" }, "Weather: unknown hint frame_empty"],
  ])("still says something about %o from another version", (warning, text) => {
    expect(warningText(warning as RenderWarning)).toBe(text);
  });

  it("names the item and the field of a failed expression", () => {
    expect(
      warningText({
        ...item,
        code: "expression_failed",
        field: "size",
        message: "must be a number",
      })
    ).toBe("Weather.size: must be a number");
  });

  it.each([
    ["en", "Weather: Home Assistant has no entity sensor.attic"],
    ["de", "Weather: Home Assistant hat keine Entität sensor.attic"],
  ])("names in %s an entity that is missing", (language, text) => {
    applyLanguage(language);

    expect(warningText(missing("sensor.attic"))).toBe(text);
  });

  it("names what a warning without an item is about", () => {
    expect(
      warningText({
        code: "source_failed",
        source: "calendar.family",
        message: "not found",
      })
    ).toBe("calendar.family: not found");
  });

  it.each([
    ["en", "sun: offline, showing data from 12 minutes ago"],
    ["de", "sun: offline, es werden Daten von vor 12 Minuten gezeigt"],
    ["pl", "sun: offline, pokazano dane odczytane 12 minut temu"],
  ])("says in %s how old the data of a failed source is", (language, text) => {
    applyLanguage(language);

    expect(
      warningText({
        code: "source_failed",
        source: "sun",
        message: "offline",
        age: 720,
      })
    ).toBe(text);
  });

  it.each<[RenderWarning, string[]]>([
    [{ ...item, code: "elements_dropped" }, ["Weather"]],
    [{ ...item, code: "frame_empty", axis: "width" }, ["Weather", "0 px"]],
    [{ ...item, code: "frame_empty", axis: "height" }, ["Weather", "0 px"]],
    [{ ...item, code: "widget_not_installed", widget: "gone" }, ["gone"]],
    [{ ...item, code: "widget_slow", budget: 200 }, ["200 ms"]],
    [
      { ...item, code: "widget_failed", message: "IndexError: list" },
      ["Weather", "IndexError: list"],
    ],
    [
      { ...item, code: "element_failed", message: "ValueError: icon" },
      ["Weather", "ValueError: icon"],
    ],
    [
      {
        ...item,
        code: "font_not_installed",
        font: "Gone.ttf",
        replacement: "ppb.ttf",
      },
      ["Gone.ttf", "ppb.ttf"],
    ],
    [
      { code: "image_failed", url: "/local/a.png", message: "no file" },
      ["/local/a.png", "no file"],
    ],
    [{ code: "recorder_not_running" }, []],
    [{ code: "history_empty", entities: "sensor.mode" }, ["sensor.mode"]],
    [{ code: "history_failed", message: "locked" }, ["locked"]],
  ])("is translated for %o and keeps its values", (warning, values) => {
    const inEnglish = warningText(warning);
    expect(values.filter((value) => !inEnglish.includes(value))).toEqual([]);

    for (const language of ["de", "pl"]) {
      applyLanguage(language);
      const text = warningText(warning);

      expect(text).not.toBe(inEnglish);
      expect(values.filter((value) => !text.includes(value))).toEqual([]);
    }
  });
});

describe("the key of a warning", () => {
  it("does not depend on the pixels", () => {
    const warning = shortage("content_overflow", "height") as SizeWarning;

    expect(warningKey({ ...warning, required: 120, excess: 60 })).toBe(
      warningKey(warning)
    );
  });

  it("does not depend on the age of old data, which grows with every render", () => {
    const warning = {
      code: "source_failed",
      source: "sun",
      message: "offline",
    } as const;

    expect(warningKey({ ...warning, age: 720 })).toBe(warningKey(warning));
  });

  it("differs by the entity that is missing", () => {
    expect(warningKey(missing("sensor.attic"))).not.toBe(
      warningKey(missing("sensor.hall"))
    );
  });

  it("differs by element, axis and kind", () => {
    const warning = shortage("content_overflow", "height") as SizeWarning;
    const others: SizeWarning[] = [
      { ...warning, itemId: "other" },
      { ...warning, axis: "width" },
      { ...warning, code: "below_minimum_size" },
    ];

    expect(new Set([warning, ...others].map(warningKey)).size).toBe(4);
  });
});
