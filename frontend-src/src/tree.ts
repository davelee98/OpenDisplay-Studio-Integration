import type { ContainerItem, Dashboard, ItemBounds, StudioItem } from "./types";

/**
 * The item tree of a dashboard. Sibling order is drawing order: the first item is drawn
 * first, the last is on top. A container's children store coordinates relative to its
 * top-left corner, so anything that needs where an item really is adds the offsets of
 * the containers above it.
 */

export interface Offset {
  x: number;
  y: number;
}

const ORIGIN: Offset = { x: 0, y: 0 };

export const isContainer = (item: StudioItem): item is ContainerItem =>
  item.kind === "container";

export const isGroup = (item: StudioItem): item is ContainerItem =>
  item.kind === "container" && item.grouped;

/** Whether a container arranges its children, so that the backend decides where they are. */
export const isAutomatic = (item: StudioItem): boolean =>
  isContainer(item) &&
  item.layoutRules !== undefined &&
  "display" in item.layoutRules;

/**
 * Whether the layer list shows the first item of a list on top. An automatic container puts
 * its first element first, so the list and the picture run the same way. Everywhere else the
 * items are layers, and the last one lies on top.
 */
const showsFirstOnTop = (parent: ContainerItem | undefined): boolean =>
  parent !== undefined && isAutomatic(parent);

/** The items of a container, or of the top level, from top to bottom in the layer list. */
export const inListOrder = (
  siblings: StudioItem[],
  parent?: ContainerItem
): StudioItem[] => (showsFirstOnTop(parent) ? siblings : siblings.toReversed());

/** Where an item sits in the tree. */
export interface Location {
  item: StudioItem;
  /** The container it is in; undefined for a top-level item. */
  parent?: ContainerItem;
  /** The list it is in and its place there. */
  siblings: StudioItem[];
  index: number;
  /** The absolute position of the origin its coordinates are relative to. */
  offset: Offset;
}

const search = (
  items: StudioItem[],
  id: string,
  parent: ContainerItem | undefined,
  offset: Offset
): Location | undefined => {
  for (const [index, item] of items.entries()) {
    if (item.id === id) return { item, parent, siblings: items, index, offset };
    if (isContainer(item)) {
      const inside = search(item.children, id, item, {
        x: offset.x + item.x,
        y: offset.y + item.y,
      });
      if (inside) return inside;
    }
  }
  return undefined;
};

export const locate = (items: StudioItem[], id: string): Location | undefined =>
  search(items, id, undefined, ORIGIN);

export const findItem = (
  items: StudioItem[],
  id: string
): StudioItem | undefined => locate(items, id)?.item;

/** Every item, each container before its children: the order things are drawn in. */
export const allItems = (items: StudioItem[]): StudioItem[] =>
  items.flatMap((item) =>
    isContainer(item) ? [item, ...allItems(item.children)] : [item]
  );

export const countItems = (items: StudioItem[]): number =>
  allItems(items).length;

/** The containers above an item, nearest first. */
export const ancestors = (items: StudioItem[], id: string): ContainerItem[] => {
  const found: ContainerItem[] = [];
  let current = locate(items, id)?.parent;
  while (current) {
    found.push(current);
    current = locate(items, current.id)?.parent;
  }
  return found;
};

/** Whether `id` is `ancestorId` or lies anywhere below it. */
export const isWithin = (
  items: StudioItem[],
  id: string,
  ancestorId: string
): boolean =>
  id === ancestorId ||
  ancestors(items, id).some((ancestor) => ancestor.id === ancestorId);

/** An item's box in display pixels, given the offset of the container it is in. */
export const absoluteBox = (local: ItemBounds, offset: Offset): ItemBounds => ({
  ...local,
  x: local.x + offset.x,
  y: local.y + offset.y,
});

export const contains = (box: ItemBounds, x: number, y: number): boolean =>
  x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;

export const intersects = (first: ItemBounds, second: ItemBounds): boolean =>
  first.x < second.x + second.width &&
  second.x < first.x + first.width &&
  first.y < second.y + second.height &&
  second.y < first.y + first.height;

/** Adds `dx`/`dy` to the coordinates an item stores. */
export type Translate = (item: StudioItem, dx: number, dy: number) => void;

/**
 * Takes an item out of where it is and puts it into `parentId` (or the top level with
 * `undefined`) at `index` (the end by default), keeping it where it is on screen:
 * its coordinates are converted between the two containers' origins.
 */
export const moveItem = (
  dashboard: Dashboard,
  id: string,
  parentId: string | undefined,
  translate: Translate,
  index?: number
): void => {
  const from = locate(dashboard.items, id);
  if (!from) return;
  if (parentId !== undefined && isWithin(dashboard.items, parentId, id)) return;
  from.siblings.splice(from.index, 1);
  const found =
    parentId === undefined ? undefined : locate(dashboard.items, parentId);
  const target = found && isContainer(found.item) ? found.item : undefined;
  const origin =
    found && target
      ? { x: found.offset.x + target.x, y: found.offset.y + target.y }
      : ORIGIN;
  const list = target ? target.children : dashboard.items;
  translate(from.item, from.offset.x - origin.x, from.offset.y - origin.y);
  list.splice(index ?? list.length, 0, from.item);
};

/** Removes an item and everything in it. */
export const removeFromTree = (dashboard: Dashboard, id: string): void => {
  const from = locate(dashboard.items, id);
  if (from) from.siblings.splice(from.index, 1);
};

/** Puts a new item into a container (or the top level) at `index`, the end by default. */
export const insertItem = (
  dashboard: Dashboard,
  item: StudioItem,
  parentId: string | undefined,
  index?: number
): void => {
  const target =
    parentId === undefined ? undefined : locate(dashboard.items, parentId);
  const list =
    target && isContainer(target.item) ? target.item.children : dashboard.items;
  list.splice(index ?? list.length, 0, item);
};

/**
 * Whether the items can be wrapped into one group: at least one, all in the same list.
 * Returns that list's parent id (undefined for the top level), or `false`.
 */
export const commonParent = (
  items: StudioItem[],
  ids: string[]
): { parentId: string | undefined } | false => {
  const locations = ids.map((id) => locate(items, id));
  if (locations.length === 0 || locations.some((location) => !location)) {
    return false;
  }
  const parents = new Set(locations.map((location) => location?.parent?.id));
  if (parents.size !== 1) return false;
  return { parentId: locations[0]?.parent?.id };
};

/** The ids in the order they are drawn, whatever order they were selected in. */
export const inDrawingOrder = (
  items: StudioItem[],
  ids: string[]
): string[] => {
  const wanted = new Set(ids);
  return allItems(items)
    .filter((item) => wanted.has(item.id))
    .map((item) => item.id);
};

/** The item to select when the user clicks on `id`: its outermost group, unless entered. */
export const selectionTarget = (
  items: StudioItem[],
  id: string,
  enteredGroupId: string | undefined
): string => {
  const chain = [...ancestors(items, id)].reverse();
  const entered = enteredGroupId
    ? new Set([
        enteredGroupId,
        ...ancestors(items, enteredGroupId).map((container) => container.id),
      ])
    : new Set<string>();
  const outermost = chain.find(
    (container) => container.grouped && !entered.has(container.id)
  );
  return outermost?.id ?? id;
};

/** The place in a list that is above (`before`) or below (`after`) an item in the layer list. */
export const slotBeside = (
  items: StudioItem[],
  targetId: string,
  edge: "before" | "after"
): { target: Location; index: number } | undefined => {
  const target = locate(items, targetId);
  if (!target) return undefined;
  const isLater = showsFirstOnTop(target.parent) === (edge === "after");
  return { target, index: isLater ? target.index + 1 : target.index };
};

/**
 * Puts an item next to another: `before` above it and `after` below it in the layer list.
 * The item is re-parented if the target is in another container, and stays where it is on
 * screen. Does nothing if the target is inside the item.
 */
export const moveRelative = (
  dashboard: Dashboard,
  id: string,
  targetId: string,
  edge: "before" | "after",
  translate: Translate
): void => {
  if (id === targetId || isWithin(dashboard.items, targetId, id)) return;
  const from = locate(dashboard.items, id);
  if (!from || !locate(dashboard.items, targetId)) return;
  from.siblings.splice(from.index, 1);
  const slot = slotBeside(dashboard.items, targetId, edge);
  if (!slot) return;
  const { target, index } = slot;
  // A location's offset is already the origin of the list the item is in.
  const origin = target.offset;
  translate(from.item, from.offset.x - origin.x, from.offset.y - origin.y);
  target.siblings.splice(index, 0, from.item);
};

/** An item with the origin its coordinates are relative to, and the container above it. */
export interface Placed {
  item: StudioItem;
  offset: Offset;
  parent?: ContainerItem;
  depth: number;
  /** An automatic container above it, at any depth, decides where it is. */
  arranged: boolean;
  /** It is hidden itself, or a container above it is. */
  concealed: boolean;
}

/** Every item in drawing order with its offset: what the canvas overlay is built from. */
export const withOffsets = (items: StudioItem[]): Placed[] =>
  items.flatMap((item) =>
    withDescendants({
      item,
      offset: ORIGIN,
      depth: 0,
      arranged: false,
      concealed: item.hidden,
    })
  );

const withDescendants = (placed: Placed): Placed[] => {
  const { item, offset, depth, arranged, concealed } = placed;
  if (!isContainer(item)) return [placed];
  const inside = item.children.flatMap((child) =>
    withDescendants({
      item: child,
      offset: { x: offset.x + item.x, y: offset.y + item.y },
      parent: item,
      depth: depth + 1,
      arranged: arranged || isAutomatic(item),
      concealed: concealed || child.hidden,
    })
  );
  return [placed, ...inside];
};

/**
 * What the backend measured for an item. `absolute` marks a box whose place, not only
 * whose size, is the backend's: an element positioned by an expression is where the
 * expression put it, which the panel cannot work out from the stored literal.
 */
export interface MeasuredBox extends ItemBounds {
  absolute?: boolean;
}

/**
 * What the backend measured for an item, if it has rendered it. For an `arranged` item it
 * is the frame of the last render as it is.
 */
export type MeasuredBounds = (
  item: StudioItem,
  arranged?: boolean
) => MeasuredBox | undefined;

/**
 * The frame of an item in an automatic container on the display. Without one the item is
 * not on the canvas: the backend did not place it, or it was hidden since the last render.
 */
export const arrangedBox = (
  placed: Placed,
  measure: MeasuredBounds
): ItemBounds | undefined =>
  placed.concealed ? undefined : measure(placed.item, true);

/** Where on the display the places in a container begin; those of the top level at 0, 0. */
export const displayOrigin = (
  items: StudioItem[],
  containerId: string | undefined,
  bounds: Record<string, ItemBounds>
): Offset => {
  const found = containerId ? locate(items, containerId) : undefined;
  if (!found || !isContainer(found.item)) return { x: 0, y: 0 };
  const frame = ancestors(items, found.item.id).some(isAutomatic)
    ? bounds[found.item.id]
    : undefined;
  if (frame) return { x: frame.x, y: frame.y };
  const { x, y } = displayOrigin(items, found.parent?.id, bounds);
  return { x: x + found.item.x, y: y + found.item.y };
};

/** A container's box on the display. */
const containerBox = (
  placed: Placed,
  measure: MeasuredBounds
): ItemBounds | undefined => {
  if (!isContainer(placed.item)) return undefined;
  if (placed.arranged) return arrangedBox(placed, measure);
  return {
    x: placed.offset.x + placed.item.x,
    y: placed.offset.y + placed.item.y,
    width: placed.item.width,
    height: placed.item.height,
  };
};

/**
 * A box without the edges that face the elements beside it in an automatic container. There a
 * pointer means the space beside it, or two containers in a row could not trade places.
 */
const withoutEdges = (
  box: ItemBounds,
  parent: ContainerItem | undefined,
  edge: number
): ItemBounds => {
  const rules = parent?.layoutRules;
  if (!rules || !("display" in rules)) return box;
  const isColumn = "direction" in rules && rules.direction === "column";
  if (rules.display === "masonry" || isColumn) {
    const inset = Math.min(edge, box.height / 4);
    return { ...box, y: box.y + inset, height: box.height - 2 * inset };
  }
  const inset = Math.min(edge, box.width / 4);
  return { ...box, x: box.x + inset, width: box.width - 2 * inset };
};

/**
 * The container an item dropped at (x, y) would go into: the deepest, topmost one under
 * the point. Not the items being dragged or anything inside them, not a hidden container,
 * and not a group unless it is entered. A locked one takes nothing, but what a locked
 * automatic container has in it can change its order. `edge` is how much at the sides of a
 * container counts as beside it in the automatic one around it.
 */
export const containerAt = (
  items: StudioItem[],
  x: number,
  y: number,
  dragged: string[],
  enteredGroupId: string | undefined,
  measure: MeasuredBounds,
  edge = 0
): ContainerItem | undefined => {
  const entered = new Set(
    enteredGroupId
      ? [enteredGroupId, ...ancestors(items, enteredGroupId).map((c) => c.id)]
      : []
  );
  const candidates = withOffsets(items).filter((placed) => {
    const box = containerBox(placed, measure);
    if (!box || !isContainer(placed.item)) return false;
    if (placed.concealed) return false;
    const isOwnLayout =
      isAutomatic(placed.item) &&
      placed.item.children.some(({ id }) => dragged.includes(id));
    if (placed.item.locked && !isOwnLayout) return false;
    if (placed.item.grouped && !entered.has(placed.item.id)) return false;
    if (dragged.some((id) => isWithin(items, placed.item.id, id))) return false;
    return contains(withoutEdges(box, placed.parent, edge), x, y);
  });
  const found = candidates[candidates.length - 1]?.item;
  return found && isContainer(found) ? found : undefined;
};

/** Puts an item back in the place of the one with the same id. */
export const replaceItem = (dashboard: Dashboard, item: StudioItem): void => {
  const found = locate(dashboard.items, item.id);
  if (found) found.siblings[found.index] = item;
};

/** Ids of the items, in the order they sit in their lists, that are in `wanted`. */
const inList = (siblings: StudioItem[], wanted: Set<string>): StudioItem[] =>
  siblings.filter((item) => wanted.has(item.id));

/** The lists the given items sit in, each once, with the container they belong to. */
const listsOf = (
  dashboard: Dashboard,
  ids: string[]
): Map<StudioItem[], ContainerItem | undefined> =>
  new Map(
    ids.flatMap((id) => {
      const found = locate(dashboard.items, id);
      return found ? [[found.siblings, found.parent]] : [];
    })
  );

/** Moves every selected item to the top of its list: drawn last, so in front. */
export const bringToFront = (dashboard: Dashboard, ids: string[]): void => {
  const wanted = new Set(ids);
  const lists = listsOf(dashboard, ids);
  for (const siblings of lists.keys()) reorder(siblings, wanted, "end");
};

/** Moves every selected item to the bottom of its list: drawn first, so at the back. */
export const sendToBack = (dashboard: Dashboard, ids: string[]): void => {
  const wanted = new Set(ids);
  const lists = listsOf(dashboard, ids);
  for (const siblings of lists.keys()) reorder(siblings, wanted, "start");
};

const reorder = (
  siblings: StudioItem[],
  wanted: Set<string>,
  end: "start" | "end"
): void => {
  const chosen = inList(siblings, wanted);
  const rest = siblings.filter((item) => !wanted.has(item.id));
  siblings.splice(
    0,
    siblings.length,
    ...(end === "end" ? [...rest, ...chosen] : [...chosen, ...rest])
  );
};

/**
 * Moves each selected item one place up or down in the layer list, swapping with its
 * neighbour unless that neighbour is selected as well.
 */
export const stepItems = (
  dashboard: Dashboard,
  ids: string[],
  direction: "up" | "down"
): void => {
  const wanted = new Set(ids);
  const lists = listsOf(dashboard, ids);
  for (const [siblings, parent] of lists) {
    const isLater = showsFirstOnTop(parent) === (direction === "down");
    const step = isLater ? 1 : -1;
    const places = siblings.map((_, index) => index);
    // The one that is ahead goes first, so that selected neighbours move together.
    for (const index of isLater ? places.reverse() : places) {
      const item = siblings[index];
      const next = siblings[index + step];
      if (item && next && wanted.has(item.id) && !wanted.has(next.id)) {
        siblings[index] = next;
        siblings[index + step] = item;
      }
    }
  }
};

/** Which place an item has among its siblings, from the top of the layer list. */
export const listPosition = (
  items: StudioItem[],
  id: string
): { place: number; count: number } | undefined => {
  const found = locate(items, id);
  if (!found) return undefined;
  const { siblings, parent, item } = found;
  const place = inListOrder(siblings, parent).indexOf(item) + 1;
  return { place, count: siblings.length };
};

/** The debug grid covers any display as a whole, and a dashboard has at most one. */
export const isDebugGrid = (item: StudioItem): boolean =>
  item.kind === "primitive" && item.primitive.type === "debug_grid";
