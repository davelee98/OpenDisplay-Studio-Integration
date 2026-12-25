import { describe, expect, it } from "vitest";
import {
  arrangeElements,
  inDisplayOrder,
  keepSize,
  refusedElement,
} from "./becoming-automatic";
import type { ContainerLayout } from "./layout-controls";
import {
  circleItem,
  containerItem,
  primitiveDefinitions,
  primitiveItem,
  rectangleItem,
  textItem,
  widgetItem,
} from "./test-support";
import type { StudioItem, WidgetItem } from "./types";

const refused = (...children: StudioItem[]) =>
  refusedElement(containerItem("box", children), primitiveDefinitions);

describe("refusedElement", () => {
  it("accepts a container that a layout can arrange, and an empty one", () => {
    expect(refused()).toBeUndefined();
    const group = containerItem("group", [], { grouped: true });
    expect(
      refused(textItem(), widgetItem(), group, circleItem())
    ).toBeUndefined();
  });

  it("names the first element that needs a fixed place", () => {
    const pattern = primitiveItem("rectangle_pattern", "Pattern");
    const grid = primitiveItem("debug_grid", "Lines");
    expect(refused(textItem(), pattern, grid)).toEqual({
      name: "Pattern",
      label: "type",
      blocker: { field: "type", wrapperHelps: true },
    });
  });

  it("calls the field in the way what the properties call it", () => {
    const placed = { ...textItem("Label"), expressions: { x: "{{ 5 }}" } };
    expect(refused(placed)).toEqual({
      name: "Label",
      label: "X",
      blocker: { field: "x", wrapperHelps: true },
    });
  });
});

const at = (id: string, x: number, y: number, height = 20): WidgetItem => ({
  ...widgetItem(id),
  frame: { x, y, width: 40, height },
});

describe("inDisplayOrder", () => {
  /** Two lines on the display, stored in the order in which they were drawn. */
  const children = [
    at("below right", 100, 63),
    at("right", 100, 0),
    at("below left", 0, 60),
    at("left", 0, 4),
  ];
  const order = (layout: ContainerLayout): string[] =>
    inDisplayOrder(children, layout).map(({ id }) => id);

  it("goes from left to right in a row and from top to bottom in a column", () => {
    expect(order("row")).toEqual([
      "left",
      "below left",
      "right",
      "below right",
    ]);
    expect(order("column")).toEqual([
      "right",
      "left",
      "below left",
      "below right",
    ]);
  });

  it("reads line by line in columns, although a line is not quite straight", () => {
    const lines = ["left", "right", "below left", "below right"];
    expect(order("grid")).toEqual(lines);
    expect(order("masonry")).toEqual(lines);
  });

  it("starts a line with an element whose middle is below the first one", () => {
    const beside = at("beside", 100, 9);
    const below = at("below", 0, 10);
    const first = at("first", 50, 0);
    const ids = (...items: StudioItem[]): string[] =>
      inDisplayOrder(items, "grid").map(({ id }) => id);
    expect(ids(first, beside)).toEqual(["first", "beside"]);
    expect(ids(below, first)).toEqual(["first", "below"]);
  });

  it("keeps the stored order of elements in the same place", () => {
    const same = [at("one", 5, 5), at("two", 5, 5), at("three", 5, 5)];
    for (const layout of ["row", "column", "grid", "masonry"] as const) {
      expect(inDisplayOrder(same, layout)).toEqual(same);
    }
  });

  it("knows where a text really begins from the picture", () => {
    // It ends at its stored place, so only its width says that it begins further left.
    const text = primitiveItem("text", "text", { x: 100, y: 0, anchor: "rt" });
    const items = [at("widget", 50, 0), text];
    const bounds = { text: { x: 10, y: 0, width: 90, height: 20 } };
    expect(inDisplayOrder(items, "row", bounds)[0].id).toBe("text");
  });
});

describe("arrangeElements", () => {
  const rulesIn = (layout: ContainerLayout, children: StudioItem[]) => {
    const container = containerItem("box", children);
    arrangeElements(container, layout, primitiveDefinitions);
    return Object.fromEntries(
      container.children.map(({ id, layoutRules }) => [id, layoutRules])
    );
  };

  it("keeps the drawn size of what has none of its own", () => {
    const sized = [
      widgetItem(),
      rectangleItem(),
      primitiveItem("ellipse", "ellipse", {
        x_start: 0,
        y_start: 0,
        x_end: 29,
        y_end: 9,
      }),
      primitiveItem("progress_bar", "bar", {
        x_start: 0,
        y_start: 0,
        x_end: 59,
        y_end: 14,
      }),
      primitiveItem("plot", "plot", {
        x_start: 0,
        y_start: 0,
        x_end: 99,
        y_end: 49,
      }),
    ];
    const sizes = {
      widget: { w: 200, h: 100 },
      rect: { w: 100, h: 50 },
      ellipse: { w: 30, h: 10 },
      bar: { w: 60, h: 15 },
      plot: { w: 100, h: 50 },
    };
    expect(rulesIn("row", structuredClone(sized))).toEqual(sizes);
    expect(rulesIn("column", structuredClone(sized))).toEqual(sizes);
    // The columns decide the width.
    const heights = Object.fromEntries(
      Object.entries(sizes).map(([id, { h }]) => [id, { h }])
    );
    expect(rulesIn("grid", structuredClone(sized))).toEqual(heights);
    expect(rulesIn("masonry", structuredClone(sized))).toEqual(heights);
  });

  it("leaves everything else at Auto", () => {
    const rules = rulesIn("row", [
      textItem(),
      circleItem(),
      primitiveItem("icon", "icon"),
      primitiveItem("qrcode", "code"),
      primitiveItem("dlimg", "photo"),
      primitiveItem("line", "line"),
      containerItem("absolute", [textItem("inside")]),
    ]);
    expect(Object.values(rules)).toEqual(Array(7).fill(undefined));
  });

  it("writes the size of a nested layout, which had one as an outermost container", () => {
    const nested = containerItem("nested", [], {
      layoutRules: { display: "flex", gap: 4 },
    });
    expect(rulesIn("row", [nested])).toEqual({
      nested: { display: "flex", gap: 4, w: 200, h: 120 },
    });
  });

  it("does not replace a size that an element asks for already", () => {
    const item: StudioItem = { ...widgetItem(), layoutRules: { w: "50%" } };
    keepSize(item, { width: 30, height: 40 }, "row");
    expect(item.layoutRules).toEqual({ w: "50%", h: 40 });
  });

  it("does not keep that there was no room", () => {
    const item = widgetItem();
    keepSize(item, { width: 0, height: 40 }, "row");
    expect(item.layoutRules).toEqual({ h: 40 });
  });
});
