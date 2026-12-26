import { describe, expect, it } from "vitest";
import {
  askForPlaces,
  insertAt,
  groupRefusal,
  insertionRefusal,
  moveInTree,
  moveNeedsPlaces,
  moveRefusal,
  newArrival,
  refusalText,
  rulesLostBy,
  type Places,
  type TreeMove,
} from "./automatic-children";
import { MAX_DEPTH } from "./stored-limits";
import type { LayoutRules } from "./layout-controls";
import { removeMisplacedRules } from "./misplaced-rules";
import {
  containerItem,
  dashboardWith,
  primitiveDefinitions,
  primitiveItem,
  rectangleItem,
  textItem,
  widgetDefinition,
  widgetItem,
} from "./test-support";
import { findItem, isContainer, listPosition, locate } from "./tree";
import type {
  ComposePreviewResponse,
  ContainerItem,
  Dashboard,
  ItemBounds,
  StudioItem,
} from "./types";

const LAYOUTS: Record<string, LayoutRules> = {
  row: { display: "flex" },
  column: { display: "flex", direction: "column" },
  grid: { display: "grid", columns: 2 },
  masonry: { display: "masonry", columns: 2 },
};

const layout = (
  id: string,
  children: StudioItem[],
  rules: LayoutRules = LAYOUTS.row,
  overrides: Partial<ContainerItem> = {}
): ContainerItem =>
  containerItem(id, children, {
    layoutRules: rules as ContainerItem["layoutRules"],
    ...overrides,
  });

const withRules = (item: StudioItem, layoutRules: LayoutRules): StudioItem => ({
  ...item,
  layoutRules: layoutRules as StudioItem["layoutRules"],
});

const childrenOf = (dashboard: Dashboard, id: string): string[] => {
  const found = findItem(dashboard.items, id);
  return found && isContainer(found)
    ? found.children.map((item) => item.id)
    : [];
};
const rulesOf = (dashboard: Dashboard, id: string) =>
  findItem(dashboard.items, id)?.layoutRules;

/** What the app does with a move: one edit, after which no rule is where it means nothing. */
const move = (dashboard: Dashboard, to: TreeMove, places?: Places): void => {
  moveInTree(dashboard, to, primitiveDefinitions, places);
  removeMisplacedRules(dashboard.items);
};

describe("putting an element into an automatic container", () => {
  it.each(Object.keys(LAYOUTS))("keeps the drawn size in a %s", (name) => {
    const dashboard = dashboardWith([
      layout("box", [textItem("a"), textItem("b")], LAYOUTS[name]),
      widgetItem("clock"),
      rectangleItem("rect"),
      textItem("label"),
    ]);
    for (const itemId of ["clock", "rect", "label"]) {
      move(dashboard, { itemId, targetId: "a", edge: "after" });
    }
    expect(childrenOf(dashboard, "box")).toEqual([
      "a",
      "label",
      "rect",
      "clock",
      "b",
    ]);
    const hasColumns = name === "grid" || name === "masonry";
    expect(rulesOf(dashboard, "clock")).toEqual(
      hasColumns ? { h: 100 } : { w: 200, h: 100 }
    );
    expect(rulesOf(dashboard, "rect")).toEqual(
      hasColumns ? { h: 50 } : { w: 100, h: 50 }
    );
    expect(rulesOf(dashboard, "label")).toBeUndefined();
  });

  it("goes in before, after and at the end, and counts hidden elements", () => {
    const hidden = { ...textItem("hidden"), hidden: true };
    const start = () =>
      dashboardWith([
        layout("row", [textItem("a"), hidden, textItem("b")]),
        textItem("new"),
      ]);
    const after = (targetId: string, edge: TreeMove["edge"]) => {
      const dashboard = start();
      move(dashboard, { itemId: "new", targetId, edge });
      return childrenOf(dashboard, "row");
    };
    expect(after("a", "before")).toEqual(["new", "a", "hidden", "b"]);
    expect(after("hidden", "before")).toEqual(["a", "new", "hidden", "b"]);
    expect(after("hidden", "after")).toEqual(["a", "hidden", "new", "b"]);
    expect(after("row", "inside")).toEqual(["a", "hidden", "b", "new"]);
  });

  it("gives a nested layout its size, and an absolute container keeps its own", () => {
    const dashboard = dashboardWith([
      layout("outer", []),
      layout("inner", [textItem()], { ...LAYOUTS.grid, gap: 3 }),
      containerItem("plain", []),
    ]);
    for (const itemId of ["inner", "plain"]) {
      move(dashboard, { itemId, targetId: "outer", edge: "inside" });
    }
    expect(rulesOf(dashboard, "inner")).toEqual({
      display: "grid",
      columns: 2,
      gap: 3,
      w: 200,
      h: 120,
    });
    expect(rulesOf(dashboard, "plain")).toBeUndefined();
  });

  it("starts a new Inklet with the size of its package, and a new shape with its own", () => {
    const definition = widgetDefinition("sensor-card");
    const clock = widgetItem("clock");
    clock.widget.type = definition.id;
    const dashboard = dashboardWith([layout("row", [textItem("a")])]);
    const arrivals = [clock, rectangleItem("rect")].map((item) =>
      newArrival(item, [definition])
    );
    insertAt(dashboard, arrivals, "row", 0, primitiveDefinitions);
    expect(childrenOf(dashboard, "row")).toEqual(["clock", "rect", "a"]);
    expect(findItem(dashboard.items, "clock")).toMatchObject({
      widget: { fallbackSize: definition.layout.defaultSize },
    });
    expect(rulesOf(dashboard, "clock")).toBeUndefined();
    expect(rulesOf(dashboard, "rect")).toEqual({ w: 100, h: 50 });
  });
});

describe("what a container refuses", () => {
  const refusalOf = (item: StudioItem, box: ContainerItem) => {
    const dashboard = dashboardWith([box, item]);
    const before = structuredClone(dashboard);
    const to: TreeMove = { itemId: item.id, targetId: box.id, edge: "inside" };
    const refusal = moveRefusal(dashboard, to, primitiveDefinitions);
    move(dashboard, to);
    if (refusal) expect(dashboard).toEqual(before);
    else expect(childrenOf(dashboard, box.id)).toContain(item.id);
    return refusal && refusalText(refusal);
  };

  it("names the element and the reason, and what helps", () => {
    const pattern = primitiveItem("rectangle_pattern", "Pattern");
    const turned = primitiveItem("text", "Turned", { rotation: 90 });
    const driven = { ...textItem("Label"), expressions: { x: "{{ 5 }}" } };
    const half = { ...textItem("Half"), expressions: { x: "1{{ 5 }}" } };
    expect(refusalOf(pattern, layout("box", []))).toBe(
      "Pattern cannot be in a row. Its type needs a fixed place. Group it first."
    );
    expect(refusalOf(turned, layout("box", [], LAYOUTS.column))).toBe(
      "Turned cannot be in a column. It is rotated. Group it first."
    );
    expect(refusalOf(driven, layout("box", [], LAYOUTS.grid))).toBe(
      "Label cannot be in a grid. An expression sets its X. Group it first."
    );
    // The place of a container cannot be added to this one, so a group does not help.
    expect(refusalOf(half, layout("box", [], LAYOUTS.masonry))).toBe(
      "Half cannot be in a masonry. An expression sets its X."
    );
    expect(refusalOf(pattern, containerItem("box", []))).toBeUndefined();
    const group = containerItem("group", [turned, half], { grouped: true });
    expect(refusalOf(group, layout("box", []))).toBeUndefined();
  });

  it("is only a template that no container can have if the container is absolute", () => {
    const statement = "{% if true %}5{% endif %}";
    const withTemplate = (item: StudioItem, field: string): StudioItem => ({
      ...item,
      expressions: { [field]: statement },
    });
    const into = (item: StudioItem) =>
      refusalOf(item, containerItem("box", []));
    expect(into(withTemplate(widgetItem("Clock"), "visible"))).toBe(
      "Clock cannot be in a container. Its visibility is not a single expression."
    );
    expect(into(withTemplate(textItem("Half"), "x"))).toBe(
      "Half cannot be in a container. Its X is not a single expression."
    );
    const shape = primitiveItem("polygon", "Shape");
    expect(into({ ...shape, expressions: { points: "{{ [] }}" } })).toBe(
      "Shape cannot be in a container. An expression sets its Points."
    );
    expect(into(withTemplate(textItem("Label"), "size"))).toBeUndefined();
    const single = { x: "{{ 5 }}", visible: "{{ true }}" };
    expect(into({ ...textItem(), expressions: single })).toBeUndefined();
  });

  it("keeps such an element out of a new group as well", () => {
    const hidden = {
      ...containerItem("Panel", []),
      expressions: { visible: "{% if true %}1{% endif %}" },
    };
    const dashboard = dashboardWith([hidden, textItem("Label")]);
    const refusal = (...ids: string[]) =>
      groupRefusal(dashboard, ids, primitiveDefinitions);
    expect(refusal("Panel", "Label")).toMatchObject({
      reason: "placement",
      element: { name: "Panel" },
      layout: "absolute",
    });
    // A container alone becomes a group itself, so nothing is around it afterwards.
    expect(refusal("Panel")).toBeUndefined();
    expect(refusal("Label")).toBeUndefined();
  });

  it("takes nothing while it is locked", () => {
    const locked = layout("Strip", [], LAYOUTS.row, { locked: true });
    expect(refusalOf(textItem(), locked)).toBe(
      "Strip is locked. Unlock it to put something into it."
    );
  });

  it("does not nest containers deeper than the backend allows", () => {
    const nested = (levels: number, inside: StudioItem[]): ContainerItem =>
      containerItem(
        `level-${levels}`,
        levels > 1 ? [nested(levels - 1, inside)] : inside
      );
    const dashboard = dashboardWith([
      nested(MAX_DEPTH - 2, [layout("deep", [])]),
    ]);
    const refusal = (item: StudioItem) =>
      insertionRefusal(dashboard, [item], "deep", primitiveDefinitions)?.reason;
    expect(refusal(textItem())).toBeUndefined();
    expect(refusal(containerItem("one", [textItem()]))).toBeUndefined();
    expect(refusal(containerItem("two", [containerItem("in")]))).toBe("depth");
  });

  it("does not add a second debug grid, anywhere", () => {
    const grid = primitiveItem("debug_grid", "grid");
    const other = containerItem("other", [{ ...grid, id: "copy" }]);
    const has = dashboardWith([containerItem("box", [grid])]);
    const refusal = (item: StudioItem, dashboard = has, isMove = false) =>
      insertionRefusal(dashboard, [item], undefined, primitiveDefinitions, {
        isMove,
      });

    expect(refusal(other)).toEqual({ reason: "second-grid" });
    // A copied one still has the id of the original.
    expect(refusal(grid)).toEqual({ reason: "second-grid" });
    expect(refusal(grid, has, true)).toBeUndefined();
    expect(refusal(grid, dashboardWith([]))).toBeUndefined();
    expect(refusalText({ reason: "second-grid" })).toMatch(/only one debug/);
  });

  it("does not put a container into itself", () => {
    const dashboard = dashboardWith([layout("outer", [layout("inner", [])])]);
    const before = structuredClone(dashboard);
    move(dashboard, { itemId: "outer", targetId: "inner", edge: "inside" });
    expect(dashboard).toEqual(before);
  });
});

describe("moving within and between automatic containers", () => {
  it("reorders without touching a rule", () => {
    const wide = withRules(textItem("a"), { w: 40, grow: 2 });
    const dashboard = dashboardWith([
      layout("row", [wide, textItem("b"), textItem("c")]),
    ]);
    const to: TreeMove = { itemId: "a", targetId: "c", edge: "after" };
    expect(rulesLostBy(dashboard.items, to)).toEqual([]);
    move(dashboard, to);
    expect(childrenOf(dashboard, "row")).toEqual(["b", "c", "a"]);
    expect(rulesOf(dashboard, "a")).toEqual({ w: 40, grow: 2 });
    expect(listPosition(dashboard.items, "a")).toEqual({ place: 3, count: 3 });
    move(dashboard, { itemId: "a", targetId: "row", edge: "inside" });
    move(dashboard, { itemId: "a", targetId: "b", edge: "before" });
    expect(childrenOf(dashboard, "row")).toEqual(["a", "b", "c"]);
  });

  it("keeps what the new layout knows and names what only YAML can give back", () => {
    const rules = { w: "50%", h: 30, grow: 2, align_self: "end" } as const;
    const start = () =>
      dashboardWith([
        layout("row", [withRules(widgetItem("clock"), { ...rules })]),
        layout("column", [], LAYOUTS.column),
        layout("grid", [], LAYOUTS.grid),
        containerItem("plain", []),
      ]);
    const into = (targetId: string) => {
      const dashboard = start();
      const to: TreeMove = { itemId: "clock", targetId, edge: "inside" };
      const lost = rulesLostBy(dashboard.items, to);
      move(dashboard, to);
      expect(childrenOf(dashboard, targetId)).toEqual(["clock"]);
      return {
        lost: lost.map(({ item, rule }) => `${item} ${rule.key} ${rule.text}`),
        rules: rulesOf(dashboard, "clock"),
      };
    };
    expect(into("column")).toEqual({ lost: [], rules });
    const lost = ["clock grow 2", "clock align_self end"];
    expect(into("grid")).toEqual({ lost, rules: { w: "50%", h: 30 } });
    expect(into("plain")).toEqual({ lost, rules: undefined });
  });

  it("lets a size that holds go where it is not along the direction", () => {
    const held = { w: 90, h: 30, shrink: 0 };
    const into = (targetId: string) => {
      const dashboard = dashboardWith([
        layout("row", [withRules(widgetItem("clock"), { ...held })]),
        layout("other", []),
        layout("column", [], LAYOUTS.column),
        layout("grid", [], LAYOUTS.grid),
      ]);
      const to: TreeMove = { itemId: "clock", targetId, edge: "inside" };
      expect(rulesLostBy(dashboard.items, to)).toEqual([]);
      move(dashboard, to);
      return rulesOf(dashboard, "clock");
    };
    expect(into("other")).toEqual(held);
    expect(into("column")).toEqual({ w: 90, h: 30 });
    expect(into("grid")).toEqual({ w: 90, h: 30 });
  });

  it("leaves an Inklet without a size without one", () => {
    const dashboard = dashboardWith([
      layout("row", [widgetItem("clock")]),
      layout("grid", [], LAYOUTS.grid),
    ]);
    move(dashboard, { itemId: "clock", targetId: "grid", edge: "inside" });
    expect(rulesOf(dashboard, "clock")).toBeUndefined();
  });
});

describe("taking an element out of an automatic container", () => {
  const bounds: Record<string, ItemBounds> = {
    row: { x: 100, y: 50, width: 200, height: 120 },
    clock: { x: 180, y: 60, width: 90, height: 40 },
    fixed: { x: 110, y: 60, width: 60, height: 60 },
    deep: { x: 115, y: 65, width: 30, height: 20 },
  };
  /** The row with its elements where `bounds` has them, as the backend stores them. */
  const freedRow = (children: StudioItem[]): Places => ({
    bounds,
    freed: [{ container: containerItem("row", children), changed: [] }],
  });
  const clockThere = {
    ...withRules(widgetItem("clock"), { w: 90 }),
    frame: { x: 80, y: 10, width: 90, height: 40 },
  };
  const start = () =>
    dashboardWith([
      layout("row", [
        containerItem("fixed", [rectangleItem("deep")], { x: 7, y: 7 }),
        withRules(widgetItem("clock"), { w: 90 }),
      ]),
      containerItem("plain", [textItem("a")], { x: 20, y: 30 }),
    ]);
  const frameOf = (dashboard: Dashboard, id: string) => {
    const item = findItem(dashboard.items, id);
    return item?.kind === "widget" ? item.frame : undefined;
  };

  it("stays where it is on the display, and asks for no size", () => {
    const top = start();
    const toTop: TreeMove = {
      itemId: "clock",
      targetId: "row",
      edge: "before",
    };
    expect(moveNeedsPlaces(top.items, toTop)).toBe(true);
    move(top, toTop, freedRow([clockThere]));
    expect(top.items.map(({ id }) => id)).toEqual(["row", "clock", "plain"]);
    expect(frameOf(top, "clock")).toEqual(bounds.clock);
    expect(rulesOf(top, "clock")).toBeUndefined();

    const plain = start();
    move(
      plain,
      { itemId: "clock", targetId: "a", edge: "after" },
      freedRow([clockThere])
    );
    expect(childrenOf(plain, "plain")).toEqual(["clock", "a"]);
    expect(frameOf(plain, "clock")).toEqual({
      ...bounds.clock,
      x: 160,
      y: 30,
    });
  });

  it("keeps the place of a text that is much longer than the display", () => {
    const label = textItem("label");
    const value = "The garbage is collected on Tuesday. ".repeat(20);
    label.primitive = { ...label.primitive, value };
    const dashboard = dashboardWith([layout("row", [label])]);
    const toTop: TreeMove = { itemId: "label", targetId: "", edge: "inside" };
    move(dashboard, toTop, freedRow([label]));
    // 10, 10 in a row that begins at 100, 50.
    expect(findItem(dashboard.items, "label")).toMatchObject({
      primitive: { x: 110, y: 60 },
    });
  });

  it("knows where a container is that a layout has placed", () => {
    const into = start();
    const toFixed: TreeMove = {
      itemId: "clock",
      targetId: "fixed",
      edge: "inside",
    };
    move(into, toFixed, freedRow([clockThere]));
    expect(childrenOf(into, "fixed")).toEqual(["deep", "clock"]);
    expect(frameOf(into, "clock")).toEqual({ ...bounds.clock, x: 70, y: 0 });

    const out = start();
    const toRoot: TreeMove = { itemId: "deep", targetId: "", edge: "inside" };
    expect(moveNeedsPlaces(out.items, toRoot)).toBe(true);
    move(out, toRoot, { bounds, freed: [] });
    // It lies at (20, 30) in the container, which is at (110, 60) on the display.
    expect(findItem(out.items, "deep")).toMatchObject({
      primitive: { x_start: 130, y_start: 90 },
    });
  });

  it("goes as far as it was dragged on the canvas", () => {
    const by = { x: -60, y: 100 };
    const top = start();
    move(
      top,
      { itemId: "clock", targetId: "", edge: "inside", by },
      freedRow([clockThere])
    );
    expect(top.items.map(({ id }) => id)).toEqual(["row", "plain", "clock"]);
    expect(frameOf(top, "clock")).toEqual({ ...bounds.clock, x: 120, y: 160 });

    const plain = start();
    move(
      plain,
      { itemId: "clock", targetId: "plain", edge: "inside", by },
      freedRow([clockThere])
    );
    expect(childrenOf(plain, "plain")).toEqual(["a", "clock"]);
    expect(frameOf(plain, "clock")).toMatchObject({ x: 100, y: 130 });
  });

  it("moves in an absolute container that a layout has placed", () => {
    const dashboard = start();
    const { x_start, y_start } = rectangleItem("deep").primitive;
    const by = { x: 9, y: -4 };
    const drag: TreeMove = {
      itemId: "deep",
      targetId: "fixed",
      edge: "inside",
      by,
    };
    expect(moveNeedsPlaces(dashboard.items, drag)).toBe(false);
    move(dashboard, drag);
    expect(findItem(dashboard.items, "deep")).toMatchObject({
      primitive: { x_start: Number(x_start) + 9, y_start: Number(y_start) - 4 },
    });
    // The backend accepts a place up to one display before it.
    move(dashboard, { ...drag, by: { x: -5000, y: 0 } });
    const { width } = dashboard.display;
    expect(findItem(dashboard.items, "deep")).toMatchObject({
      primitive: { x_start: -width },
    });
  });

  it("comes back to where a place can be stored", () => {
    const dashboard = start();
    const far = { ...clockThere, frame: { ...bounds.clock, y: 900 } };
    move(
      dashboard,
      { itemId: "clock", targetId: "", edge: "inside" },
      freedRow([far])
    );
    expect(frameOf(dashboard, "clock")?.y).toBe(600);
  });

  it("needs no places where nothing is arranged or everything is", () => {
    const { items } = start();
    const needs = (itemId: string, targetId: string) =>
      moveNeedsPlaces(items, { itemId, targetId, edge: "inside" });
    expect(needs("a", "")).toBe(false);
    expect(needs("a", "row")).toBe(false);
    expect(needs("row", "plain")).toBe(false);
    expect(needs("deep", "fixed")).toBe(false);
    expect(needs("a", "fixed")).toBe(true);
  });

  it("asks once for each container, and only with a picture", async () => {
    const dashboard = start();
    const picture = { itemBounds: bounds } as unknown as ComposePreviewResponse;
    const asked: string[] = [];
    const free = async (id: string) => {
      asked.push(id);
      return { container: containerItem(id), changed: [] };
    };
    const ids = ["clock", "fixed", "deep", "a"];
    const places = await askForPlaces(
      dashboard,
      ids,
      async () => picture,
      free
    );
    expect(asked).toEqual(["row"]);
    expect(places?.bounds).toBe(bounds);
    const nothing = async () => undefined;
    expect(await askForPlaces(dashboard, ids, nothing, free)).toBeUndefined();
  });

  it("stores a place that the backend accepts, also of what is given by corners or points", () => {
    const line = primitiveItem("line", "line");
    line.primitive = { ...line.primitive, x_start: 790, x_end: 20 };
    const polygon = primitiveItem("polygon", "polygon");
    const points = [
      [-390, 0],
      [10, 0],
      [10, 590],
    ];
    polygon.primitive = { ...polygon.primitive, points };
    const dashboard = dashboardWith([
      containerItem("out", [line, polygon], { x: 30, y: 30 }),
      containerItem("in", [], { x: 50, y: 0 }),
    ]);
    expect(dashboard.display).toMatchObject({ width: 400, height: 300 });
    move(dashboard, { itemId: "line", targetId: "", edge: "inside" });
    move(dashboard, { itemId: "polygon", targetId: "in", edge: "inside" });
    expect(findItem(dashboard.items, "line")).toMatchObject({
      primitive: { x_start: 800, x_end: 30 },
    });
    expect(findItem(dashboard.items, "polygon")).toMatchObject({
      primitive: {
        points: [
          [-400, 10],
          [0, 10],
          [0, 600],
        ],
      },
    });
  });

  it("moves as before between absolute containers", () => {
    const dashboard = start();
    move(dashboard, { itemId: "a", targetId: "row", edge: "after" });
    expect(dashboard.items.map(({ id }) => id)).toEqual(["a", "row", "plain"]);
    expect(locate(dashboard.items, "a")?.item).toMatchObject({
      primitive: { x: 30, y: 40 },
    });
  });
});
