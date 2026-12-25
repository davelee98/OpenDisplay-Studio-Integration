import { describe, expect, it } from "vitest";
import { alignInParent } from "./align";
import {
  groupRefusal,
  insertionRefusal,
  refusalText,
  ungroupRefusal,
} from "./automatic-children";
import { dashboardIsValid } from "./dashboards";
import {
  renameItem,
  resetPrimitiveFields,
  setItemExpression,
  setDisplayNumber,
  setItemNumber,
  setPrimitiveField,
  updatePrimitiveFields,
} from "./dashboard-ops";
import {
  applyMoves,
  planAlign,
  planDistribute,
  type ArrangeOptions,
} from "./align-selection";
import { groupItems } from "./container-ops";
import { nudgeItems } from "./nudge";
import {
  dragPoint,
  moveSelection,
  moveTargets,
  resizeWithSnapping,
} from "./selection-gesture";
import { isStorable, MAX_DEPTH, typedName } from "./stored-limits";
import {
  containerItem,
  dashboardWith,
  primitiveDefinitions as definitions,
  primitiveItem,
  rectangleItem,
  textItem,
  widgetItem,
} from "./test-support";
import { findItem } from "./tree";
import type { ContainerItem, Dashboard, StudioItem } from "./types";

/** The display is 400 × 300, so a place can be stored from -400 to 800, and -300 to 600. */
const anywhere = { x: -9999, y: -9999, width: 99999, height: 99999 };
const nothingMeasured = () => undefined;

const itemOf = (dashboard: Dashboard, id: string): StudioItem => {
  const item = findItem(dashboard.items, id);
  if (!item) throw new Error(`No element ${id}`);
  return item;
};

const valuesOf = (dashboard: Dashboard, id: string): unknown => {
  const item = itemOf(dashboard, id);
  return item.kind === "primitive" ? item.primitive : item;
};

const group = (
  children: StudioItem[],
  overrides: Partial<ContainerItem> = {}
): ContainerItem =>
  containerItem("group", children, { grouped: true, ...overrides });

/** Containers in each other, with `inside` in the last of them. */
const nested = (levels: number, inside: StudioItem[]): ContainerItem =>
  containerItem(
    `level-${levels}`,
    levels > 1 ? [nested(levels - 1, inside)] : inside
  );

describe("what is stored for an element in a container that lies far out", () => {
  const board = (): Dashboard =>
    dashboardWith([
      containerItem(
        "far",
        [rectangleItem("r", { x_start: -400, x_end: -300 })],
        {
          x: 400,
        }
      ),
    ]);

  it("does not get smaller than the backend accepts with the arrow keys", () => {
    const dashboard = board();
    const moved = nudgeItems(
      dashboard,
      ["r"],
      -1,
      0,
      anywhere,
      () => true,
      definitions
    );
    expect(moved).toBe(false);
    expect(valuesOf(dashboard, "r")).toMatchObject({ x_start: -400 });
  });

  it("stops while it is dragged, and all that is dragged with it", () => {
    const dashboard = board();
    itemOf(dashboard, "r");
    dashboard.items.push(textItem("free"));
    const targets = moveTargets(
      dashboard,
      ["r", "free"],
      nothingMeasured,
      definitions
    );
    const items = moveSelection(targets, "free", -20, 0, dashboard, false);
    expect(items[0]).toMatchObject({ primitive: { x_start: -400 } });
    expect(items[1]).toMatchObject({ primitive: { x: 10 } });
  });

  it("stops while it is resized from the left", () => {
    const dashboard = board();
    const { item } = resizeWithSnapping(
      itemOf(dashboard, "r"),
      "w",
      false,
      { dx: -50, dy: 0 },
      dashboard,
      { snapEnabled: false, definitions, offset: { x: 400, y: 50 } }
    );
    expect(item).toMatchObject({ primitive: { x_start: -400, x_end: -300 } });
  });
});

describe("resizing a group", () => {
  /** The last child ends at x 1.5 times the width of the group. */
  const board = (): Dashboard =>
    dashboardWith([
      group([rectangleItem("r", { x_start: 0, x_end: 300 }), widgetItem()], {
        x: 0,
        y: 0,
      }),
    ]);

  it("stops when something in it would be too far away", () => {
    const dashboard = board();
    const { item } = resizeWithSnapping(
      itemOf(dashboard, "group"),
      "e",
      false,
      { dx: 500, dy: 0 },
      dashboard,
      { snapEnabled: false, definitions }
    );
    expect(isStorable(item, dashboard.display, definitions)).toBe(true);
    // 300 grows to 800 with a group of 200 that grows to 533.
    expect(item).toMatchObject({ width: 533 });
  });

  it("stops in the width field too", () => {
    const dashboard = board();
    setItemNumber(dashboard, "group", "width", 700, definitions);
    expect(itemOf(dashboard, "group")).toMatchObject({ width: 533 });
  });

  it("gets no larger when it is made smaller with a fixed aspect", () => {
    // Its left side is five pixels before the last place, and moves right as it shrinks.
    const box = { x: 795, y: 0, width: 200, height: 200 };
    const dashboard = dashboardWith([group([textItem()], box)]);
    const { item } = resizeWithSnapping(
      itemOf(dashboard, "group"),
      "sw",
      true,
      { dx: 100, dy: 20 },
      dashboard,
      { snapEnabled: false, definitions }
    );
    expect(item).toMatchObject({ x: 800, width: 195, height: 195 });
  });

  it("goes on shrinking when an icon in it is as small as it can be", () => {
    const icon = primitiveItem("icon", "i", { x: 0, y: 0, size: 10 });
    const dashboard = dashboardWith([group([icon], { x: 0, y: 0 })]);
    setItemNumber(dashboard, "group", "width", 20, definitions);
    expect(itemOf(dashboard, "group")).toMatchObject({
      width: 20,
      children: [{ primitive: { size: 8 } }],
    });
  });

  it("keeps the padding of an Inklet within its limit", () => {
    const widget = widgetItem();
    widget.layout.padding = 100;
    widget.frame = { x: 0, y: 0, width: 50, height: 50 };
    const dashboard = dashboardWith([group([widget], { x: 0, y: 0 })]);
    setItemNumber(dashboard, "group", "width", 800, definitions);
    expect(itemOf(dashboard, "widget")).toMatchObject({
      layout: { padding: 128 },
    });
  });
});

describe("the fields of a rectangle", () => {
  const board = (): Dashboard =>
    dashboardWith([rectangleItem("r", { x_start: 100, x_end: 199 })]);

  it("limits the width by where it ends", () => {
    const dashboard = board();
    setItemNumber(dashboard, "r", "width", 800, definitions);
    expect(valuesOf(dashboard, "r")).toMatchObject({
      x_start: 100,
      x_end: 800,
    });
  });

  it("does so for one in a container, where it is stored", () => {
    const dashboard = dashboardWith([
      containerItem("box", [rectangleItem("r", { x_start: 0, x_end: 99 })], {
        x: 300,
      }),
    ]);
    setItemNumber(dashboard, "r", "width", 801, definitions);
    expect(valuesOf(dashboard, "r")).toMatchObject({ x_start: 0, x_end: 799 });
  });

  it("limits each corner, and keeps it before the other one", () => {
    const dashboard = board();
    updatePrimitiveFields(dashboard, "r", { x_end: 5000 }, definitions);
    updatePrimitiveFields(dashboard, "r", { y_start: -5000 }, definitions);
    expect(valuesOf(dashboard, "r")).toMatchObject({
      x_end: 800,
      y_start: -300,
    });

    updatePrimitiveFields(dashboard, "r", { x_start: 5000 }, definitions);
    expect(valuesOf(dashboard, "r")).toMatchObject({
      x_start: 799,
      x_end: 800,
    });
    updatePrimitiveFields(dashboard, "r", { y_end: -5000 }, definitions);
    expect(valuesOf(dashboard, "r")).toMatchObject({
      y_start: -300,
      y_end: -299,
    });
  });

  it("keeps the two ends of a line apart", () => {
    const line = { x_start: 10, y_start: 20, x_end: 50, y_end: 20 };
    const dashboard = dashboardWith([primitiveItem("line", "l", line)]);
    updatePrimitiveFields(dashboard, "l", { x_end: 10 }, definitions);
    expect(valuesOf(dashboard, "l")).toMatchObject({ ...line, x_end: 11 });
    updatePrimitiveFields(dashboard, "l", { x_end: -20 }, definitions);
    expect(valuesOf(dashboard, "l")).toMatchObject({ ...line, x_end: -20 });
  });

  it("limits the points of a polygon", () => {
    const dashboard = dashboardWith([primitiveItem("polygon", "p")]);
    const points = [
      [0, 0],
      [9000, 0],
      [0, -9000],
    ];
    setPrimitiveField(dashboard, "p", "points", points, definitions);
    expect(valuesOf(dashboard, "p")).toMatchObject({
      points: [
        [0, 0],
        [800, 0],
        [0, -300],
      ],
    });
  });
});

describe("a corner with a template across from it", () => {
  const board = (): Dashboard => {
    const item = rectangleItem("r", { x_start: 20, x_end: 100 });
    item.expressions = { x_end: "{{ 300 }}" };
    return dashboardWith([item, textItem("t")]);
  };

  it("can be typed freely, because the backend does not compare them", () => {
    const dashboard = board();
    updatePrimitiveFields(dashboard, "r", { x_start: 200 }, definitions);
    expect(valuesOf(dashboard, "r")).toMatchObject({
      x_start: 200,
      x_end: 100,
    });
  });

  it("does not keep the element out of a group", () => {
    const dashboard = board();
    updatePrimitiveFields(dashboard, "r", { x_start: 200 }, definitions);
    expect(groupRefusal(dashboard, ["r", "t"], definitions)).toBeUndefined();
    const id = groupItems(dashboard, ["r", "t"]) ?? "";
    expect(ungroupRefusal(dashboard, id, definitions)).toBeUndefined();
  });

  it.each([
    [200, { x_start: 200, x_end: 201 }],
    [800, { x_start: 799, x_end: 800 }],
  ])("gives a box again from %i without the template", (x_start, corners) => {
    const dashboard = board();
    updatePrimitiveFields(dashboard, "r", { x_start }, definitions);
    setItemExpression(dashboard, "r", "x_end", null);
    expect(valuesOf(dashboard, "r")).toMatchObject(corners);
  });

  it("gives a line two ends again", () => {
    const line = { x_start: 800, y_start: 20, x_end: 800, y_end: 20 };
    const item = primitiveItem("line", "l", line);
    item.expressions = { x_start: "{{ 1 }}" };
    const dashboard = dashboardWith([item]);
    resetPrimitiveFields(dashboard, "l", { x_start: 800 });
    expect(valuesOf(dashboard, "l")).toMatchObject({
      x_start: 799,
      x_end: 800,
    });
  });
});

describe("other places that are worked out", () => {
  it("stores a long element that the arrange bar aligns or spaces out", () => {
    const long = rectangleItem("r", { x_start: -20, x_end: 700 });
    const dashboard = dashboardWith([
      containerItem("box", [long, widgetItem("w")], { width: 100 }),
    ]);
    const options: ArrangeOptions = {
      target: "parent",
      measure: nothingMeasured,
      movable: () => true,
    };
    const align = planAlign(dashboard, ["r"], "right", options);
    applyMoves(dashboard, align, definitions);
    expect(valuesOf(dashboard, "r")).toMatchObject({
      x_start: -400,
      x_end: 320,
    });

    const ids = ["r", "w"];
    const spread = planDistribute(dashboard, ids, "horizontal", options);
    applyMoves(dashboard, spread, definitions);
    expect(isStorable(dashboard.items[0], dashboard.display, definitions)).toBe(
      true
    );
  });

  it("does not take one end of a line to the other", () => {
    const line = { x_start: 10, y_start: 20, x_end: 50, y_end: 20 };
    const item = primitiveItem("line", "l", line);
    const drag = (x: number) =>
      dragPoint(item, 1, { x, y: 0 }, dashboardWith([item]), {
        snapEnabled: false,
        definitions,
      });
    expect(drag(-40)).toBeUndefined();
    expect(drag(-41)).toMatchObject({ primitive: { x_end: 9 } });
    expect(drag(9000)).toMatchObject({ primitive: { x_end: 800 } });
  });

  it("stores a long element that is aligned to the other side", () => {
    const dashboard = dashboardWith([
      containerItem("box", [rectangleItem("r", { x_start: 0, x_end: 799 })], {
        width: 100,
      }),
    ]);
    alignInParent(dashboard, "r", "rt", definitions);
    expect(valuesOf(dashboard, "r")).toMatchObject({
      x_start: -400,
      x_end: 399,
    });
  });

  it("stores whole pixels for the padding and the grid of the display", () => {
    const dashboard = dashboardWith();
    setDisplayNumber(dashboard, "padding", 2.5, definitions);
    setDisplayNumber(dashboard, "snapSize", 7.4, definitions);
    expect(dashboard.display).toMatchObject({ padding: 3, snapSize: 7 });
  });
});

describe("grouping", () => {
  const textOf = (dashboard: Dashboard, ids: string[]): string => {
    const refusal = groupRefusal(dashboard, ids, definitions);
    return refusal ? refusalText(refusal) : "";
  };

  it("is refused for elements that lie too far apart", () => {
    const dashboard = dashboardWith([
      rectangleItem("left", { x_start: -300, x_end: -250 }),
      rectangleItem("right", { x_start: 510, x_end: 560 }),
      rectangleItem("near", { x_start: 400, x_end: 450 }),
    ]);
    expect(textOf(dashboard, ["left", "right"])).toContain("too far apart");
    expect(textOf(dashboard, ["left", "near"])).toBe("");
  });

  it("is refused with another reason when the group would begin too far out", () => {
    // The box around a text can begin before the place that is stored for it.
    const text = textItem("t");
    Object.assign(text.primitive, { x: -390, anchor: "rt" });
    const dashboard = dashboardWith([text, textItem("near")]);
    expect(textOf(dashboard, ["t", "near"])).toContain("begin too far outside");
  });

  it("is refused when it would nest containers too deep", () => {
    const inside = [textItem("a"), textItem("b")];
    const deep = dashboardWith([nested(MAX_DEPTH, inside)]);
    expect(textOf(deep, ["a", "b"])).toContain("at most 8 levels");
    const allowed = dashboardWith([nested(MAX_DEPTH - 1, inside)]);
    expect(textOf(allowed, ["a", "b"])).toBe("");
    // A container that becomes a group stays at its level.
    expect(textOf(deep, ["level-1"])).toBe("");
  });

  it("cannot be undone where an element would be too far away", () => {
    const far = group([rectangleItem("r", { x_start: 100, x_end: 200 })], {
      x: 601,
    });
    const refusal = ungroupRefusal(dashboardWith([far]), "group", definitions);
    expect(refusal && refusalText(refusal)).toContain("r would be too far");
    far.x = 600;
    expect(ungroupRefusal(dashboardWith([far]), "group", definitions)).toBe(
      undefined
    );
  });
});

it("nests absolute containers no deeper than the backend stores", () => {
  const dashboard = dashboardWith([nested(MAX_DEPTH - 1, [])]);
  const refusal = (item: StudioItem) =>
    insertionRefusal(dashboard, [item], "level-1", definitions)?.reason;
  expect(refusal(containerItem("one", [textItem()]))).toBeUndefined();
  expect(refusal(containerItem("two", [containerItem("in")]))).toBe("depth");
});

describe("names", () => {
  it("counts whole characters, as the backend does", () => {
    const dashboard = dashboardWith([textItem("t")]);
    renameItem(dashboard, "t", "🙂".repeat(120));
    expect(itemOf(dashboard, "t").name).toBe("🙂".repeat(100));
  });

  it("leave out in a field what is too much, where it was typed", () => {
    const full = "a".repeat(98);
    expect(typedName(`xy🙂🙂${full}`, 6)).toEqual({
      name: `xy${full}`,
      caret: 2,
    });
    expect(typedName("🙂".repeat(120), 240).name).toBe("🙂".repeat(100));
    expect(typedName("Kitchen", 3)).toEqual({ name: "Kitchen", caret: 3 });
  });

  it("are too long for a dashboard with 101 characters", () => {
    const named = (name: string) =>
      dashboardIsValid({ ...dashboardWith(), name });
    expect(named(` ${"🙂".repeat(100)} `)).toBe(true);
    expect(named("a".repeat(101))).toBe(false);
  });
});
