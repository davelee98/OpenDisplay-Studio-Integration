import { layoutChoiceOf, type LayoutRules } from "./layout-controls";
import type { Offset } from "./tree";
import type { ContainerItem, ItemBounds, StudioItem } from "./types";

/**
 * Which place in an automatic layout the pointer means. The backend decides where elements
 * go. This starts from their frames in the last picture and works out only where one more
 * would go: which line of a wrapped row, which cell of a grid, which column of a masonry.
 * The nearest of those places is the one that is meant.
 */

type Size = Pick<ItemBounds, "width" | "height">;

/** A line on the display where an element goes in. */
export interface Marker extends Offset {
  length: number;
  isVertical: boolean;
}

export interface InsertionSlot {
  /** The element that the arriving one goes next to; none in an empty container. */
  beside?: { id: string; edge: "before" | "after" };
  marker: Marker;
}

/** A stretch along one side of the display. */
interface Span {
  start: number;
  end: number;
}

interface Placed {
  item: StudioItem;
  frame: ItemBounds;
}

/** A layout with its elements in order, but without the arriving one. */
interface Scene {
  rules: LayoutRules;
  /** The container on the display, and its inside without the padding. */
  box: ItemBounds;
  inside: ItemBounds;
  gaps: Size;
  placed: Placed[];
  arriving: Placed;
  /** How many of the elements are before the arriving one, if that is in here already. */
  own?: number;
}

/** Where the arriving element goes when it is put after that many others. */
type MarkerAt = (place: number) => Marker | undefined;

const horizontal = ({ x, width }: ItemBounds): Span => ({
  start: x,
  end: x + width,
});
const vertical = ({ y, height }: ItemBounds): Span => ({
  start: y,
  end: y + height,
});
const middle = ({ start, end }: Span): number => (start + end) / 2;
const extentOf = ({ start, end }: Span): number => end - start;

/** The stretch around all of the others. */
const around = (spans: Span[]): Span => ({
  start: Math.min(...spans.map(({ start }) => start)),
  end: Math.max(...spans.map(({ end }) => end)),
});

/** The marker at `position` that is as long as `across`. */
const markerAt = (
  isVertical: boolean,
  position: number,
  across: Span
): Marker => {
  const length = extentOf(across);
  return isVertical
    ? { x: position, y: across.start, length, isVertical }
    : { x: across.start, y: position, length, isVertical };
};

/** The middle of the gap before or after something, but not outside of the container. */
const before = ({ start }: Span, gap: number, box: Span): number =>
  Math.max(start - gap / 2, Math.min(box.start, start));
const after = ({ end }: Span, gap: number, box: Span): number =>
  Math.min(end + gap / 2, Math.max(box.end, end));

/** The elements in their order, with the arriving one after `place` others. */
const withArriving = ({ placed, arriving }: Scene, place: number): Placed[] =>
  placed.toSpliced(place, 0, arriving);

/** The elements in the order of the picture. */
const inPicture = (scene: Scene): Placed[] =>
  scene.own === undefined ? scene.placed : withArriving(scene, scene.own);

/** Whether the arriving element leaves a place before the new one, so that others move up. */
const movesForward = ({ own }: Scene, place: number): boolean =>
  own !== undefined && place > own;

// --- rows and columns --------------------------------------------------------------------

/** The number of the line that each of the elements wraps into. */
const wrappedLines = (
  lengths: number[],
  whole: number,
  gap: number
): number[] => {
  let number = 0;
  let used = 0;
  return lengths.map((length, index) => {
    const isFull = index > 0 && used + gap + length > whole;
    if (isFull) number += 1;
    used = index === 0 || isFull ? length : used + gap + length;
    return number;
  });
};

/** The number of the line that each of the elements is in now. */
const picturedLines = (spans: Span[]): number[] => {
  let number = 0;
  return spans.map(({ start }, index) => {
    const previous = spans[index - 1];
    // Frames are whole pixels, so the next one in a line can seem to begin a pixel early.
    if (previous && start < previous.end - 1) number += 1;
    return number;
  });
};

const markersOfFlex = (scene: Scene): MarkerAt => {
  const { rules, box, inside, gaps, placed } = scene;
  const isRow = rules.direction !== "column";
  const along = isRow ? horizontal : vertical;
  const across = isRow ? vertical : horizontal;
  const gap = isRow ? gaps.width : gaps.height;
  const gapAcross = isRow ? gaps.height : gaps.width;
  const whole = isRow ? inside.width : inside.height;

  const pictured = inPicture(scene);
  const lineOf = picturedLines(pictured.map(({ frame }) => along(frame)));
  const numberOf = (one: Placed): number => lineOf[pictured.indexOf(one)];
  /** The stretch across the line that an element is in. */
  const lineAround = (one: Placed): Span => {
    if (!rules.wrap) return across(inside);
    const line = pictured.filter((other) => numberOf(other) === numberOf(one));
    return around(line.map(({ frame }) => across(frame)));
  };
  const lengthOf = ({ item, frame }: Placed): number => {
    const { w, h, grow }: LayoutRules = item.layoutRules ?? {};
    const asked = isRow ? w : h;
    // One that fills its line asked for less than it got.
    if (grow && typeof asked === "number") return asked;
    return isRow ? frame.width : frame.height;
  };
  /** Which of the elements would share a line with the arriving one. */
  const linesWith = (place: number): number[] =>
    rules.wrap
      ? wrappedLines(withArriving(scene, place).map(lengthOf), whole, gap)
      : placed.map(() => 0).concat(0);

  const empty = (): Marker => {
    const { start, end } = along(inside);
    const { justify } = rules;
    if (justify === "center") {
      return markerAt(isRow, middle({ start, end }), across(inside));
    }
    return markerAt(isRow, justify === "end" ? end : start, across(inside));
  };

  return (place) => {
    const previous = place > 0 ? placed[place - 1] : undefined;
    const next = placed.at(place);
    const lines = linesWith(place);
    const isGap = previous && next && numberOf(previous) === numberOf(next);
    if (previous && lines[place - 1] === lines[place]) {
      const { end } = along(previous.frame);
      const position = isGap
        ? middle({ start: end, end: along(next.frame).start })
        : after(along(previous.frame), gap, along(box));
      return markerAt(isRow, position, lineAround(previous));
    }
    // Between two that stay in a line, one that gets into the next line begins that one.
    const isBesideNext = !isGap || movesForward(scene, place);
    if (next && isBesideNext && lines[place + 1] === lines[place]) {
      const position = before(along(next.frame), gap, along(box));
      return markerAt(isRow, position, lineAround(next));
    }
    // It gets a line of its own.
    if (previous) {
      const position = after(lineAround(previous), gapAcross, across(box));
      return markerAt(!isRow, position, along(inside));
    }
    if (next) {
      const position = before(lineAround(next), gapAcross, across(box));
      return markerAt(!isRow, position, along(inside));
    }
    return empty();
  };
};

// --- grids and masonries -----------------------------------------------------------------

/** The columns or rows of a layout: they share the inside, whatever is in them. */
const tracks = (
  rule: LayoutRules["columns"] = 1,
  whole: Span,
  gap: number
): Span[] => {
  const shares = Array.isArray(rule)
    ? rule.map((share) => Number.parseFloat(share))
    : Array.from({ length: rule }, () => 1);
  const total = shares.reduce((sum, share) => sum + share, 0);
  const free = whole.end - whole.start - gap * (shares.length - 1);
  // Shares of less than the whole leave the rest of it unused.
  const unit = Math.max(0, free) / Math.max(1, total);
  let start = whole.start;
  return shares.map((share) => {
    const track = { start, end: start + share * unit };
    start = track.end + gap;
    return track;
  });
};

/** The place of an element in a grid, by the numbers of the column and the row. */
interface Cell {
  column: number;
  row: number;
  span: number;
  rowSpan: number;
}

/** The cells of the elements, line by line. None goes back to a gap before the last one. */
const cellsOf = (items: StudioItem[], columns: number): Cell[] => {
  const taken = new Set<string>();
  let [column, row] = [0, 0];
  const squares = (cell: Cell): string[] =>
    Array.from({ length: cell.span * cell.rowSpan }, (_, index) => {
      const right = cell.column + (index % cell.span);
      return `${right}/${cell.row + Math.floor(index / cell.span)}`;
    });
  return items.map((item) => {
    const rules: LayoutRules = item.layoutRules ?? {};
    const span = Math.min(rules.span ?? 1, columns);
    const cell = { column, row, span, rowSpan: rules.row_span ?? 1 };
    while (
      cell.column + span > columns ||
      squares(cell).some((square) => taken.has(square))
    ) {
      cell.column += 1;
      if (cell.column + span > columns) {
        cell.column = 0;
        cell.row += 1;
      }
    }
    for (const square of squares(cell)) taken.add(square);
    ({ column, row } = cell);
    return cell;
  });
};

/**
 * Where the rows of a grid are, as far as the picture shows them or a rule sets them. The
 * picture comes first: in a grid that needs more rows than its rule has, all get less height.
 */
const rowsOf = (
  { rules, inside, gaps }: Scene,
  pictured: Placed[],
  cells: Cell[]
): Array<Span | undefined> => {
  const fixed = rules.rows
    ? tracks(rules.rows, vertical(inside), gaps.height)
    : [];
  const count = Math.max(
    fixed.length,
    ...cells.map(({ row, rowSpan }) => row + rowSpan)
  );
  const framesOf = (isMeant: (cell: Cell) => boolean): Span[] =>
    pictured
      .filter((_, index) => isMeant(cells[index]))
      .map(({ frame }) => vertical(frame));
  const startOf = (row: number): number | undefined => {
    const starting = framesOf((cell) => cell.row === row);
    return starting.length > 0 ? around(starting).start : undefined;
  };
  return Array.from({ length: count }, (_, row) => {
    const start = startOf(row);
    if (start === undefined) return fixed[row];
    const next = startOf(row + 1);
    if (next !== undefined) return { start, end: next - gaps.height };
    const ending = framesOf((cell) => cell.row + cell.rowSpan === row + 1);
    // Rows share the height of the container, also when no element fills the last one.
    const rest = fixed.length > 0 ? start : vertical(inside).end;
    const whole = fixed[row] ? start + extentOf(fixed[row]) : rest;
    return { start, end: Math.max(whole, ...ending.map(({ end }) => end)) };
  });
};

const markersOfGrid = (scene: Scene): MarkerAt => {
  const { rules, box, inside, gaps, placed } = scene;
  const columns = tracks(rules.columns, horizontal(inside), gaps.width);
  const cellsIn = (order: Placed[]): Cell[] =>
    cellsOf(
      order.map(({ item }) => item),
      columns.length
    );
  const pictured = inPicture(scene);
  const cells = cellsIn(pictured);
  const rows = rowsOf(scene, pictured, cells);
  const columnsOf = ({ column, span }: Cell): Span =>
    around(columns.slice(column, column + span));
  const beforeCell = (cell: Cell, row: Span): Marker => {
    // One that is as wide as the grid has nothing beside it.
    if (cell.span === columns.length) {
      const position = before(row, gaps.height, vertical(box));
      return markerAt(false, position, columnsOf(cell));
    }
    const position = before(columnsOf(cell), gaps.width, horizontal(box));
    return markerAt(true, position, row);
  };
  const belowRow = (row: Span | undefined, cell: Cell): Marker => {
    const position = row ? after(row, gaps.height, vertical(box)) : inside.y;
    return markerAt(false, position, columnsOf(cell));
  };
  /** The others move up, so only the ones beside the element show where it goes. */
  const markerForward = (place: number): Marker => {
    const [previous, cell, next] = cellsIn(withArriving(scene, place)).slice(
      place - 1
    );
    const now = cells[pictured.indexOf(placed[place - 1])];
    const row = rows[now.row];
    if (row && previous.row === cell.row) {
      const position = after(columnsOf(now), gaps.width, horizontal(box));
      return markerAt(true, position, row);
    }
    if (next && next.row === cell.row) {
      const nextNow = cells[pictured.indexOf(placed[place])];
      const nextRow = rows[nextNow.row];
      if (nextRow) return beforeCell(nextNow, nextRow);
    }
    return belowRow(row, cell);
  };
  return (place) => {
    if (movesForward(scene, place)) return markerForward(place);
    const cell = cellsIn(withArriving(scene, place))[place];
    const row = placed.length > 0 ? rows[cell.row] : vertical(inside);
    if (row) return beforeCell(cell, row);
    return belowRow(
      rows.findLast((known) => known !== undefined),
      cell
    );
  };
};

const markersOfMasonry = (scene: Scene): MarkerAt => {
  const { rules, box, inside, gaps, placed, arriving } = scene;
  const own = scene.own ?? placed.length;
  const columns = tracks(rules.columns, horizontal(inside), gaps.width);
  const columnOf = ({ frame }: Placed): number => {
    const distances = columns.map(({ start }) => Math.abs(start - frame.x));
    return distances.indexOf(Math.min(...distances));
  };
  /** The column that is the shortest after `place` elements, and where it ends then. */
  const endAfter = (place: number) => {
    const last: Array<Placed | undefined> = columns.map(() => undefined);
    const free = columns.map(() => inside.y);
    const shortest = (): number => free.indexOf(Math.min(...free));
    placed.slice(0, place).forEach((one, index) => {
      // The arriving one leaves its place, so those after it are packed again.
      const column = index < own ? columnOf(one) : shortest();
      const start = index < own ? one.frame.y : free[column];
      free[column] = start + one.frame.height + gaps.height;
      last[column] = one;
    });
    const column = shortest();
    return { column, last: last[column], start: free[column] };
  };
  const now = scene.own === undefined ? undefined : endAfter(own);
  return (place) => {
    const { column, last, start } = endAfter(place);
    if (now && now.column === column && now.last === last) return undefined;
    const end = last ? vertical(last.frame).end + gaps.height : inside.y;
    // If the one above it moves too, the place ends where the picture shows a gap.
    const hasMoved =
      last !== undefined &&
      (columnOf(last) !== column || Math.abs(end - start) > 1);
    const position = hasMoved
      ? start + arriving.frame.height + gaps.height / 2
      : Math.max(box.y, start - gaps.height / 2);
    return markerAt(false, position, columns[column]);
  };
};

// --- the place that is meant ---------------------------------------------------------------

const insideOf = (
  box: ItemBounds,
  { padding = 0 }: LayoutRules
): ItemBounds => {
  const sides = Array.isArray(padding) ? padding : [padding, padding];
  const [top, right, bottom = top, left = right] = sides;
  return {
    x: box.x + left,
    y: box.y + top,
    width: Math.max(0, box.width - left - right),
    height: Math.max(0, box.height - top - bottom),
  };
};

const sceneOf = (
  container: ContainerItem,
  arriving: { item: StudioItem; size: Size },
  bounds: Record<string, ItemBounds>
): Scene | undefined => {
  const box = bounds[container.id];
  if (!box) return undefined;
  const rules: LayoutRules = container.layoutRules ?? {};
  const { gap = 0, column_gap: width = gap, row_gap: height = gap } = rules;
  // What is hidden has no frame, also when a template hides it.
  const shown = container.children.filter(
    ({ id, hidden }) => !hidden && bounds[id]
  );
  const { item, size } = arriving;
  const place = shown.findIndex(({ id }) => id === item.id);
  const isHere = place >= 0;
  return {
    rules,
    box,
    inside: insideOf(box, rules),
    gaps: { width, height },
    placed: shown
      .filter(({ id }) => id !== item.id)
      .map((child) => ({ item: child, frame: bounds[child.id] })),
    arriving: {
      item,
      frame: isHere ? bounds[item.id] : { x: 0, y: 0, ...size },
    },
    own: isHere ? place : undefined,
  };
};

const markersOf = (scene: Scene): MarkerAt => {
  const layout = layoutChoiceOf(scene.rules);
  if (layout === "grid") return markersOfGrid(scene);
  if (layout === "masonry") return markersOfMasonry(scene);
  return markersOfFlex(scene);
};

/** How far a point is from a stretch along one side; 0 within it. */
const outside = (value: number, { start, end }: Span): number =>
  Math.max(start - value, value - end, 0);

const distance = ({ x, y }: Offset, box: ItemBounds): number =>
  Math.hypot(outside(x, horizontal(box)), outside(y, vertical(box)));

const boxOf = ({ x, y, length, isVertical }: Marker): ItemBounds => ({
  x,
  y,
  width: isVertical ? 0 : length,
  height: isVertical ? length : 0,
});

/** The element next to the place in the order, also when it is hidden. */
const besideOf = (
  { placed, arriving }: Scene,
  place: number,
  { children }: ContainerItem
): InsertionSlot["beside"] => {
  if (place > 0) return { id: placed[place - 1].item.id, edge: "after" };
  const first = children.find(({ id }) => id !== arriving.item.id);
  return first && { id: first.id, edge: "before" };
};

/**
 * Where an element goes in a container that arranges its elements, when it is let go at
 * `point`. Nothing if it would stay where it is. `bounds` is where the elements are on the
 * display, and `size` is about how large the arriving one is going to be.
 */
export const insertionSlot = (
  container: ContainerItem,
  arriving: { item: StudioItem; size: Size },
  bounds: Record<string, ItemBounds>,
  point: Offset
): InsertionSlot | undefined => {
  const scene = sceneOf(container, arriving, bounds);
  if (!scene) return undefined;
  const { own, placed } = scene;
  const markerFor = markersOf(scene);
  let nearest =
    own === undefined ? Infinity : distance(point, scene.arriving.frame);
  let slot: InsertionSlot | undefined;
  for (let place = 0; place <= placed.length; place += 1) {
    const marker = place === own ? undefined : markerFor(place);
    const away = marker ? distance(point, boxOf(marker)) : Infinity;
    // Of two places that look the same, the later one leaves the elements before it alone.
    if (marker && (away < nearest || (slot && away === nearest))) {
      nearest = away;
      slot = { beside: besideOf(scene, place, container), marker };
    }
  }
  return slot;
};
