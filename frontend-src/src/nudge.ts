import { freeStep, isFull } from "./display-fill";
import { boundingBox } from "./container-ops";
import { itemBounds, outwardRange, translateItem } from "./geometry";
import type { Axis } from "./snapping";
import { roomFor, stepWithin } from "./stored-limits";
import { absoluteBox, locate } from "./tree";
import type {
  Dashboard,
  ItemBounds,
  PrimitiveDefinition,
  StudioItem,
} from "./types";

const extentOf = (box: ItemBounds, axis: Axis): [number, number] =>
  axis === "x" ? [box.x, box.width] : [box.y, box.height];

/** Whether an item may be moved: not locked, not pinned by an expression. */
export type Movable = (item: StudioItem) => boolean;

/**
 * Moves the selection by (dx, dy) display pixels. What moves may hang out of the working
 * area, as far as its own size beyond each edge and as its place can be stored, but not
 * farther. Items that cannot move stay put, and so does what is as long as the display along
 * that axis. Returns whether anything moved.
 */
export const nudgeItems = (
  dashboard: Dashboard,
  ids: string[],
  dx: number,
  dy: number,
  area: ItemBounds,
  movable: Movable,
  definitions: PrimitiveDefinition[]
): boolean => {
  const moving = ids.flatMap((id) => {
    const found = locate(dashboard.items, id);
    return found && !found.item.locked && movable(found.item) ? [found] : [];
  });
  const stepAlong = (axis: Axis, wanted: number): number => {
    const free = moving.filter(({ item }) => !isFull(item, axis));
    if (free.length === 0) return 0;
    const boxes = free.map(({ item, offset }) =>
      absoluteBox(itemBounds(item), offset)
    );
    const [start, length] = extentOf(boundingBox(boxes), axis);
    const [first, last] = outwardRange(...extentOf(area, axis), length);
    const step = Math.min(Math.max(wanted, first - start), last - start);
    const rooms = free.map(({ item }) =>
      roomFor(item, dashboard.display, definitions)
    );
    return stepWithin({ x: 0, y: 0, [axis]: step }, rooms)[axis];
  };
  const step = { x: stepAlong("x", dx), y: stepAlong("y", dy) };
  if (step.x === 0 && step.y === 0) return false;
  for (const { item } of moving) {
    const { x, y } = freeStep(item, step);
    translateItem(item, x, y);
  }
  return true;
};
