import { sumOf } from "./math";
import type { GridLayout, GridRegion, RegionSplit } from "./types";

/**
 * The regions of a layout as they are after its splits. A region of the grid and all that was
 * split off from it is a block: joining and another grid only take or leave whole blocks.
 */

export type Direction = "left" | "right" | "up" | "down";

/** Where a region is: as a share of all columns and rows, or counted in shared lines. */
interface RegionPlace {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Edges nearer to each other than this share of the display look like one line. They can differ
 * though they are drawn at the same pixel: shares leave out rounding and gaps.
 */
const ONE_LINE = 0.01;

const splitsOf = (layout: GridLayout): RegionSplit[] => layout.splits ?? [];

/** The ids of all regions, in the order of their letters, which the backend uses too. */
export const regionIdsOf = (layout: GridLayout): string[] => [
  ...layout.regions.map(({ id }) => id),
  ...splitsOf(layout).map(({ newRegion }) => newRegion),
];

/** Some regions and everything that a list of splits makes of them. */
const withParts = (ids: string[], splits: RegionSplit[]): Set<string> => {
  const parts = new Set(ids);
  for (const { region, newRegion } of splits) {
    if (parts.has(region)) parts.add(newRegion);
  }
  return parts;
};

/** The ids of everything that some regions of the grid were split into. */
export const partsOf = (
  layout: GridLayout,
  blocks: GridRegion[]
): Set<string> =>
  withParts(
    blocks.map(({ id }) => id),
    splitsOf(layout)
  );

export const isSplit = (layout: GridLayout, block: GridRegion): boolean =>
  splitsOf(layout).some(({ region }) => region === block.id);

/** Whether the grid has lines that were moved, or regions that were split. */
export const isAdjusted = (layout: GridLayout): boolean =>
  layout.columnSizes !== undefined ||
  layout.rowSizes !== undefined ||
  splitsOf(layout).length > 0;

/** A layout with other splits; without any it has no such setting. */
const withSplits = (layout: GridLayout, splits: RegionSplit[]): GridLayout => {
  const next: GridLayout = { ...layout, splits };
  if (splits.length === 0) delete next.splits;
  return next;
};

/** Leaves only the splits of the regions that are still in the grid. */
export const withoutLostSplits = (layout: GridLayout): GridLayout => {
  const kept = partsOf(layout, layout.regions);
  return withSplits(
    layout,
    splitsOf(layout).filter(({ region }) => kept.has(region))
  );
};

/** The sizes of the columns or rows. Without any of their own they are equal. */
export const lineSizes = (
  layout: GridLayout,
  direction: "columns" | "rows"
): number[] => {
  const sizes = direction === "columns" ? layout.columnSizes : layout.rowSizes;
  return sizes ?? Array.from({ length: layout[direction] }, () => 1);
};

/** The shares at which the lines begin, and the end of the last one. */
const lineEdges = (sizes: number[]): number[] => {
  const total = sumOf(sizes);
  let used = 0;
  return [0, ...sizes.map((size) => (used += size) / total)];
};

const splitPlace = (
  whole: RegionPlace,
  { direction, sizes: [before, after] }: RegionSplit
): [RegionPlace, RegionPlace] => {
  const share = before / (before + after);
  if (direction === "columns") {
    const middle = whole.left + (whole.right - whole.left) * share;
    return [
      { ...whole, right: middle },
      { ...whole, left: middle },
    ];
  }
  const middle = whole.top + (whole.bottom - whole.top) * share;
  return [
    { ...whole, bottom: middle },
    { ...whole, top: middle },
  ];
};

/** Where the regions are, by their ids, as shares of the display. */
const sharesOf = (layout: GridLayout): Map<string, RegionPlace> => {
  const columns = lineEdges(lineSizes(layout, "columns"));
  const rows = lineEdges(lineSizes(layout, "rows"));
  const places = new Map(
    layout.regions.map(({ id, row, column, rowSpan, columnSpan }) => [
      id,
      {
        left: columns[column],
        top: rows[row],
        right: columns[column + columnSpan],
        bottom: rows[row + rowSpan],
      },
    ])
  );
  for (const split of splitsOf(layout)) {
    const whole = places.get(split.region);
    if (!whole) continue;
    const [first, second] = splitPlace(whole, split);
    places.set(split.region, first).set(split.newRegion, second);
  }
  return places;
};

/**
 * Counts the lines that edges lie on, and returns the number of the line for each edge. Edges
 * that look like one line are one, the nearest ones first. The two edges of a region never are,
 * so that no region gets lost, however small it is.
 */
const numberLines = (regions: Array<[number, number]>): Map<number, number> => {
  const edges = [...new Set(regions.flat())].sort((a, b) => a - b);
  let lines = edges.map((edge) => [edge]);
  const distanceToNext = (index: number): number =>
    edges[index + 1] - edges[index];
  const nearestFirst = edges
    .slice(1)
    .map((_, index) => index)
    .sort((a, b) => distanceToNext(a) - distanceToNext(b));
  for (const index of nearestFirst) {
    const at = lines.findIndex((line) => line.includes(edges[index]));
    const joined = [...lines[at], ...lines[at + 1]];
    const isOneLine = joined[joined.length - 1] - joined[0] < ONE_LINE;
    const hidesRegion = regions.some(
      ([start, end]) => joined.includes(start) && joined.includes(end)
    );
    if (isOneLine && !hidesRegion) {
      lines = [...lines.slice(0, at), joined, ...lines.slice(at + 2)];
    }
  }
  return new Map(
    lines.flatMap((line, number) => line.map((edge) => [edge, number]))
  );
};

/**
 * Where the regions are, by their ids, counted in lines. It only tells their order and which are
 * next to each other; the backend decides where they are on the display.
 */
const regionPlaces = (layout: GridLayout): Map<string, RegionPlace> => {
  const shares = [...sharesOf(layout)];
  const across = numberLines(
    shares.map(([, { left, right }]) => [left, right])
  );
  const down = numberLines(shares.map(([, { top, bottom }]) => [top, bottom]));
  const lineOf = (lines: Map<number, number>, edge: number): number =>
    lines.get(edge) ?? 0;
  return new Map(
    shares.map(([id, { left, top, right, bottom }]) => [
      id,
      {
        left: lineOf(across, left),
        top: lineOf(down, top),
        right: lineOf(across, right),
        bottom: lineOf(down, bottom),
      },
    ])
  );
};

/**
 * The region that is where another one was before the layout changed: the same one, or else
 * the one that took it in.
 */
export const regionInPlaceOf = (
  before: GridLayout,
  after: GridLayout,
  regionId: string
): string | undefined => {
  const places = sharesOf(after);
  if (places.has(regionId)) return regionId;
  const place = sharesOf(before).get(regionId);
  if (!place) return undefined;
  const x = (place.left + place.right) / 2;
  const y = (place.top + place.bottom) / 2;
  const takesIn = ({ left, top, right, bottom }: RegionPlace): boolean =>
    x > left && x < right && y > top && y < bottom;
  return [...places].find(([, other]) => takesIn(other))?.[0];
};

const byPlace = (first: RegionPlace, second: RegionPlace): number =>
  first.top - second.top || first.left - second.left;

/** The ids of all regions from top to bottom, and from left to right. */
export const inReadingOrder = (layout: GridLayout): string[] =>
  [...regionPlaces(layout)]
    .sort(([, first], [, second]) => byPlace(first, second))
    .map(([id]) => id);

/**
 * The region next to another one: the one past its edge at its first row, or at its first
 * column for up and down. Along these steps every region can be reached from every other.
 */
export const neighbourOf = (
  layout: GridLayout,
  regionId: string,
  direction: Direction
): string | undefined => {
  const places = regionPlaces(layout);
  const place = places.get(regionId);
  if (!place) return undefined;
  const { left, top, right, bottom } = place;
  // Between two lines there is always one region.
  const points: Record<Direction, [number, number]> = {
    left: [left - 0.5, top + 0.5],
    right: [right + 0.5, top + 0.5],
    up: [left + 0.5, top - 0.5],
    down: [left + 0.5, bottom + 0.5],
  };
  const [x, y] = points[direction];
  const next = [...places].find(
    ([, other]) =>
      x > other.left && x < other.right && y > other.top && y < other.bottom
  );
  return next?.[0];
};

/** The first region in reading order that holds a widget, or else the first one. */
export const keptRegion = (
  layout: GridLayout,
  joined: ReadonlySet<string>,
  occupied: ReadonlySet<string>
): string => {
  const ids = inReadingOrder(layout).filter((id) => joined.has(id));
  return ids.find((id) => occupied.has(id)) ?? ids[0];
};

/**
 * Takes back the split that a region came from, with everything that was split off later in
 * its two halves. The region that becomes one again keeps the id of the first part that holds
 * a widget. Without such a split there is nothing to take back.
 */
export const takeBackSplit = (
  layout: GridLayout,
  regionId: string,
  occupied: ReadonlySet<string>
): GridLayout | undefined => {
  const splits = splitsOf(layout);
  const index = splits.findLastIndex(
    ({ region, newRegion }) => region === regionId || newRegion === regionId
  );
  if (index < 0) return undefined;
  const { region: whole, newRegion } = splits[index];
  const later = splits.slice(index + 1);
  const joined = withParts([whole, newRegion], later);
  const kept = keptRegion(layout, joined, occupied);
  const renamed = (id: string): string => (id === whole ? kept : id);
  const earlier = splits.slice(0, index).map((split) => ({
    ...split,
    region: renamed(split.region),
    newRegion: renamed(split.newRegion),
  }));
  const others = later.filter(({ region }) => !joined.has(region));
  const regions = layout.regions.map((region) => ({
    ...region,
    id: renamed(region.id),
  }));
  return withSplits({ ...layout, regions }, [...earlier, ...others]);
};
