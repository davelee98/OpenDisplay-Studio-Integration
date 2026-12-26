import { describe, expect, it } from "vitest";
import { columnLines, defaultColumnGrid } from "./column-grid";
import { itemBounds, workingArea } from "./geometry";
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
  resizeSnapAdjustment,
  snapAdjustment,
  type AxisLines,
  type SnapTargets,
  type StickyState,
} from "./snapping";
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

/** Every stretch from the start of a field to the end of that one or of a later one. */
const spansOf = ({ starts, ends }: AxisLines): Array<[number, number]> =>
  starts.flatMap((start, first) =>
    ends.slice(first).map((end): [number, number] => [start, end])
  );

const SIZES = [
  [296, 128],
  [250, 122],
  [400, 300],
  [648, 480],
  [960, 540],
  [800, 480],
];

describe.each(
  SIZES.flatMap(([width, height]) => [
    [`${width} × ${height}`, { width, height }, {}] as const,
    [`${width} × ${height}, gap 4`, { width, height }, { gap: 4 }] as const,
  ])
)("elements that fill fields: %s", (_name, size, spaces) => {
  const { display } = dashboardWith([], size);
  const columnGrid = { ...defaultColumnGrid(display), ...spaces };
  const parent = workingArea({ display });
  const columns = columnLines({ ...display, columnGrid });
  if (!columns) throw new Error("The grid has no room");
  const targets: SnapTargets = { siblings: [], parent, columns };
  /** Along the other axis it is where nothing pulls it. */
  const boxAlong = (axis: "x" | "y", start: number, end: number): ItemBounds =>
    axis === "x"
      ? { x: start, y: -500, width: end - start, height: 7 }
      : { x: -500, y: start, width: 7, height: end - start };
  const CASES = [
    { axis: "x", pull: "dx", handles: ["w", "e"] },
    { axis: "y", pull: "dy", handles: ["n", "s"] },
  ] as const;

  it.each(CASES)("stay where they are let go along $axis", (one) => {
    const { axis, pull } = one;
    const middle = parent[axis] + parent[axis === "x" ? "width" : "height"] / 2;
    const pulledOff = spansOf(columns[axis]).filter(([start, end]) => {
      const box = boxAlong(axis, start, end);
      const held: StickyState[] = [0, 1, 2].map((own) => ({
        [axis]: { own, line: middle },
      }));
      return [undefined, ...held].some(
        (sticky) => snapAdjustment(box, targets, sticky)[pull] !== 0
      );
    });
    expect(pulledOff).toEqual([]);
  });

  it.each(CASES)("keep each edge that is resized along $axis", (one) => {
    const { axis, pull, handles } = one;
    const pulledOff = spansOf(columns[axis]).filter(([start, end]) =>
      handles.some(
        (handle) =>
          resizeSnapAdjustment(boxAlong(axis, start, end), handle, targets)[
            pull
          ] !== 0
      )
    );
    expect(pulledOff).toEqual([]);
  });
});

describe("the center of the display beside columns", () => {
  const SMALL = { width: 296, height: 128 };
  const small = (box: ItemBounds): Dashboard =>
    dashboardWith([rectangle("a", box)], {
      ...SMALL,
      columnGrid: { columns: 12, rows: 8, margin: 4, gap: 4 },
    });

  it("does not pull an edge into the gap between two columns", () => {
    const half = { x: 40, y: 40, width: 142, height: 20 };
    // The sixth column ends at 146, and the display has its center at 148.
    for (const to of [3, 4, 5, 6, 7]) {
      expect(moved(small(half), ["a"], to - 40, 0)[0].x).toBe(4);
    }
    const end = resized(small(half), "a", "e", { dx: -34, dy: 0 });
    expect(itemBounds(end).width).toBe(106);
  });

  it("still takes the middle of an element where no column is close", () => {
    // The nearest column starts 5 pixels before it, and the nearest one ends 5 after it.
    const between = { x: 40, y: 40, width: 34, height: 20 };
    expect(moved(small(between), ["a"], 91, 0)[0].x).toBe(131);
  });
});

describe("points and new elements with a column grid", () => {
  const line = (y = 100): StudioItem => {
    const item = rectangleItem("line");
    item.primitive = {
      type: "line",
      x_start: 100,
      y_start: y,
      x_end: 200,
      y_end: y,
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

  /** Where the second end of a level line is after a drag. A row starts at 126. */
  const levelAfter = (y: number, by: { x: number; y: number }): unknown => {
    const dashboard = boardWith([line(y)]);
    const [item] = dashboard.items;
    if (item.kind !== "primitive") throw new Error("It is no primitive");
    const lines = columnLines(dashboard.display);
    const options = { snapEnabled: true, definitions };
    const after = dragPoint(item, 1, by, dashboard, options, lines);
    return after && "y_end" in after.primitive && after.primitive.y_end;
  };

  it("keeps a line level while one end is dragged along it", () => {
    expect(levelAfter(130, { x: 40, y: 0 })).toBe(130);
    // A hand is not that steady.
    expect(levelAfter(130, { x: 40, y: 2 })).toBe(130);
    expect(levelAfter(130, { x: 40, y: -2 })).toBe(130);
  });

  it("lets the point beside it win over a row that is farther away", () => {
    expect(levelAfter(122, { x: 40, y: 1 })).toBe(122);
    expect(levelAfter(130, { x: 40, y: -3 })).toBe(126);
    expect(levelAfter(150, { x: 40, y: -25 })).toBe(126);
  });

  it("keeps a new element on the display", () => {
    const small = dashboardWith([], {
      width: 296,
      height: 128,
      columnGrid: { columns: 12, rows: 8, margin: 4, gap: 4 },
    });
    const { width, height } = small.display;
    for (let x = 0; x <= width - 148; x += 1) {
      for (let y = 0; y <= height - 64; y += 1) {
        const added = rectangle("new", { x, y, width: 148, height: 64 });
        pullToColumns(added, small);
        const { x: left, y: top } = itemBounds(added);
        const place = `${x}, ${y} → ${left}, ${top}`;
        expect(left >= 0 && left <= width - 148, place).toBe(true);
        expect(top >= 0 && top <= height - 64, place).toBe(true);
      }
    }
  });

  it("pulls a new element by its left and top edge only", () => {
    const dashboard = boardWith([]);
    // The right edge is 3 pixels before the end of a column, the left one is near none.
    const added = rectangle("new", { ...BOX, x: 220, y: 215 });
    pullToColumns(added, dashboard);
    expect(itemBounds(added).x).toBe(220);
  });

  it("pulls a new element to a column that is close", () => {
    const dashboard = boardWith([]);
    const added = rectangle("new", { ...BOX, x: 210, y: 215 });
    pullToColumns(added, dashboard);
    expect(itemBounds(added)).toEqual({ ...BOX, x: 206, y: 215 });
  });
});
