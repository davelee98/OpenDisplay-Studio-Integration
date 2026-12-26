import { describe, expect, it } from "vitest";
import { designPolicy } from "./design-policy";
import { itemBounds } from "./geometry";
import { sizeMatching, type MatchedSide } from "./match-size";
import { findItem, replaceItem } from "./tree";
import {
  circleItem,
  containerItem,
  dashboardWith,
  primitiveDefinitions,
  primitiveItem,
  rectangleItem,
  textItem,
  widgetDefinitions,
  widgetItem,
} from "./test-support";
import type { Dashboard, ItemBounds, StudioItem } from "./types";

const box = (
  id: string,
  [x, y, width, height]: [number, number, number, number]
): StudioItem =>
  rectangleItem(id, {
    x_start: x,
    y_start: y,
    x_end: x + width - 1,
    y_end: y + height - 1,
  });

/** An Inklet that is 120 × 80 pixels large, to which the others are matched. */
const clock: StudioItem = {
  ...widgetItem("Clock"),
  frame: { x: 10, y: 10, width: 120, height: 80 },
};

const board = (items: StudioItem[]): Dashboard =>
  dashboardWith(items, { width: 400, height: 300, padding: 0 });

const matchingOf = (
  dashboard: Dashboard,
  pictured: Record<string, ItemBounds> = {},
  ids = dashboard.items.map(({ id }) => id)
) =>
  sizeMatching(
    {
      dashboard,
      preview: { itemBounds: pictured, composedFrom: dashboard },
      widgets: widgetDefinitions,
      primitives: primitiveDefinitions,
      policy: designPolicy(dashboard.items, pictured),
    },
    ids
  );

/** Which elements change, and the box that each of them gets. */
const matched = (
  side: MatchedSide,
  items: StudioItem[],
  pictured?: Record<string, ItemBounds>,
  ids?: string[]
): Record<string, ItemBounds> => {
  const plan = matchingOf(board(items), pictured, ids)?.plan(side) ?? [];
  return Object.fromEntries(plan.map((item) => [item.id, itemBounds(item)]));
};

describe("the size of the element that was selected first", () => {
  it("goes to the others, whose top left corner and other side stay", () => {
    const items = [clock, box("a", [50, 60, 40, 30]), box("b", [7, 9, 200, 5])];

    expect(matched("width", items)).toEqual({
      a: { x: 50, y: 60, width: 120, height: 30 },
      b: { x: 7, y: 9, width: 120, height: 5 },
    });
    expect(matched("height", items)).toEqual({
      a: { x: 50, y: 60, width: 40, height: 80 },
      b: { x: 7, y: 9, width: 200, height: 80 },
    });
  });

  it("is that of the first in the selection, not of the lowest layer", () => {
    const items = [box("a", [1, 2, 30, 20]), box("b", [50, 60, 40, 30])];

    expect(matchingOf(board(items), {}, ["b", "a"])?.modelName).toBe("b");
    expect(matched("width", items, {}, ["b", "a"])).toEqual({
      a: { x: 1, y: 2, width: 40, height: 20 },
    });
  });

  it("needs a second element", () => {
    expect(matchingOf(board([clock]))).toBeUndefined();
    expect(matchingOf(board([clock]), {}, [])).toBeUndefined();
  });

  it("is what the backend measured for a text", () => {
    const pictured = { text: { x: 10, y: 10, width: 77, height: 21 } };

    expect(
      matched("width", [textItem(), box("a", [0, 0, 9, 9])], pictured)
    ).toMatchObject({ a: { width: 77 } });
    expect(matchingOf(board([textItem(), clock]))).toBeUndefined();
  });

  it("is unknown for one with a size from a template and no picture", () => {
    const driven: StudioItem = {
      ...rectangleItem("driven"),
      expressions: { x_end: "{{ 70 }}" },
    };
    const items = [driven, box("a", [0, 0, 9, 9])];
    const pictured = { driven: { x: 20, y: 30, width: 51, height: 50 } };

    expect(matchingOf(board(items))).toBeUndefined();
    expect(matched("width", items, pictured)).toMatchObject({
      a: { width: 51 },
    });
  });

  it("is that of the picture in a container that arranges its elements", () => {
    const row = containerItem("row", [box("cell", [0, 0, 10, 10])], {
      layoutRules: { display: "flex" },
    });
    const items = [row, box("a", [0, 0, 9, 9])];
    const pictured = {
      row: { x: 100, y: 50, width: 200, height: 120 },
      cell: { x: 100, y: 50, width: 64, height: 120 },
    };

    expect(matched("width", items, pictured, ["cell", "a"])).toMatchObject({
      a: { width: 64 },
    });
    expect(matched("width", items, pictured, ["a", "cell"])).toEqual({});
    expect(matched("width", items, pictured, ["a", "row"])).toMatchObject({
      row: { x: 100, width: 9 },
    });
  });

  it("changes nobody who has it already", () => {
    expect(matched("width", [clock, box("a", [0, 0, 120, 9])])).toEqual({});
  });
});

describe("an element that keeps its proportions", () => {
  it("gets them from the side that is matched", () => {
    const icon = primitiveItem("icon", "icon", { x: 5, y: 6, size: 24 });

    expect(matched("width", [clock, icon])).toEqual({
      icon: { x: 5, y: 6, width: 120, height: 120 },
    });
    expect(matched("height", [clock, icon, circleItem()])).toEqual({
      icon: { x: 5, y: 6, width: 80, height: 80 },
      circle: { x: 80, y: 80, width: 79, height: 79 },
    });
  });

  it("gets the nearest size that a QR code can have", () => {
    const code = primitiveItem("qrcode", "qr", { x: 5, y: 6, boxsize: 2 });
    const pictured = { qr: { x: 5, y: 6, width: 50, height: 50 } };

    const [resized] = matchingOf(board([clock, code]), pictured)?.plan(
      "width"
    ) ?? [undefined];

    expect(resized).toMatchObject({ primitive: { x: 5, y: 6, boxsize: 5 } });
    expect(matched("width", [clock, code])).toEqual({});
  });
});

describe("an element that cannot have every size", () => {
  /** A code of 27 modules a side. */
  const code = (boxsize: number): StudioItem =>
    primitiveItem("qrcode", "a", { x: 5, y: 6, boxsize });
  const pictured = (side: number) => ({
    a: { x: 5, y: 6, width: side, height: side },
  });
  const first = (width: number): StudioItem => box("first", [0, 0, width, 9]);

  it.each([
    [53, 54, undefined],
    [68, 54, 81],
    [67, 54, undefined],
    [40, 54, 27],
  ])(
    "gets the nearest: %i for a QR code of %i pixels",
    (wanted, side, expected) => {
      const items = [first(wanted), code(side / 27)];
      const plan = matchingOf(board(items), pictured(side))?.plan("width");

      expect(
        plan?.map((item) => item.kind === "primitive" && item.primitive)
      ).toMatchObject(expected ? [{ boxsize: expected / 27 }] : []);
    }
  );

  it("gets the nearest for a pattern", () => {
    const pattern = primitiveItem("rectangle_pattern", "a", {
      x_start: 0,
      y_start: 0,
      x_size: 40,
      x_offset: 8,
      x_repeat: 3,
    });
    expect(itemBounds(pattern).width).toBe(137);

    expect(matched("width", [first(136), pattern])).toEqual({});
    expect(matched("width", [first(139), pattern])).toMatchObject({
      a: { width: 140 },
    });
    expect(matched("width", [first(135), pattern])).toMatchObject({
      a: { width: 134 },
    });
  });

  it.each([
    [3, 12],
    [3, null],
    [7, 5],
    [2, 0],
  ])("gets the nearest for %i icons with a spacing of %s", (count, spacing) => {
    const sequence = (values: Record<string, unknown>): StudioItem =>
      primitiveItem("icon_sequence", "a", {
        x: 5,
        y: 6,
        size: 24,
        spacing,
        icons: Array.from({ length: count }, () => "home"),
        ...values,
      });
    const widths = Array.from({ length: 90 }, (_, index) => {
      const size = index + 8;
      const scaled = spacing && Math.round((spacing * size) / 24);
      return itemBounds(sequence({ size, spacing: scaled })).width;
    });

    for (let wanted = widths[0]; wanted <= 300; wanted += 1) {
      const items = [first(wanted), sequence({})];
      const { a = itemBounds(items[1]) } = matched("width", items);
      const nearest = Math.min(
        ...widths.map((width) => Math.abs(width - wanted))
      );
      expect(Math.abs(a.width - wanted), `${wanted}`).toBeLessThanOrEqual(
        nearest
      );
    }
  });

  it.each(["right", "down"])(
    "gets there at once for icons that go %s",
    (direction) => {
      const side = direction === "right" ? "width" : "height";
      for (let wanted = 20; wanted <= 260; wanted += 1) {
        const dashboard = board([
          box("first", [0, 0, wanted, wanted]),
          primitiveItem("icon_sequence", "a", {
            x: 50,
            y: 60,
            size: 24,
            spacing: 5,
            direction,
            icons: ["a", "b", "c"],
          }),
        ]);
        for (const item of matchingOf(dashboard)?.plan(side) ?? []) {
          replaceItem(dashboard, item);
        }

        expect(matchingOf(dashboard)?.plan(side), `${wanted}`).toEqual([]);
      }
    }
  );
});

describe("whose size the tooltip can name", () => {
  it("is nobody's when none of the others can have it", () => {
    const isPossible = (item: StudioItem) =>
      matchingOf(board([clock, item]))?.isPossible("width");

    expect(isPossible(box("a", [0, 0, 9, 9]))).toBe(true);
    expect(isPossible(box("a", [0, 0, 120, 9]))).toBe(true);
    expect(isPossible({ ...box("a", [0, 0, 9, 9]), locked: true })).toBe(false);
  });
});

describe("an element that is left as it is", () => {
  const target = box("a", [50, 60, 40, 30]);
  const expressed = (expressions: Record<string, string>): StudioItem => ({
    ...rectangleItem("a"),
    expressions,
  });

  it.each<[string, StudioItem, Record<string, ItemBounds>?]>([
    ["is locked", { ...target, locked: true }],
    ["has a place from a template", expressed({ x_start: "{{ 4 }}" })],
    ["has a size from a template", expressed({ y_end: "{{ 4 }}" })],
    ["is turned", rectangleItem("a", { rotation: 90 })],
    ["is turned by a template", expressed({ rotation: "{{ 4 }}" })],
    ["is a text", textItem("a"), { a: { x: 1, y: 1, width: 9, height: 9 } }],
    [
      "is a text of several lines",
      primitiveItem("multiline", "a"),
      { a: { x: 1, y: 1, width: 9, height: 9 } },
    ],
    ["covers the display", primitiveItem("debug_grid", "a")],
  ])("because it %s", (_reason, item, pictured) => {
    expect(matched("width", [clock, item], pictured)).toEqual({});
    expect(matched("height", [clock, item], pictured)).toEqual({});
  });

  it("does not include one with a template for something else", () => {
    const item = expressed({ fill: "{{ 'red' }}", visible: "{{ true }}" });

    expect(matched("width", [clock, item])).toMatchObject({
      a: { width: 120 },
    });
  });

  it("can still be the first", () => {
    const first = { ...clock, locked: true };

    expect(matched("width", [first, target])).toMatchObject({
      a: { width: 120 },
    });
  });

  it.each([
    ["spacing", "{{ 10 }}"],
    ["icons", "{{ ['home'] }}"],
  ])(
    "as icons with a template for their %s, whose size is the measured one",
    (field, template) => {
      const icons: StudioItem = {
        ...primitiveItem("icon_sequence", "icons", {
          x: 5,
          y: 6,
          size: 20,
          spacing: 0,
        }),
        expressions: { [field]: template },
      };
      const pictured = { icons: { x: 5, y: 6, width: 80, height: 20 } };

      expect(matched("width", [clock, icons], pictured)).toEqual({});
      expect(matched("width", [icons, target], pictured)).toMatchObject({
        a: { width: 80 },
      });
      expect(matchingOf(board([icons, target]))).toBeUndefined();
    }
  );

  it("as a line, which never gets another direction", () => {
    const line = (id: string, x_end: number, y_end: number): StudioItem =>
      primitiveItem("line", id, { x_start: 20, y_start: 20, x_end, y_end });

    expect(
      matched("height", [line("flat", 90, 20), line("a", 20, 100)])
    ).toEqual({ a: { x: 20, y: 20, width: 1, height: 2 } });
    expect(
      matched("width", [line("tall", 20, 90), line("a", 100, 20)])
    ).toEqual({ a: { x: 20, y: 20, width: 2, height: 1 } });
    expect(
      matched("height", [line("flat", 90, 20), line("a", 60, 60)])
    ).toEqual({ a: { x: 20, y: 20, width: 41, height: 2 } });
    expect(
      matched("height", [line("flat", 90, 20), line("a", 20, 21)])
    ).toEqual({});
  });

  it("because its side fills the display, but not the other side", () => {
    const wide = containerItem("wide", [], { fillsWidth: true });

    expect(matched("width", [clock, wide])).toEqual({});
    expect(matched("height", [clock, wide])).toMatchObject({
      wide: { width: 200, height: 80 },
    });
  });

  it("because the container around it is selected too", () => {
    const outer = containerItem("outer", [target]);

    expect(
      matched("width", [clock, outer], {}, ["Clock", "outer", "a"])
    ).toEqual({ outer: { x: 100, y: 50, width: 120, height: 120 } });
  });

  it("because the first one is in it", () => {
    const group = containerItem("group", [target], { grouped: true });

    expect(matched("width", [group], {}, ["a", "group"])).toEqual({});
  });

  it("as a straight line that would become slanted", () => {
    const line = (x_end: number, y_end: number): StudioItem =>
      primitiveItem("line", "l", { x_start: 5, y_start: 5, x_end, y_end });

    expect(matched("height", [clock, line(60, 5)])).toEqual({});
    expect(matched("width", [clock, line(5, 60)])).toEqual({});
    expect(matched("width", [clock, line(60, 5)])).toEqual({
      l: { x: 5, y: 5, width: 120, height: 1 },
    });
    expect(matched("height", [clock, line(60, 60)])).toMatchObject({
      l: { height: 80 },
    });
  });
});

describe("the limits of a size", () => {
  it("scale what is in a group, and block it for a template in it", () => {
    const child = box("child", [0, 0, 100, 60]);
    const group = (inside: StudioItem): StudioItem =>
      containerItem("group", [inside], { grouped: true });
    const dashboard = board([clock, group(child)]);

    for (const item of matchingOf(dashboard)?.plan("width") ?? []) {
      replaceItem(dashboard, item);
    }

    const scaled = findItem(dashboard.items, "child");
    expect(scaled && itemBounds(scaled).width).toBe(60);
    expect(
      matched("width", [
        clock,
        group({
          ...rectangleItem("child"),
          expressions: { x_end: "{{ 9 }}" },
        }),
      ])
    ).toEqual({});
  });

  it("are the smallest size of an Inklet, below which none of them jumps", () => {
    const small = box("small", [0, 0, 20, 10]);
    const widget = (width: number): StudioItem => ({
      ...widgetItem("w"),
      frame: { x: 10, y: 10, width, height: 30 },
    });

    // The package of a sensor card asks for 120 × 80.
    expect(matched("width", [small, widget(200)])).toEqual({
      w: { x: 10, y: 10, width: 120, height: 30 },
    });
    expect(matched("width", [small, widget(70)])).toEqual({});
  });

  it("do not make an element larger that should get smaller", () => {
    const small = box("small", [0, 0, 30, 5]);
    const stranger = (width: number): StudioItem => {
      const item = widgetItem("w");
      return {
        ...item,
        widget: { ...item.widget, type: "not-installed" },
        frame: { x: 10, y: 10, width, height: 30 },
      };
    };

    expect(matched("width", [small, stranger(40)])).toEqual({});
    expect(
      matched("width", [box("larger", [0, 0, 50, 5]), stranger(40)])
    ).toEqual({ w: { x: 10, y: 10, width: 50, height: 30 } });
    expect(
      matched("height", [small, containerItem("c", [], { height: 6 })])
    ).toEqual({});
  });

  it("are the last place that can be stored", () => {
    const wide = box("wide", [0, 0, 700, 10]);

    expect(matched("width", [wide, box("a", [300, 0, 50, 10])])).toEqual({
      a: { x: 300, y: 0, width: 500, height: 10 },
    });
  });
});
