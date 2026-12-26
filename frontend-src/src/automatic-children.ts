import {
  keepDrawnSize,
  refusedElement,
  type RefusedElement,
} from "./becoming-automatic";
import {
  groupItems,
  reparentByDrop,
  ungroupItem,
  type Measure,
} from "./container-ops";
import { moveLayer } from "./dashboard-ops";
import { layerDestination } from "./design-policy";
import { VISIBLE_KEY } from "./expressions";
import { itemBounds, keepInReach, translateItem } from "./geometry";
import {
  containerLayoutOf,
  customRules,
  releaseSize,
  type ContainerLayout,
  type LayoutPlan,
} from "./layout-controls";
import { isMisplacedRule, modeOf } from "./misplaced-rules";
import { sizeLimit } from "./primitives";
import { isStorable, MAX_DEPTH } from "./stored-limits";
import { strings } from "./strings";
import {
  allItems,
  ancestors,
  displayOrigin,
  insertItem,
  isAutomatic,
  isContainer,
  isDebugGrid,
  isWithin,
  locate,
  removeFromTree,
  slotBeside,
  type Offset,
} from "./tree";
import type {
  ComposePreviewResponse,
  ContainerItem,
  Dashboard,
  FreedContainer,
  ItemBounds,
  PrimitiveDefinition,
  StudioItem,
  WidgetDefinition,
} from "./types";

/**
 * Putting elements into containers that arrange them, and taking them out again. Such a
 * container places its elements in their order, so what matters going in is the place in that
 * order and a size, and going out where the layout had put the element.
 */

type Bounds = Record<string, ItemBounds>;

/** Why a container does not take an element, or elements cannot be grouped or ungrouped. */
export type Refusal =
  | { reason: "second-grid" }
  | { reason: "locked"; container: string }
  | { reason: "depth"; name: string }
  | { reason: "group-depth" }
  | { reason: "group-size" }
  | { reason: "group-place" }
  | { reason: "ungroup"; name: string }
  | { reason: "placement"; element: RefusedElement; layout: ContainerLayout };

const containerOf = (
  items: StudioItem[],
  id: string | undefined
): ContainerItem | undefined => {
  const found = id ? locate(items, id)?.item : undefined;
  return found && isContainer(found) ? found : undefined;
};

/** How many levels of containers an element has, itself included. */
export const levelsOf = (item: StudioItem): number =>
  isContainer(item) ? 1 + Math.max(0, ...item.children.map(levelsOf)) : 0;

/** Whether elements would be nested too deep in a container, or at the top level. */
const isTooDeep = (
  items: StudioItem[],
  containerId: string | undefined,
  arriving: StudioItem
): boolean => {
  const above = containerId ? ancestors(items, containerId).length + 1 : 0;
  return above + levelsOf(arriving) > MAX_DEPTH;
};

/** Why elements cannot be in a container with this layout. */
const placementRefusal = (
  items: StudioItem[],
  layout: ContainerLayout,
  definitions: PrimitiveDefinition[]
): Refusal | undefined => {
  const element = refusedElement(items, definitions, layout !== "absolute");
  return element && { reason: "placement", element, layout };
};

/** A dashboard with two debug grids cannot be saved, wherever they are in it. */
const hasSecondGrid = (items: StudioItem[]): boolean =>
  allItems(items).filter(isDebugGrid).length > 1;

/**
 * Why `arriving` cannot go into a container, or `undefined` when all of them can. One that
 * does not arrange its elements refuses only what no container can have. With `isMove` they
 * are in the dashboard already, and do not come on top of what it has.
 */
export const insertionRefusal = (
  dashboard: Dashboard,
  arriving: StudioItem[],
  containerId: string | undefined,
  definitions: PrimitiveDefinition[],
  { isMove = false } = {}
): Refusal | undefined => {
  const { items } = dashboard;
  if (!isMove && hasSecondGrid([...items, ...arriving])) {
    return { reason: "second-grid" };
  }
  const container = containerOf(items, containerId);
  if (!container) return undefined;
  const isArranged = isAutomatic(container);
  if (isArranged && container.locked) {
    return { reason: "locked", container: container.name };
  }
  const layout = containerLayoutOf(container.layoutRules ?? {});
  const refusal = placementRefusal(arriving, layout, definitions);
  if (refusal) return refusal;
  const tooDeep = arriving.find((item) => isTooDeep(items, container.id, item));
  return tooDeep && { reason: "depth", name: tooDeep.name };
};

/**
 * Why elements cannot be wrapped in a new group, or `undefined` when they can. A container
 * alone becomes a group itself, so it gets nothing around it.
 */
export const groupRefusal = (
  dashboard: Dashboard,
  ids: string[],
  definitions: PrimitiveDefinition[],
  measure?: Measure
): Refusal | undefined => {
  const members = ids.flatMap((id) => locate(dashboard.items, id)?.item ?? []);
  if (members.length === 1 && isContainer(members[0])) return undefined;
  const refusal = placementRefusal(members, "absolute", definitions);
  if (refusal) return refusal;
  const grouped = structuredClone(dashboard);
  const found = locate(grouped.items, groupItems(grouped, ids, measure) ?? "");
  if (!found) return undefined;
  const { item: group, parent } = found;
  if (isTooDeep(grouped.items, parent?.id, group)) {
    return { reason: "group-depth" };
  }
  if (isStorable(group, dashboard.display, definitions)) return undefined;
  const { width, height } = itemBounds(group);
  const { display } = dashboard;
  const isTooLarge =
    width > sizeLimit(display.width) || height > sizeLimit(display.height);
  return { reason: isTooLarge ? "group-size" : "group-place" };
};

/** Why a group cannot be dissolved: outside of it, an element would be too far away. */
export const ungroupRefusal = (
  dashboard: Dashboard,
  id: string,
  definitions: PrimitiveDefinition[]
): Refusal | undefined => {
  const ungrouped = structuredClone(dashboard);
  const freed = ungroupItem(ungrouped, id).flatMap(
    (child) => locate(ungrouped.items, child)?.item ?? []
  );
  const tooFar = freed.find(
    (item) => !isStorable(item, dashboard.display, definitions)
  );
  return tooFar && { reason: "ungroup", name: tooFar.name };
};

/** What is in the way of an element. An absolute container takes a single expression. */
const placementReason = (
  { label, blocker: { field } }: RefusedElement,
  layout: ContainerLayout
): string => {
  const { notSingle, refusedBecause } = strings.layoutRules;
  const hasOwnReason = field === "points" || field === VISIBLE_KEY;
  return layout === "absolute" && !hasOwnReason
    ? notSingle(label)
    : refusedBecause(field, label);
};

/** Why a container cannot take an element, and what helps; `isNew` for one from the library. */
export const placementText = (
  element: RefusedElement,
  layout: ContainerLayout,
  isNew = false
): string => {
  const text = strings.layoutRules;
  const { name, blocker } = element;
  const help = isNew ? text.groupOutside : text.groupFirst;
  const sentences = [
    text.refused(name, layout),
    placementReason(element, layout),
    ...(blocker.wrapperHelps ? [help] : []),
  ];
  return sentences.join(" ");
};

export const refusalText = (refusal: Refusal, isNew = false): string => {
  const text = strings.layoutRules;
  switch (refusal.reason) {
    case "second-grid":
      return text.secondGrid;
    case "locked":
      return text.lockedContainer(refusal.container);
    case "depth":
      return text.tooDeep(refusal.name, MAX_DEPTH);
    case "group-depth":
      return text.groupTooDeep(MAX_DEPTH);
    case "group-size":
      return text.groupTooLarge;
    case "group-place":
      return text.groupTooFar;
    case "ungroup":
      return text.ungroupedTooFar(refusal.name);
    case "placement":
      return placementText(refusal.element, refusal.layout, isNew);
  }
};

/** An element on its way into an automatic container. */
export interface Arrival {
  item: StudioItem;
  /**
   * Its size is settled: it comes from another automatic container with what it asks for
   * there, or it is new and gets the size of its package.
   */
  hasSize: boolean;
  /** The layout that it comes from. */
  from?: ContainerLayout;
}

/**
 * Puts elements into an automatic container at `index`, the end by default. They keep the size
 * that the user drew. Returns why they cannot go there; then nothing has changed.
 */
export const insertAt = (
  dashboard: Dashboard,
  arrivals: Arrival[],
  containerId: string,
  index: number | undefined,
  definitions: PrimitiveDefinition[]
): Refusal | undefined => {
  const arriving = arrivals.map(({ item }) => item);
  const refusal = insertionRefusal(
    dashboard,
    arriving,
    containerId,
    definitions,
    // Moved elements also come here. Whoever adds new ones has asked about them before.
    { isMove: true }
  );
  const container = containerOf(dashboard.items, containerId);
  if (refusal || !container) return refusal;
  const layout = containerLayoutOf(container.layoutRules ?? {});
  for (const { item, hasSize, from } of arrivals) {
    releaseSize(item, from, layout);
    if (!hasSize) keepDrawnSize(item, layout, definitions, dashboard.display);
    // The place is stored too, though the layout decides where the element is.
    keepInReach(item, dashboard.display, definitions);
  }
  container.children.splice(index ?? container.children.length, 0, ...arriving);
  return undefined;
};

/** A new element. An Inklet starts with the size of its package, whatever happens to that. */
export const newArrival = (
  item: StudioItem,
  widgets: WidgetDefinition[]
): Arrival => {
  if (item.kind !== "widget") return { item, hasSize: false };
  const definition = widgets.find(({ id }) => id === item.widget.type);
  const size = definition?.layout.defaultSize;
  if (size) item.widget.fallbackSize = { ...size };
  return { item, hasSize: true };
};

// --- where the elements of an automatic layout are ---------------------------------------

/** Where the backend has the elements of one dashboard that a layout places. */
export interface Places {
  bounds: Bounds;
  /** The containers of the elements asked about, which store the places now. */
  freed: FreedContainer[];
}

/** Whether a container at any depth above `id`, or `id` itself, is placed by a layout. */
const isArranged = (items: StudioItem[], id: string): boolean =>
  ancestors(items, id).some(isAutomatic);

/** Whether a layout places an element itself, and not only something around it. */
export const isInLayout = (items: StudioItem[], id: string): boolean => {
  const parent = locate(items, id)?.parent;
  return parent !== undefined && isAutomatic(parent);
};

/** How the container around an element arranges it, if it is in one. */
export const layoutAround = (
  items: StudioItem[],
  id: string
): ContainerLayout | undefined => {
  const parent = locate(items, id)?.parent;
  return parent && containerLayoutOf(parent.layoutRules ?? {});
};

/** Whether what is stored for one of the elements does not say where it is. */
export const needPlaces = (items: StudioItem[], ids: string[]): boolean =>
  ids.some((id) => isArranged(items, id));

/**
 * Asks where the elements are. `picture` draws the dashboard, and `free` stores the places
 * of the elements of one container in it. Without a picture there is no answer.
 */
export const askForPlaces = async (
  { items }: Dashboard,
  ids: string[],
  picture: () => Promise<ComposePreviewResponse | undefined>,
  free: (containerId: string) => Promise<FreedContainer>
): Promise<Places | undefined> => {
  const parents = ids.flatMap((id) => {
    const parent = locate(items, id)?.parent;
    return parent && isAutomatic(parent) ? [parent.id] : [];
  });
  const [drawn, freed] = await Promise.all([
    picture(),
    Promise.all([...new Set(parents)].map(free)),
  ]);
  return drawn && { bounds: drawn.itemBounds, freed };
};

/** A copy of an element that stores where it is on the display. */
export const itemOnDisplay = (
  items: StudioItem[],
  id: string,
  { bounds, freed }: Places
): StudioItem | undefined => {
  const found = locate(items, id);
  if (!found) return undefined;
  const { parent } = found;
  const absolute = freed
    .find(({ container }) => container.id === parent?.id)
    ?.container.children.find((child) => child.id === id);
  const item = structuredClone(absolute ?? found.item);
  const origin = displayOrigin(items, parent?.id, bounds);
  translateItem(item, origin.x, origin.y);
  return item;
};

/**
 * Leaves an item that was moved by hand in the container it was dropped on. Its place in there
 * can be too far away to be stored, and then it comes back as far as it has to.
 */
export const settleDrop = (
  dashboard: Dashboard,
  id: string,
  parentId: string | undefined,
  definitions: PrimitiveDefinition[]
): void => {
  reparentByDrop(dashboard, id, parentId);
  const item = locate(dashboard.items, id)?.item;
  if (item) keepInReach(item, dashboard.display, definitions);
};

/** An element that was `id` in `items`, on its way into another container. */
export const arrivalFrom = (
  items: StudioItem[],
  id: string,
  item: StudioItem
): Arrival => ({
  item,
  hasSize: isInLayout(items, id),
  from: layoutAround(items, id),
});

// --- moving in the tree ------------------------------------------------------------------

/** A row that is dropped beside another one, or into it; an empty target is the top level. */
export interface TreeMove {
  itemId: string;
  targetId: string;
  edge: "before" | "after" | "inside";
  /** How far it was dragged on the canvas, which counts where nothing arranges it. */
  by?: Offset;
}

/** The container a move goes to, when it is not the one the element is in already. */
const newParent = (
  items: StudioItem[],
  { itemId, targetId, edge }: TreeMove
): { from?: ContainerItem; to?: ContainerItem } | undefined => {
  const found = locate(items, itemId);
  const to = containerOf(items, layerDestination(items, targetId, edge));
  if (!found || found.parent?.id === to?.id) return undefined;
  return { from: found.parent, to };
};

/** Why an element cannot be moved there. */
export const moveRefusal = (
  dashboard: Dashboard,
  move: TreeMove,
  definitions: PrimitiveDefinition[]
): Refusal | undefined => {
  const item = locate(dashboard.items, move.itemId)?.item;
  const to = newParent(dashboard.items, move)?.to;
  if (!item || !to) return undefined;
  return insertionRefusal(dashboard, [item], to.id, definitions, {
    isMove: true,
  });
};

/**
 * The settings from YAML that mean nothing to elements in a container, or at the top level.
 * `source` is what the elements come from.
 */
export const rulesLostIn = (
  arriving: StudioItem[],
  container: StudioItem | undefined,
  source: StudioItem[] = []
): LayoutPlan["discarded"] => {
  const mode = container && modeOf(container);
  return arriving.flatMap((item) =>
    customRules(item, layoutAround(source, item.id))
      .filter(({ key }) => isMisplacedRule(key, mode))
      .map((rule) => ({ item: item.name, rule }))
  );
};

/** The settings that a move in the tree would lose. */
export const rulesLostBy = (
  items: StudioItem[],
  move: TreeMove
): LayoutPlan["discarded"] => {
  const item = locate(items, move.itemId)?.item;
  const change = newParent(items, move);
  if (!item || !change?.from) return [];
  return rulesLostIn([item], change.to, items);
};

/** Whether a move has to know first where a layout has put things. */
export const moveNeedsPlaces = (
  items: StudioItem[],
  move: TreeMove
): boolean => {
  const change = newParent(items, move);
  if (!change || (change.to && isAutomatic(change.to))) return false;
  const ids = change.to ? [move.itemId, change.to.id] : [move.itemId];
  return needPlaces(items, ids);
};

/** Where a moved element goes in its new list, once it is out of the old one. */
const indexFor = (
  items: StudioItem[],
  { targetId, edge }: TreeMove
): number | undefined =>
  edge === "inside" ? undefined : slotBeside(items, targetId, edge)?.index;

const moveIntoLayout = (
  dashboard: Dashboard,
  move: TreeMove,
  containerId: string,
  definitions: PrimitiveDefinition[]
): void => {
  const { items } = dashboard;
  const item = locate(items, move.itemId)?.item;
  if (!item || moveRefusal(dashboard, move, definitions)) return;
  const arrival = arrivalFrom(items, item.id, item);
  removeFromTree(dashboard, item.id);
  const index = indexFor(items, move);
  insertAt(dashboard, [arrival], containerId, index, definitions);
};

/** Moves an element to where nothing arranges it, and leaves it where it is on the display. */
const moveToPlace = (
  dashboard: Dashboard,
  move: TreeMove,
  containerId: string | undefined,
  places: Places,
  definitions: PrimitiveDefinition[]
): void => {
  const { items } = dashboard;
  const item = itemOnDisplay(items, move.itemId, places);
  if (!item) return;
  const origin = displayOrigin(items, containerId, places.bounds);
  const { by = { x: 0, y: 0 } } = move;
  translateItem(item, by.x - origin.x, by.y - origin.y);
  keepInReach(item, dashboard.display, definitions);
  removeFromTree(dashboard, item.id);
  insertItem(dashboard, item, containerId, indexFor(items, move));
};

/**
 * Moves an element in the tree. In an absolute container it stays where it is on the display,
 * for which `places` is needed if a layout has placed something on the way.
 */
export const moveInTree = (
  dashboard: Dashboard,
  move: TreeMove,
  definitions: PrimitiveDefinition[],
  places?: Places
): void => {
  const { items } = dashboard;
  if (move.targetId && isWithin(items, move.targetId, move.itemId)) return;
  if (moveRefusal(dashboard, move, definitions)) return;
  const change = newParent(items, move);
  if (change?.to && isAutomatic(change.to)) {
    moveIntoLayout(dashboard, move, change.to.id, definitions);
  } else if (change && places) {
    moveToPlace(dashboard, move, change.to?.id, places, definitions);
  } else if (!change && move.by) {
    // It stays in its absolute container, which a layout has placed.
    const item = locate(items, move.itemId)?.item;
    if (!item) return;
    translateItem(item, move.by.x, move.by.y);
    keepInReach(item, dashboard.display, definitions);
  } else {
    moveLayer(dashboard, move.itemId, move.targetId, move.edge);
    const item = change && locate(items, move.itemId)?.item;
    if (item) keepInReach(item, dashboard.display, definitions);
  }
};
