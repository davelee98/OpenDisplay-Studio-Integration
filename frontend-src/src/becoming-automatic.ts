import {
  containerBlocker,
  directPlacementBlocker,
  type PlacementBlocker,
} from "./automatic-placement";
import { itemBounds } from "./geometry";
import { definitionFor } from "./item-fields";
import type { ContainerLayout, LayoutRules } from "./layout-controls";
import { sizeLimits } from "./size-rules";
import { isAutomatic } from "./tree";
import type {
  ContainerItem,
  ItemBounds,
  PrimitiveDefinition,
  StudioItem,
} from "./types";

/**
 * What an automatic layout makes of elements that were placed by hand: they go in the order
 * in which they lie on the display, and keep the size that the user drew.
 */

type Bounds = Record<string, ItemBounds>;
type Size = Pick<ItemBounds, "width" | "height">;

/** An element that a container cannot have, and what is in the way. */
export interface RefusedElement {
  name: string;
  /** What the field in the way is called in the properties. */
  label: string;
  blocker: PlacementBlocker;
}

/** The first of the elements that a container cannot have, by default an automatic one. */
export const refusedElement = (
  items: StudioItem[],
  definitions: PrimitiveDefinition[],
  isArranged = true
): RefusedElement | undefined => {
  const blockerOf = isArranged ? directPlacementBlocker : containerBlocker;
  for (const item of items) {
    const blocker = blockerOf(item, definitions);
    if (!blocker) continue;
    const { field: key } = blocker;
    const fields =
      item.kind === "primitive" && definitionFor(item, definitions)?.fields;
    const field = fields && fields.find((candidate) => candidate.key === key);
    return { name: item.name, label: field ? field.label : key, blocker };
  }
  return undefined;
};

interface PlacedElement {
  item: StudioItem;
  box: ItemBounds;
}

const byLeft = (first: PlacedElement, second: PlacedElement): number =>
  first.box.x - second.box.x || first.box.y - second.box.y;
const byTop = (first: PlacedElement, second: PlacedElement): number =>
  first.box.y - second.box.y || first.box.x - second.box.x;

/** An element is in the line of another one when its middle is not below that one. */
const isInLineOf = (first: PlacedElement, { box }: PlacedElement): boolean =>
  box.y + box.height / 2 < first.box.y + first.box.height;

/** Line by line, as one reads. Elements in a line are rarely drawn at the very same height. */
const inLines = (placed: PlacedElement[]): PlacedElement[] => {
  const lines: PlacedElement[][] = [];
  for (const element of placed.toSorted(byTop)) {
    const line = lines.at(-1);
    if (line && isInLineOf(line[0], element)) line.push(element);
    else lines.push([element]);
  }
  return lines.flatMap((line) => line.toSorted(byLeft));
};

/**
 * The elements of a container in the order in which they lie on the display. `bounds` is
 * where a picture has them, also those that an expression moves.
 */
export const inDisplayOrder = (
  container: ContainerItem,
  layout: ContainerLayout,
  bounds: Bounds = {}
): StudioItem[] => {
  const origin = bounds[container.id] ?? container;
  const onDisplay = (item: StudioItem): ItemBounds => {
    const stored = itemBounds(item);
    return { ...stored, x: stored.x + origin.x, y: stored.y + origin.y };
  };
  const placed = container.children.map((item) => ({
    item,
    box: bounds[item.id] ?? onDisplay(item),
  }));
  const order = {
    row: () => placed.toSorted(byLeft),
    column: () => placed.toSorted(byTop),
    grid: () => inLines(placed),
    masonry: () => inLines(placed),
    absolute: () => placed,
  };
  return order[layout]().map(({ item }) => item);
};

/** Whether an element would get another size than the drawn one if it did not ask for it. */
const needsSize = (
  item: StudioItem,
  definitions: PrimitiveDefinition[]
): boolean => {
  // The size of an absolute container counts, but an automatic one takes that of its content.
  if (item.kind === "container") return isAutomatic(item);
  if (item.kind === "widget") return true;
  return definitionFor(item, definitions)?.geometry === "box";
};

/**
 * Asks for a size in the container around an item, unless the item asks for one already. The
 * columns of a grid and a masonry decide the width. A side without room is no size to keep.
 */
export const keepSize = (
  item: StudioItem,
  size: Size,
  layout: ContainerLayout,
  display: Size
): void => {
  if (layout === "absolute") return;
  const limits = sizeLimits(item, display);
  const width = Math.min(size.width, limits.width);
  const height = Math.min(size.height, limits.height);
  const hasColumns = layout === "grid" || layout === "masonry";
  const rules: LayoutRules = {
    ...(!hasColumns && width > 0 && { w: width }),
    ...(height > 0 && { h: height }),
  };
  item.layoutRules = { ...rules, ...item.layoutRules };
};

/** Asks for the drawn size of an element that would get another one in a layout. */
export const keepDrawnSize = (
  item: StudioItem,
  layout: ContainerLayout,
  definitions: PrimitiveDefinition[],
  display: Size
): void => {
  if (!needsSize(item, definitions)) return;
  keepSize(item, itemBounds(item), layout, display);
};

/** Gives the elements of a container the order and the sizes that a layout starts with. */
export const arrangeElements = (
  container: ContainerItem,
  layout: ContainerLayout,
  definitions: PrimitiveDefinition[],
  display: Size,
  bounds?: Bounds
): void => {
  container.children = inDisplayOrder(container, layout, bounds);
  for (const item of container.children) {
    keepDrawnSize(item, layout, definitions, display);
  }
};
