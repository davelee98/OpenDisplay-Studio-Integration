import { describe, expect, it } from "vitest";
import { hasRoomFor, mockLayoutFrames } from "./dev-layout";
import {
  dividerKey,
  dragTarget,
  handleAt,
  hasMovableDividers,
  keyTarget,
  planDivider,
  positionOf,
  SMALLEST_SIDE,
  stopAt,
  withDividerAt,
  type DividerPlan,
  type WidgetNeed,
} from "./divider-move";
import { canMerge, evenLayout, mergeRegions } from "./grid-layout";
import { neighbourOf, regionIdsOf } from "./region-splits";
import type {
  CutDirection,
  Dashboard,
  GridLayout,
  ItemFrame,
  PlacedLayout,
  RegionSplit,
} from "./types";

const MAX_SIZE = 100_000;
const NOBODY: ReadonlySet<string> = new Set();
const needsNothing = (): undefined => undefined;

const displayOf = (
  width: number,
  height: number,
  padding = 0
): Dashboard["display"] => ({ width, height, padding }) as Dashboard["display"];

const DISPLAY = displayOf(800, 480);

const place = (layout: GridLayout, display = DISPLAY): PlacedLayout => ({
  ...mockLayoutFrames({ layout, display }),
  layout,
});

const plan = (
  placed: PlacedLayout,
  key: string,
  needOf: (id: string) => WidgetNeed | undefined = needsNothing
): DividerPlan => {
  const divider = placed.dividers.find((one) => dividerKey(one) === key);
  if (!divider) throw new Error(`There is no divider ${key}`);
  return planDivider(placed, divider, needOf);
};

const move = (plan: DividerPlan, position: number): GridLayout =>
  withDividerAt(plan, position, MAX_SIZE);

const split = (
  region: string,
  newRegion: string,
  direction: CutDirection,
  sizes: [number, number] = [1, 1]
): RegionSplit => ({ region, newRegion, direction, sizes });

const widthsOf = (layout: GridLayout): number[] =>
  place(layout).regions.map(({ width }) => width);

/** The numbers of a small generator, the same in every run. */
const randomNumbers = (seed: number): ((below: number) => number) => {
  let state = seed;
  return (below) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % below;
  };
};

const randomLayout = (random: (below: number) => number): GridLayout => {
  const columns = 1 + random(5);
  const rows = 1 + random(4);
  let layout = evenLayout(columns, rows, random(13));
  for (let index = 0; index < 2; index += 1) {
    const rectangle = {
      row: random(rows),
      column: random(columns),
      rowSpan: 1 + random(rows),
      columnSpan: 1 + random(columns),
    };
    if (canMerge(layout, rectangle)) {
      layout = mergeRegions(layout, rectangle, NOBODY);
    }
  }
  const ids = regionIdsOf(layout);
  const splits = Array.from({ length: random(5) }, (_, index) => {
    const region = ids[random(ids.length)];
    ids.push(`part-${index}`);
    const direction = random(2) ? "columns" : "rows";
    return split(region, `part-${index}`, direction, [
      1 + random(5),
      1 + random(5),
    ]);
  });
  const sizes = (count: number): number[] =>
    Array.from({ length: count }, () => 1 + random(9));
  return {
    ...layout,
    ...(random(2) ? { columnSizes: sizes(columns) } : {}),
    ...(random(2) ? { rowSizes: sizes(rows) } : {}),
    ...(splits.length > 0 ? { splits } : {}),
  };
};

/** How the frame of a region changes when the end or the start of it moves. */
const shifted = (
  frame: ItemFrame,
  direction: CutDirection,
  edge: "start" | "end",
  change: number
): ItemFrame => {
  const next = { ...frame };
  const [start, length] =
    direction === "columns"
      ? (["x", "width"] as const)
      : (["y", "height"] as const);
  if (edge === "start") next[start] += change;
  next[length] += edge === "start" ? -change : change;
  return next;
};

const isSameFrame = (first: ItemFrame, second: ItemFrame): boolean =>
  first.x === second.x &&
  first.y === second.y &&
  first.width === second.width &&
  first.height === second.height;

/**
 * What is not where it belongs after a divider moved. It is where it was asked to be itself, no
 * other line went with it, and a region has its old frame or one that only the move changed.
 */
const wronglyPlaced = (
  { placed, divider, position }: DividerPlan,
  target: number,
  after: PlacedLayout
): string[] => {
  const { direction } = divider;
  const change = target - position;
  const regions = placed.regions.filter((before, index) => {
    const now = after.regions[index];
    return !(
      now.id === before.id &&
      (isSameFrame(now, before) ||
        isSameFrame(now, shifted(before, direction, "end", change)) ||
        isSameFrame(now, shifted(before, direction, "start", change)))
    );
  });
  const edge = direction === "columns" ? "x" : "y";
  const lines = placed.dividers.filter((before) => {
    const key = dividerKey(before);
    const now = after.dividers.find((one) => dividerKey(one) === key);
    if (!now) return true;
    if (before === divider) {
      return positionOf(now, placed.layout.gap) !== target;
    }
    return (
      before.direction === direction &&
      now.pieces[0][edge] !== before.pieces[0][edge]
    );
  });
  return [...regions.map(({ id }) => id), ...lines.map(dividerKey)];
};

describe("moving a divider", () => {
  const twoByTwo = place(evenLayout(2, 2, 8));

  it("moves a line of the grid as a whole", () => {
    const layout = move(plan(twoByTwo, "columns 1"), 298);

    expect(widthsOf(layout)).toEqual([298, 494, 298, 494]);
    expect(layout.rowSizes).toBeUndefined();
  });

  it("saves an easy part as such, and an equal grid without sizes", () => {
    const quarter = move(plan(twoByTwo, "columns 1"), 198);
    const half = move(plan(place(quarter), "columns 1"), 396);

    expect(quarter.columnSizes).toEqual([1, 3]);
    expect(half).toEqual(evenLayout(2, 2, 8));
  });

  it("saves an easy part exactly when its pixels are rounded", () => {
    const layout = { ...evenLayout(3, 1, 8), columnSizes: [1, 5, 1] };
    const line = plan(place(layout), "columns 1");
    const third = line.stops.find(({ denominator }) => denominator === 3);
    const next = move(line, third?.position ?? 0);
    const [first, second, last] = next.columnSizes ?? [];

    // A third of 784 pixels is 261, which is less than a third.
    expect(first * 3).toBe(first + second + last);
    expect(last * 7).toBe(first + second + last);
  });

  it("changes nothing where it is", () => {
    const written = { ...evenLayout(2, 2, 8), columnSizes: [7, 7] };

    expect(move(plan(place(written), "columns 1"), 396)).toBe(written);
  });

  it("moves only the parts of a split", () => {
    const layout = {
      ...evenLayout(2, 1, 8),
      splits: [split("region-1", "new", "rows")],
    };
    const next = move(plan(place(layout), "split new"), 118);

    expect(next.splits).toEqual([split("region-1", "new", "rows", [1, 3])]);
    expect(place(next).regions[1]).toEqual(place(layout).regions[1]);
  });

  it("takes from the part at the line only, when a region beside it is split", () => {
    const layout = {
      ...evenLayout(2, 1, 8),
      splits: [split("region-1", "new", "columns")],
    };
    const next = move(plan(place(layout), "columns 1"), 296);

    // First the left part of the split region, then the region behind the line.
    expect(widthsOf(layout)).toEqual([194, 396, 194]);
    expect(widthsOf(next)).toEqual([194, 496, 94]);
  });

  it("leaves every other region where it is, to the pixel", () => {
    const random = randomNumbers(20_261);
    const displays = [
      displayOf(800, 480, 4),
      displayOf(1600, 1200),
      displayOf(1872, 1404, 11),
      displayOf(400, 300, 3),
    ];
    const mistakes: string[] = [];
    let moves = 0;
    for (let run = 0; run < 1000; run += 1) {
      const layout = randomLayout(random);
      const display = displays[random(displays.length)];
      if (!hasRoomFor({ layout, display })) continue;
      const placed = place(layout, display);
      if (!hasMovableDividers(placed, display)) continue;
      for (const divider of placed.dividers) {
        const dividerPlan = planDivider(placed, divider, needsNothing);
        const { lowest, highest } = dividerPlan;
        const target =
          lowest.position + random(highest.position - lowest.position + 1);
        const next = move(dividerPlan, target);
        const wrong = hasRoomFor({ layout: next, display })
          ? wronglyPlaced(dividerPlan, target, place(next, display))
          : ["the layout has no room"];
        if (wrong.length > 0) {
          const asked = `${dividerKey(divider)} to ${target}`;
          mistakes.push(`${asked}: ${wrong.join()} ${JSON.stringify(layout)}`);
        }
        moves += 1;
      }
    }
    expect(mistakes).toEqual([]);
    expect(moves).toBeGreaterThan(2000);
  });

  it("comes back to the same shares after 200 steps each way", () => {
    const layout = { ...evenLayout(3, 1, 8), columnSizes: [2, 3, 4] };
    const start = plan(place(layout), "columns 1");
    let there = start;
    for (let step = 0; step < 100; step += 1) {
      const { position } = keyTarget(there, there.position, 1, false);
      there = plan(place(move(there, position)), "columns 1");
    }
    expect(there.position).toBe(start.position + 100);
    expect(there.placed.regions[2]).toEqual(start.placed.regions[2]);
    for (let step = 0; step < 100; step += 1) {
      const { position } = keyTarget(there, there.position, -1, false);
      there = plan(place(move(there, position)), "columns 1");
    }
    expect(there.placed.regions).toEqual(start.placed.regions);
  });

  it("writes no share larger than the backend takes", () => {
    const layout = {
      ...evenLayout(3, 1, 8),
      columnSizes: [MAX_SIZE, MAX_SIZE, MAX_SIZE - 1],
    };
    const placed = place(layout);
    const next = move(plan(placed, "columns 1"), 400);

    expect(Math.max(...(next.columnSizes ?? []))).toBeLessThanOrEqual(MAX_SIZE);
    expect(place(next).regions[2]).toEqual(placed.regions[2]);
    expect(place(next).regions[0].width).toBe(400);
  });

  it("lets a widget go straight across to a part of a split", () => {
    const beside = {
      ...evenLayout(2, 2, 8),
      splits: [split("region-1", "lower", "rows")],
    };
    const merged = {
      ...beside,
      regions: [
        { id: "region-1", row: 0, column: 0, rowSpan: 2, columnSpan: 1 },
        ...beside.regions.filter(({ column }) => column === 1),
      ],
    };
    const [, topRight, lowerRight] = merged.regions.map(({ id }) => id);
    // The line on the right is dragged away, and back to where the split is.
    for (const away of [100, 117, 300, 331]) {
      const dragged = move(plan(place(merged), "rows 1"), away);
      const uneven = move(plan(place(dragged), "split lower"), away);
      const back = move(plan(place(uneven), "rows 1"), 207);
      const level = move(plan(place(back), "split lower"), 207);

      expect(place(level).regions[1].height).toBe(207);
      expect(neighbourOf(level, lowerRight, "left")).toBe("lower");
      expect(neighbourOf(level, "lower", "right")).toBe(lowerRight);
      expect(neighbourOf(level, topRight, "left")).toBe("region-1");
    }
  });
});

describe("where a divider stops", () => {
  const twoByTwo = place(evenLayout(2, 2, 8));

  it("is pulled to easy parts and to the place in an equal grid", () => {
    const line = plan(twoByTwo, "columns 1");

    expect(line.stops.map(({ position }) => position)).toEqual([
      198, 264, 396, 528, 594,
    ]);
    expect(dragTarget(line, 205.6, true).position).toBe(198);
    expect(dragTarget(line, 206.6, true).position).toBe(207);
    expect(dragTarget(line, 205.6, false).position).toBe(206);
    expect(stopAt(line, 264)).toMatchObject({ numerator: 1, denominator: 3 });
    expect(stopAt(line, 265)).toBeUndefined();

    const fifths = plan(place(evenLayout(5, 1, 8)), "columns 2");
    expect(fifths.stops).toHaveLength(6);
    expect(stopAt(fifths, fifths.position)).toMatchObject({
      numerator: 2,
      denominator: 5,
    });
  });

  it("goes to the next one with Shift, and after the last one to the limit", () => {
    const line = plan(twoByTwo, "columns 1");

    expect(keyTarget(line, 396, 1, true)).toEqual({
      position: 528,
      need: undefined,
    });
    expect(keyTarget(line, 397, -1, true).position).toBe(396);
    expect(keyTarget(line, 700, 1, true)).toEqual({
      position: 792 - SMALLEST_SIDE,
      need: { pixels: SMALLEST_SIDE, name: undefined },
    });
    expect(keyTarget(line, 100, -1, true).position).toBe(SMALLEST_SIDE);
  });

  it("is where a widget has just enough room, and says so", () => {
    const calendar = { name: "Calendar", width: 240, height: 140 };
    const line = plan(twoByTwo, "columns 1", (id) =>
      id === "region-3" ? calendar : undefined
    );

    expect(dragTarget(line, 100, true)).toEqual({
      position: 240,
      need: { name: "Calendar", pixels: 240 },
    });
    expect(keyTarget(line, 264, -1, true)).toEqual({
      position: 240,
      need: { name: "Calendar", pixels: 240 },
    });
    expect(dragTarget(line, 790, true)).toEqual({
      position: 792 - SMALLEST_SIDE,
      need: { pixels: SMALLEST_SIDE, name: undefined },
    });
  });

  it("lets what is too small already grow, but not shrink", () => {
    const wide = { name: "Timetable", width: 500, height: 200 };
    const line = plan(twoByTwo, "columns 1", (id) =>
      id === "region-1" ? wide : undefined
    );

    expect(line.lowest.position).toBe(396);
    expect(dragTarget(line, 420, false)).toEqual({ position: 420 });
  });

  it("thinks of the last column of a merged region too", () => {
    const merged = mergeRegions(
      { ...evenLayout(3, 1, 8), columnSizes: [6, 1, 6] },
      { row: 0, column: 0, rowSpan: 1, columnSpan: 2 },
      NOBODY
    );
    const line = plan(place(merged), "columns 2");

    expect(line.position - line.lowest.position).toBe(
      line.before - SMALLEST_SIDE
    );
  });
});

describe("handleAt", () => {
  it("is beside the first region, where no other line crosses", () => {
    const placed = place({ ...evenLayout(2, 2, 8), rowSizes: [1, 3] });
    const [columns, rows] = placed.dividers;

    expect(handleAt(placed, columns, columns.pieces[0])).toBe(59);
    expect(handleAt(placed, rows, rows.pieces[0])).toBe(198);
  });
});

describe("hasMovableDividers", () => {
  it("is false for an old grid that is larger than the display", () => {
    const small = displayOf(128, 64);

    expect(hasMovableDividers(place(evenLayout(2, 2, 8), small), small)).toBe(
      true
    );
    const large = evenLayout(2, 12, 8);
    expect(hasMovableDividers(place(large, small), small)).toBe(false);
  });
});
