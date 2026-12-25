import type { LayoutChildRules, LayoutContainerRules } from "./layout-schema";
import { itemBounds, translateItem } from "./geometry";
import type {
  ContainerItem,
  FreedContainer,
  ItemBounds,
  StudioItem,
} from "./types";

/**
 * The harness's stand-in for the layout engine: enough to give the editor frames that
 * differ from the stored places and that change when a child is hidden. It knows sizes in
 * pixels and percent, `gap`, `direction` and `grow`; Grid and Masonry are rows of equal columns.
 */

type Rules = LayoutContainerRules & LayoutChildRules;
type Size = { width: number; height: number };

const rulesOf = (item: StudioItem): Partial<Rules> => item.layoutRules ?? {};

const pixels = (
  rule: number | string | undefined,
  whole: number
): number | undefined => {
  if (typeof rule !== "string") return rule;
  return rule === "auto" ? undefined : (whole * Number.parseFloat(rule)) / 100;
};

const growOf = (item: StudioItem): number => {
  const rules = rulesOf(item);
  return "grow" in rules ? (rules.grow ?? 0) : 0;
};

/** One line of children; those that grow share what the others leave, which may be nothing. */
const flexFrames = (
  children: StudioItem[],
  inside: Size,
  gap: number,
  isRow: boolean,
  naturalSize: (item: StudioItem) => Size
): Record<string, ItemBounds> => {
  const total = isRow ? inside.width : inside.height;
  const lengthOf = (item: StudioItem): number => {
    if (growOf(item) > 0) return 0;
    const { w, h } = rulesOf(item);
    const natural = naturalSize(item);
    return isRow
      ? (pixels(w, total) ?? natural.width)
      : (pixels(h, total) ?? natural.height);
  };
  const used = children.reduce((sum, item) => sum + lengthOf(item), 0);
  const free = Math.max(0, total - used - gap * (children.length - 1));
  const shares = children.reduce((sum, item) => sum + growOf(item), 0);
  const frames: Record<string, ItemBounds> = {};
  let start = 0;
  for (const item of children) {
    const grown = shares > 0 ? (free * growOf(item)) / shares : 0;
    const length = Math.round(lengthOf(item) + grown);
    frames[item.id] = isRow
      ? { x: start, y: 0, width: length, height: inside.height }
      : { x: 0, y: start, width: inside.width, height: length };
    start += length + gap;
  }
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
  const gap = "gap" in rules ? (rules.gap ?? 0) : 0;
  if ("columns" in rules && rules.columns !== undefined) {
    const { columns } = rules;
    const count = Array.isArray(columns) ? columns.length : columns;
    return columnFrames(children, inside, gap, count);
  }
  const isRow = !("direction" in rules) || rules.direction === "row";
  return flexFrames(children, inside, gap, isRow, naturalSize);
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
