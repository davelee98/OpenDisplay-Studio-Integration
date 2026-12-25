import { describe, expect, it } from "vitest";
import {
  shownSize,
  sizeAmountOf,
  sizeContext,
  sizeRule,
  sizeUnitOf,
  withUnit,
  type SizeKey,
  type SizeUnit,
} from "./size-rules";
import type { LayoutChoice } from "./layout-controls";
import {
  containerItem,
  primitiveItem,
  textItem,
  widgetItem,
} from "./test-support";
import type { ContainerItem, StudioItem } from "./types";

const DISPLAY = { width: 400, height: 300 };
const BOUNDS = {
  row: { x: 100, y: 50, width: 220, height: 120 },
  text: { x: 110, y: 60, width: 50, height: 20 },
  widget: { x: 110, y: 60, width: 50, height: 20 },
};

const contextOf = (
  item: StudioItem = textItem(),
  layout: LayoutChoice = "row",
  layoutRules: ContainerItem["layoutRules"] = { display: "flex", padding: 10 }
) =>
  sizeContext(
    item,
    containerItem("row", [item], { layoutRules }),
    layout,
    DISPLAY,
    BOUNDS
  );

describe("the size of an element in an automatic container", () => {
  it.each([
    [undefined, "auto", null],
    ["auto", "auto", null],
    [0, "px", 0],
    [12.5, "px", 12.5],
    ["50%", "%", 50],
    ["12.5%", "%", 12.5],
  ] as const)("shows %s as %s with %s", (rule, unit, amount) => {
    expect(sizeUnitOf(rule)).toBe(unit);
    expect(sizeAmountOf(rule)).toBe(amount);
  });

  it.each<[SizeUnit, number, number | string]>([
    ["auto", 40, 40],
    ["px", 2.5, 2.5],
    ["px", -4, 0],
    ["px", 20000, 10000],
    ["%", 12.5, "12.5%"],
    ["%", 1200, "999%"],
    ["%", 0.0000001, "0%"],
  ])("stores %s with %s as %s", (unit, typed, rule) => {
    expect(sizeRule("w", unit, typed, contextOf())).toBe(rule);
  });

  it("limits an Inklet and an image to what Studio draws", () => {
    for (const item of [widgetItem(), primitiveItem("dlimg", "photo")]) {
      const context = contextOf(item);
      expect(sizeRule("w", "px", 5000, context)).toBe(800);
      expect(sizeRule("max_h", "px", 5000, context)).toBe(600);
    }
  });

  it("knows the frame inside the container", () => {
    const context = contextOf();
    expect(context.frame).toEqual({ x: 10, y: 10, width: 50, height: 20 });
    expect(shownSize("w", context)).toBe(50);
    expect(shownSize("max_h", context)).toBe(20);
    expect(shownSize("w", contextOf(textItem("new")))).toBeUndefined();
  });

  it.each<[SizeKey, SizeUnit, LayoutChoice, number | string | null]>([
    ["w", "auto", "row", null],
    ["w", "px", "row", 50],
    ["min_h", "px", "column", 20],
    // 50 of the 200 pixels inside the padding, and 20 of 100.
    ["w", "%", "row", "25%"],
    ["h", "%", "column", "20%"],
    ["h", "%", "masonry", "20%"],
    // An element fills its cells and its column, so all of them is the size it has.
    ["w", "%", "masonry", "100%"],
    ["w", "%", "grid", "100%"],
    ["h", "%", "grid", "100%"],
  ])("changes %s to %s in a %s without a jump", (key, unit, layout, rule) => {
    expect(withUnit(key, unit, contextOf(textItem(), layout))).toBe(rule);
  });

  it("starts from a usual size without a frame", () => {
    const hidden = contextOf(textItem("hidden"));
    expect(withUnit("w", "px", hidden)).toBe(100);
    expect(withUnit("w", "%", hidden)).toBe("100%");
  });

  it.each([
    [undefined, "23%", "17%"],
    [[10, 60], "50%", "20%"],
    [[10, 40, 90, 80], "50%", "100%"],
  ] as const)("takes a padding of %s off", (padding, width, height) => {
    const layoutRules = {
      display: "flex" as const,
      ...(padding && { padding: [...padding] as [number, number] }),
    };
    const context = contextOf(textItem(), "row", layoutRules);
    expect(withUnit("w", "%", context)).toBe(width);
    expect(withUnit("h", "%", context)).toBe(height);
  });
});
