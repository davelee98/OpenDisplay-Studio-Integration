import type { LayoutRules } from "./layout-controls";
import { itemBounds, translateItem } from "./geometry";
import { hasOwnSize } from "./layout-resize";
import { isAutomatic } from "./tree";
import type {
  ContainerItem,
  FreedContainer,
  ItemBounds,
  StudioItem,
} from "./types";

/**
 * The harness's stand-in for the layout engine: enough to give the editor frames that
 * differ from the stored places and that change when a child is hidden. It knows sizes in
 * pixels and percent, `gap`, `direction`, `grow`, `shrink` and smallest sizes. A row and a
 * column have the lengths of the engine (`tests/test_full_lines.py`), except that a container
 * with a layout in one that is too full shrinks further than its content, where the engine
 * stops. Grid and Masonry are rows of equal columns.
 */

type Size = { width: number; height: number };

const rulesOf = (item: StudioItem): LayoutRules => item.layoutRules ?? {};

const pixels = (
  rule: number | string | undefined,
  whole: number
): number | undefined => {
  if (typeof rule !== "string") return rule;
  return rule === "auto" ? undefined : (whole * Number.parseFloat(rule)) / 100;
};

/** Whether an element can be drawn in any frame, as an Inklet or a rectangle can. */
const takesAnyFrame = (item: StudioItem): boolean =>
  item.kind === "container" ? isAutomatic(item) : !hasOwnSize(item);

/** An element along a row or column: what it asks for, and how far it can give way. */
interface Demand {
  basis: number;
  minimum: number;
  grow: number;
  shrink: number;
}

const demandOf = (
  item: StudioItem,
  total: number,
  isRow: boolean,
  naturalSize: (item: StudioItem) => Size
): Demand => {
  const { w, h, min_w, min_h, grow, shrink } = rulesOf(item);
  const natural = naturalSize(item)[isRow ? "width" : "height"];
  const asked = pixels(isRow ? w : h, total) ?? natural;
  // One that keeps its size gives way no further than to that, unless it asked for less.
  const needed = takesAnyFrame(item) ? 0 : Math.min(asked, natural);
  const minimum = pixels(isRow ? min_w : min_h, total) ?? needed;
  return {
    basis: Math.max(minimum, asked),
    minimum,
    grow: grow ?? 0,
    shrink: shrink ?? 1,
  };
};

const sumOf = (numbers: number[]): number =>
  numbers.reduce((sum, number) => sum + number, 0);

/**
 * The lengths in a line that is too full, as in CSS: a longer element gives more way, and what
 * one cannot give because of its minimum, the others do.
 */
const shrunkLengths = (demands: Demand[], total: number): number[] => {
  const held = new Set<Demand>();
  for (;;) {
    const free = demands.filter((demand) => !held.has(demand));
    const weight = sumOf(free.map(({ basis, shrink }) => basis * shrink));
    const share = Math.min(1, sumOf(free.map(({ shrink }) => shrink)));
    const used = sumOf(
      demands.map((one) => (held.has(one) ? one.minimum : one.basis))
    );
    const lengthOf = (demand: Demand): number => {
      if (held.has(demand)) return demand.minimum;
      const { basis, shrink } = demand;
      if (weight === 0) return basis;
      return basis - ((used - total) * share * basis * shrink) / weight;
    };
    const tooShort = free.filter((demand) => lengthOf(demand) < demand.minimum);
    if (tooShort.length === 0) return demands.map(lengthOf);
    for (const demand of tooShort) held.add(demand);
  }
};

const lengthsIn = (demands: Demand[], total: number): number[] => {
  const free = total - sumOf(demands.map(({ basis }) => basis));
  if (free < 0) return shrunkLengths(demands, total);
  const shares = sumOf(demands.map(({ grow }) => grow));
  return demands.map(({ basis, grow }) =>
    shares > 0 ? basis + (free * grow) / shares : basis
  );
};

/** One line of children. Those that grow share what is left; without room, all give way. */
const flexFrames = (
  children: StudioItem[],
  inside: Size,
  gap: number,
  isRow: boolean,
  naturalSize: (item: StudioItem) => Size
): Record<string, ItemBounds> => {
  const total = isRow ? inside.width : inside.height;
  const lengths = lengthsIn(
    children.map((item) => demandOf(item, total, isRow, naturalSize)),
    total - gap * (children.length - 1)
  );
  const frames: Record<string, ItemBounds> = {};
  let start = 0;
  children.forEach((item, index) => {
    const from = Math.round(start);
    const length = Math.round(start + lengths[index]) - from;
    frames[item.id] = isRow
      ? { x: from, y: 0, width: length, height: inside.height }
      : { x: 0, y: from, width: inside.width, height: length };
    start += lengths[index] + gap;
  });
  return frames;
};

const columnFrames = (
  children: StudioItem[],
  inside: Size,
  gap: number,
  columns: number
): Record<string, ItemBounds> => {
  const rows = Math.ceil(children.length / columns);
  const width = Math.floor((inside.width - gap * (columns - 1)) / columns);
  const height = Math.floor((inside.height - gap * (rows - 1)) / rows);
  return Object.fromEntries(
    children.map((item, index) => [
      item.id,
      {
        x: (index % columns) * (width + gap),
        y: Math.floor(index / columns) * (height + gap),
        width,
        height,
      },
    ])
  );
};

/** Where an automatic container of a size puts its visible children, relative to itself. */
export const mockAutomaticFrames = (
  container: ContainerItem,
  inside: Size,
  naturalSize: (item: StudioItem) => Size
): Record<string, ItemBounds> => {
  const rules = rulesOf(container);
  const children = container.children.filter((item) => !item.hidden);
  const { gap = 0, columns, direction = "row" } = rules;
  if (columns !== undefined) {
    const count = Array.isArray(columns) ? columns.length : columns;
    return columnFrames(children, inside, gap, count);
  }
  return flexFrames(children, inside, gap, direction === "row", naturalSize);
};

/** Stores a container or an Inklet in a frame; the harness only moves a primitive to it. */
const storeFrame = (item: StudioItem, frame: ItemBounds): void => {
  if (item.kind === "widget") item.frame = frame;
  else if (item.kind === "container") Object.assign(item, frame);
  else {
    const { x, y } = itemBounds(item);
    translateItem(item, frame.x - x, frame.y - y);
  }
};

/**
 * An automatic container with its elements stored where `bounds` has them on the display.
 * Only a text in a frame that is narrower than it cannot look the same here.
 */
export const mockFreedContainer = (
  automatic: ContainerItem,
  bounds: Record<string, ItemBounds>,
  naturalSize: (item: StudioItem) => Size
): FreedContainer => {
  const container = structuredClone(automatic);
  const { x, y, width, height } = bounds[container.id];
  Object.assign(container, { width, height });
  const changed: string[] = [];
  for (const item of container.children) {
    const frame = bounds[item.id];
    if (!frame) continue;
    storeFrame(item, { ...frame, x: frame.x - x, y: frame.y - y });
    const isText = item.kind === "primitive" && item.primitive.type === "text";
    if (isText && frame.width < naturalSize(item).width) changed.push(item.id);
  }
  return { container, changed };
};
