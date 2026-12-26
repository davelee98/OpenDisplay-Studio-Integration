import { columnLines } from "./column-grid";
import { boundingBox } from "./container-ops";
import { freeStep, hasFullSide, isFull } from "./display-fill";
import {
  itemBounds,
  snapToGrid,
  transformItem,
  translateItem,
  workingArea,
  type ResizeItemOptions,
} from "./geometry";
import { clamp } from "./math";
import {
  editablePoints,
  movePoint,
  pointsBeside,
  withEditablePoints,
  type Point,
} from "./polygon-points";
import { remeasured } from "./primitive-shape";
import { positionRange } from "./primitives";
import type { ResizeHandle } from "./resize";
import { isStorable, roomFor, stepWithin, type Room } from "./stored-limits";
import {
  absoluteBox,
  arrangedBox,
  intersects,
  isContainer,
  locate,
  withOffsets,
  type MeasuredBounds,
  type MeasuredBox,
  type Offset,
  type Placed,
} from "./tree";
import {
  alignmentGuides,
  columnAdjustment,
  draggedEdge,
  pointOnColumns,
  resizeSnapAdjustment,
  snapAdjustment,
  spacingMarks,
  type Axis,
  type ColumnLines,
  type Guide,
  type SnapTargets,
  type SpacingMark,
  type StickyState,
} from "./snapping";
import type {
  Dashboard,
  ItemBounds,
  PrimitiveDefinition,
  PrimitiveItem,
  StudioItem,
} from "./types";

/** The box of an item on the display, from its fields or, where it is driven, the backend's. */
const displayBoxOf = (
  item: StudioItem,
  offset: Offset,
  measured?: MeasuredBox
): ItemBounds => {
  if (measured?.absolute) {
    return {
      x: measured.x,
      y: measured.y,
      width: measured.width,
      height: measured.height,
    };
  }
  return absoluteBox(itemBounds(item, measured), offset);
};

/**
 * Where an item is on the canvas. An item in an automatic container is where the backend
 * put it, and nowhere without a frame.
 */
export const placedBox = (
  placed: Placed,
  measure: MeasuredBounds
): ItemBounds | undefined =>
  placed.arranged
    ? arrangedBox(placed, measure)
    : displayBoxOf(placed.item, placed.offset, measure(placed.item));

/** Whether the backend left an item no room: it draws nothing and cannot be pointed at. */
export const isZeroSized = (placed: Placed, box: ItemBounds): boolean =>
  placed.arranged && (box.width <= 0 || box.height <= 0);

/** One item taking part in a drag, as it was when the drag began. */
export interface MoveTarget {
  original: StudioItem;
  /** Where the origin of the container it is in lies on the display. */
  offset: Offset;
  measured?: ItemBounds;
  /** How far it can go before the backend refuses its place. */
  room: Room;
}

/** The targets of a drag: each selected item with where it sits. */
export const moveTargets = (
  dashboard: Dashboard,
  ids: string[],
  measure: MeasuredBounds,
  definitions: PrimitiveDefinition[]
): MoveTarget[] =>
  ids.flatMap((id) => {
    const found = locate(dashboard.items, id);
    if (!found) return [];
    return [
      {
        original: structuredClone(found.item),
        offset: found.offset,
        measured: measure(found.item),
        room: roomFor(found.item, dashboard.display, definitions),
      },
    ];
  });

/**
 * One point of a polygon or a line dragged by `by` display pixels, as far as it can be stored;
 * the others stay where they are. Nothing where the two ends of a line would meet. With
 * `columns` it snaps to them, and to the level of the points beside it, instead of the snap
 * size.
 */
export const dragPoint = (
  item: PrimitiveItem,
  index: number,
  by: Offset,
  dashboard: Dashboard,
  options: ResizeItemOptions,
  columns?: ColumnLines
): PrimitiveItem | undefined => {
  const { offset = { x: 0, y: 0 }, snapEnabled, definitions = [] } = options;
  const { display } = dashboard;
  const points = editablePoints(item.primitive);
  if (!points) return undefined;
  const [x, y] = points[index];
  const beside = pointsBeside(points, index);
  const placed = (axis: Axis, value: number): number => {
    const shift = offset[axis];
    const onDisplay = value + by[axis] + shift;
    if (!snapEnabled || !columns) {
      return snapToGrid(onDisplay, dashboard, snapEnabled) - shift;
    }
    const levels = beside.map((point) => point[axis === "x" ? 0 : 1] + shift);
    return pointOnColumns(onDisplay, by[axis], columns[axis], levels) - shift;
  };
  const target: Point = [
    clamp(placed("x", x), ...positionRange(display.width)),
    clamp(placed("y", y), ...positionRange(display.height)),
  ];
  const primitive = withEditablePoints(
    item.primitive,
    movePoint(points, index, target)
  );
  const moved = { ...item, primitive };
  return isStorable(moved, display, definitions) ? moved : undefined;
};

/** The targets that a drag can move along an axis. */
const freeAlong = (targets: MoveTarget[], axis: Axis): MoveTarget[] =>
  targets.filter(({ original }) => !isFull(original, axis));

/**
 * The box around the targets on the display, as `items` or else as they were when the drag
 * began. What is as long as the display along an axis does not count there, unless all are.
 */
const targetsBox = (
  targets: MoveTarget[],
  items: StudioItem[] = targets.map(({ original }) => original)
): ItemBounds => {
  const around = (axis: Axis): ItemBounds => {
    const free = freeAlong(targets, axis);
    const counting = free.length > 0 ? free : targets;
    return boundingBox(
      counting.flatMap(({ original, measured, offset }) => {
        const item = items.find(({ id }) => id === original.id);
        return item ? [absoluteBox(itemBounds(item, measured), offset)] : [];
      })
    );
  };
  const { x, width } = around("x");
  const { y, height } = around("y");
  return { x, y, width, height };
};

export interface SnappedResize {
  item: StudioItem;
  /** The lines the dragged edges now share with siblings and the parent. */
  guides: Guide[];
}

/** The box of `item` on the display; text and codes take the size they were measured at. */
const resizedBox = (
  original: StudioItem,
  item: StudioItem,
  measured: ItemBounds | undefined,
  offset: Offset
): ItemBounds => {
  const size =
    measured && original.kind === "primitive" && item.kind === "primitive"
      ? remeasured(original.primitive, item.primitive, measured)
      : measured;
  return absoluteBox(itemBounds(item, size), offset);
};

/**
 * `original` resized by dragging `handle` by (dx, dy). With `targets`, the dragged edges
 * are pulled onto the lines of the siblings and the parent when they come close, and the
 * lines they then share are returned as guides. Without them it is the plain resize. A full
 * side of a container stays as it is, so there are no proportions to keep and no guides along it.
 */
export const resizeWithSnapping = (
  original: StudioItem,
  handle: ResizeHandle,
  shiftKey: boolean,
  delta: { dx: number; dy: number },
  dashboard: Dashboard,
  options: ResizeItemOptions,
  targets?: SnapTargets
): SnappedResize => {
  const offset = options.offset ?? { x: 0, y: 0 };
  const keepsAspect = shiftKey && !hasFullSide(original);
  const run = (dx: number, dy: number, snapEnabled: boolean): StudioItem =>
    transformItem(
      original,
      { mode: "resize", handle, shiftKey: keepsAspect },
      dx,
      dy,
      dashboard,
      { ...options, snapEnabled }
    );
  const boxOf = (item: StudioItem): ItemBounds =>
    resizedBox(original, item, options.measured, offset);
  const guidesAt = (box: ItemBounds): Guide[] =>
    targets
      ? alignmentGuides(box, targets).filter(
          ({ axis }) => !isFull(original, axis)
        )
      : [];
  const isRounded = options.snapEnabled && !targets?.columns;
  const first = run(delta.dx, delta.dy, isRounded);
  if (!targets || !options.snapEnabled) return { item: first, guides: [] };
  const firstBox = boxOf(first);
  const pull = resizeSnapAdjustment(firstBox, handle, targets);
  if (pull.dx === 0 && pull.dy === 0) {
    return { item: first, guides: guidesAt(firstBox) };
  }
  // The grid has already rounded the edges; ask for them where they are, plus the pull,
  // and without the grid so it does not round the pull away.
  const startBox = boxOf(original);
  const moved = (axis: "x" | "y"): number =>
    (draggedEdge(firstBox, handle, axis) ?? 0) -
    (draggedEdge(startBox, handle, axis) ?? 0);
  const pulled = run(moved("x") + pull.dx, moved("y") + pull.dy, false);
  return { item: pulled, guides: guidesAt(boxOf(pulled)) };
};

/**
 * What the moved items snap to: the visible siblings of the main item and the box they
 * live in, a container or the working area, all on the display. Directly on the display that
 * includes the column grid.
 */
export const snapTargetsFor = (
  dashboard: Dashboard,
  movingIds: string[],
  primaryId: string,
  measure: MeasuredBounds
): SnapTargets | undefined => {
  const primary = locate(dashboard.items, primaryId);
  if (!primary) return undefined;
  const parentId = primary.parent?.id;
  const siblings = withOffsets(dashboard.items)
    .filter((placed) => placed.parent?.id === parentId)
    .filter((placed) => !placed.item.hidden)
    .filter((placed) => !movingIds.includes(placed.item.id))
    .map((placed) =>
      absoluteBox(itemBounds(placed.item, measure(placed.item)), placed.offset)
    );
  const parent = primary.parent
    ? parentBox(dashboard, primary.parent.id)
    : workingArea(dashboard);
  const columns = primary.parent ? undefined : columnLines(dashboard.display);
  return parent ? { siblings, parent, columns } : undefined;
};

const parentBox = (
  dashboard: Dashboard,
  id: string
): ItemBounds | undefined => {
  const found = locate(dashboard.items, id);
  return found && isContainer(found.item)
    ? absoluteBox(itemBounds(found.item), found.offset)
    : undefined;
};

/**
 * Moves a new element, directly on the display, to a column and a row that are close. Nobody
 * has placed it yet, so it begins at them and never hangs out of the working area for it.
 */
export const pullToColumns = (item: StudioItem, dashboard: Dashboard): void => {
  const columns = columnLines(dashboard.display);
  if (!columns) return;
  const area = workingArea(dashboard);
  const { dx, dy } = columnAdjustment(itemBounds(item), columns, area);
  translateItem(item, dx, dy);
};

/**
 * The selection `dx`/`dy` display pixels into a drag. The main item snaps to the snap size
 * and stays in the working area; every other item moves by exactly as much as it did,
 * so a selection keeps its shape. Only a full side of a container stays where it is. With
 * `snap`, the selection as a whole is pulled to the lines of its siblings, its parent and the
 * columns that come within reach, which takes the place of the snap size there. Where there
 * are columns, the snap size does not count at all. A selection stops where a place in it
 * could not be stored. An element alone can still leave its container, whose limits are not
 * those of the next one, so `settleDrop` limits it at the end.
 */
export const moveSelection = (
  targets: MoveTarget[],
  primaryId: string,
  dx: number,
  dy: number,
  dashboard: Dashboard,
  snapEnabled: boolean,
  snap?: SnapTargets,
  sticky?: StickyState
): StudioItem[] => {
  const primary = targets.find((target) => target.original.id === primaryId);
  if (!primary) return [];
  const moved = transformItem(
    primary.original,
    { mode: "move" },
    dx,
    dy,
    dashboard,
    {
      snapEnabled: snapEnabled && !snap?.columns,
      offset: primary.offset,
      measured: primary.measured,
    }
  );
  const before = itemBounds(primary.original, primary.measured);
  const after = itemBounds(moved, primary.measured);
  let actualX = after.x - before.x;
  let actualY = after.y - before.y;
  if (snap && snapEnabled && !primary.original.locked) {
    const box = targetsBox(targets);
    const pull = snapAdjustment(
      { ...box, x: box.x + dx, y: box.y + dy },
      snap,
      sticky
    );
    if (pull.dx !== 0) actualX = dx + pull.dx;
    if (pull.dy !== 0) actualY = dy + pull.dy;
  }
  const roomsAlong = (axis: Axis): Room[] =>
    freeAlong(targets, axis)
      .filter(({ original }) => targets.length > 1 && !original.locked)
      .map(({ room }) => room);
  const step = freeStep(primary.original, { x: actualX, y: actualY });
  const { x } = stepWithin(step, roomsAlong("x"));
  const { y } = stepWithin(step, roomsAlong("y"));
  return targets.map(({ original }) => {
    const copy = structuredClone(original);
    const own = freeStep(copy, { x, y });
    if (!copy.locked) translateItem(copy, own.x, own.y);
    return copy;
  });
};

/** The guides for the lines the moved items share with their siblings and parent. */
export const movedGuides = (
  targets: MoveTarget[],
  moved: StudioItem[],
  snap: SnapTargets
): Guide[] => {
  if (moved.length === 0) return [];
  return alignmentGuides(targetsBox(targets, moved), snap).filter(
    ({ axis }) => freeAlong(targets, axis).length > 0
  );
};

/** The badges for the equal gaps between the moved items and their siblings. */
export const movedSpacing = (
  targets: MoveTarget[],
  moved: StudioItem[],
  snap: SnapTargets
): SpacingMark[] => {
  if (moved.length === 0) return [];
  return spacingMarks(targetsBox(targets, moved), snap.siblings).filter(
    ({ axis }) => freeAlong(targets, axis).length > 0
  );
};

/** The box of an item on the display. */
export const displayBox = (
  dashboard: Dashboard,
  id: string,
  measure: MeasuredBounds
): ItemBounds | undefined => {
  const placed = withOffsets(dashboard.items).find(
    (entry) => entry.item.id === id
  );
  return placed && placedBox(placed, measure);
};

/** One box around all the items, on the display. */
export const selectionBox = (
  dashboard: Dashboard,
  ids: string[],
  measure: MeasuredBounds
): ItemBounds | undefined => {
  const boxes = ids.flatMap((id) => displayBox(dashboard, id, measure) ?? []);
  return boxes.length > 0 ? boundingBox(boxes) : undefined;
};

/**
 * What can be seen at the level being edited: the top level, or the children of the group that
 * was entered. A group or container counts as one item.
 */
const selectable = (
  { items }: Dashboard,
  enteredGroupId: string | undefined
): Placed[] => {
  const entered = enteredGroupId
    ? locate(items, enteredGroupId)?.item
    : undefined;
  const level = entered && isContainer(entered) ? entered.id : undefined;
  return withOffsets(items).filter(
    ({ parent, concealed }) => parent?.id === level && !concealed
  );
};

/** Everything that can be selected together, the lowest layer first. */
export const selectableIds = (
  dashboard: Dashboard,
  enteredGroupId: string | undefined
): string[] => selectable(dashboard, enteredGroupId).map(({ item }) => item.id);

/** The items a marquee touches at the level being edited. */
export const marqueeSelection = (
  dashboard: Dashboard,
  marquee: ItemBounds,
  enteredGroupId: string | undefined,
  measure: MeasuredBounds
): string[] =>
  selectable(dashboard, enteredGroupId)
    .filter((placed) => {
      const box = placedBox(placed, measure);
      if (!box || isZeroSized(placed, box)) return false;
      return intersects(box, marquee);
    })
    .map((placed) => placed.item.id);

/** The box between two display points, whichever way it was dragged. */
export const boxBetween = (
  from: { x: number; y: number },
  to: { x: number; y: number }
): ItemBounds => ({
  x: Math.min(from.x, to.x),
  y: Math.min(from.y, to.y),
  width: Math.abs(to.x - from.x),
  height: Math.abs(to.y - from.y),
});
