import { describe, expect, it } from "vitest";
import {
  columnLines,
  defaultColumnGrid,
  sizesOf,
  sizeText,
  stepToColumn,
  withGridNumber,
} from "./column-grid";
import { dashboardWith } from "./test-support";
import type { ColumnGrid, Display } from "./types";

const GRID: ColumnGrid = { columns: 12, rows: 8, margin: 8, gap: 8 };
const displayWith = (values: Partial<Display> = {}): Display =>
  dashboardWith([], { width: 800, height: 480, columnGrid: GRID, ...values })
    .display;
const linesOf = (values?: Partial<Display>) => {
  const lines = columnLines(displayWith(values));
  if (!lines) throw new Error("The grid has no room");
  return lines;
};

describe("the lines of a column grid", () => {
  it("divides 800 × 480 into columns of 58 and rows of 51 pixels", () => {
    const { x, y } = linesOf();

    expect(x.starts).toHaveLength(12);
    expect(x.starts.slice(0, 3)).toEqual([8, 74, 140]);
    expect(x.ends.slice(0, 3)).toEqual([66, 132, 198]);
    expect(x.ends.at(-1)).toBe(792);
    expect(y.starts.slice(0, 2)).toEqual([8, 67]);
    expect(y.ends.at(-1)).toBe(472);
    expect(sizesOf(x)).toEqual({ smallest: 58, largest: 58 });
    expect(sizesOf(y)).toEqual({ smallest: 51, largest: 51 });
    expect(sizeText(x)).toBe("58 px");
    expect(sizeText(linesOf({ width: 801 }).x)).toBe("58–59 px");
  });

  it.each([
    [296, 128, { ...GRID, margin: 4, gap: 4 }],
    [797, 479, GRID],
    [641, 401, { columns: 7, rows: 5, margin: 3, gap: 11 }],
    [480, 800, { ...GRID, margin: 0, gap: 0 }],
  ])(
    "spreads what is left over at %d × %d by whole pixels",
    (width, height, columnGrid) => {
      const lines = linesOf({ width, height, columnGrid });

      for (const [axis, length, count] of [
        [lines.x, width, columnGrid.columns],
        [lines.y, height, columnGrid.rows],
      ] as const) {
        const { smallest, largest } = sizesOf(axis);
        expect(axis.starts).toHaveLength(count);
        expect(axis.starts[0]).toBe(columnGrid.margin);
        expect(axis.ends.at(-1)).toBe(length - columnGrid.margin);
        expect(largest - smallest).toBeLessThanOrEqual(1);
        expect(smallest).toBeGreaterThanOrEqual(1);
        const lineNumbers = [...axis.starts, ...axis.ends];
        expect(lineNumbers.every(Number.isInteger)).toBe(true);
        const gaps = axis.starts
          .slice(1)
          .map((start, index) => start - axis.ends[index]);
        expect(new Set(gaps)).toEqual(new Set([columnGrid.gap]));
      }
    }
  );

  it("lies inside the outer padding", () => {
    const { x, y } = linesOf({ padding: 20 });

    expect([x.starts[0], x.ends.at(-1)]).toEqual([28, 772]);
    expect([y.starts[0], y.ends.at(-1)]).toEqual([28, 452]);
  });

  it("are the same object until the display or the grid changes", () => {
    const lines = linesOf();
    // Every change of a dashboard begins with a copy of it.
    expect(columnLines(structuredClone(displayWith()))).toBe(lines);
    expect(linesOf({ width: 640 })).not.toEqual(lines);
    expect(linesOf({ padding: 4 })).not.toEqual(lines);
    expect(linesOf({ columnGrid: { ...GRID, gap: 4 } })).not.toEqual(lines);
    expect(linesOf()).toEqual(lines);
  });

  it("has none without a grid, or where the grid has no room", () => {
    expect(columnLines(displayWith({ columnGrid: undefined }))).toBeUndefined();
    expect(
      columnLines(displayWith({ columnGrid: { ...GRID, gap: 72 } }))
    ).toBeUndefined();
    expect(
      columnLines(displayWith({ columnGrid: { ...GRID, margin: 240 } }))
    ).toBeUndefined();
  });
});

describe("the numbers of a column grid", () => {
  it("begins with 12 × 8, turned for an upright display", () => {
    expect(defaultColumnGrid(displayWith())).toEqual(GRID);
    expect(
      defaultColumnGrid(displayWith({ width: 480, height: 800 }))
    ).toMatchObject({ columns: 8, rows: 12 });
  });

  it.each([
    [296, 128],
    [128, 296],
    [152, 152],
    [212, 104],
    [64, 64],
  ])("has room for the first grid on %d × %d", (width, height) => {
    const display = displayWith({ width, height });
    const columnGrid = defaultColumnGrid(display);

    expect(columnLines({ ...display, columnGrid })).toBeDefined();
  });

  it("keeps a typed number within what can be stored", () => {
    expect(withGridNumber(GRID, "columns", 0)).toEqual({ ...GRID, columns: 1 });
    expect(withGridNumber(GRID, "rows", 900)).toEqual({ ...GRID, rows: 48 });
    expect(withGridNumber(GRID, "margin", -4)).toEqual({ ...GRID, margin: 0 });
    expect(withGridNumber(GRID, "gap", 5.4)).toEqual({ ...GRID, gap: 5 });
  });
});

describe("a step from column to column", () => {
  const box = { x: 74, y: 70, width: 58, height: 20 };

  it("goes to the next start on each side", () => {
    expect(stepToColumn(box, "right", linesOf())).toBe(66);
    expect(stepToColumn(box, "left", linesOf())).toBe(66);
    expect(stepToColumn(box, "down", linesOf())).toBe(56);
    expect(stepToColumn(box, "up", linesOf())).toBe(3);
  });

  it("has nowhere to go beyond the last one", () => {
    const last = { ...box, x: 734 };
    expect(stepToColumn(last, "right", linesOf())).toBeUndefined();
    const first = { ...box, x: 8 };
    expect(stepToColumn(first, "left", linesOf())).toBeUndefined();
  });
});
