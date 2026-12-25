import {
  keepDrawnSize,
  refusedElement,
  type RefusedElement,
} from "./becoming-automatic";
import { moveLayer } from "./dashboard-ops";
import { layerDestination } from "./design-policy";
import { translateItem } from "./geometry";
import {
  containerLayoutOf,
  customRules,
  type ContainerLayout,
  type LayoutPlan,
} from "./layout-controls";
import { isMisplacedRule, modeOf } from "./misplaced-rules";
import { pointsOf } from "./polygon-points";
import { positionRange } from "./primitives";
import { strings } from "./strings";
import {
  ancestors,
  insertItem,
  isAutomatic,
  isContainer,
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

/** How deep containers can be nested; the backend refuses more (`items.py`). */
export const MAX_DEPTH = 8;

type Bounds = Record<string, ItemBounds>;

/** Why an automatic container does not take an element. */
export type Refusal =
  | { reason: "locked"; container: string }
  | { reason: "depth"; name: string }
  | { reason: "placement"; element: RefusedElement; layout: ContainerLayout };

const containerOf = (
  items: StudioItem[],
  id: string | undefined
): ContainerItem | undefined => {
  const found = id ? locate(items, id)?.item : undefined;
  return found && isContainer(found) ? found : undefined;
};

/** How many levels of containers an element has, itself included. */
const levelsOf = (item: StudioItem): number =>
  isContainer(item) ? 1 + Math.max(0, ...item.children.map(levelsOf)) : 0;

/**
 * Why `arriving` cannot go into a container, or `undefined` when all of them can. Only a
 * container that arranges its elements refuses any.
 */
export const insertionRefusal = (
  dashboard: Dashboard,
  arriving: StudioItem[],
  containerId: string | undefined,
  definitions: PrimitiveDefinition[]
): Refusal | undefined => {
  const { items } = dashboard;
  const container = containerOf(items, containerId);
  if (!container || !isAutomatic(container)) return undefined;
  if (container.locked) return { reason: "locked", container: container.name };
  const element = refusedElement(arriving, definitions);
  if (element) {
    const layout = containerLayoutOf(container.layoutRules ?? {});
    return { reason: "placement", element, layout };
  }
  const depth = ancestors(items, container.id).length + 1;
  const tooDeep = arriving.find((item) => depth + levelsOf(item) > MAX_DEPTH);
  return tooDeep && { reason: "depth", name: tooDeep.name };
};

/** Why a layout cannot take an element, and what helps; `isNew` for one from the library. */
export const placementText = (
  { name, label, blocker }: RefusedElement,
  layout: ContainerLayout,
  isNew = false
): string => {
  const text = strings.layoutRules;
  const help = isNew ? text.groupOutside : text.groupFirst;
  const sentences = [
    text.refused(name, layout),
    text.refusedBecause(blocker.field, label),
    ...(blocker.wrapperHelps ? [help] : []),
  ];
  return sentences.join(" ");
};

export const refusalText = (refusal: Refusal, isNew = false): string => {
  if (refusal.reason === "locked") {
    return strings.layoutRules.lockedContainer(refusal.container);
  }
  if (refusal.reason === "depth") {
    return strings.layoutRules.tooDeep(refusal.name, MAX_DEPTH);
  }
  return placementText(refusal.element, refusal.layout, isNew);
};

/** An element on its way into an automatic container. */
export interface Arrival {
  item: StudioItem;
  /**
   * Its size is settled: it comes from another automatic container with what it asks for
   * there, or it is new and gets the size of its package.
   */
  hasSize: boolean;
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
    definitions
  );
  const container = containerOf(dashboard.items, containerId);
  if (refusal || !container) return refusal;
  const layout = containerLayoutOf(container.layoutRules ?? {});
  for (const { item, hasSize } of arrivals) {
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

/** Where on the display the places in a container begin; those of the top level at 0, 0. */
export const displayOrigin = (
  items: StudioItem[],
  containerId: string | undefined,
  bounds: Bounds
): Offset => {
  const found = containerId ? locate(items, containerId) : undefined;
  if (!found || !isContainer(found.item)) return { x: 0, y: 0 };
  const frame = isArranged(items, found.item.id)
    ? bounds[found.item.id]
    : undefined;
  if (frame) return { x: frame.x, y: frame.y };
  const { x, y } = displayOrigin(items, found.parent?.id, bounds);
  return { x: x + found.item.x, y: y + found.item.y };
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

/** The coordinates that an element stores along one side. Only these have a limit. */
const storedCoordinates = (
  item: StudioItem,
  axis: "x" | "y",
  definitions: PrimitiveDefinition[]
): number[] => {
  if (item.kind === "widget") return [item.frame[axis]];
  if (item.kind === "container") return [item[axis]];
  const { primitive } = item;
  const values: Record<string, unknown> = { ...primitive };
  const { fields = [] } =
    definitions.find(({ type }) => type === primitive.type) ?? {};
  return fields.flatMap((field) => {
    const value = values[field.key];
    if (field.shape === "points") {
      return pointsOf(value).map(([x, y]) => (axis === "x" ? x : y));
    }
    const isOnAxis = field.shape === "coordinate" && field.axis === axis;
    return isOnAxis && typeof value === "number" ? [value] : [];
  });
};

/** How far to move coordinates so that the backend accepts all of them, and no farther. */
const wayBack = (stored: number[], extent: number): number => {
  const [first, last] = positionRange(extent);
  const before = Math.max(0, first - Math.min(...stored));
  return before || Math.min(0, last - Math.max(...stored));
};

/** Moves an element back to where the backend accepts it. A layout can place it anywhere. */
export const keepInReach = (
  item: StudioItem,
  { width, height }: Dashboard["display"],
  definitions: PrimitiveDefinition[]
): void =>
  translateItem(
    item,
    wayBack(storedCoordinates(item, "x", definitions), width),
    wayBack(storedCoordinates(item, "y", definitions), height)
  );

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
  return insertionRefusal(dashboard, [item], to.id, definitions);
};

/** The settings from YAML that mean nothing to elements in a container, or at the top level. */
export const rulesLostIn = (
  arriving: StudioItem[],
  container: StudioItem | undefined
): LayoutPlan["discarded"] => {
  const mode = container && modeOf(container);
  return arriving.flatMap((item) =>
    customRules(item)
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
  return rulesLostIn([item], change.to);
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
  const hasSize = isInLayout(items, item.id);
  removeFromTree(dashboard, item.id);
  const index = indexFor(items, move);
  insertAt(dashboard, [{ item, hasSize }], containerId, index, definitions);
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
