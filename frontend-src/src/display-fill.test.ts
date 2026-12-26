import { describe, expect, it } from "vitest";
import cases from "../../tests/fixtures/full_sides.json";
import { alignInParent } from "./align";
import { planAlign, planDistribute } from "./align-selection";
import { copyItems, duplicateItems, pasteItems } from "./clipboard";
import { groupItems, ungroupItem } from "./container-ops";
import { setDisplayNumber, setFullSide } from "./dashboard-ops";
import {
  canFill,
  fillDisplay,
  freeHandles,
  hasFullSide,
  isFullSize,
} from "./display-fill";
import { itemBounds, translateItem, workingArea } from "./geometry";
import { nudgeItems } from "./nudge";
import {
  movedGuides,
  movedSpacing,
  moveSelection,
  moveTargets,
  resizeWithSnapping,
  snapTargetsFor,
} from "./selection-gesture";
import {
  containerItem,
  dashboardWith,
  primitiveDefinitions,
  rectangleItem,
} from "./test-support";
import { findItem, moveItem } from "./tree";
import type { ContainerItem, Dashboard, ItemBounds, StudioItem } from "./types";

const BOTH = { fillsWidth: true, fillsHeight: true };
const DISPLAY = { x: 0, y: 0, width: 400, height: 300 };

const filled = (dashboard: Dashboard): Dashboard => {
  const copy = structuredClone(dashboard);
  fillDisplay(copy);
  return copy;
};

const boundsOf = (dashboard: Dashboard, id: string): ItemBounds | undefined => {
  const item = findItem(dashboard.items, id);
  return item && itemBounds(item);
};

const switchesOf = (
  item: StudioItem | undefined
): Pick<ContainerItem, "fillsWidth" | "fillsHeight"> => {
  if (item?.kind !== "container") throw new Error("No container");
  const { fillsWidth, fillsHeight } = item;
  return { fillsWidth, fillsHeight };
};

const bar = (overrides: Partial<ContainerItem> = {}): ContainerItem =>
  containerItem("bar", [], {
    x: 0,
    y: 20,
    width: 400,
    height: 40,
    fillsWidth: true,
    ...overrides,
  });

const page = (children: StudioItem[] = []): ContainerItem =>
  containerItem("page", children, { ...DISPLAY, ...BOTH });

describe("the place and the size of a full side", () => {
  it.each(cases)("$case", ({ display, fills, before, after }) => {
    const item = containerItem("box", [], { ...before, ...fills });
    const dashboard = dashboardWith([item], display);

    const next = filled(dashboard);

    expect(boundsOf(next, "box")).toEqual(after);
    expect(next.items[0]).toMatchObject(fills);
  });

  it("leaves a dashboard without the switches as it is", () => {
    const inner = containerItem("inner", [rectangleItem("in")]);
    const dashboard = dashboardWith([
      containerItem("box", [inner]),
      rectangleItem("beside"),
    ]);

    expect(filled(dashboard)).toEqual(dashboard);
  });

  it("follows the outer padding, also with a layout of its own", () => {
    const row = { ...page(), layoutRules: { display: "flex" as const } };
    const dashboard = dashboardWith([row], { padding: 0 });

    setDisplayNumber(dashboard, "padding", 20, primitiveDefinitions);

    expect(boundsOf(filled(dashboard), "page")).toEqual({
      x: 20,
      y: 20,
      width: 360,
      height: 260,
    });
  });
});

describe("the switches", () => {
  it("are for a container directly on the display that is no group", () => {
    const box = containerItem("box");

    expect(canFill(box)).toBe(true);
    expect(canFill(box, containerItem("around"))).toBe(false);
    expect(canFill({ ...box, grouped: true })).toBe(false);
    expect(canFill(rectangleItem())).toBe(false);
  });

  it("keep the numbers when one is turned off, and leave no trace", () => {
    const dashboard = dashboardWith([containerItem("box")]);

    setFullSide(dashboard, "box", "fillsWidth", true);
    const full = filled(dashboard);
    setFullSide(full, "box", "fillsWidth", false);

    expect(filled(full).items[0]).toEqual({
      ...dashboard.items[0],
      x: 0,
      width: 400,
      fillsWidth: undefined,
    });
    expect("fillsWidth" in full.items[0]).toBe(false);
  });

  it("do not change a locked container or one in another container", () => {
    const dashboard = dashboardWith([
      containerItem("locked", [], { locked: true }),
      containerItem("around", [containerItem("inner")]),
    ]);
    const before = structuredClone(dashboard);

    setFullSide(dashboard, "locked", "fillsWidth", true);
    setFullSide(dashboard, "inner", "fillsWidth", true);

    expect(dashboard).toEqual(before);
  });

  it("go off in another container, and the size in pixels stays", () => {
    const dashboard = dashboardWith([
      containerItem("around", [], { x: 10, y: 10 }),
      page(),
    ]);

    moveItem(dashboard, "page", "around", translateItem);
    const next = filled(dashboard);

    const inside = findItem(next.items, "page");
    expect(switchesOf(inside)).toEqual({});
    expect(inside && itemBounds(inside)).toEqual({
      ...DISPLAY,
      x: -10,
      y: -10,
    });
    moveItem(next, "page", undefined, translateItem);
    expect(switchesOf(findItem(filled(next).items, "page"))).toEqual({});
  });

  it("leave one that is written as off, wherever it is", () => {
    const off = { fillsWidth: false, fillsHeight: false };
    const dashboard = dashboardWith([
      containerItem("around", [containerItem("inner", [], off)]),
      containerItem("group", [], { ...off, grouped: true }),
      containerItem("beside", [], off),
    ]);

    expect(filled(dashboard)).toEqual(dashboard);
  });

  it("go off in a group and do not come back without it", () => {
    const dashboard = dashboardWith([page()], { padding: 0 });

    groupItems(dashboard, ["page"]);
    const grouped = filled(dashboard);
    expect(switchesOf(grouped.items[0])).toEqual({});
    expect(boundsOf(grouped, "page")).toEqual(DISPLAY);

    ungroupItem(grouped, "page");
    expect(switchesOf(filled(grouped).items[0])).toEqual({});
  });

  it("go off in a group around several elements", () => {
    const dashboard = dashboardWith([page(), rectangleItem("other")]);

    groupItems(dashboard, ["page", "other"]);

    const next = filled(dashboard);
    expect(switchesOf(findItem(next.items, "page"))).toEqual({});
  });
});

describe("copies", () => {
  it("lie exactly on the original", () => {
    const dashboard = dashboardWith([page()]);

    const [id] = duplicateItems(dashboard, ["page"], primitiveDefinitions);

    const next = filled(dashboard);
    expect(boundsOf(next, id)).toEqual(DISPLAY);
    expect(switchesOf(findItem(next.items, id))).toEqual(BOTH);
  });

  it("have the size of the display they are pasted on", () => {
    const data = copyItems(dashboardWith([page()]), ["page"]);
    const other = dashboardWith([], { width: 200, height: 100, padding: 5 });
    const placement = { delta: { x: 8, y: 8 } };

    const [id] = pasteItems(other, data, {}, placement, primitiveDefinitions);

    expect(boundsOf(filled(other), id)).toEqual({
      x: 5,
      y: 5,
      width: 190,
      height: 90,
    });
  });
});

describe("handles", () => {
  it("are left only on the sides that are not full", () => {
    expect(freeHandles(containerItem())).toHaveLength(8);
    expect(freeHandles(bar())).toEqual(["n", "s"]);
    expect(freeHandles(bar({ fillsWidth: false, fillsHeight: true }))).toEqual([
      "e",
      "w",
    ]);
    expect(freeHandles(page())).toEqual([]);
  });

  it("tell whether one or both sides are full", () => {
    expect([hasFullSide(bar()), isFullSize(bar())]).toEqual([true, false]);
    expect([hasFullSide(page()), isFullSize(page())]).toEqual([true, true]);
    expect(hasFullSide(containerItem())).toBe(false);
  });
});

/** What a drag of `ids` by (dx, dy) with snapping makes of them, and what it shows. */
const dragged = (
  dashboard: Dashboard,
  ids: string[],
  dx: number,
  dy: number
) => {
  const measure = (): undefined => undefined;
  const targets = moveTargets(dashboard, ids, measure, primitiveDefinitions);
  const snap = snapTargetsFor(dashboard, ids, ids[0], measure);
  if (!snap) throw new Error("Nothing to snap to");
  const items = moveSelection(targets, ids[0], dx, dy, dashboard, true, snap);
  return {
    places: items.map((item) => [itemBounds(item).x, itemBounds(item).y]),
    guides: movedGuides(targets, items, snap),
    spacing: movedSpacing(targets, items, snap),
  };
};

describe("dragging", () => {
  it("moves a full width only up and down", () => {
    const dashboard = dashboardWith([bar(), rectangleItem("other")]);

    const { places, guides, spacing } = dragged(dashboard, ["bar"], 90, 100);

    expect(places).toEqual([[0, 120]]);
    // Its ends are on the edges of the display all the time, which helps nobody.
    expect(guides.filter(({ axis }) => axis === "x")).toEqual([]);
    expect(spacing.filter(({ axis }) => axis === "x")).toEqual([]);
  });

  it("still snaps the side that is free", () => {
    const dashboard = dashboardWith([bar()]);

    const { places, guides } = dragged(dashboard, ["bar"], 0, 113);

    expect(places).toEqual([[0, 130]]);
    expect(guides.map(({ axis, position }) => [axis, position])).toEqual([
      ["y", 150],
    ]);
  });

  it("leaves a full container in a selection where it is", () => {
    const dashboard = dashboardWith([page(), rectangleItem("text")]);

    const { places } = dragged(dashboard, ["text", "page"], 40, 30);

    expect(places).toEqual([
      [60, 60],
      [0, 0],
    ]);
  });

  it("snaps others to the edges of a full side", () => {
    const dashboard = dashboardWith([bar(), rectangleItem("text")]);

    const { places } = dragged(dashboard, ["text"], 0, 28);

    // The bar ends at 60.
    expect(places).toEqual([[20, 60]]);
  });
});

describe("resizing the side that is free", () => {
  const resized = (shiftKey: boolean, dy: number) => {
    const dashboard = dashboardWith([bar()], { snapSize: 1 });
    return resizeWithSnapping(
      dashboard.items[0],
      "s",
      shiftKey,
      { dx: 0, dy },
      dashboard,
      { snapEnabled: true },
      { siblings: [], parent: DISPLAY }
    );
  };

  it("keeps no proportions with Shift, because the other side is full", () => {
    expect(itemBounds(resized(true, 150).item)).toEqual({
      x: 0,
      y: 20,
      width: 400,
      height: 190,
    });
    expect(resized(true, 150).item).toEqual(resized(false, 150).item);
  });

  it("shows guides only for that side", () => {
    // Its lower edge gets to the lower edge of the display.
    const { guides } = resized(false, 239);

    expect(guides.map(({ axis }) => axis)).toEqual(["y"]);
    expect(resized(false, 100).guides).toEqual([]);
  });
});

describe("other ways to move", () => {
  const nudged = (
    items: StudioItem[],
    ids: string[],
    dx: number,
    dy: number
  ) => {
    const dashboard = dashboardWith(items);
    const hasMoved = nudgeItems(
      dashboard,
      ids,
      dx,
      dy,
      workingArea(dashboard),
      () => true,
      primitiveDefinitions
    );
    return { hasMoved, dashboard };
  };

  it("arrow keys move only along a side that is not full", () => {
    const sideways = nudged([bar()], ["bar"], 5, 0);
    expect(sideways.hasMoved).toBe(false);
    const down = nudged([bar()], ["bar"], 0, 5);
    expect(boundsOf(down.dashboard, "bar")).toMatchObject({ x: 0, y: 25 });
    expect(nudged([page()], ["page"], 5, 5).hasMoved).toBe(false);
  });

  it("arrow keys move the others of a selection", () => {
    const { dashboard } = nudged(
      [page(), rectangleItem("text")],
      ["page", "text"],
      5,
      5
    );

    expect(boundsOf(dashboard, "page")).toEqual(DISPLAY);
    expect(boundsOf(dashboard, "text")).toMatchObject({ x: 25, y: 35 });
  });

  const options = {
    target: "selection" as const,
    measure: () => undefined,
    movable: () => true,
  };

  it("aligning and spacing out leave a full side alone", () => {
    const dashboard = dashboardWith([
      page(),
      bar(),
      rectangleItem("a"),
      containerItem("b"),
      containerItem("c", [], { x: 300, y: 250, width: 40, height: 40 }),
    ]);
    const ids = dashboard.items.map(({ id }) => id);

    const left = planAlign(dashboard, ids, "left", options);
    expect(left.map(({ id }) => id)).toEqual(["b", "c"]);
    const top = planAlign(dashboard, ids, "top", options);
    expect(top.map(({ id }) => id)).toEqual(["a", "b", "c"]);
    const spread = planDistribute(dashboard, ids, "horizontal", options);
    expect(spread.map(({ id }) => id)).toEqual(["b"]);
  });

  it("aligns one container in its parent along the free side", () => {
    const dashboard = dashboardWith([bar(), page()]);

    alignInParent(dashboard, "bar", "rb", primitiveDefinitions);
    alignInParent(dashboard, "page", "rb", primitiveDefinitions);

    expect(boundsOf(dashboard, "bar")).toMatchObject({ x: 0, y: 260 });
    expect(boundsOf(dashboard, "page")).toEqual(DISPLAY);
  });
});
