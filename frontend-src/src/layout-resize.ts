import { layoutChoiceOf, type LayoutRules } from "./layout-controls";
import { clamp } from "./math";
import type { ResizeHandle } from "./resize";
import { knownPixels, type SizeContext } from "./size-rules";
import type { ContainerItem, ItemBounds, Primitive, StudioItem } from "./types";

/**
 * Resizing an element that an automatic container places. It can only ask for a width and a
 * height, so it has a handle on the right and one at the bottom, and each writes one of them.
 */

export type LayoutHandle = Extract<ResizeHandle, "e" | "s">;
type Size = Pick<ItemBounds, "width" | "height">;

/** A size in pixels that an element asks for from now on. */
export interface AskedSize {
  key: "w" | "h";
  value: number;
}

/**
 * Another frame does not make these larger or smaller (`frame_primitives.py`). In a narrow one, a
 * text wraps and the others hang out.
 */
const OWN_SIZE = new Set<Primitive["type"]>([
  "text",
  "multiline",
  "icon",
  "icon_sequence",
  "qrcode",
  "line",
  "polygon",
]);

/** Whether an element is as large as it is drawn, and not as large as its frame. */
export const hasOwnSize = (item: StudioItem): boolean =>
  item.kind === "primitive" && OWN_SIZE.has(item.primitive.type);

/** The handles of an element for the sides that the layout around it leaves to it. */
export const layoutHandles = (
  item: StudioItem,
  parent: ContainerItem
): LayoutHandle[] => {
  if (item.locked || hasOwnSize(item)) return [];
  const layout = layoutChoiceOf(parent.layoutRules ?? {});
  // The columns decide the width.
  if (layout === "masonry") return ["s"];
  const { grow = 0 }: LayoutRules = item.layoutRules ?? {};
  // One that fills the rest gets what the others leave, whatever it asks for.
  if (grow > 0 && layout === "row") return ["s"];
  if (grow > 0 && layout === "column") return ["e"];
  return ["e", "s"];
};

/** An element at the beginning of a drag of one of its handles. */
export interface ResizeStart {
  item: StudioItem;
  /** Where the last picture has it. */
  frame: ItemBounds;
  /** The smallest size of its type or its package. */
  minimum: Size;
  context: Pick<SizeContext, "whole" | "limits">;
}

/** Between which sizes the element can be dragged: no farther than its own limits let it. */
const rangeOf = (
  { item, frame, minimum, context }: ResizeStart,
  side: keyof Size,
  key: AskedSize["key"]
): [smallest: number, largest: number] => {
  const rules: LayoutRules = item.layoutRules ?? {};
  const [minKey, maxKey] = [`min_${key}`, `max_${key}`] as const;
  const least = knownPixels(minKey, rules[minKey], context) ?? 0;
  const most = knownPixels(maxKey, rules[maxKey], context) ?? Infinity;
  // One that is smaller than its minimum already does not jump to it.
  const smallest = Math.min(
    Math.max(minimum[side], Math.round(least)),
    frame[side]
  );
  const largest = Math.min(context.limits[side], Math.round(most));
  return [smallest, Math.max(smallest, largest)];
};

/** The frame of the element during the drag, and what it asks for if that is another size. */
export const resizedInLayout = (
  start: ResizeStart,
  handle: LayoutHandle,
  dx: number,
  dy: number
): { frame: ItemBounds; size?: AskedSize } => {
  const [side, key, by] =
    handle === "e"
      ? (["width", "w", dx] as const)
      : (["height", "h", dy] as const);
  const { frame } = start;
  const now = frame[side];
  const value = clamp(Math.round(now + by), ...rangeOf(start, side, key));
  if (value === now) return { frame };
  return { frame: { ...frame, [side]: value }, size: { key, value } };
};
