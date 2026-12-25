import { greatestCommonDivisor, roundHalfEven, sumOf } from "./math";
import { lineSizes } from "./region-splits";
import { PARENT_THRESHOLD } from "./snapping";
import type {
  CutDirection,
  Dashboard,
  GridLayout,
  ItemFrame,
  LayoutDivider,
  PlacedLayout,
  RegionSplit,
} from "./types";

/**
 * Moving a divider of a basic layout. It gives the two parts beside it other shares of what they
 * have together, so everything that does not touch it stays where it is. The backend places the
 * new layout; here positions are only the pixels in front of the divider, without the gaps.
 */

/** No side of a region or a line of cells becomes smaller than this by moving a divider. */
export const SMALLEST_SIDE = 24;

/** Shares with this sum can hold every pixel of a display, and each part from 1/2 to 1/12. */
const FINE_SUM = 27_720;

interface Fraction {
  numerator: number;
  denominator: number;
}

const EASY_PARTS: Fraction[] = [
  { numerator: 1, denominator: 4 },
  { numerator: 1, denominator: 3 },
  { numerator: 1, denominator: 2 },
  { numerator: 2, denominator: 3 },
  { numerator: 3, denominator: 4 },
];

/** A place that a divider is pulled to. */
export interface Stop extends Fraction {
  position: number;
}

/** Why a divider goes no further: what a side needs, and the name of the widget that does. */
export interface Need {
  pixels: number;
  name?: string;
}

/** The least that a widget needs, by its name. */
export interface WidgetNeed {
  name: string;
  width: number;
  height: number;
}

interface Limit {
  position: number;
  need: Need;
}

/** What a divider can do from where it is. */
export interface DividerPlan {
  placed: PlacedLayout;
  divider: LayoutDivider;
  position: number;
  /** How long the two parts beside it are. */
  before: number;
  after: number;
  lowest: Limit;
  highest: Limit;
  stops: Stop[];
}

/** Where a move ends, and why it ends there if it was to go further. */
export interface DividerTarget {
  position: number;
  need?: Need;
}

/** A name for a divider that stays the same while the grid and its splits do. */
export const dividerKey = (divider: LayoutDivider): string =>
  "line" in divider
    ? `${divider.direction} ${divider.line}`
    : `split ${divider.newRegion}`;

const lengthOf = (
  frame: { width: number; height: number },
  direction: CutDirection
): number => (direction === "columns" ? frame.width : frame.height);

/** How many of the parts that share the space are in front of the divider. */
const partsBefore = (divider: LayoutDivider): number =>
  "line" in divider ? divider.line : 1;

/** How many pixels are in front of a divider, without the gaps. */
export const positionOf = (divider: LayoutDivider, gap: number): number => {
  const [piece] = divider.pieces;
  const edge = divider.direction === "columns" ? piece.x : piece.y;
  return edge - divider.start - gap * (partsBefore(divider) - 1);
};

/** How long the columns or rows of the grid are. */
const lineLengths = (
  { cells, layout }: PlacedLayout,
  direction: CutDirection
): number[] => {
  const line =
    direction === "columns"
      ? cells.slice(0, layout.columns)
      : cells.filter((_, index) => index % layout.columns === 0);
  return line.map((cell) => lengthOf(cell, direction));
};

/**
 * Whether the grid fits the display with its gaps. One of equal lines may be larger, but the
 * backend refuses that as soon as a line of it is moved or a region of it is split.
 */
export const gridFitsDisplay = (
  placed: PlacedLayout,
  display: Dashboard["display"]
): boolean =>
  (["columns", "rows"] as const).every((direction) => {
    const lengths = lineLengths(placed, direction);
    const gaps = placed.layout.gap * (lengths.length - 1);
    return (
      sumOf(lengths) + gaps ===
      lengthOf(display, direction) - 2 * display.padding
    );
  });

/** The parts on one side of a divider that touch it, and the splits that this changes. */
interface Side {
  isBefore: boolean;
  regionIds: Set<string>;
  /** The splits along the same axis. Only their part at the divider takes the change. */
  splits: RegionSplit[];
}

const sideOf = (
  regionIds: string[],
  splits: RegionSplit[],
  direction: CutDirection,
  isBefore: boolean
): Side => {
  const touching = new Set(regionIds);
  const along: RegionSplit[] = [];
  for (const split of splits) {
    if (!touching.has(split.region)) continue;
    if (split.direction !== direction) {
      touching.add(split.newRegion);
      continue;
    }
    along.push(split);
    if (isBefore) {
      touching.delete(split.region);
      touching.add(split.newRegion);
    }
  }
  return { isBefore, regionIds: touching, splits: along };
};

/** What is in front of a divider and behind it. */
const sidesOf = (layout: GridLayout, divider: LayoutDivider): [Side, Side] => {
  const { direction } = divider;
  const splits = layout.splits ?? [];
  if ("line" in divider) {
    const { line } = divider;
    const blocks = layout.regions.map(
      ({ id, row, column, rowSpan, columnSpan }) =>
        direction === "columns"
          ? { id, start: column, end: column + columnSpan }
          : { id, start: row, end: row + rowSpan }
    );
    const before = blocks.filter(({ end }) => end === line);
    const after = blocks.filter(({ start }) => start === line);
    return [
      sideOf(
        before.map(({ id }) => id),
        splits,
        direction,
        true
      ),
      sideOf(
        after.map(({ id }) => id),
        splits,
        direction,
        false
      ),
    ];
  }
  const index = splits.findIndex(
    ({ newRegion }) => newRegion === divider.newRegion
  );
  const later = splits.slice(index + 1);
  return [
    sideOf([splits[index].region], later, direction, true),
    sideOf([divider.newRegion], later, direction, false),
  ];
};

/** How far a side can shrink. What is too small already may not become smaller. */
const roomOf = (
  length: number,
  smallest: number,
  name?: string
): { room: number; need: Need } => ({
  room: Math.max(0, length - smallest),
  need: { pixels: smallest, name },
});

const roomOnSide = (
  { regions }: PlacedLayout,
  side: Side,
  partLength: number,
  direction: CutDirection,
  needOf: (regionId: string) => WidgetNeed | undefined
): { room: number; need: Need } => {
  const rooms = regions
    .filter(({ id }) => side.regionIds.has(id))
    .map((frame) => {
      const length = lengthOf(frame, direction);
      const widget = needOf(frame.id);
      const needed = widget ? lengthOf(widget, direction) : 0;
      return needed > SMALLEST_SIDE
        ? roomOf(length, needed, widget?.name)
        : roomOf(length, SMALLEST_SIDE);
    });
  // A region of several columns or rows can be long enough while the last of them is not.
  rooms.push(roomOf(partLength, SMALLEST_SIDE));
  return rooms.reduce((least, next) => (next.room < least.room ? next : least));
};

const stopsOf = (divider: LayoutDivider, count: number): Stop[] => {
  const equalPlace = { numerator: partsBefore(divider), denominator: count };
  const isKnown = EASY_PARTS.some(
    ({ numerator, denominator }) =>
      numerator * count === equalPlace.numerator * denominator
  );
  const common = greatestCommonDivisor(equalPlace.numerator, count);
  const parts = isKnown
    ? EASY_PARTS
    : [
        ...EASY_PARTS,
        {
          numerator: equalPlace.numerator / common,
          denominator: count / common,
        },
      ];
  return parts
    .map(({ numerator, denominator }) => ({
      numerator,
      denominator,
      position: roundHalfEven((divider.available * numerator) / denominator),
    }))
    .sort((first, second) => first.position - second.position);
};

/** Works out how far a divider can go. `needOf` tells what the widget in a region needs. */
export const planDivider = (
  placed: PlacedLayout,
  divider: LayoutDivider,
  needOf: (regionId: string) => WidgetNeed | undefined
): DividerPlan => {
  const { layout } = placed;
  const { direction, available } = divider;
  const position = positionOf(divider, layout.gap);
  const lengths =
    "line" in divider
      ? lineLengths(placed, direction)
      : [position, available - position];
  const count = partsBefore(divider);
  const [before, after] = [lengths[count - 1], lengths[count]];
  const [front, back] = sidesOf(layout, divider);
  const inFront = roomOnSide(placed, front, before, direction, needOf);
  const behind = roomOnSide(placed, back, after, direction, needOf);
  return {
    placed,
    divider,
    position,
    before,
    after,
    lowest: { position: position - inFront.room, need: inFront.need },
    highest: { position: position + behind.room, need: behind.need },
    stops: stopsOf(divider, lengths.length),
  };
};

const withinLimits = (
  { lowest, highest }: DividerPlan,
  wanted: number
): DividerTarget => {
  if (wanted < lowest.position) return lowest;
  if (wanted > highest.position) return highest;
  return { position: wanted };
};

/** Where a divider goes that is dragged to a place. Stops pull it when `snaps` is set. */
export const dragTarget = (
  plan: DividerPlan,
  wanted: number,
  snaps: boolean
): DividerTarget => {
  const distanceTo = (stop: Stop): number => Math.abs(stop.position - wanted);
  const [nearest] = plan.stops
    .filter(
      (stop) =>
        distanceTo(stop) <= PARENT_THRESHOLD &&
        !withinLimits(plan, stop.position).need
    )
    .sort((first, second) => distanceTo(first) - distanceTo(second));
  const rounded = Math.round(wanted);
  return withinLimits(plan, snaps && nearest ? nearest.position : rounded);
};

/** Where an arrow key takes a divider: one pixel on, or to the next stop or else the limit. */
export const keyTarget = (
  plan: DividerPlan,
  position: number,
  step: 1 | -1,
  toStop: boolean
): DividerTarget => {
  if (!toStop) return withinLimits(plan, position + step);
  const ahead = plan.stops.filter(
    (stop) => (stop.position - position) * step > 0
  );
  const next = step > 0 ? ahead[0] : ahead.at(-1);
  return withinLimits(plan, next?.position ?? step * Infinity);
};

/** The stop that a divider is on. */
export const stopAt = (
  { stops }: DividerPlan,
  position: number
): Stop | undefined => stops.find((stop) => stop.position === position);

/** The same shares in the smallest whole numbers. */
const reduced = (sizes: number[]): number[] => {
  const common = sizes.reduce(greatestCommonDivisor);
  return sizes.map((size) => size / common);
};

/**
 * Shares with the end of the part before `line` at a fraction of all. All others are multiplied
 * by the same whole number, so nothing about them is rounded.
 */
const sharesWith = (
  sizes: number[],
  line: number,
  { numerator, denominator }: Fraction,
  isExact: boolean
): number[] => {
  const sum = sumOf(sizes);
  const step = isExact
    ? denominator / greatestCommonDivisor(sum, denominator)
    : 1;
  const factor = Math.ceil(FINE_SUM / sum / step) * step;
  const fine = sizes.map((size) => size * factor);
  const start = sumOf(fine.slice(0, line - 1));
  const end = start + fine[line - 1] + fine[line];
  const cut = Math.round((sum * factor * numerator) / denominator);
  fine[line - 1] = cut - start;
  fine[line] = end - cut;
  return reduced(fine);
};

/** The shares of the parts beside a divider and of all others along it, after a move. */
const movedShares = (
  plan: DividerPlan,
  position: number,
  maxSize: number
): number[] => {
  const { placed, divider } = plan;
  const line = partsBefore(divider);
  const { direction, available } = divider;
  const isLine = "line" in divider;
  const sizes = isLine
    ? lineSizes(placed.layout, direction)
    : (splitOf(placed.layout, divider.newRegion)?.sizes ?? [1, 1]);
  const lengths = isLine
    ? lineLengths(placed, direction)
    : [plan.before, plan.after];
  const change = position - plan.position;
  lengths[line - 1] += change;
  lengths[line] -= change;
  const stop = stopAt(plan, position);
  const pixels = { numerator: position, denominator: available };
  const choices = [
    ...(stop ? [sharesWith(sizes, line, stop, true)] : []),
    sharesWith(sizes, line, pixels, false),
  ];
  // Shares as large as they can be written leave no room to be exact. Pixels always have it.
  return (
    choices.find((shares) => shares.every((share) => share <= maxSize)) ??
    reduced(lengths)
  );
};

const splitOf = (
  layout: GridLayout,
  newRegion: string
): RegionSplit | undefined =>
  layout.splits?.find((split) => split.newRegion === newRegion);

/** The shares of a split beside the divider, whose part away from it keeps its pixels. */
const keptShares = (
  { dividers, layout }: PlacedLayout,
  { newRegion, sizes }: RegionSplit,
  isBefore: boolean,
  change: number
): [number, number] => {
  const divider = dividers.find(
    (other) => "newRegion" in other && other.newRegion === newRegion
  );
  if (!divider) return sizes;
  const first = positionOf(divider, layout.gap);
  const second = divider.available - first;
  const [before, after] = reduced(
    isBefore ? [first, second + change] : [first - change, second]
  );
  return [before, after];
};

const withLineSizes = (
  layout: GridLayout,
  direction: CutDirection,
  shares: number[]
): GridLayout => {
  const key = direction === "columns" ? "columnSizes" : "rowSizes";
  const next = { ...layout, [key]: shares };
  if (shares.every((share) => share === shares[0])) delete next[key];
  return next;
};

/** The layout with a divider at another position, which has to be within the limits. */
export const withDividerAt = (
  plan: DividerPlan,
  position: number,
  maxSize: number
): GridLayout => {
  const { placed, divider } = plan;
  const { layout } = placed;
  const change = position - plan.position;
  if (change === 0) return layout;
  const shares = movedShares(plan, position, maxSize);
  const changed = new Map<string, [number, number]>();
  for (const { splits, isBefore } of sidesOf(layout, divider)) {
    for (const split of splits) {
      const kept = keptShares(placed, split, isBefore, change);
      changed.set(split.newRegion, kept);
    }
  }
  if ("newRegion" in divider) {
    changed.set(divider.newRegion, [shares[0], shares[1]]);
  }
  const next =
    "line" in divider
      ? withLineSizes(layout, divider.direction, shares)
      : { ...layout };
  if (!layout.splits) return next;
  next.splits = layout.splits.map((split) => ({
    ...split,
    sizes: changed.get(split.newRegion) ?? split.sizes,
  }));
  return next;
};

/**
 * How far along a piece of a divider its handle is: in the middle of the first region beside it.
 * In the middle of the piece another divider can cross it.
 */
export const handleAt = (
  { regions }: PlacedLayout,
  { direction }: LayoutDivider,
  piece: ItemFrame
): number => {
  const isColumns = direction === "columns";
  const length = isColumns ? piece.height : piece.width;
  const beside = regions
    .filter((region) =>
      isColumns
        ? region.y === piece.y &&
          (region.x + region.width === piece.x ||
            region.x === piece.x + piece.width)
        : region.x === piece.x &&
          (region.y + region.height === piece.y ||
            region.y === piece.y + piece.height)
    )
    .map((region) => (isColumns ? region.height : region.width));
  return Math.min(length, ...beside) / 2;
};

/** The gaps of a divider as they are when it is moved, before the backend answers. */
export const movedPieces = (
  divider: LayoutDivider,
  change: number
): ItemFrame[] =>
  divider.pieces.map((piece) =>
    divider.direction === "columns"
      ? { ...piece, x: piece.x + change }
      : { ...piece, y: piece.y + change }
  );
