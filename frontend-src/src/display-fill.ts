import { workingArea } from "./geometry";
import { RESIZE_HANDLES, type ResizeHandle } from "./resize";
import type { Axis } from "./snapping";
import { isContainer, type Offset } from "./tree";
import type { ContainerItem, Dashboard, StudioItem } from "./types";

/**
 * Containers with the full width or height of the display. The document keeps their place and
 * size as plain numbers, which follow the display here and in the backend (`display_fill.py`).
 */

/** The switch of a container that makes it as long as the working area along each axis. */
export const FULL_SIDES = { x: "fillsWidth", y: "fillsHeight" } as const;
export type FullSide = (typeof FULL_SIDES)[Axis];

const AXES = ["x", "y"] as const;
const SIZES = { x: "width", y: "height" } as const;

/** Whether the display decides where an element is along an axis, and how long it is there. */
export const isFull = (item: StudioItem, axis: Axis): boolean =>
  isContainer(item) && item[FULL_SIDES[axis]] === true;

export const hasFullSide = (item: StudioItem): boolean =>
  AXES.some((axis) => isFull(item, axis));

/** Whether nothing is left that could be moved or resized by hand. */
export const isFullSize = (item: StudioItem): boolean =>
  AXES.every((axis) => isFull(item, axis));

/** Whether an element can have the switches: a container directly on the display, no group. */
export const canFill = (
  item: StudioItem,
  parent?: ContainerItem
): item is ContainerItem => isContainer(item) && !item.grouped && !parent;

/** The part of a step that an element can take: none along a full side. */
export const freeStep = (item: StudioItem, step: Offset): Offset => ({
  x: isFull(item, "x") ? 0 : step.x,
  y: isFull(item, "y") ? 0 : step.y,
});

/** The handles that change no full side. */
export const freeHandles = (item: StudioItem): ResizeHandle[] =>
  RESIZE_HANDLES.filter(
    (handle) =>
      !(isFull(item, "x") && /[ew]/.test(handle)) &&
      !(isFull(item, "y") && /[ns]/.test(handle))
  );

const removeSwitches = (item: StudioItem): void => {
  if (!isContainer(item)) return;
  for (const axis of AXES) {
    // One that is written as off says nothing wrong.
    if (isFull(item, axis)) delete item[FULL_SIDES[axis]];
  }
  item.children.forEach(removeSwitches);
};

/**
 * Gives every full side the place and the size of the working area. A container that cannot
 * have the switches, because it is a group or in another container now, loses them and keeps
 * its size.
 */
export const fillDisplay = (
  dashboard: Pick<Dashboard, "display" | "items">
): void => {
  const area = workingArea(dashboard);
  for (const item of dashboard.items) {
    if (!isContainer(item)) continue;
    item.children.forEach(removeSwitches);
    if (!canFill(item)) {
      removeSwitches(item);
      continue;
    }
    for (const axis of AXES) {
      if (!isFull(item, axis)) continue;
      item[axis] = area[axis];
      item[SIZES[axis]] = area[SIZES[axis]];
    }
  }
};
