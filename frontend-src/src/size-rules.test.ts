import { describe, expect, it } from "vitest";
import {
  shownSize,
  sizeAmountOf,
  sizeContext,
  sizeRule,
  sizeUnitOf,
  withUnit,
  type SizeKey,
  type SizeRule,
  type SizeUnit,
} from "./size-rules";
import { layoutChoiceOf, type LayoutChoice } from "./layout-controls";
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
    // Below 1000, with every digit that was typed and without an exponent.
    ["%", 999.5, "999.5%"],
    ["%", 1000, "999%"],
    ["%", 12.34567, "12.34567%"],
    ["%", 0.0000001, "0.0000001%"],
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
    const context = contextOf(textItem(), layout);
    expect(withUnit(key, unit, undefined, context)).toBe(rule);
  });

  it("starts from a usual size without a frame", () => {
    const hidden = contextOf(textItem("hidden"));
    expect(withUnit("w", "px", undefined, hidden)).toBe(100);
    expect(withUnit("w", "%", undefined, hidden)).toBe("100%");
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
    expect(withUnit("w", "%", undefined, context)).toBe(width);
    expect(withUnit("h", "%", undefined, context)).toBe(height);
  });

  /** The frame is 50 by 20, whatever the rule says, as after growing or shrinking. */
  it.each<[SizeKey, SizeUnit, SizeRule, LayoutChoice, number | string]>([
    ["w", "%", 100, "row", "50%"],
    ["w", "px", "40%", "row", 80],
    ["h", "%", 30, "column", "30%"],
    ["max_w", "%", 100, "row", "50%"],
    ["h", "px", "50%", "masonry", 50],
    ["w", "%", 0, "row", "0%"],
    ["w", "%", 0.1, "row", "1%"],
  ])("changes %s to %s from its own %s in a %s", (...row) => {
    const [key, unit, rule, layout, result] = row;
    const context = contextOf(textItem(), layout);
    expect(withUnit(key, unit, rule, context)).toBe(result);
  });

  const grid = { display: "grid", padding: 10, columns: 2 } as const;

  it.each<[ContainerItem["layoutRules"], object, SizeRule, string]>([
    [grid, {}, 40, "40%"],
    // Two columns of 95 beside a gap of 10; the gap is part of two cells.
    [{ ...grid, gap: 10 }, {}, 38, "40%"],
    [{ ...grid, gap: 4, column_gap: 10 }, {}, 38, "40%"],
    [{ ...grid, gap: 10 }, { span: 2 }, 100, "50%"],
    [{ ...grid, columns: 4 }, { span: 3 }, 75, "50%"],
    [{ ...grid, columns: 2 }, { span: 9 }, 100, "50%"],
    [{ ...grid, display: "masonry" }, {}, 40, "40%"],
    // Without a known width of the column, all of it.
    [{ ...grid, columns: ["2fr", "1fr"] }, {}, 40, "100%"],
  ])("measures a width in %s with %s", (rules, childRules, rule, result) => {
    const item: StudioItem = { ...textItem(), layoutRules: childRules };
    const layout = layoutChoiceOf(rules ?? {});
    const context = contextOf(item, layout, rules);
    expect(withUnit("w", "%", rule, context)).toBe(result);
    if (result !== "100%") {
      expect(withUnit("w", "px", result, context)).toBe(rule);
    }
  });

  it("counts a column without room as 0 wide, never as less", () => {
    const rules = { display: "grid", columns: 3, gap: 120 } as const;
    // The gaps need 240 of the 220 pixels; two cells still have one gap between them.
    const item: StudioItem = { ...textItem(), layoutRules: { span: 2 } };
    const context = contextOf(item, "grid", rules);
    expect(withUnit("w", "%", 60, context)).toBe("50%");
    expect(withUnit("w", "px", "50%", context)).toBe(60);
  });

  it("does not know the height of the cells of a grid", () => {
    const context = contextOf(textItem(), "grid", grid);
    expect(withUnit("h", "%", 40, context)).toBe("100%");
    expect(withUnit("h", "px", "40%", context)).toBe(20);
  });

  it("starts a limit from the share of the column that an element has", () => {
    const context = contextOf(textItem(), "grid", grid);
    expect(withUnit("min_w", "%", undefined, context)).toBe("50%");
    expect(withUnit("w", "%", undefined, context)).toBe("100%");
  });
});
