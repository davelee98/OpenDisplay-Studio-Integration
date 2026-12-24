import type { GridLayout, GridRegion, LayoutFrames } from "./types";

export interface CellPosition {
  row: number;
  column: number;
}

/** The cells a region covers, as the first cell and how far it reaches. */
export type CellRectangle = Pick<
  GridRegion,
  "row" | "column" | "rowSpan" | "columnSpan"
>;

export type Direction = "left" | "right" | "up" | "down";

const LETTERS = 26;

/** The name a region is shown by: A, B … Z, then AA, AB …, in reading order. */
export const regionLetter = (index: number): string => {
  const letter = String.fromCharCode(65 + (index % LETTERS));
  return index < LETTERS
    ? letter
    : regionLetter(Math.floor(index / LETTERS) - 1) + letter;
};

const REGION_PREFIX = "region-";

const unusedRegionId = (used: Set<string>): string => {
  let number = 1;
  while (used.has(`${REGION_PREFIX}${number}`)) {
    number += 1;
  }
  const id = `${REGION_PREFIX}${number}`;
  used.add(id);
  return id;
};

const isJoined = (region: GridRegion): boolean =>
  region.rowSpan > 1 || region.columnSpan > 1;

/** From top to bottom, and from left to right. */
export const readingOrder = (first: GridRegion, second: GridRegion): number =>
  first.row - second.row || first.column - second.column;

export const cellsOf = (region: CellRectangle): CellPosition[] => {
  const cells: CellPosition[] = [];
  for (let row = region.row; row < region.row + region.rowSpan; row += 1) {
    for (
      let column = region.column;
      column < region.column + region.columnSpan;
      column += 1
    ) {
      cells.push({ row, column });
    }
  }
  return cells;
};

export const regionAt = (
  layout: GridLayout,
  cell: CellPosition
): GridRegion | undefined =>
  layout.regions.find((region) =>
    cellsOf(region).some(
      (own) => own.row === cell.row && own.column === cell.column
    )
  );

/**
 * The region next to another one: the one past its edge in its first row, or in its first
 * column for up and down. Along these steps every region can be reached from every other.
 */
export const neighbourOf = (
  layout: GridLayout,
  region: CellRectangle,
  direction: Direction
): GridRegion | undefined => {
  const { row, column, rowSpan, columnSpan } = region;
  const cells: Record<Direction, CellPosition> = {
    left: { row, column: column - 1 },
    right: { row, column: column + columnSpan },
    up: { row: row - 1, column },
    down: { row: row + rowSpan, column },
  };
  return regionAt(layout, cells[direction]);
};

/** The rectangle of cells between two corners, whichever way they are given. */
export const rectangleBetween = (
  from: CellPosition,
  to: CellPosition
): CellRectangle => ({
  row: Math.min(from.row, to.row),
  column: Math.min(from.column, to.column),
  rowSpan: Math.abs(from.row - to.row) + 1,
  columnSpan: Math.abs(from.column - to.column) + 1,
});

const regionIds = (regions: GridRegion[]): Set<string> =>
  new Set(regions.map((region) => region.id));

/**
 * The regions of the layout, and a one-cell region in each cell none of them covers. A new
 * one gets none of the `used` ids: the id tells whether a region is still the same.
 */
const fillGaps = (
  layout: GridLayout,
  used = regionIds(layout.regions)
): GridRegion[] => {
  const regions = [...layout.regions];
  for (let row = 0; row < layout.rows; row += 1) {
    for (let column = 0; column < layout.columns; column += 1) {
      if (!regionAt({ ...layout, regions }, { row, column })) {
        regions.push({
          id: unusedRegionId(used),
          row,
          column,
          rowSpan: 1,
          columnSpan: 1,
        });
      }
    }
  }
  return inCreationOrder(regions);
};

/**
 * The order regions are named in: the ones joined by hand first, in the order they were
 * made, then the cells nobody joined, in reading order. A region keeps its place when
 * another is made, so its letter does not change under the user.
 */
const inCreationOrder = (regions: GridRegion[]): GridRegion[] => [
  ...regions.filter(isJoined),
  ...regions.filter((region) => !isJoined(region)).sort(readingOrder),
];

/** Every cell of the grid as a region of its own. */
export const evenLayout = (
  columns: number,
  rows: number,
  gap: number
): GridLayout => ({
  columns,
  rows,
  gap,
  regions: fillGaps({ columns, rows, gap, regions: [] }),
});

const isInside = (region: CellRectangle, rectangle: CellRectangle): boolean =>
  region.row >= rectangle.row &&
  region.column >= rectangle.column &&
  region.row + region.rowSpan <= rectangle.row + rectangle.rowSpan &&
  region.column + region.columnSpan <= rectangle.column + rectangle.columnSpan;

const touches = (region: GridRegion, rectangle: CellRectangle): boolean =>
  region.row < rectangle.row + rectangle.rowSpan &&
  region.row + region.rowSpan > rectangle.row &&
  region.column < rectangle.column + rectangle.columnSpan &&
  region.column + region.columnSpan > rectangle.column;

/** The regions a rectangle of cells covers, in reading order. */
export const regionsIn = (
  layout: GridLayout,
  rectangle: CellRectangle
): GridRegion[] =>
  layout.regions
    .filter((region) => touches(region, rectangle))
    .sort(readingOrder);

/**
 * Whether the rectangle can become one region: it must take in more than one region and
 * cut none of them in two.
 */
export const canMerge = (
  layout: GridLayout,
  rectangle: CellRectangle
): boolean => {
  const grid = {
    row: 0,
    column: 0,
    rowSpan: layout.rows,
    columnSpan: layout.columns,
  };
  const covered = regionsIn(layout, rectangle);
  return (
    isInside(rectangle, grid) &&
    covered.length > 1 &&
    covered.every((region) => isInside(region, rectangle))
  );
};

/**
 * Joins the regions inside a rectangle. The new region keeps the id of the first of them
 * that holds a widget, or else of the first one.
 */
export const mergeRegions = (
  layout: GridLayout,
  rectangle: CellRectangle,
  occupied: ReadonlySet<string>
): GridLayout => {
  const covered = regionsIn(layout, rectangle);
  const kept = covered.find((region) => occupied.has(region.id)) ?? covered[0];
  const regions = layout.regions
    .filter((region) => !covered.includes(region))
    .concat({ id: kept.id, ...rectangle });
  return { ...layout, regions: inCreationOrder(regions) };
};

/** Cuts a region back into cells; the first cell keeps the id and so the widget. */
export const splitRegion = (
  layout: GridLayout,
  regionId: string
): GridLayout => {
  const region = layout.regions.find((candidate) => candidate.id === regionId);
  if (!region) {
    return layout;
  }
  const others = layout.regions.filter((candidate) => candidate !== region);
  const first: GridRegion = {
    id: region.id,
    row: region.row,
    column: region.column,
    rowSpan: 1,
    columnSpan: 1,
  };
  const regions = fillGaps({ ...layout, regions: [...others, first] });
  return { ...layout, regions };
};

/**
 * Gives the grid another size. Regions that still lie inside it stay; the ones the new
 * edge would cut are taken away, and every cell left uncovered becomes a region.
 */
export const resizeGrid = (
  layout: GridLayout,
  columns: number,
  rows: number
): GridLayout => {
  const whole = { row: 0, column: 0, rowSpan: rows, columnSpan: columns };
  const kept = layout.regions.filter((region) => isInside(region, whole));
  const resized = { ...layout, columns, rows, regions: kept };
  return { ...resized, regions: fillGaps(resized, regionIds(layout.regions)) };
};

/** How a grid is cut, without the gap and the names of the regions. */
export interface GridCut {
  columns: number;
  rows: number;
  regions: CellRectangle[];
}

/** Cuts the grid anew. Every region is a new one, also where one of the same size was. */
export const cutGrid = (
  layout: GridLayout,
  { columns, rows, regions }: GridCut
): GridLayout => {
  const used = regionIds(layout.regions);
  const cut = regions.map((region) => ({
    id: unusedRegionId(used),
    ...region,
  }));
  return { columns, rows, gap: layout.gap, regions: inCreationOrder(cut) };
};

/** The id of the region whose frame contains a point of the display, if there is one. */
export const regionIdAtPoint = (
  frames: LayoutFrames,
  point: { x: number; y: number }
): string | undefined =>
  frames.regions.find(
    (frame) =>
      point.x >= frame.x &&
      point.x < frame.x + frame.width &&
      point.y >= frame.y &&
      point.y < frame.y + frame.height
  )?.id;
