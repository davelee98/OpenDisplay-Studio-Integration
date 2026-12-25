import { describe, expect, it } from "vitest";
import {
  breakUpRegion,
  canBreakUp,
  canMerge,
  cutGrid,
  evenLayout,
  mergeRegions,
  regionAt,
  resizeGrid,
  type CellRectangle,
} from "./grid-layout";
import { matchingLayout, readyMadeById } from "./ready-made-layouts";
import {
  inReadingOrder,
  neighbourOf,
  regionIdsOf,
  regionInPlaceOf,
  type Direction,
} from "./region-splits";
import type { CutDirection, GridLayout, RegionSplit } from "./types";

const DIRECTIONS: Direction[] = ["left", "right", "up", "down"];
const NOBODY: ReadonlySet<string> = new Set();

const split = (
  region: string,
  newRegion: string,
  direction: CutDirection = "columns",
  sizes: [number, number] = [1, 1]
): RegionSplit => ({ region, newRegion, direction, sizes });

/** Two by two cells, region-1 to region-4, with moved lines. */
const grid = (...splits: RegionSplit[]): GridLayout => ({
  ...evenLayout(2, 2, 8),
  columnSizes: [1, 3],
  rowSizes: [2, 1],
  splits,
});

const rectangle = (
  row: number,
  column: number,
  rowSpan: number,
  columnSpan: number
): CellRectangle => ({ row, column, rowSpan, columnSpan });

const TOP = rectangle(0, 0, 1, 2);

describe("the regions of a layout with splits", () => {
  const layout = grid(split("region-2", "new"), split("new", "newer", "rows"));

  it("are those of the grid and then the new one of each split", () => {
    expect(regionIdsOf(layout)).toEqual([
      "region-1",
      "region-2",
      "region-3",
      "region-4",
      "new",
      "newer",
    ]);
  });

  it("are read from top to bottom and from left to right", () => {
    expect(inReadingOrder(layout)).toEqual([
      "region-1",
      "region-2",
      "new",
      "newer",
      "region-3",
      "region-4",
    ]);
  });

  it("are read where they are, not where their first cell is", () => {
    // The lower part begins at half of the first row, below all others in this row.
    const lower = grid(split("region-1", "new", "rows"));

    expect(inReadingOrder(lower)).toEqual([
      "region-1",
      "region-2",
      "new",
      "region-3",
      "region-4",
    ]);
  });
});

describe("neighbourOf", () => {
  const joinAll = (rectangles: CellRectangle[]): GridLayout =>
    rectangles.reduce(
      (joined, cells) => mergeRegions(joined, cells, NOBODY),
      evenLayout(3, 3, 8)
    );
  // A tall region on the left, a wide one at the top right, and single cells.
  const layout = joinAll([rectangle(0, 0, 3, 1), rectangle(0, 1, 1, 2)]);
  const ring = joinAll([
    rectangle(0, 0, 1, 2),
    rectangle(0, 2, 2, 1),
    rectangle(2, 1, 1, 2),
    rectangle(1, 0, 2, 1),
  ]);

  const neighbour = (
    row: number,
    column: number,
    direction: Direction
  ): string | undefined => {
    const from = regionAt(layout, { row, column })?.id ?? "";
    const next = neighbourOf(layout, from, direction);
    const region = layout.regions.find(({ id }) => id === next);
    return region && `${region.row},${region.column}`;
  };

  it("is the region past the edge, in the first row or column", () => {
    expect(neighbour(0, 0, "right")).toBe("0,1");
    expect(neighbour(0, 1, "left")).toBe("0,0");
    expect(neighbour(0, 1, "down")).toBe("1,1");
    expect(neighbour(1, 2, "up")).toBe("0,1");
    expect(neighbour(2, 1, "left")).toBe("0,0");
    expect(neighbour(1, 1, "right")).toBe("1,2");
  });

  it("is nothing at the edge of the display", () => {
    expect(neighbour(0, 0, "left")).toBeUndefined();
    expect(neighbour(0, 0, "up")).toBeUndefined();
    expect(neighbour(0, 0, "down")).toBeUndefined();
    expect(neighbour(0, 1, "right")).toBeUndefined();
    expect(neighbourOf(layout, "nowhere", "left")).toBeUndefined();
  });

  it("goes to the parts of a split region", () => {
    const parts = grid(
      split("region-2", "right"),
      split("region-2", "lower", "rows", [1, 3])
    );

    expect(neighbourOf(parts, "region-1", "right")).toBe("region-2");
    expect(neighbourOf(parts, "region-2", "right")).toBe("right");
    expect(neighbourOf(parts, "region-2", "down")).toBe("lower");
    expect(neighbourOf(parts, "lower", "down")).toBe("region-4");
    expect(neighbourOf(parts, "right", "left")).toBe("region-2");
  });

  /** Numbers from 0 up to a limit, the same in every run. */
  const randomNumbers = (seed: number): ((limit: number) => number) => {
    let state = seed;
    return (limit) => {
      state = (state * 48271) % 2147483647;
      return state % limit;
    };
  };

  const splitAtRandom = (
    start: GridLayout,
    random: (limit: number) => number
  ): GridLayout => {
    const ids = regionIdsOf(start);
    const splits = Array.from({ length: random(7) }, (_, index) => {
      const region = ids[random(ids.length)];
      ids.push(`part-${index}`);
      return split(
        region,
        `part-${index}`,
        random(2) === 0 ? "columns" : "rows",
        [random(5) + 1, random(5) + 1]
      );
    });
    const columnSizes = [1, 2, 3].map(() => random(9) + 1);
    return { ...start, columnSizes, splits };
  };

  it("leads from every region to every other, also around a ring and in splits", () => {
    const random = randomNumbers(16);
    const layouts = Array.from({ length: 300 }, (_, index) =>
      splitAtRandom(index % 2 === 0 ? layout : ring, random)
    );
    for (const one of [layout, ring, ...layouts]) {
      for (const start of regionIdsOf(one)) {
        // A set also visits what is added to it on the way.
        const reached = new Set([start]);
        for (const region of reached) {
          for (const direction of DIRECTIONS) {
            const next = neighbourOf(one, region, direction);
            if (next) reached.add(next);
          }
        }
        expect(reached.size).toBe(regionIdsOf(one).length);
      }
    }
  });
});

describe("lines that are almost at the same place", () => {
  /** Column A on the left is split into A and D, beside the cells B, tiny ones and C. */
  const besideColumn = (
    rowSizes: number[],
    sizes: [number, number]
  ): GridLayout => {
    const rows = rowSizes.length;
    const cells = ["B", "tiny", "tinier"].slice(0, rows - 1).concat("C");
    return {
      ...evenLayout(2, rows, 8),
      rowSizes,
      regions: [
        { id: "A", ...rectangle(0, 0, rows, 1) },
        ...cells.map((id, row) => ({ id, ...rectangle(row, 1, 1, 1) })),
      ],
      splits: [split("A", "D", "rows", sizes)],
    };
  };

  /** The same with columns for rows. */
  const turned = (layout: GridLayout): GridLayout => ({
    columns: layout.rows,
    rows: layout.columns,
    gap: layout.gap,
    columnSizes: layout.rowSizes,
    regions: layout.regions.map(({ id, row, column, rowSpan, columnSpan }) => ({
      id,
      ...rectangle(column, row, columnSpan, rowSpan),
    })),
    splits: layout.splits?.map((one) => ({ ...one, direction: "columns" })),
  });

  it.each([
    [
      [50000, 50001],
      [1, 1],
    ],
    [
      [50001, 50000],
      [1, 1],
    ],
    [
      [500, 501],
      [1, 1],
    ],
  ] as Array<[number[], [number, number]]>)(
    "count as one line: rows %j beside a split %j",
    (rowSizes, sizes) => {
      const layout = besideColumn(rowSizes, sizes);

      expect(neighbourOf(layout, "C", "left")).toBe("D");
      expect(neighbourOf(layout, "D", "right")).toBe("C");
      expect(inReadingOrder(layout)).toEqual(["A", "B", "D", "C"]);
      expect(neighbourOf(turned(layout), "C", "up")).toBe("D");
      expect(neighbourOf(turned(layout), "D", "down")).toBe("C");
    }
  );

  it("do not hide very small regions between them", () => {
    const layout = besideColumn([50000, 2, 1, 50000], [50002, 50001]);

    expect(neighbourOf(layout, "B", "down")).toBe("tiny");
    expect(neighbourOf(layout, "tiny", "down")).toBe("tinier");
    expect(neighbourOf(layout, "tinier", "down")).toBe("C");
    expect(neighbourOf(layout, "C", "up")).toBe("tinier");
    expect(neighbourOf(layout, "tinier", "up")).toBe("tiny");
    expect(neighbourOf(turned(layout), "tiny", "right")).toBe("tinier");
    expect(inReadingOrder(layout)).toEqual([
      "A",
      "B",
      "tiny",
      "D",
      "tinier",
      "C",
    ]);
  });

  it("join the nearest line when a very small region is between them", () => {
    // The split is one share above the lower edge of the small region, two below the upper.
    const layout = besideColumn([50000, 3, 50000], [50002, 50001]);

    expect(neighbourOf(layout, "D", "right")).toBe("C");
    expect(neighbourOf(layout, "C", "left")).toBe("D");
    expect(neighbourOf(layout, "tiny", "left")).toBe("A");
    expect(inReadingOrder(layout)).toEqual(["A", "B", "tiny", "D", "C"]);
  });

  it("are two lines when anybody can see it", () => {
    const layout = besideColumn([48, 52], [1, 1]);

    expect(neighbourOf(layout, "C", "left")).toBe("A");
    expect(inReadingOrder(layout)).toEqual(["A", "B", "C", "D"]);
  });
});

describe("joining regions of a layout with splits", () => {
  const layout = grid(
    split("region-2", "right"),
    split("right", "lower", "rows"),
    split("region-3", "other")
  );

  it("takes whole blocks, and keeps the other splits and the moved lines", () => {
    const joined = mergeRegions(layout, TOP, NOBODY);

    expect(joined.regions[0]).toEqual({ id: "region-1", ...TOP });
    expect(joined.splits).toEqual([split("region-3", "other")]);
    expect(joined.columnSizes).toEqual([1, 3]);
    expect(regionIdsOf(joined)).toEqual([
      "region-1",
      "region-3",
      "region-4",
      "other",
    ]);
  });

  it("keeps the id of the first part that holds a widget", () => {
    const joined = mergeRegions(layout, TOP, new Set(["lower", "right"]));

    expect(joined.regions[0].id).toBe("right");
    expect(regionIdsOf(joined)).not.toContain("region-2");
  });

  it("leaves no empty list of splits", () => {
    const joined = mergeRegions(layout, rectangle(0, 0, 2, 2), NOBODY);

    expect(joined).not.toHaveProperty("splits");
  });

  it("can join the parts of a single region again", () => {
    const wide = mergeRegions(evenLayout(2, 2, 8), TOP, NOBODY);
    const parts = { ...wide, splits: [split(wide.regions[0].id, "new")] };

    expect(canMerge(wide, TOP)).toBe(false);
    expect(canMerge(parts, TOP)).toBe(true);
    expect(mergeRegions(parts, TOP, NOBODY)).toEqual(wide);
  });
});

describe("breaking up a region that was split", () => {
  const layout = grid(
    split("region-1", "right"),
    split("region-1", "lower", "rows"),
    split("region-3", "other"),
    split("right", "last")
  );

  it("takes back the split it came from, and what came of its halves", () => {
    const back = breakUpRegion(layout, "last", NOBODY);
    expect(back.splits).toEqual(layout.splits?.slice(0, 3));

    // The first split made `right`, and all but that of region-3 came of its halves.
    const whole = breakUpRegion(back, "right", NOBODY);
    expect(whole.splits).toEqual([split("region-3", "other")]);
    expect(whole.regions).toEqual(layout.regions);
  });

  it("begins with the last split of the region", () => {
    const back = breakUpRegion(layout, "region-1", NOBODY);

    expect(regionIdsOf(back)).not.toContain("lower");
    expect(regionIdsOf(back)).toContain("right");
  });

  it("keeps the id of the part that holds a widget, everywhere", () => {
    const back = breakUpRegion(layout, "region-1", new Set(["lower"]));

    expect(back.regions[0]).toEqual({ ...layout.regions[0], id: "lower" });
    expect(back.splits).toEqual([
      split("lower", "right"),
      split("region-3", "other"),
      split("right", "last"),
    ]);
  });

  it("keeps the splits of the other regions when one is cut into cells", () => {
    const wide = mergeRegions(evenLayout(2, 2, 8), TOP, NOBODY);
    const other = wide.regions[1].id;
    // Without a look at the splits, this would be the id of a new cell.
    const splits = [split(other, "region-2")];

    const cells = breakUpRegion(
      { ...wide, splits },
      wide.regions[0].id,
      NOBODY
    );

    expect(cells.splits).toEqual(splits);
    expect(new Set(regionIdsOf(cells)).size).toBe(5);
  });

  it("is offered for a split region and for a joined one", () => {
    const wide = mergeRegions(evenLayout(2, 2, 8), TOP, NOBODY);

    expect(canBreakUp(layout, layout.regions[0])).toBe(true);
    expect(canBreakUp(layout, layout.regions[1])).toBe(false);
    expect(canBreakUp(wide, wide.regions[0])).toBe(true);
  });
});

describe("another grid for a layout with splits", () => {
  const layout = grid(split("region-1", "new"), split("region-4", "region-5"));

  it("keeps what remains with its splits, and makes the changed lines equal", () => {
    const wider = resizeGrid(layout, 3, 2);

    expect(wider.splits).toEqual(layout.splits);
    expect(wider).not.toHaveProperty("columnSizes");
    expect(wider.rowSizes).toEqual([2, 1]);
    // region-5 is the new part of a split.
    expect(new Set(regionIdsOf(wider)).size).toBe(8);
  });

  it("drops the splits of a region that is gone, whose ids are not used again", () => {
    const narrow = resizeGrid(layout, 1, 3);

    expect(narrow.splits).toEqual([split("region-1", "new")]);
    expect(narrow).not.toHaveProperty("rowSizes");
    expect(regionIdsOf(narrow)).not.toContain("region-5");
  });

  it("changes nothing for the size it has, as when only the gap is new", () => {
    expect(resizeGrid(layout, 2, 2)).toEqual(layout);
  });

  it("starts afresh for a ready-made layout", () => {
    const twoByTwo = readyMadeById("two-by-two");
    if (!twoByTwo) throw new Error("There is no such layout");

    const cut = cutGrid(layout, twoByTwo);

    expect(Object.keys(cut).sort()).toEqual([
      "columns",
      "gap",
      "regions",
      "rows",
    ]);
    expect(regionIdsOf(cut)).not.toContain("region-5");
    expect(matchingLayout(cut)).toBe(twoByTwo);
  });
});

describe("matchingLayout", () => {
  const plain = evenLayout(2, 2, 8);

  it("finds no ready-made layout for moved lines or splits", () => {
    expect(matchingLayout({ ...plain, splits: [] })?.id).toBe("two-by-two");
    expect(matchingLayout({ ...plain, columnSizes: [1, 3] })).toBeUndefined();
    expect(matchingLayout({ ...plain, rowSizes: [1, 3] })).toBeUndefined();
    const splits = [split("region-1", "new")];
    expect(matchingLayout({ ...plain, splits })).toBeUndefined();
  });
});

describe("regionInPlaceOf", () => {
  const layout = grid(split("region-1", "right"), split("right", "last"));

  it("is the same region while it is there", () => {
    expect(regionInPlaceOf(layout, grid(), "region-1")).toBe("region-1");
  });

  it("is the one that takes in a part that is gone", () => {
    const whole = breakUpRegion(layout, "last", NOBODY);

    expect(regionInPlaceOf(layout, whole, "last")).toBe("right");
    expect(regionInPlaceOf(layout, grid(), "last")).toBe("region-1");
  });
});
