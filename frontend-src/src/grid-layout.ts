import {
  isSplit,
  keptRegion,
  partsOf,
  regionIdsOf,
  takeBackSplit,
  withoutLostSplits,
} from "./region-splits";
import type {
  CutDirection,
  GridLayout,
  GridRegion,
  LayoutFrames,
  RegionSplit,
} from "./types";

export interface CellPosition {
  row: number;
  column: number;
}

/** The cells a region covers, as the first cell and how far it reaches. */
export type CellRectangle = Pick<
  GridRegion,
  "row" | "column" | "rowSpan" | "columnSpan"
>;

const LETTERS = 26;

/** The name a region is shown by: A, B … Z, then AA, AB …, by its place in `regionIdsOf`. */
export const regionLetter = (index: number): string => {
  const letter = String.fromCharCode(65 + (index % LETTERS));
  return index < LETTERS
    ? letter
    : regionLetter(Math.floor(index / LETTERS) - 1) + letter;
};

/** The letter a region has on the canvas. */
export const letterOfRegion = (layout: GridLayout, regionId?: string): string =>
  regionLetter(regionIdsOf(layout).indexOf(regionId ?? ""));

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
const readingOrder = (first: GridRegion, second: GridRegion): number =>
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

/** The smallest rectangle of cells that takes in two others, whichever way they are given. */
export const rectangleAround = (
  first: CellRectangle,
  second: CellRectangle
): CellRectangle => {
  const row = Math.min(first.row, second.row);
  const column = Math.min(first.column, second.column);
  const bottom = Math.max(
    first.row + first.rowSpan,
    second.row + second.rowSpan
  );
  const right = Math.max(
    first.column + first.columnSpan,
    second.column + second.columnSpan
  );
  return { row, column, rowSpan: bottom - row, columnSpan: right - column };
};

/**
 * The regions of the layout, and a one-cell region in each cell none of them covers. A new
 * one gets none of the `used` ids: the id tells whether a region is still the same.
 */
const fillGaps = (
  layout: GridLayout,
  used = new Set(regionIdsOf(layout))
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

export const isInside = (
  region: CellRectangle,
  rectangle: CellRectangle
): boolean =>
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
 * Whether the rectangle can become one region: it must take in more than one region, or all
 * parts of one that was split, and cut no region of the grid in two.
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
    partsOf(layout, covered).size > 1 &&
    covered.every((region) => isInside(region, rectangle))
  );
};

/**
 * Joins the regions inside a rectangle, with everything they were split into. The new region
 * keeps the id of the first of them that holds a widget, or else of the first one.
 */
export const mergeRegions = (
  layout: GridLayout,
  rectangle: CellRectangle,
  occupied: ReadonlySet<string>
): GridLayout => {
  const covered = regionsIn(layout, rectangle);
  const id = keptRegion(layout, partsOf(layout, covered), occupied);
  const others = layout.regions.filter((region) => !covered.includes(region));
  const next = withoutLostSplits({ ...layout, regions: others });
  const regions = inCreationOrder([...others, { id, ...rectangle }]);
  return { ...next, regions };
};

/** Whether a region of the grid can be broken up: it was split, or joined from cells. */
export const canBreakUp = (layout: GridLayout, block: GridRegion): boolean =>
  isSplit(layout, block) || isJoined(block);

/**
 * Breaks up what a region was made by. If it came from a split, that is taken back. Else it is
 * cut back into cells; the first cell keeps the id and so the widget.
 */
export const breakUpRegion = (
  layout: GridLayout,
  regionId: string,
  occupied: ReadonlySet<string>
): GridLayout =>
  takeBackSplit(layout, regionId, occupied) ?? cutIntoCells(layout, regionId);

/**
 * Splits a region in two equal parts, side by side or one above the other. The first part
 * keeps its id and so the widget; the other one is new.
 */
export const splitRegion = (
  layout: GridLayout,
  region: string,
  direction: CutDirection
): GridLayout => {
  const ids = new Set(regionIdsOf(layout));
  if (!ids.has(region)) return layout;
  const newRegion = unusedRegionId(ids);
  const split: RegionSplit = { region, newRegion, direction, sizes: [1, 1] };
  return { ...layout, splits: [...(layout.splits ?? []), split] };
};

const cutIntoCells = (layout: GridLayout, regionId: string): GridLayout => {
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
 * Gives the grid another size. Regions that still lie inside it stay, with what they were
 * split into; the ones the new edge would cut are taken away, and every cell left uncovered
 * becomes a region. Columns or rows are equal again when their number changes.
 */
export const resizeGrid = (
  layout: GridLayout,
  columns: number,
  rows: number
): GridLayout => {
  const whole = { row: 0, column: 0, rowSpan: rows, columnSpan: columns };
  const kept = layout.regions.filter((region) => isInside(region, whole));
  const resized = withoutLostSplits({
    ...layout,
    columns,
    rows,
    regions: kept,
  });
  if (columns !== layout.columns) delete resized.columnSizes;
  if (rows !== layout.rows) delete resized.rowSizes;
  const used = new Set(regionIdsOf(layout));
  return { ...resized, regions: fillGaps(resized, used) };
};

/** How a grid is cut, without the gap and the names of the regions. */
export interface GridCut {
  columns: number;
  rows: number;
  regions: CellRectangle[];
}

/**
 * Cuts the grid anew, with equal lines and no splits. Every region is a new one, also where
 * one of the same size was.
 */
export const cutGrid = (
  layout: GridLayout,
  { columns, rows, regions }: GridCut
): GridLayout => {
  const used = new Set(regionIdsOf(layout));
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
