import { layoutChoiceOf, type LayoutRules } from "./layout-controls";
import { clamp } from "./math";
import type { ResizeHandle } from "./resize";
import { sizeLimits } from "./size-rules";
import type {
  ContainerItem,
  Display,
  ItemBounds,
  Primitive,
  StudioItem,
} from "./types";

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

/** These stay as large as they are, whatever frame they get (`frame_primitives.py`). */
const KEEPS_SIZE = new Set<Primitive["type"]>([
  "text",
  "multiline",
  "icon",
  "icon_sequence",
  "qrcode",
  "line",
  "polygon",
]);

/** The handles of an element for the sides that the layout around it leaves to it. */
export const layoutHandles = (
  item: StudioItem,
  parent: ContainerItem
): LayoutHandle[] => {
  if (item.locked) return [];
  if (item.kind === "primitive" && KEEPS_SIZE.has(item.primitive.type)) {
    return [];
  }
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
interface ResizeStart {
  item: StudioItem;
  /** Where the last picture has it. */
  frame: ItemBounds;
  minimum: Size;
  display: Pick<Display, "width" | "height">;
}

/** The frame of the element during the drag, and what it asks for if that is another size. */
export const resizedInLayout = (
  { item, frame, minimum, display }: ResizeStart,
  handle: LayoutHandle,
  dx: number,
  dy: number
): { frame: ItemBounds; size?: AskedSize } => {
  const [side, key, by] =
    handle === "e"
      ? (["width", "w", dx] as const)
      : (["height", "h", dy] as const);
  const now = frame[side];
  // One that is smaller than its minimum already does not jump to it.
  const smallest = Math.min(minimum[side], now);
  const value = clamp(
    Math.round(now + by),
    smallest,
    sizeLimits(item, display)[side]
  );
  if (value === now) return { frame };
  return { frame: { ...frame, [side]: value }, size: { key, value } };
};
