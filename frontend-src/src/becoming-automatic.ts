import {
  directPlacementBlocker,
  type PlacementBlocker,
} from "./automatic-placement";
import { itemBounds } from "./geometry";
import { definitionFor } from "./item-fields";
import type { ContainerLayout, LayoutRules } from "./layout-controls";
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

/** An element that a container cannot arrange, and what is in the way. */
export interface RefusedElement {
  name: string;
  /** What the field in the way is called in the properties. */
  label: string;
  blocker: PlacementBlocker;
}

/** The first element that keeps a container from arranging what is in it. */
export const refusedElement = (
  container: ContainerItem,
  definitions: PrimitiveDefinition[]
): RefusedElement | undefined => {
  for (const item of container.children) {
    const blocker = directPlacementBlocker(item, definitions);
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

/** The elements of a container in the order in which they lie on the display. */
export const inDisplayOrder = (
  children: StudioItem[],
  layout: ContainerLayout,
  bounds: Bounds = {}
): StudioItem[] => {
  const placed = children.map((item) => ({
    item,
    box: itemBounds(item, bounds[item.id]),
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
  { width, height }: Size,
  layout: ContainerLayout
): void => {
  if (layout === "absolute") return;
  const hasColumns = layout === "grid" || layout === "masonry";
  const size: LayoutRules = {
    ...(!hasColumns && width > 0 && { w: width }),
    ...(height > 0 && { h: height }),
  };
  item.layoutRules = { ...size, ...item.layoutRules };
};

/** Gives the elements of a container the order and the sizes that a layout starts with. */
export const arrangeElements = (
  container: ContainerItem,
  layout: ContainerLayout,
  definitions: PrimitiveDefinition[],
  bounds?: Bounds
): void => {
  container.children = inDisplayOrder(container.children, layout, bounds);
  for (const item of container.children) {
    if (needsSize(item, definitions)) keepSize(item, itemBounds(item), layout);
  }
};
