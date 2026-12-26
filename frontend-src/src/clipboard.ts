import {
  arrivalFrom,
  insertAt,
  isInLayout,
  itemOnDisplay,
  needPlaces,
  type Places,
} from "./automatic-children";
import { boundingBox } from "./container-ops";
import { freeName } from "./dashboards";
import { itemBounds, keepInReach, translateItem } from "./geometry";
import { createId } from "./ids";
import { defaultItemName, itemType } from "./item-names";
import {
  displayOrigin,
  absoluteBox,
  allItems,
  ancestors,
  inDrawingOrder,
  isAutomatic,
  isContainer,
  locate,
  type Offset,
} from "./tree";
import type {
  Dashboard,
  ItemBounds,
  PrimitiveDefinition,
  StudioItem,
} from "./types";

/** How far a pasted or duplicated copy is moved from the original, in pixels. */
export const COPY_OFFSET = 8;

/**
 * Elements taken with Copy or Cut: deep copies whose coordinates are display
 * coordinates, so they land in the same place whatever container they are pasted into.
 */
export interface ClipboardData {
  items: StudioItem[];
  /**
   * The dashboard they were taken from, when an automatic layout placed one of them. The
   * items are as they are stored in it then, which does not say where they are on the
   * display. `withPlaces` finds that out, and only an absolute container needs it.
   */
  source?: Dashboard;
  /** The copies are called as the items, as a template or a file is known by its name. */
  keepsNames?: boolean;
}

/** The selected items that are not inside another selected item, in drawing order. */
const topmost = (dashboard: Dashboard, ids: string[]): string[] =>
  inDrawingOrder(dashboard.items, ids).filter(
    (id) =>
      !ancestors(dashboard.items, id).some((container) =>
        ids.includes(container.id)
      )
  );

/** Copies the selection, with everything inside each element. */
export const copyItems = (
  dashboard: Dashboard,
  ids: string[]
): ClipboardData => {
  const copied = topmost(dashboard, ids);
  const items = copied.flatMap((id) => {
    const found = locate(dashboard.items, id);
    if (!found) return [];
    const copy = structuredClone(found.item);
    if (!isInLayout(dashboard.items, id)) {
      translateItem(copy, found.offset.x, found.offset.y);
    }
    return [copy];
  });
  return needPlaces(dashboard.items, copied)
    ? { items, source: structuredClone(dashboard) }
    : { items };
};

/** The clipboard with its elements where they were on the display they were taken from. */
export const withPlaces = (
  { items, source, keepsNames }: ClipboardData,
  places: Places
): ClipboardData => ({
  keepsNames,
  items: source
    ? items.flatMap(({ id }) => itemOnDisplay(source.items, id, places) ?? [])
    : items,
});

/** Gives an element, and everything in it, new ids and the next default names. */
const renew = (item: StudioItem, pool: StudioItem[]): void => {
  item.id = createId();
  item.name = defaultItemName(pool, itemType(item));
  pool.push(item);
  if (isContainer(item)) {
    for (const child of item.children) renew(child, pool);
  }
};

/** Prepares a copy for its new dashboard: with its name, or the one of a copy, or a new one. */
const settle = (
  copy: StudioItem,
  pool: StudioItem[],
  { language }: Dashboard,
  keepsNames = false
): void => {
  const name = keepsNames ? freeName(copy, pool, language) : undefined;
  renew(copy, pool);
  if (name !== undefined) copy.name = name;
};

/** Where a paste goes: into a container, or next to an element, or at the top level. */
export interface PasteTarget {
  parentId?: string;
  /** Put the copies directly after this element. */
  afterId?: string;
  /** Put the copies directly before this element. */
  beforeId?: string;
}

/**
 * Where to paste, given the selection: into the selected container, else next to the
 * selected element in its container, else at the top level. A group is not pasted into;
 * that needs it entered.
 */
export const pasteTarget = (
  dashboard: Dashboard,
  selection: string[]
): PasteTarget => {
  const mainId = selection.at(-1);
  const found = mainId ? locate(dashboard.items, mainId) : undefined;
  if (!found) return {};
  if (found.item.kind === "container" && !found.item.grouped) {
    return { parentId: found.item.id };
  }
  return { parentId: found.parent?.id, afterId: found.item.id };
};

const listOf = (
  dashboard: Dashboard,
  parentId: string | undefined
): StudioItem[] => {
  const parent = parentId ? locate(dashboard.items, parentId)?.item : undefined;
  return parent && isContainer(parent) ? parent.children : dashboard.items;
};

/** Where the copies go in the list of the target. */
const indexFor = (
  list: StudioItem[],
  { afterId, beforeId }: PasteTarget
): number => {
  const before = list.findIndex(({ id }) => id === beforeId);
  if (before >= 0) return before;
  const after = list.findIndex(({ id }) => id === afterId);
  return after >= 0 ? after + 1 : list.length;
};

/** Whether a paste has to know first where a layout has put things. */
export const pasteNeedsPlaces = (
  dashboard: Dashboard,
  data: ClipboardData,
  { parentId }: PasteTarget
): boolean => {
  if (!parentId) return data.source !== undefined;
  const parent = locate(dashboard.items, parentId)?.item;
  if (parent && isAutomatic(parent)) return false;
  return data.source !== undefined || needPlaces(dashboard.items, [parentId]);
};

/** How far the copies are moved, or where on the display their box starts. */
export type PastePlacement = { delta: Offset } | { anchor: Offset };

/**
 * How far something that comes to a place of its own is moved, so that it does not cover
 * exactly what is there: the same template can be inserted several times.
 */
export const besideOthers = (
  dashboard: Dashboard,
  item: StudioItem
): Offset => {
  const { x, y } = itemBounds(item);
  const taken = new Set(
    dashboard.items.map((other) => {
      const place = itemBounds(other);
      return `${place.x},${place.y}`;
    })
  );
  let by = 0;
  while (taken.has(`${x + by},${y + by}`)) by += COPY_OFFSET;
  return { x: by, y: by };
};

/** The box around everything on the clipboard, on the display. */
export const clipboardBox = (data: ClipboardData): ItemBounds | undefined =>
  data.items.length > 0
    ? boundingBox(data.items.map((item) => itemBounds(item)))
    : undefined;

/**
 * Pastes the clipboard. The copies are moved by `delta` (or so that their box starts at
 * `anchor`), get new ids and names, and are selected by the caller from the returned ids.
 * `bounds` is where the layouts of the dashboard have put things.
 */
export const pasteItems = (
  dashboard: Dashboard,
  data: ClipboardData,
  target: PasteTarget,
  placement: PastePlacement,
  definitions: PrimitiveDefinition[],
  bounds: Record<string, ItemBounds> = {}
): string[] => {
  const box = clipboardBox(data);
  if (!box) return [];
  const delta =
    "anchor" in placement
      ? { x: placement.anchor.x - box.x, y: placement.anchor.y - box.y }
      : placement.delta;
  const origin = displayOrigin(dashboard.items, target.parentId, bounds);
  const pool = allItems(dashboard.items);
  const copies = data.items.map((source) => {
    const copy = structuredClone(source);
    translateItem(copy, delta.x - origin.x, delta.y - origin.y);
    // Each on its own, as in the tree: one that a layout has pushed far out moves alone.
    keepInReach(copy, dashboard.display, definitions);
    settle(copy, pool, dashboard, data.keepsNames);
    return copy;
  });
  const list = listOf(dashboard, target.parentId);
  list.splice(indexFor(list, target), 0, ...copies);
  return copies.map(({ id }) => id);
};

/**
 * Pastes the clipboard into a container that arranges its elements. The copies have no place
 * of their own there, but keep what they asked for in another such container. Nothing is
 * pasted when the container cannot take one of them.
 */
export const pasteIntoLayout = (
  dashboard: Dashboard,
  { items, source, keepsNames }: ClipboardData,
  target: PasteTarget,
  definitions: PrimitiveDefinition[]
): string[] => {
  if (!target.parentId) return [];
  const pool = allItems(dashboard.items);
  const arrivals = items.map((original) => {
    const item = structuredClone(original);
    settle(item, pool, dashboard, keepsNames);
    return arrivalFrom(source?.items ?? [], original.id, item);
  });
  const index = indexFor(listOf(dashboard, target.parentId), target);
  const refusal = insertAt(
    dashboard,
    arrivals,
    target.parentId,
    index,
    definitions
  );
  return refusal ? [] : arrivals.map(({ item }) => item.id);
};

/**
 * Duplicates the selection: each copy goes directly after its original, in the same
 * container, and is moved by `COPY_OFFSET` where the elements have places of their own.
 * Returns the ids of the copies.
 */
export const duplicateItems = (
  dashboard: Dashboard,
  ids: string[],
  definitions: PrimitiveDefinition[]
): string[] => {
  const pool = allItems(dashboard.items);
  return topmost(dashboard, ids).flatMap((id) => {
    const found = locate(dashboard.items, id);
    if (!found) return [];
    const copy = structuredClone(found.item);
    if (!isInLayout(dashboard.items, id)) {
      translateItem(copy, COPY_OFFSET, COPY_OFFSET);
      keepInReach(copy, dashboard.display, definitions);
    }
    renew(copy, pool);
    found.siblings.splice(found.siblings.indexOf(found.item) + 1, 0, copy);
    return [copy.id];
  });
};

/** The box of an element on the display, for placing a paste at the pointer. */
export const displayBoxOf = (
  dashboard: Dashboard,
  id: string
): ItemBounds | undefined => {
  const found = locate(dashboard.items, id);
  return found ? absoluteBox(itemBounds(found.item), found.offset) : undefined;
};
