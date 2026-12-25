import { describe, expect, it } from "vitest";
import type { LayoutRules } from "./layout-controls";
import { layoutHandles, resizedInLayout } from "./layout-resize";
import {
  circleItem,
  containerItem,
  primitiveItem,
  rectangleItem,
  textItem,
  widgetItem,
} from "./test-support";
import { sizeLimits, type SizeContext } from "./size-rules";
import type { StudioItem } from "./types";

const LAYOUTS: Record<string, LayoutRules> = {
  row: { display: "flex" },
  column: { display: "flex", direction: "column" },
  grid: { display: "grid", columns: 2 },
  masonry: { display: "masonry", columns: 2 },
};

const handlesIn = (layout: string, item: StudioItem): string =>
  layoutHandles(
    item,
    containerItem("box", [item], { layoutRules: LAYOUTS[layout] })
  ).join("");

describe("the handles of an element in a layout", () => {
  it.each([
    ["row", "es"],
    ["column", "es"],
    ["grid", "es"],
    ["masonry", "s"],
  ])("are on the sides that a %s leaves to it", (layout, handles) => {
    const elements = [
      widgetItem(),
      rectangleItem(),
      circleItem(),
      primitiveItem("dlimg", "Photo"),
      containerItem("inner", [textItem()], { grouped: true }),
      containerItem("nested", [], { layoutRules: { display: "flex" } }),
    ];
    for (const item of elements) {
      expect(handlesIn(layout, item), item.name).toBe(handles);
    }
  });

  it("are missing where the element fills the rest", () => {
    const filling = (grow: number): StudioItem => ({
      ...widgetItem(),
      layoutRules: { grow },
    });
    expect(handlesIn("row", filling(1))).toBe("s");
    expect(handlesIn("column", filling(2))).toBe("e");
    expect(handlesIn("row", filling(0))).toBe("es");
  });

  it.each([
    "text",
    "multiline",
    "icon",
    "icon_sequence",
    "qrcode",
    "line",
    "polygon",
  ])("are missing for a primitive that keeps its size: %s", (type) => {
    expect(handlesIn("row", primitiveItem(type, type))).toBe("");
  });

  it("are missing for a locked element", () => {
    expect(handlesIn("grid", { ...widgetItem(), locked: true })).toBe("");
  });
});

describe("an element of a layout after a drag of a handle", () => {
  const display = { width: 400, height: 300 };
  const frame = { x: 40, y: 40, width: 100, height: 60 };
  const minimum = { width: 60, height: 48 };
  const resized = (
    item: StudioItem,
    handle: "e" | "s",
    dx: number,
    dy: number,
    from = frame,
    whole: SizeContext["whole"] = { width: 300, height: 200 }
  ) => {
    const context = { whole, limits: sizeLimits(item, display) };
    const start = { item, frame: from, minimum, context };
    return resizedInLayout(start, handle, dx, dy);
  };

  it("asks for whole pixels on one side only", () => {
    expect(resized(widgetItem(), "e", 25, 90)).toEqual({
      size: { key: "w", value: 125 },
      frame: { ...frame, width: 125 },
    });
    expect(resized(widgetItem(), "s", 25, 90)).toEqual({
      size: { key: "h", value: 150 },
      frame: { ...frame, height: 150 },
    });
  });

  it("asks for nothing when it is back where it was", () => {
    expect(resized(widgetItem(), "e", 0, 40)).toEqual({ frame });
  });

  it("is no smaller than its minimum, unless it was", () => {
    expect(resized(widgetItem(), "e", -90, 0).size?.value).toBe(60);
    const small = { ...frame, height: 20 };
    expect(resized(widgetItem(), "s", 0, -15, small)).toEqual({ frame: small });
    expect(resized(widgetItem(), "s", 0, 5, small).size?.value).toBe(25);
  });

  it.each<[string, LayoutRules, number, number]>([
    ["its own", { min_w: 80, max_w: 120, min_h: 50, max_h: 70 }, 80, 120],
    ["a share", { min_w: "25%", max_w: "50%" }, 75, 150],
    ["a contradictory one", { min_w: 100, max_w: 90 }, 100, 100],
    ["one below its minimum", { min_w: 5, max_w: 110 }, 60, 110],
  ])("stays within its limits: %s", (_name, layoutRules, least, most) => {
    const item = { ...widgetItem(), layoutRules };
    const widthAt = (dx: number) => resized(item, "e", dx, 0).frame.width;
    expect(widthAt(-95)).toBe(least);
    expect(widthAt(400)).toBe(most);
  });

  it("stores nothing at a limit that it has reached", () => {
    const item = { ...widgetItem(), layoutRules: { max_w: 100, max_h: "30%" } };
    expect(resized(item, "e", 50, 0)).toEqual({ frame });
    expect(resized(item, "s", 0, 50)).toEqual({ frame });
    // In a grid nobody knows what the share is of.
    expect(resized(item, "s", 0, 50, frame, {}).size?.value).toBe(110);
  });

  it("is no larger than the panel takes", () => {
    expect(resized(widgetItem(), "e", 5000, 0).size?.value).toBe(800);
    expect(resized(rectangleItem(), "e", 5000, 0).size?.value).toBe(5100);
  });
});
