import { describe, expect, it } from "vitest";
import { itemBounds } from "./geometry";
import {
  dragPoint,
  moveSelection,
  moveTargets,
  pullToColumns,
  resizeWithSnapping,
  snapTargetsFor,
} from "./selection-gesture";
import type { ResizeHandle } from "./resize";
import {
  containerItem,
  dashboardWith,
  primitiveDefinitions as definitions,
  rectangleItem,
} from "./test-support";
import { findItem, isContainer } from "./tree";
import type { Dashboard, ItemBounds, StudioItem } from "./types";

/** Columns of 58 pixels and rows of 51, with 8 pixels around and between them. */
const COLUMNS = { columns: 12, rows: 8, margin: 8, gap: 8 };
const measure = () => undefined;

const rectangle = (id: string, box: ItemBounds): StudioItem => {
  const item = rectangleItem(id);
  Object.assign(item.primitive, {
    x_start: box.x,
    y_start: box.y,
    x_end: box.x + box.width - 1,
    y_end: box.y + box.height - 1,
  });
  return item;
};
const boardWith = (items: StudioItem[], columnGrid = COLUMNS): Dashboard =>
  dashboardWith(items, { width: 800, height: 480, columnGrid });

const moved = (
  dashboard: Dashboard,
  ids: string[],
  dx: number,
  dy: number,
  snapEnabled = true
): ItemBounds[] => {
  const [primary] = ids;
  return moveSelection(
    moveTargets(dashboard, ids, measure, definitions),
    primary,
    dx,
    dy,
    dashboard,
    snapEnabled,
    snapTargetsFor(dashboard, ids, primary, measure)
  ).map((item) => itemBounds(item));
};
const resized = (
  dashboard: Dashboard,
  id: string,
  handle: ResizeHandle,
  delta: { dx: number; dy: number },
  snapEnabled = true
): StudioItem => {
  const item = findItem(dashboard.items, id);
  if (!item) throw new Error(`No item ${id}`);
  return resizeWithSnapping(
    item,
    handle,
    false,
    delta,
    dashboard,
    { snapEnabled, definitions },
    snapTargetsFor(dashboard, [id], id, measure)
  ).item;
};

const BOX = { x: 200, y: 200, width: 41, height: 33 };

describe("moving with a column grid", () => {
  it("pulls the left edge to the start of a column and the top to that of a row", () => {
    const dashboard = boardWith([rectangle("a", BOX)]);
    // To 211 and 298; a column starts at 206 and a row at 303.
    expect(moved(dashboard, ["a"], 11, 98)).toEqual([
      { ...BOX, x: 206, y: 303 },
    ]);
  });

  it("pulls the right edge to the end of a column", () => {
    const dashboard = boardWith([rectangle("a", BOX)]);
    // The right edge at 261 goes to 264.
    expect(moved(dashboard, ["a"], 20, 0)[0].x).toBe(223);
  });

  it("does not round to the snap size between the columns", () => {
    const dashboard = boardWith([
      rectangle("a", { ...BOX, x: 230, width: 11 }),
    ]);
    expect(moved(dashboard, ["a"], 1, 0)[0].x).toBe(231);
  });

  it("goes to a nearer sibling, and to the column when that is nearer", () => {
    const sibling = rectangle("b", { x: 209, y: 400, width: 200, height: 20 });
    const dashboard = boardWith([rectangle("a", BOX), sibling]);
    expect(moved(dashboard, ["a"], 10, 0)[0].x).toBe(209);
    expect(moved(dashboard, ["a"], 7, 0)[0].x).toBe(206);
  });

  it("moves freely while snapping is off", () => {
    const dashboard = boardWith([rectangle("a", BOX)]);
    expect(moved(dashboard, ["a"], 11, 41, false)).toEqual([
      { ...BOX, x: 211, y: 241 },
    ]);
  });

  it("pulls a selection and a group as a whole", () => {
    const second = rectangle("b", { x: 250, y: 200, width: 40, height: 20 });
    const both = boardWith([rectangle("a", BOX), second]);
    expect(moved(both, ["b", "a"], 9, 0).map(({ x }) => x)).toEqual([256, 206]);

    const group = containerItem("group", [rectangle("in", BOX)], {
      grouped: true,
      ...BOX,
    });
    expect(moved(boardWith([group]), ["group"], 11, 0)[0].x).toBe(206);
  });

  it("leaves the elements of a container to the snap size", () => {
    const holder = containerItem("box", [rectangle("a", BOX)], {
      x: 0,
      y: 0,
      width: 700,
      height: 450,
    });
    // 211 is rounded to 210, although a column starts at 206.
    expect(moved(boardWith([holder]), ["a"], 11, 0)[0].x).toBe(210);
  });

  it("rounds to the snap size where the grid has no room", () => {
    const dashboard = boardWith([rectangle("a", BOX)], {
      ...COLUMNS,
      gap: 256,
    });
    expect(moved(dashboard, ["a"], 11, 0)[0].x).toBe(210);
  });
});

describe("resizing with a column grid", () => {
  it("pulls each dragged edge to its own side of a column", () => {
    const dashboard = boardWith([rectangle("a", BOX)]);
    const right = itemBounds(resized(dashboard, "a", "e", { dx: 20, dy: 0 }));
    expect(right).toEqual({ ...BOX, width: 64 });
    const left = itemBounds(resized(dashboard, "a", "w", { dx: 3, dy: 0 }));
    expect(left).toEqual({ ...BOX, x: 206, width: 35 });
    const bottom = itemBounds(resized(dashboard, "a", "s", { dx: 0, dy: 55 }));
    expect(bottom.y + bottom.height).toBe(295);
  });

  it("does not round or pull while snapping is off", () => {
    const dashboard = boardWith([rectangle("a", BOX)]);
    const free = resized(dashboard, "a", "e", { dx: 21, dy: 0 }, false);
    expect(itemBounds(free).width).toBe(62);
  });

  it("scales what is in a group", () => {
    const inside = rectangle("in", { x: 0, y: 0, width: 41, height: 33 });
    const group = containerItem("group", [inside], { grouped: true, ...BOX });
    const wider = resized(boardWith([group]), "group", "e", { dx: 20, dy: 0 });
    if (!isContainer(wider)) throw new Error("It is no container");
    expect(wider.width).toBe(64);
    expect(itemBounds(wider.children[0]).width).toBeGreaterThan(41);
  });
});

describe("points and new elements with a column grid", () => {
  const line = (): StudioItem => {
    const item = rectangleItem("line");
    item.primitive = {
      type: "line",
      x_start: 100,
      y_start: 100,
      x_end: 200,
      y_end: 100,
      width: 1,
    };
    return item;
  };

  it("pulls a point to a column, and leaves it alone between them", () => {
    const dashboard = boardWith([line()]);
    const [item] = dashboard.items;
    if (item.kind !== "primitive") throw new Error("It is no primitive");
    const endAt = (dx: number, columns = true): unknown => {
      const targets = snapTargetsFor(dashboard, ["line"], "line", measure);
      const moved = dragPoint(
        item,
        1,
        { x: dx, y: 0 },
        dashboard,
        { snapEnabled: true, definitions },
        columns ? targets?.columns : undefined
      );
      return moved && "x_end" in moved.primitive && moved.primitive.x_end;
    };
    expect(endAt(11)).toBe(206);
    expect(endAt(33)).toBe(233);
    // The last pixel of a column that ends at 264.
    expect(endAt(61)).toBe(263);
    expect(endAt(33, false)).toBe(235);
  });

  it("pulls a new element to a column that is close", () => {
    const dashboard = boardWith([]);
    const added = rectangle("new", { ...BOX, x: 210, y: 215 });
    pullToColumns(added, dashboard);
    expect(itemBounds(added)).toEqual({ ...BOX, x: 206, y: 215 });
  });
});
