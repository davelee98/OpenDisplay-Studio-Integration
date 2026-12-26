import {
  insertionRefusal,
  type Refusal,
  type TreeMove,
} from "./automatic-children";
import { canvasFrames } from "./canvas-frames";
import { itemBounds } from "./geometry";
import { insertionSlot, type InsertionSlot } from "./insertion-slot";
import {
  ancestors,
  containerAt,
  isAutomatic,
  locate,
  type MeasuredBounds,
  type Offset,
} from "./tree";
import type {
  ContainerItem,
  Dashboard,
  ItemBounds,
  PreviewState,
  PrimitiveDefinition,
  StudioItem,
} from "./types";

/** What letting go of an element at a point of the canvas does with it. */
export type DropPlace =
  /** It lies where it was let go, in a container or at the top level. */
  | { kind: "absolute"; containerId?: string }
  /** It goes to a place in the order of a container that arranges its elements. */
  | { kind: "layout"; containerId: string; slot: InsertionSlot }
  /** The container cannot have it. */
  | { kind: "refused"; refusal: Refusal }
  /** It stays where it is. */
  | { kind: "nothing"; containerId?: string }
  /** The last picture does not show where a layout has its elements now. */
  | { kind: "unknown"; containerId?: string };

/** The dashboard as it is now, and the last picture of it. */
interface Pictured {
  dashboard: Dashboard;
  preview?: PreviewState;
}

/** What the canvas shows, and what counts there. */
export interface CanvasScene extends Pictured {
  definitions: PrimitiveDefinition[];
  enteredGroupId?: string;
  measure: MeasuredBounds;
  /** How much at the sides of a container in a layout counts as beside it. */
  edge: number;
}

/** The outermost automatic container that `id` is in, or `id` itself. */
const layoutAround = (
  items: StudioItem[],
  id: string
): StudioItem | undefined =>
  [...ancestors(items, id).toReversed(), locate(items, id)?.item].find(
    (item) => item !== undefined && isAutomatic(item)
  );

/** Whether the picture still shows where a layout has put everything in it. */
export const isPictured = (
  { dashboard, preview }: Pictured,
  id: string | undefined
): boolean => {
  const layout = id && layoutAround(dashboard.items, id);
  if (!layout) return true;
  const before = locate(preview?.composedFrom.items ?? [], layout.id)?.item;
  // Moving it does not change what is in it.
  const placeless = JSON.stringify({ ...layout, x: 0, y: 0 });
  return JSON.stringify({ ...before, x: 0, y: 0 }) === placeless;
};

/** About how large an element is going to be in another container. */
const expectedSize = (
  item: StudioItem,
  isFromLayout: boolean,
  frame: ItemBounds | undefined
): Pick<ItemBounds, "width" | "height"> => {
  const { w, h } = item.layoutRules ?? {};
  const drawn = itemBounds(item, frame);
  const natural =
    isFromLayout && item.kind === "widget"
      ? (item.widget.fallbackSize ?? drawn)
      : drawn;
  return {
    width: typeof w === "number" ? w : natural.width,
    height: typeof h === "number" ? h : natural.height,
  };
};

const placeInLayout = (
  scene: CanvasScene,
  item: StudioItem,
  container: ContainerItem,
  point: Offset
): DropPlace => {
  const { dashboard, preview } = scene;
  if (!preview || !isPictured(scene, container.id)) {
    return { kind: "unknown", containerId: container.id };
  }
  const frames = canvasFrames(dashboard.items, preview.itemBounds);
  const parent = locate(dashboard.items, item.id)?.parent;
  const isFromLayout = parent ? isAutomatic(parent) : false;
  const size = expectedSize(item, isFromLayout, frames[item.id]);
  const slot = insertionSlot(container, { item, size }, frames, point);
  return slot
    ? { kind: "layout", containerId: container.id, slot }
    : { kind: "nothing", containerId: container.id };
};

/** What letting go of an element at a point of the display does; a new one is in no container. */
export const dropPlaceAt = (
  scene: CanvasScene,
  item: StudioItem,
  point: Offset
): DropPlace => {
  const { dashboard, definitions } = scene;
  const { items } = dashboard;
  const container = containerAt(
    items,
    point.x,
    point.y,
    [item.id],
    scene.enteredGroupId,
    scene.measure,
    scene.edge
  );
  const parent = locate(items, item.id)?.parent;
  const refusal =
    container && container.id !== parent?.id
      ? insertionRefusal(dashboard, [item], container.id, definitions, {
          isMove: true,
        })
      : undefined;
  if (refusal) return { kind: "refused", refusal };
  if (container && isAutomatic(container)) {
    return placeInLayout(scene, item, container, point);
  }
  const isKnown =
    isPictured(scene, parent?.id) && isPictured(scene, container?.id);
  return { kind: isKnown ? "absolute" : "unknown", containerId: container?.id };
};

/** The move of the layers that takes an element to its place in a layout. */
export const moveToSlot = (
  itemId: string,
  containerId: string,
  { beside }: InsertionSlot
): TreeMove =>
  beside
    ? { itemId, targetId: beside.id, edge: beside.edge }
    : { itemId, targetId: containerId, edge: "inside" };

/**
 * The move that takes an element to an absolute container, or to the top level, `by` pixels
 * from where it was. It lies on top of the others there. One that leaves a container for one
 * around it lies directly on top of the container that it leaves.
 */
export const moveOutOfLayout = (
  items: StudioItem[],
  itemId: string,
  containerId: string | undefined,
  by: Offset
): TreeMove => {
  const around = ancestors(items, itemId);
  const left = around.find(
    ({ id }) => locate(items, id)?.parent?.id === containerId
  );
  return left
    ? { itemId, targetId: left.id, edge: "before", by }
    : { itemId, targetId: containerId ?? "", edge: "inside", by };
};

/** How far an element was moved on the display, between two versions of the dashboard. */
export const movedBy = (
  before: StudioItem[],
  after: StudioItem[],
  id: string
): Offset => {
  const from = locate(before, id)?.item;
  const to = locate(after, id)?.item;
  if (!from || !to) return { x: 0, y: 0 };
  const start = itemBounds(from);
  const end = itemBounds(to);
  return { x: end.x - start.x, y: end.y - start.y };
};
