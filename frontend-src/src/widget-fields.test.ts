import { describe, expect, it } from "vitest";
import { groupByCategory } from "./catalog";
import {
  widgetDefinition,
  widgetItem,
  widgetDefinitions,
} from "./test-support";
import { loadWidgetDefinitions } from "./widget-definitions";
import {
  widgetsAwaitingSources,
  formSelector,
  shownOptions,
  idsFromPicks,
  isMultiple,
  optionDefaults,
  optionsFromForm,
  picksFromIds,
  pickContext,
  withPickFields,
  widgetFieldAsPrimitive,
} from "./widget-fields";
import type { Dashboard, WidgetOptions, WidgetOptionSection } from "./types";

const agenda = widgetDefinition("agenda");
const calendars = agenda.sources[0];
const weather = widgetDefinition("weather").sources[0];
if (!calendars || !weather) {
  throw new Error("A built-in widget lost its source");
}

describe("the built-in widget definitions", () => {
  it("are the catalog widgets, with the labels of their language", () => {
    const english = loadWidgetDefinitions("en").map((widget) => widget.name);
    const polish = loadWidgetDefinitions("pl").map((widget) => widget.name);

    expect(english).toEqual([
      "Agenda",
      "Battery",
      "Battery overview",
      "Calendar",
      "Clock and date",
      "Countdown",
      "Device card",
      "Energy overview",
      "Gauge",
      "Hero weather",
      "History chart",
      "Hourly weather chart",
      "Room status",
      "School timetable",
      "Section title",
      "Sensor card",
      "Sensor chart",
      "Sensor list",
      "Status list",
      "Status strip",
      "Sun and moon",
      "Table",
      "Thermometer",
      "To-do list",
      "Waste collection",
      "Weather",
    ]);
    expect(polish).toEqual([
      "Agenda",
      "Bateria",
      "Przegląd baterii",
      "Kalendarz",
      "Zegar i data",
      "Odliczanie",
      "Karta urządzenia",
      "Przegląd energii",
      "Wskaźnik",
      "Pogoda w skrócie",
      "Wykres historii",
      "Wykres pogody godzinowej",
      "Status pokoju",
      "Plan lekcji",
      "Tytuł sekcji",
      "Karta czujnika",
      "Wykres czujnika",
      "Lista czujników",
      "Lista stanów",
      "Pasek stanu",
      "Słońce i Księżyc",
      "Tabela",
      "Termometr",
      "Lista zadań",
      "Wywóz śmieci",
      "Pogoda",
    ]);
  });

  it("group their options in sections a person can read", () => {
    expect(agenda.options.map((section) => section.section)).toEqual([
      "Content",
      "Presentation",
      "Appearance",
    ]);
  });
});

describe("optionDefaults", () => {
  it("gives every option the default its manifest declares", () => {
    expect(optionDefaults(agenda)).toMatchObject({
      maxEvents: 5,
      days: 14,
      groupByDay: true,
      showLocation: false,
    });
  });

  it("falls back to the first choice of a select that declares no default", () => {
    expect(optionDefaults(widgetDefinition("weather")).forecastType).toBe(
      "daily"
    );
  });
});

describe("formSelector", () => {
  it("turns the palette colour picker into a select of the display colours", () => {
    const selector = formSelector({ opendisplay_color: {} }, "bwr");

    expect(selector).toEqual({
      select: { options: ["black", "white", "red", "accent"] },
    });
  });

  it("leaves every other selector as Home Assistant knows it", () => {
    const selector = { entity: { multiple: true } };

    expect(formSelector(selector, "bw")).toBe(selector);
  });

  it("never offers an attribute with a secret", () => {
    const selector = formSelector({ attribute: {} }, "bw");

    expect(selector).toEqual({
      attribute: {
        hide_attributes: expect.arrayContaining([
          "access_token",
          "entity_picture",
          "entity_picture_local",
        ]),
      },
    });
    const own = { attribute: { hide_attributes: ["noise"] } };
    expect(formSelector(own, "bw")).toMatchObject({
      attribute: {
        hide_attributes: expect.arrayContaining(["access_token", "noise"]),
      },
    });
  });
});

describe("picks", () => {
  it("are a list when the selector allows several and one id when it does not", () => {
    expect(isMultiple(calendars)).toBe(true);
    expect(isMultiple(weather)).toBe(false);
    expect(idsFromPicks(calendars, [{ id: "a" }, { id: "b" }])).toEqual([
      "a",
      "b",
    ]);
    expect(idsFromPicks(weather, [{ id: "w" }])).toBe("w");
    expect(idsFromPicks(weather, [])).toBe("");
  });

  it("keep the fields of what stays picked and follow the order chosen", () => {
    const previous = [
      { id: "a", label: "Ola", color: "red" },
      { id: "b", label: "Jan" },
    ];

    const picks = picksFromIds(calendars, previous, ["b", "c", "a"]);

    expect(picks).toEqual([
      { id: "b", label: "Jan" },
      { id: "c" },
      { id: "a", label: "Ola", color: "red" },
    ]);
  });

  it("keep the fields of a place when one thing replaces another there", () => {
    const row = { id: "b", label: "Kitchen", value2: "sensor.humidity" };
    const previous = [{ id: "a", label: "Hall" }, row, { id: "c" }];

    expect(picksFromIds(calendars, previous, ["a", "x", "c"])).toEqual([
      previous[0],
      { ...row, id: "x" },
      { id: "c" },
    ]);
    expect(picksFromIds(calendars, [row], "x")).toEqual([{ ...row, id: "x" }]);
  });

  it("start without fields when it is not clear which thing was replaced", () => {
    const previous = [
      { id: "a", label: "Hall" },
      { id: "b", label: "Attic" },
    ];

    expect(picksFromIds(calendars, previous, ["x", "y"])).toEqual([
      { id: "x" },
      { id: "y" },
    ]);
    expect(picksFromIds(calendars, previous, ["b", "x"])).toEqual([
      previous[1],
      { id: "x" },
    ]);
    expect(picksFromIds(calendars, previous, ["a", "b", "x"])).toEqual([
      ...previous,
      { id: "x" },
    ]);
  });

  it("accept a single id, and none", () => {
    expect(picksFromIds(calendars, [], "x")).toEqual([{ id: "x" }]);
    expect(picksFromIds(calendars, [{ id: "x" }], "")).toEqual([]);
    expect(picksFromIds(calendars, [{ id: "x" }], undefined)).toEqual([]);
  });

  it("change one field of one pick, and drop a field that was emptied", () => {
    const picks = [
      { id: "a", label: "Ola", color: "red" },
      { id: "b", label: "Jan" },
    ];

    const changed = withPickFields(picks, "a", { label: "" }, calendars);

    expect(changed).toEqual([{ id: "a", color: "red" }, picks[1]]);
  });

  it("lose their attribute with their entity", () => {
    const [entities] = widgetDefinition("sensor-list").sources;
    const previous = [
      { id: "climate.hall", label: "Hall", attribute: "temperature" },
    ];

    expect(picksFromIds(entities!, previous, ["climate.bath"])).toEqual([
      { id: "climate.bath", label: "Hall" },
    ]);
    expect(picksFromIds(entities!, previous, ["climate.hall", "x"])).toEqual([
      ...previous,
      { id: "x" },
    ]);
  });

  it("ignore a field the source does not declare", () => {
    const changed = withPickFields(
      [{ id: "a" }],
      "a",
      { nonsense: "x", label: "Ola" },
      calendars
    );

    expect(changed).toEqual([{ id: "a", label: "Ola" }]);
  });
});

describe("pickContext", () => {
  const states = { key: "state1", label: "State", selector: { state: {} } };
  const attributes = {
    key: "attribute",
    label: "Attribute",
    selector: { attribute: {} },
  };

  it("tells a list of attributes or states of which entity they are", () => {
    const pick = { id: "lock.door" };

    expect(pickContext(attributes, pick)).toEqual({ filter_entity: "id" });
    expect(pickContext(states, pick)).toEqual({ filter_entity: "id" });
  });

  it("offers the values of the attribute that is shown instead of the state", () => {
    const pick = { id: "climate.hall", attribute: "hvac_action" };

    expect(pickContext(states, pick)).toEqual({
      filter_entity: "id",
      filter_attribute: "attribute",
    });
    expect(pickContext(attributes, pick)).toEqual({ filter_entity: "id" });
  });

  it("is nothing for any other list and without a pick", () => {
    const entity = { key: "id", label: "Entity", selector: { entity: {} } };

    expect(pickContext(entity, { id: "lock.door" })).toBeUndefined();
    expect(pickContext(states, undefined)).toBeUndefined();
  });
});

describe("optionsFromForm", () => {
  it("keeps the options the widget declares, of a kind it can store", () => {
    const values = {
      maxEvents: 3,
      groupByDay: false,
      emptyText: "Free",
      unknown: 1,
      broken: { nested: true },
    };

    expect(optionsFromForm(values, agenda)).toEqual({
      maxEvents: 3,
      groupByDay: false,
      emptyText: "Free",
    });
  });
});

describe("groupByCategory", () => {
  it("groups in the order categories first appear", () => {
    const groups = groupByCategory([
      { category: "Sensors", id: "a" },
      { category: "Calendar", id: "b" },
      { category: "Sensors", id: "c" },
    ]);

    expect(groups.map(([name, members]) => [name, members.length])).toEqual([
      ["Sensors", 2],
      ["Calendar", 1],
    ]);
  });
});

describe("widgetFieldAsPrimitive", () => {
  const field = (selector: Record<string, unknown>, extra = {}) => ({
    key: "k",
    label: "Label",
    selector,
    ...extra,
  });

  it("describes the plain selectors like fields of a primitive", () => {
    expect(widgetFieldAsPrimitive(field({ boolean: {} }))).toMatchObject({
      shape: "boolean",
    });
    expect(widgetFieldAsPrimitive(field({ text: {} }))).toMatchObject({
      shape: "string",
    });
    expect(
      widgetFieldAsPrimitive(field({ text: { multiline: true } }))
    ).toMatchObject({ shape: "text" });
    expect(
      widgetFieldAsPrimitive(field({ opendisplay_color: {} }))
    ).toMatchObject({ shape: "color" });
  });

  it("carries the limits and the unit of a number", () => {
    expect(
      widgetFieldAsPrimitive(
        field({ number: { min: 1, max: 9, unit_of_measurement: "°C" } })
      )
    ).toMatchObject({ shape: "number", min: 1, max: 9, unit: "°C" });
  });

  it("describes the colored ranges of a scale as a list of ranges", () => {
    expect(
      widgetFieldAsPrimitive(field({ opendisplay_ranges: { max: 8 } }))
    ).toMatchObject({ shape: "ranges", max: 8 });
  });

  it("lets a number that asks for any step be a fraction", () => {
    expect(
      widgetFieldAsPrimitive(field({ number: { step: "any", mode: "box" } }))
    ).toMatchObject({ shape: "number", decimal: true });
    expect(
      widgetFieldAsPrimitive(field({ number: { min: 0, max: 9 } }))?.decimal
    ).toBeUndefined();
  });

  it("keeps the labels of the options of a select", () => {
    const described = widgetFieldAsPrimitive(
      field({
        select: {
          options: ["auto", { value: "small", label: "Small" }],
        },
      })
    );

    expect(described).toMatchObject({
      shape: "enum",
      options: ["auto", "small"],
      optionLabels: { small: "Small" },
    });
  });

  it("leaves what needs a picker of Home Assistant to its own form", () => {
    expect(
      widgetFieldAsPrimitive(field({ entity: { domain: "sensor" } }))
    ).toBeUndefined();
    expect(
      widgetFieldAsPrimitive(field({ select: { multiple: true, options: [] } }))
    ).toBeUndefined();
  });
});

describe("an optional color option", () => {
  const field = {
    key: "gridColor",
    label: "Grid line color",
    selector: { opendisplay_color: {} },
    optional: true,
  };

  it("may be left unset and is then called Auto, not None", () => {
    const spec = widgetFieldAsPrimitive(field);

    expect(spec).toMatchObject({
      shape: "color",
      nullable: true,
      emptyLabel: "Auto",
    });
  });

  it("is an ordinary color when it is not optional", () => {
    const spec = widgetFieldAsPrimitive({ ...field, optional: false });

    expect(spec?.nullable).toBeUndefined();
    expect(spec?.emptyLabel).toBeUndefined();
  });
});

describe("the options that show", () => {
  const boolean = { boolean: {} };
  const sections: WidgetOptionSection[] = [
    {
      section: "View",
      fields: [
        {
          key: "view",
          label: "View",
          selector: { select: { options: ["list", "day", "week"] } },
          default: "list",
        },
        { key: "use24h", label: "Clock", selector: boolean, default: true },
      ],
    },
    {
      section: "List",
      fields: [
        {
          key: "bar",
          label: "Title bar",
          selector: boolean,
          default: true,
          showWhen: { view: ["list"] },
        },
        {
          key: "barText",
          label: "Text of the title bar",
          selector: { text: {} },
          default: "",
          showWhen: { bar: [true] },
        },
      ],
    },
    {
      section: "Hours",
      fields: [
        {
          key: "firstHour",
          label: "First hour",
          selector: { number: {} },
          default: 7,
          showWhen: { view: ["day", "week"] },
        },
      ],
    },
  ];
  const shown = (
    values: WidgetOptions,
    timeFormat?: Dashboard["timeFormat"]
  ): string[] => [...shownOptions(sections, values, timeFormat)];

  it("depend on the value of another option", () => {
    const values = { bar: true, barText: "", firstHour: 7, use24h: true };

    expect(shown({ ...values, view: "list" })).toEqual([
      "view",
      "use24h",
      "bar",
      "barText",
    ]);
    for (const view of ["day", "week"]) {
      expect(shown({ ...values, view })).toEqual([
        "view",
        "use24h",
        "firstHour",
      ]);
    }
  });

  it("go along with the option that they need", () => {
    expect(shown({ view: "list", bar: false })).not.toContain("barText");
    expect(shown({ view: "day", bar: true })).not.toContain("barText");
  });

  it("count a missing value as its default", () => {
    expect(shown({})).toEqual(["view", "use24h", "bar", "barText"]);
  });

  it("leave out the clock switch once the dashboard chooses", () => {
    expect(shown({}, "12")).toEqual(["view", "bar", "barText"]);
    const clock = widgetDefinition("clock").options;
    expect(shownOptions(clock, { format: "time" })).toContain("use24h");
    expect(shownOptions(clock, { format: "time" }, "24")).not.toContain(
      "use24h"
    );
    expect(shownOptions(clock, { format: "date" })).not.toContain("use24h");
  });
});

it("waits for each source that a widget needs, also when another one is chosen", () => {
  const second = widgetItem("second");
  second.widget.sources = { entities: [], secondary: [{ id: "sensor.b" }] };
  const both = widgetItem("both");
  both.widget.sources = {
    entities: [{ id: "sensor.a" }],
    secondary: [{ id: "sensor.b" }],
  };

  expect(widgetsAwaitingSources([second, both], widgetDefinitions)).toEqual([
    second,
  ]);
});

it("names only visible widgets that still need a source after sending", () => {
  const empty = widgetItem("empty");
  const hidden = { ...widgetItem("hidden"), hidden: true };
  const selected = widgetItem("selected");
  selected.widget.sources = { entities: [{ id: "sensor.gone" }] };
  const optional = widgetItem("optional");
  optional.widget.type = "countdown";
  expect(
    widgetsAwaitingSources(
      [empty, hidden, selected, optional],
      widgetDefinitions
    )
  ).toEqual([empty]);
});
