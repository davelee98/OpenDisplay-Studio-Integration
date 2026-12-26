import { workingArea } from "./geometry";
import { clamp } from "./math";
import type { Direction } from "./region-splits";
import type { AxisLines, ColumnLines } from "./snapping";
import type { ColumnGrid, Display, ItemBounds } from "./types";

/**
 * The columns and rows of a dashboard as numbers and as lines on its display. They divide the
 * working area, are kept with the dashboard and are only a help on the canvas.
 */

export const GRID_KEYS = ["columns", "rows", "margin", "gap"] as const;
export type GridKey = (typeof GRID_KEYS)[number];

/** The smallest and the largest value of each number; `column_grid.py` has the same. */
export const GRID_LIMITS: Record<GridKey, [number, number]> = {
  columns: [1, 48],
  rows: [1, 48],
  margin: [0, 1024],
  gap: [0, 256],
};

/** Below this, 8 pixels between the fields would take most of the display. */
const SMALL_SIDE = 200;

/** The grid to begin with: 12 fields along the longer side and 8 along the other. */
export const defaultColumnGrid = ({ width, height }: Display): ColumnGrid => {
  const space = Math.min(width, height) < SMALL_SIDE ? 4 : 8;
  const [columns, rows] = width < height ? [8, 12] : [12, 8];
  const grid = { columns, rows, margin: space, gap: space };
  return hasRoom(width, columns, grid) && hasRoom(height, rows, grid)
    ? grid
    : { ...grid, margin: 0, gap: 0 };
};

export const withGridNumber = (
  grid: ColumnGrid,
  key: GridKey,
  value: number
): ColumnGrid => ({
  ...grid,
  [key]: clamp(Math.round(value), ...GRID_LIMITS[key]),
});

type Spaces = Pick<ColumnGrid, "margin" | "gap">;

/** The pixels that are left for the fields along a side. */
const freeLength = (
  length: number,
  count: number,
  { margin, gap }: Spaces
): number => length - margin * 2 - gap * (count - 1);

const hasRoom = (length: number, count: number, spaces: Spaces): boolean =>
  freeLength(length, count, spaces) >= count;

/**
 * Whole pixels only. What cannot be divided is spread over the fields, one pixel each, so
 * that the margins and the gaps are all the same.
 */
const axisLines = (
  origin: number,
  length: number,
  count: number,
  spaces: Spaces
): AxisLines => {
  const free = freeLength(length, count, spaces);
  const edge = (index: number, field: number): number =>
    origin +
    spaces.margin +
    field * spaces.gap +
    Math.floor((index * free) / count);
  const fields = Array.from({ length: count }, (_, field) => field);
  return {
    starts: fields.map((field) => edge(field, field)),
    ends: fields.map((field) => edge(field + 1, field)),
  };
};

const linesOn = (
  display: Display,
  grid: ColumnGrid
): ColumnLines | undefined => {
  const area = workingArea({ display });
  const isPossible =
    hasRoom(area.width, grid.columns, grid) &&
    hasRoom(area.height, grid.rows, grid);
  if (!isPossible) return undefined;
  return {
    x: axisLines(area.x, area.width, grid.columns, grid),
    y: axisLines(area.y, area.height, grid.rows, grid),
  };
};

/** The last lines, with the numbers that they depend on. */
let latest: { key: string; lines?: ColumnLines } | undefined;

/**
 * Where the fields of the grid are on the display; nothing where they have no room. While
 * something is dragged the dashboard is a new object on every move, but its lines stay the
 * same object, so that nothing is drawn anew for them.
 */
export const columnLines = (display: Display): ColumnLines | undefined => {
  const { width, height, padding, columnGrid: grid } = display;
  if (!grid) return undefined;
  const numbers = GRID_KEYS.map((key) => grid[key]);
  const key = [width, height, padding, ...numbers].join();
  if (latest?.key !== key) latest = { key, lines: linesOn(display, grid) };
  return latest.lines;
};

/** How long the fields along an axis are, which differs by one pixel at most. */
export const sizesOf = ({
  starts,
  ends,
}: AxisLines): { smallest: number; largest: number } => {
  const sizes = starts.map((start, index) => ends[index] - start);
  return { smallest: Math.min(...sizes), largest: Math.max(...sizes) };
};

/** The same in words, such as "58 px" or "58–59 px". */
export const sizeText = (lines: AxisLines): string => {
  const { smallest, largest } = sizesOf(lines);
  const sizes = smallest === largest ? [smallest] : [smallest, largest];
  return `${sizes.join("–")} px`;
};

/** How far the left or the top edge of a box is from the next field in a direction. */
export const stepToColumn = (
  box: ItemBounds,
  direction: Direction,
  { x, y }: ColumnLines
): number | undefined => {
  const isAcross = direction === "left" || direction === "right";
  const [edge, { starts }] = isAcross ? [box.x, x] : [box.y, y];
  const isForward = direction === "right" || direction === "down";
  const steps = starts
    .map((start) => (isForward ? start - edge : edge - start))
    .filter((step) => step > 0);
  return steps.length > 0 ? Math.min(...steps) : undefined;
};
