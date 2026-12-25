import { isAdjusted, lineSizes } from "./region-splits";
import type {
  CutDirection,
  Dashboard,
  GridLayout,
  GridRegion,
  ItemFrame,
  LayoutDivider,
  LayoutFrames,
  LineDivider,
} from "./types";

/**
 * The harness's stand-in for the backend's layout: the same split as the SDK's `rows()` and
 * `columns()`, so what the panel shows in the harness has the numbers the real backend gives.
 * `tests/fixtures/basic_frames.json` holds both to the same ones.
 */

/** Python rounds halves to the even number; so does the backend's split. */
const roundHalfEven = (value: number): number => {
  const floor = Math.floor(value);
  const difference = value - floor;
  if (difference !== 0.5) return Math.round(value);
  return floor % 2 === 0 ? floor : floor + 1;
};

const splitLine = (
  total: number,
  sizes: number[],
  gap: number
): Array<{ offset: number; length: number }> => {
  const count = sizes.length;
  const available = Math.max(count, total - gap * (count - 1));
  const sizeSum = sizes.reduce((sum, size) => sum + size, 0);
  const spans: Array<{ offset: number; length: number }> = [];
  let used = 0;
  let start = 0;
  sizes.forEach((size, index) => {
    used += size;
    const end = roundHalfEven((available * used) / sizeSum);
    spans.push({
      offset: start + gap * index,
      length: Math.max(1, end - start),
    });
    start = end;
  });
  return spans;
};

const cutBox = (
  box: ItemFrame,
  direction: CutDirection,
  sizes: number[],
  gap: number
): ItemFrame[] => {
  if (direction === "columns") {
    return splitLine(box.width, sizes, gap).map(({ offset, length }) => ({
      ...box,
      x: box.x + offset,
      width: length,
    }));
  }
  return splitLine(box.height, sizes, gap).map(({ offset, length }) => ({
    ...box,
    y: box.y + offset,
    height: length,
  }));
};

/** The box from one frame to another one, which is below it, to its right or both. */
const boxAround = (first: ItemFrame, last: ItemFrame): ItemFrame => ({
  x: first.x,
  y: first.y,
  width: last.x + last.width - first.x,
  height: last.y + last.height - first.y,
});

const lengthOf = (box: ItemFrame, direction: CutDirection): number =>
  direction === "columns" ? box.width : box.height;

/** What all dividers of the same parts have in common. */
const sharedPlace = (
  direction: CutDirection,
  parts: ItemFrame[]
): Pick<LayoutDivider, "direction" | "start" | "available"> => ({
  direction,
  start: direction === "columns" ? parts[0].x : parts[0].y,
  available: parts.reduce((sum, part) => sum + lengthOf(part, direction), 0),
});

/** Whether parts have, with the gaps between them, the length that they were cut from. */
const fills = (
  whole: ItemFrame,
  direction: CutDirection,
  parts: ItemFrame[],
  gap: number
): boolean =>
  sharedPlace(direction, parts).available + gap * (parts.length - 1) ===
  lengthOf(whole, direction);

const gapBetween = (
  direction: CutDirection,
  before: ItemFrame,
  after: ItemFrame
): ItemFrame => {
  const around = boxAround(before, after);
  if (direction === "columns") {
    const x = before.x + before.width;
    return { ...around, x, width: after.x - x };
  }
  const y = before.y + before.height;
  return { ...around, y, height: after.y - y };
};

interface Cell {
  frame: ItemFrame;
  region?: GridRegion;
}

/** The gaps on a line of the grid; `tracks` are the rows of cells that a column line cuts. */
const linePieces = (
  tracks: Cell[][],
  direction: CutDirection,
  line: number
): ItemFrame[] => {
  const pieces: ItemFrame[] = [];
  let first: ItemFrame | undefined;
  for (const track of tracks) {
    const [before, after] = [track[line - 1], track[line]];
    if (before.region === after.region) {
      first = undefined;
      continue;
    }
    // The piece of the track before goes on.
    if (first) pieces.pop();
    first ??= before.frame;
    pieces.push(gapBetween(direction, first, after.frame));
  }
  return pieces;
};

const lineDividers = (
  tracks: Cell[][],
  direction: CutDirection
): LineDivider[] => {
  const parts = tracks[0].map(({ frame }) => frame);
  const shared = sharedPlace(direction, parts);
  return parts
    .map((_, line) => ({
      line,
      ...shared,
      pieces: line > 0 ? linePieces(tracks, direction, line) : [],
    }))
    .filter(({ pieces }) => pieces.length > 0);
};

const covers = (region: GridRegion, row: number, column: number): boolean =>
  row >= region.row &&
  row < region.row + region.rowSpan &&
  column >= region.column &&
  column < region.column + region.columnSpan;

const gridCells = (layout: GridLayout, area: ItemFrame): Cell[][] =>
  cutBox(area, "rows", lineSizes(layout, "rows"), layout.gap).map((line, row) =>
    cutBox(line, "columns", lineSizes(layout, "columns"), layout.gap).map(
      (frame, column) => ({
        frame,
        region: layout.regions.find((region) => covers(region, row, column)),
      })
    )
  );

const regionFrame = (
  cells: Cell[][],
  { row, column, rowSpan, columnSpan }: GridRegion
): ItemFrame =>
  boxAround(
    cells[row][column].frame,
    cells[row + rowSpan - 1][column + columnSpan - 1].frame
  );

/** Where a layout is, and whether each part has the room that the backend asks for. */
const placeLayout = (
  layout: GridLayout,
  display: Dashboard["display"]
): LayoutFrames & { hasRoom: boolean } => {
  const { gap } = layout;
  const { width, height, padding } = display;
  const area = {
    x: padding,
    y: padding,
    width: width - 2 * padding,
    height: height - 2 * padding,
  };
  const rows = gridCells(layout, area);
  const columns = rows[0].map((_, column) => rows.map((row) => row[column]));
  const regions = new Map(
    layout.regions.map((region) => [region.id, regionFrame(rows, region)])
  );
  const dividers: LayoutDivider[] = [
    ...lineDividers(rows, "columns"),
    ...lineDividers(columns, "rows"),
  ];
  const [topRow, firstColumn] = [rows[0], columns[0]].map((cells) =>
    cells.map(({ frame }) => frame)
  );
  let hasRoom =
    !isAdjusted(layout) ||
    (fills(area, "columns", topRow, gap) &&
      fills(area, "rows", firstColumn, gap));
  for (const { region, newRegion, direction, sizes } of layout.splits ?? []) {
    const whole = regions.get(region);
    if (!whole) continue;
    const parts = cutBox(whole, direction, sizes, gap);
    const [before, after] = parts;
    hasRoom &&= fills(whole, direction, parts, gap);
    regions.set(region, before).set(newRegion, after);
    dividers.push({
      newRegion,
      ...sharedPlace(direction, parts),
      pieces: [gapBetween(direction, before, after)],
    });
  }
  return {
    cells: rows.flat().map(({ frame }) => frame),
    regions: [...regions].map(([id, frame]) => ({ id, ...frame })),
    dividers,
    hasRoom,
  };
};

type Design = Pick<Dashboard, "layout" | "display">;

export const mockLayoutFrames = (design: Design): LayoutFrames => {
  const { layout, display } = design;
  if (!layout) return { cells: [], regions: [], dividers: [] };
  const { cells, regions, dividers } = placeLayout(layout, display);
  return { cells, regions, dividers };
};

/** Whether the backend accepts a layout with moved lines or splits on a display. */
export const hasRoomFor = (design: Design): boolean => {
  const { layout, display } = design;
  return !layout || placeLayout(layout, display).hasRoom;
};

/**
 * Whether the backend accepts a dashboard: every widget starts at most one display length
 * behind the display, and moved lines and splits leave each part some room.
 */
export const layoutFits = (
  dashboard: Pick<Dashboard, "layout" | "display" | "items">
): boolean => {
  const { width, height } = dashboard.display;
  const used = new Set(
    dashboard.items.map((item) => ("region" in item ? item.region : undefined))
  );
  const isNear = (frame: ItemFrame): boolean =>
    frame.x <= 2 * width &&
    frame.y <= 2 * height &&
    frame.width <= 2 * width &&
    frame.height <= 2 * height;
  return (
    hasRoomFor(dashboard) &&
    mockLayoutFrames(dashboard)
      .regions.filter(({ id }) => used.has(id))
      .every(isNear)
  );
};

/** The advanced dashboard that looks like a basic one, as the backend makes it. */
export const asAdvanced = (basic: Dashboard): Dashboard => {
  const advanced: Dashboard = {
    ...structuredClone(withRegionFrames(basic)),
    mode: "advanced",
  };
  delete advanced.layout;
  for (const item of advanced.items) {
    if (item.kind === "widget") delete item.region;
  }
  return advanced;
};

/** The dashboard with every widget in the frame of its region, as the backend does. */
export const withRegionFrames = <
  T extends Pick<Dashboard, "mode" | "layout" | "display" | "items">,
>(
  dashboard: T
): T => {
  if (dashboard.mode !== "basic") return dashboard;
  const { regions } = mockLayoutFrames(dashboard);
  const placed = structuredClone(dashboard);
  for (const item of placed.items) {
    if (item.kind !== "widget") continue;
    const frame = regions.find((region) => region.id === item.region);
    if (frame) item.frame = { ...frame };
  }
  return placed;
};
