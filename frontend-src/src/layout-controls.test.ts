import { describe, expect, it } from "vitest";
import {
  arrangementFields,
  childFields,
  containerLayoutOf,
  customRules,
  layoutChoiceOf,
  planLayoutChange,
  setLayoutRule,
  type ContainerLayout,
  type LayoutChoice,
  type LayoutRules,
} from "./layout-controls";
import type { LayoutRuleValues } from "./layout-schema";
import { removeMisplacedRules } from "./misplaced-rules";
import { strings } from "./strings";
import { german } from "./strings.de";
import { polish } from "./strings.pl";
import { containerItem, textItem, widgetItem } from "./test-support";
import type { ContainerItem, StudioItem } from "./types";

const box = (
  layoutRules: ContainerItem["layoutRules"],
  children: StudioItem[] = []
): ContainerItem => containerItem("Sensors", children, { layoutRules });

/** Every setting a container can have in a mode, as somebody wrote it in YAML. */
const AUTHORED: Record<LayoutChoice, ContainerItem["layoutRules"]> = {
  row: {
    display: "flex",
    wrap: true,
    justify: "center",
    align: "end",
    gap: 4,
    row_gap: 2.5,
    padding: [8, 16],
    w: "50%",
    aspect_ratio: 2,
  },
  column: {
    display: "flex",
    direction: "column",
    justify: "end",
    gap: 4,
    row_gap: 2.5,
    padding: [8, 16],
    w: "50%",
    aspect_ratio: 2,
  },
  grid: {
    display: "grid",
    columns: ["2fr", "1fr", "1fr"],
    rows: ["1fr", "2fr"],
    gap: 4,
    row_gap: 2.5,
    padding: [8, 16],
    w: "50%",
    aspect_ratio: 2,
  },
  masonry: {
    display: "masonry",
    columns: 5,
    gap: 4,
    row_gap: 2.5,
    padding: [8, 16],
    w: "50%",
    aspect_ratio: 2,
  },
};
const KEPT = {
  gap: 4,
  row_gap: 2.5,
  padding: [8, 16],
  w: "50%",
  aspect_ratio: 2,
};
const TRACKS = ["columns 2fr 1fr 1fr", "rows 1fr 2fr"];

const plan = (from: LayoutChoice, to: LayoutChoice, children?: StudioItem[]) =>
  planLayoutChange(box(AUTHORED[from], children), to);
const lost = ({ discarded }: ReturnType<typeof planLayoutChange>): string[] =>
  discarded.map(({ rule }) => `${rule.key} ${rule.text}`);

describe("changing how a container arranges its elements", () => {
  it.each<[LayoutChoice, LayoutChoice, object, string[]]>([
    ["row", "row", AUTHORED.row ?? {}, []],
    ["row", "column", { ...AUTHORED.row, direction: "column" }, []],
    ["row", "grid", { display: "grid", columns: 2, ...KEPT }, []],
    ["row", "masonry", { display: "masonry", columns: 2, ...KEPT }, []],
    ["column", "row", { display: "flex", justify: "end", ...KEPT }, []],
    ["column", "column", AUTHORED.column ?? {}, []],
    ["column", "grid", { display: "grid", columns: 2, ...KEPT }, []],
    ["column", "masonry", { display: "masonry", columns: 2, ...KEPT }, []],
    ["grid", "row", { display: "flex", ...KEPT }, TRACKS],
    [
      "grid",
      "column",
      { display: "flex", direction: "column", ...KEPT },
      TRACKS,
    ],
    ["grid", "grid", AUTHORED.grid ?? {}, []],
    ["grid", "masonry", { display: "masonry", columns: 3, ...KEPT }, TRACKS],
    ["masonry", "row", { display: "flex", ...KEPT }, []],
    [
      "masonry",
      "column",
      { display: "flex", direction: "column", ...KEPT },
      [],
    ],
    ["masonry", "grid", { display: "grid", columns: 5, ...KEPT }, []],
    ["masonry", "masonry", AUTHORED.masonry ?? {}, []],
  ])("from %s to %s", (from, to, rules, discarded) => {
    const container = box(AUTHORED[from]);
    const before = structuredClone(container);

    const planned = planLayoutChange(container, to);

    expect(planned.rules).toEqual(rules);
    expect(lost(planned)).toEqual(discarded);
    expect(container).toEqual(before);
    expect(layoutChoiceOf(planned.rules ?? {})).toBe(to);
  });

  it.each<[LayoutChoice, object]>([
    ["row", { display: "flex" }],
    ["column", { display: "flex", direction: "column" }],
    ["grid", { display: "grid", columns: 2 }],
    ["masonry", { display: "masonry", columns: 2 }],
  ])("a new %s starts with a gap and a padding", (to, rules) => {
    const planned = planLayoutChange(box(undefined), to);
    expect(planned).toEqual({
      rules: { gap: 8, padding: 8, ...rules },
      discarded: [],
    });
    const nested = planLayoutChange(box({ w: 40, h: "50%" }), to);
    expect(nested.rules).toEqual({ ...planned.rules, w: 40, h: "50%" });
  });

  it("an absolute container keeps only what it asks of the one around it", () => {
    const children = [{ ...widgetItem("Clock"), layoutRules: { grow: 2 } }];
    const planned = planLayoutChange(box(AUTHORED.grid, children), "absolute");
    expect(planned.rules).toEqual({ w: "50%", aspect_ratio: 2 });
    expect(planned.discarded.map(({ item }) => item)).toContain("Clock");
    const [columns, rows] = TRACKS;
    expect(lost(planned)).toEqual([columns, "padding 8 16", rows, "grow 2"]);
    const plain = planLayoutChange(box({ display: "flex" }), "absolute");
    expect(plain).toEqual({ rules: undefined, discarded: [] });
  });

  it("knows an absolute container from one with a layout", () => {
    expect(containerLayoutOf({})).toBe("absolute");
    expect(containerLayoutOf({ w: 40 })).toBe("absolute");
    expect(containerLayoutOf({ display: "flex" })).toBe("row");
    expect(containerLayoutOf({ display: "grid" })).toBe("grid");
  });

  it("names the settings of the elements that only YAML can give back", () => {
    const children = [
      { ...textItem("Label"), layoutRules: { grow: 1, w: 40 } },
      {
        ...widgetItem("Clock"),
        layoutRules: { grow: 2, shrink: 0, aspect_ratio: 1.5 },
      },
      {
        ...containerItem("Inner"),
        layoutRules: { align_self: "end" as const },
      },
    ];
    const planned = plan("row", "grid", children);
    expect(
      planned.discarded.map(({ item, rule }) => [item, rule.key, rule.text])
    ).toEqual([
      ["Clock", "grow", "2"],
      ["Clock", "shrink", "0"],
      ["Inner", "align_self", "end"],
    ]);
    expect(plan("row", "column", children).discarded).toEqual([]);
  });

  it("does not name what an element keeps for its own elements", () => {
    const nested = containerItem("Nested", [], {
      layoutRules: {
        display: "grid",
        columns: ["2fr", "1fr"],
        rows: 2,
        padding: [1, 2],
        shrink: 0,
      },
    });
    const container = box({ display: "flex" }, [nested]);
    expect(planLayoutChange(container, "column").discarded).toEqual([]);
    expect(lost(planLayoutChange(container, "grid"))).toEqual(["shrink 0"]);
  });

  it("does not ask about settings with a control of their own", () => {
    const child = {
      ...widgetItem("Clock"),
      layoutRules: { span: 2, row_span: 3, w: 10 },
    };
    const container = box({ display: "grid", columns: 4 }, [child]);
    expect(planLayoutChange(container, "row").discarded).toEqual([]);
  });

  it("names every custom setting that the change takes away", () => {
    const child = {
      ...widgetItem("Clock"),
      layoutRules: { grow: 2, shrink: 3, align_self: "center" as const },
    };
    const row = box({ display: "flex" }, [child]);
    const planned = planLayoutChange(row, "masonry");
    row.layoutRules = planned.rules;
    removeMisplacedRules([row]);
    const [clock] = row.children;
    expect(planned.discarded).toHaveLength(3);
    expect(clock?.layoutRules).toEqual({});
  });
});

describe("settings that no control can show", () => {
  it("lists tracks, one padding per side and rules without a control", () => {
    expect(
      customRules(box({ ...AUTHORED.grid, display: "grid", columns: ["2fr"] }))
    ).toEqual([
      { key: "columns", text: "2fr", replacement: 1 },
      { key: "padding", text: "8 16", replacement: 8 },
      { key: "rows", text: "1fr 2fr" },
      { key: "aspect_ratio", text: "2" },
    ]);
  });

  it("does not list what a control shows", () => {
    expect(
      customRules(
        box({ display: "flex", grow: 1, gap: 2.5, padding: 3, w: "12.5%" })
      )
    ).toEqual([]);
    expect(customRules(widgetItem())).toEqual([]);
  });

  it("lists `shrink: 0` unless it holds the pixels along a row or a column", () => {
    const listed = (rules: LayoutRules, around?: ContainerLayout) =>
      customRules({ ...textItem(), layoutRules: rules }, around);
    const wide = { w: 90, shrink: 0 };
    expect(listed(wide, "row")).toEqual([]);
    expect(listed({ h: 90, shrink: 0 }, "column")).toEqual([]);
    const shrink = [{ key: "shrink", text: "0" }];
    expect(listed(wide, "column")).toEqual(shrink);
    expect(listed(wide)).toEqual(shrink);
    expect(listed({ w: "50%", shrink: 0 }, "row")).toEqual(shrink);
    expect(listed({ w: 90, shrink: 0.5 }, "row")).toEqual([
      { key: "shrink", text: "0.5" },
    ]);
  });

  it("shows a fraction as it was written", () => {
    expect(
      customRules(box({ display: "grid", columns: 2, grow: 0.25 }))
    ).toEqual([{ key: "grow", text: "0.25" }]);
  });
});

describe("changing one setting", () => {
  const edited = (
    rules: ContainerItem["layoutRules"],
    key: keyof LayoutRuleValues,
    value: unknown
  ) => {
    const container = box(rules);
    setLayoutRule(container, key, value);
    return container.layoutRules;
  };

  it("leaves every other setting as it was written", () => {
    expect(edited(AUTHORED.grid, "gap", 12)).toEqual({
      ...AUTHORED.grid,
      gap: 12,
    });
    // `justify` is written with its default, which only an edit of it removes.
    expect(edited({ display: "flex", justify: "start" }, "wrap", true)).toEqual(
      { display: "flex", justify: "start", wrap: true }
    );
  });

  it.each<[keyof LayoutRuleValues, unknown]>([
    ["gap", 0],
    ["padding", 0],
    ["row_gap", null],
    ["column_gap", undefined],
    ["wrap", false],
    ["justify", "start"],
    ["align", "stretch"],
    ["aspect_ratio", null],
  ])("takes %s out when it is %s again", (key, value) => {
    const rules = { ...AUTHORED.row, display: "flex" as const, column_gap: 9 };
    const rest = Object.fromEntries(
      Object.entries(rules).filter(([name]) => name !== key)
    );
    expect(edited(rules, key, value)).toEqual(rest);
  });

  it.each<[keyof LayoutRuleValues, unknown, unknown]>([
    ["w", "12.5%", "auto"],
    ["max_h", 40, null],
    ["span", 3, 1],
    ["row_span", 2, 1],
    ["grow", 1, 0],
  ])("changes only %s of an arranged element", (key, value, usual) => {
    const layoutRules = { aspect_ratio: 2, min_w: "auto" as const };
    const item: StudioItem = { ...textItem(), layoutRules: { ...layoutRules } };
    setLayoutRule(item, key, value);
    expect(item.layoutRules).toEqual({ ...layoutRules, [key]: value });
    setLayoutRule(item, key, usual);
    expect(item.layoutRules).toEqual(layoutRules);
  });

  it("gives an element its first rule, and takes the last one away", () => {
    const item: StudioItem = textItem();
    setLayoutRule(item, "w", null);
    expect(item).toEqual(textItem());
    setLayoutRule(item, "w", 40);
    expect(item.layoutRules).toEqual({ w: 40 });
    setLayoutRule(item, "w", null);
    expect(item).toEqual(textItem());
  });

  it("always keeps the columns that the layout needs", () => {
    expect(edited(AUTHORED.grid, "columns", 2)).toMatchObject({ columns: 2 });
  });
});

describe("the controls of an arranged element", () => {
  const keys = (choice: LayoutChoice, item: StudioItem = textItem()) =>
    childFields(choice, item).map(({ key }) => key);

  it("offers spans in a grid and the rest of the line in a row and a column", () => {
    expect(keys("row")).toEqual(["grow"]);
    expect(keys("column")).toEqual(["grow"]);
    expect(keys("grid")).toEqual(["span", "row_span"]);
    expect(keys("masonry")).toEqual([]);
  });

  it("does not offer the switch for a share that it cannot show", () => {
    expect(keys("row", { ...textItem(), layoutRules: { grow: 2 } })).toEqual(
      []
    );
    expect(keys("row", { ...textItem(), layoutRules: { grow: 1 } })).toEqual([
      "grow",
    ]);
  });
});

describe("the controls of a row and a column", () => {
  const keys = (choice: LayoutChoice) =>
    arrangementFields(choice).map(({ key, label }) => [label, key]);

  it("name the direction on the display and not the property", () => {
    expect(keys("row").slice(0, 2)).toEqual([
      ["Horizontal", "justify"],
      ["Vertical", "align"],
    ]);
    expect(keys("column").slice(0, 2)).toEqual([
      ["Horizontal", "align"],
      ["Vertical", "justify"],
    ]);
  });

  it("offers columns instead in a grid and a masonry", () => {
    expect(keys("grid")).toEqual([["Columns", "columns"]]);
    expect(keys("masonry")).toEqual([["Columns", "columns"]]);
  });
});

describe("the names of the fields", () => {
  it.each([
    ["English", strings],
    ["German", german],
    ["Polish", polish],
  ])("tell the gaps and the columns apart in %s", (_language, text) => {
    const { gap, rowGap, columnGap, columns } = text.layoutRules ?? {};
    expect(new Set([gap, rowGap, columnGap, columns]).size).toBe(4);
  });
});
