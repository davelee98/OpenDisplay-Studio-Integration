import { clamp } from "./math";
import { pointsOf } from "./polygon-points";
import { isBoxPrimitive } from "./primitive-shape";
import { positionRange, resolveLimit, sizeLimit } from "./primitives";
import { isContainer, type Offset } from "./tree";
import type {
  Dashboard,
  PrimitiveDefinition,
  PrimitiveItem,
  StudioItem,
} from "./types";

/**
 * What the backend accepts of an element (`items.py`, `validation.py`). The editor stops at the
 * same limits, so that everything it makes can be saved. The limits of the fields of a
 * primitive are in its definition.
 */

/** The most elements in a dashboard, containers and what is in them included. */
export const MAX_ITEMS = 256;
/** How deep containers can be nested. */
export const MAX_DEPTH = 8;
/** The most characters in the name of a dashboard or an element. */
export const MAX_NAME_LENGTH = 100;
/** The most inner padding of an Inklet, in pixels. */
export const MAX_WIDGET_PADDING = 128;

type Display = Dashboard["display"];
type Axis = "x" | "y";
type Size = "width" | "height";

const SIDES: Record<Axis, Size> = { x: "width", y: "height" };

/** A name with no more than `length` characters, counted as the backend counts them. */
export const shortName = (name: string, length = MAX_NAME_LENGTH): string =>
  Array.from(name).slice(0, length).join("");

/**
 * What was typed into the field of a name, with no more characters than a name can have. What is
 * too much is left out before the caret, where it was typed, and not at the end.
 */
export const typedName = (
  value: string,
  caret: number
): { name: string; caret: number } => {
  const before = Array.from(value.slice(0, caret));
  const after = Array.from(value.slice(caret));
  const room = Math.max(0, MAX_NAME_LENGTH - after.length);
  const kept = before.slice(0, room).join("");
  return { name: shortName(kept + after.join("")), caret: kept.length };
};

export const isNameTooLong = (name: string): boolean =>
  Array.from(name.trim()).length > MAX_NAME_LENGTH;

/** The coordinates that an element stores along one side, not those of what is in it. */
const storedCoordinates = (
  item: StudioItem,
  axis: Axis,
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

/** The least and the most by which an element can be moved along each side. */
export type Room = Record<Axis, [number, number]>;

/** An element that is already too far out is not moved back, but it goes no farther. */
export const roomFor = (
  item: StudioItem,
  display: Display,
  definitions: PrimitiveDefinition[]
): Room => {
  const along = (axis: Axis): [number, number] => {
    const stored = storedCoordinates(item, axis, definitions);
    const [first, last] = positionRange(display[SIDES[axis]]);
    return [
      Math.min(0, first - Math.min(...stored)),
      Math.max(0, last - Math.max(...stored)),
    ];
  };
  return { x: along("x"), y: along("y") };
};

/** As much of a move as there is room for all elements that make it. */
export const stepWithin = (step: Offset, rooms: Room[]): Offset => ({
  x: rooms.reduce((rest, room) => clamp(rest, ...room.x), step.x),
  y: rooms.reduce((rest, room) => clamp(rest, ...room.y), step.y),
});

/** How far to move an element so that the backend accepts its place, and no farther. */
export const wayBack = (
  item: StudioItem,
  display: Display,
  definitions: PrimitiveDefinition[]
): Offset => {
  const along = (axis: Axis): number => {
    const stored = storedCoordinates(item, axis, definitions);
    const [first, last] = positionRange(display[SIDES[axis]]);
    const before = Math.max(0, first - Math.min(...stored));
    return before || Math.min(0, last - Math.max(...stored));
  };
  return { x: along("x"), y: along("y") };
};

const isBetween = (value: number, first: number, last: number): boolean =>
  value >= first && value <= last;

/** Whether every number of a primitive is one that its definition allows. */
const hasValidNumbers = (
  { primitive }: PrimitiveItem,
  display: Display,
  definitions: PrimitiveDefinition[]
): boolean => {
  const values: Record<string, unknown> = { ...primitive };
  const { fields = [] } =
    definitions.find(({ type }) => type === primitive.type) ?? {};
  return fields.every(({ key, shape, min, max }) => {
    const value = values[key];
    if (shape !== "number" || typeof value !== "number") return true;
    const least = resolveLimit(min, display, -Infinity);
    return isBetween(value, least, resolveLimit(max, display, Infinity));
  });
};

const CORNERS = ["x_start", "y_start", "x_end", "y_end"] as const;

/** A template for one corner says nothing about its literal, so none is compared then. */
const hasTemplateCorner = ({ expressions = {} }: PrimitiveItem): boolean =>
  CORNERS.some((key) => key in expressions);

/** Whether a box has an inside, and a line two ends. */
const hasExtent = (item: PrimitiveItem): boolean => {
  const { primitive } = item;
  if (!isBoxPrimitive(primitive) || hasTemplateCorner(item)) return true;
  const width = primitive.x_end - primitive.x_start;
  const height = primitive.y_end - primitive.y_start;
  return primitive.type === "line"
    ? width !== 0 || height !== 0
    : width > 0 && height > 0;
};

/**
 * A corner stops one pixel before the one across from it, because a box needs an inside and a
 * line two ends. Those in `changed` give way.
 */
export const keepCornersApart = (
  item: PrimitiveItem,
  changed: string[],
  display: Display
): void => {
  const { primitive } = item;
  if (!isBoxPrimitive(primitive) || hasExtent(item)) return;
  if (primitive.type === "line") {
    const key = CORNERS.find((corner) => changed.includes(corner)) ?? "x_end";
    const extent = key.startsWith("x") ? display.width : display.height;
    const [, last] = positionRange(extent);
    primitive[key] += primitive[key] < last ? 1 : -1;
    return;
  }
  const { x_start, y_start, x_end, y_end } = primitive;
  const apart = (axis: Axis, start: number, end: number): [number, number] => {
    if (start < end) return [start, end];
    const [first, last] = positionRange(display[SIDES[axis]]);
    if (changed.includes(`${axis}_start`)) {
      const before = Math.max(end, first + 1);
      return [before - 1, before];
    }
    const after = Math.min(start, last - 1);
    return [after, after + 1];
  };
  [primitive.x_start, primitive.x_end] = apart("x", x_start, x_end);
  [primitive.y_start, primitive.y_end] = apart("y", y_start, y_end);
};

/** Whether the backend accepts the place and the size of an element and of all that is in it. */
export const isStorable = (
  item: StudioItem,
  display: Display,
  definitions: PrimitiveDefinition[]
): boolean => {
  const { x, y } = wayBack(item, display, definitions);
  if (x !== 0 || y !== 0) return false;
  if (item.kind === "primitive") {
    return hasExtent(item) && hasValidNumbers(item, display, definitions);
  }
  const { width, height } = item.kind === "widget" ? item.frame : item;
  return (
    isBetween(width, 1, sizeLimit(display.width)) &&
    isBetween(height, 1, sizeLimit(display.height)) &&
    (!isContainer(item) ||
      item.children.every((child) => isStorable(child, display, definitions)))
  );
};

/** The part of a change that can be made, in whole pixels, when all of it cannot. */
export const furthest = (
  change: number,
  isAllowed: (change: number) => boolean
): number => {
  if (isAllowed(change)) return change;
  let allowed = 0;
  let refused = change;
  while (Math.abs(refused - allowed) > 1) {
    const middle = Math.round((allowed + refused) / 2);
    if (isAllowed(middle)) allowed = middle;
    else refused = middle;
  }
  return allowed;
};
