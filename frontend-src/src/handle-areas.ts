import { clamp } from "./math";
import type { ResizeHandle } from "./resize";

/**
 * How far the resize handles reach into a selected element, so that enough of it is left to
 * take hold of and move, however small it is. All measures are pixels of the screen, from the
 * outer edge of the frame.
 */

export const HANDLE_SIZE = 8;
/** The area to press reaches this far from the middle of a square on every side. */
const AREA_REACH = 10;
/** What no handle covers of a side, unless the whole side is smaller. */
const FREE_MIDDLE = 8;
/** How far a square may stand off the frame; the round handle to turn begins above it. */
const FURTHEST_OFF = 1;
/** The outline of a selected element, which is drawn inside its box. */
const OUTLINE = 2;
/** The outline of a selected element that is hidden. */
export const HIDDEN_OUTLINE = 1;
/** The frame of a selected element cannot be smaller than its own lines. */
export const SMALLEST_FRAME = 2 * OUTLINE;
/** How far the size badge is from the inner edge of the outline, and from a square above it. */
const BADGE_GAP = 9;
const BADGE_CLEARANCE = 2;

export interface Frame {
  width: number;
  height: number;
  /** The handles are in the middle of the inner edge of the outline. */
  outline: number;
}

const frameOf = (width: number, height: number, outline: number): Frame => ({
  width: Math.max(width, SMALLEST_FRAME),
  height: Math.max(height, SMALLEST_FRAME),
  outline,
});

/** The frame whose handles are in the element, in the middle of the inner edge of its lines. */
export const outlinedFrame = (
  width: number,
  height: number,
  outline = OUTLINE
): Frame => frameOf(width, height, outline);

/** The same place for the handles of an element in a layout, which have no lines around them. */
export const placedFrame = (width: number, height: number): Frame =>
  frameOf(width, height, 0);

interface Span {
  from: number;
  to: number;
}

type Place = "start" | "middle" | "end";

export interface HandleReach {
  /** How far a square reaches inside; less than 0 when it stands off the frame. */
  square: number;
  /** How far the area to press reaches inside. */
  area: number;
  /** Half the length of the area of a handle in the middle of the side. */
  middle: number;
}

export const handleReach = (side: number, outline: number): HandleReach => {
  const half = HANDLE_SIZE / 2;
  const besideMiddle = (side - FREE_MIDDLE) / 2;
  const quarter = (side - 2 * outline) / 4;
  const furthest = outline + Math.min(AREA_REACH, quarter);
  const area = clamp(besideMiddle, 0, furthest);
  return {
    square: clamp(besideMiddle, -FURTHEST_OFF, outline + half),
    area,
    middle: clamp(side / 2 - area, half, AREA_REACH),
  };
};

const horizontalPlace = (handle: ResizeHandle): Place => {
  if (handle.includes("w")) return "start";
  return handle.includes("e") ? "end" : "middle";
};

const verticalPlace = (handle: ResizeHandle): Place => {
  if (handle.includes("n")) return "start";
  return handle.includes("s") ? "end" : "middle";
};

const squareSpan = (place: Place, side: number, outline: number): Span => {
  const { square } = handleReach(side, outline);
  if (place === "start") return { from: square - HANDLE_SIZE, to: square };
  if (place === "end") {
    return { from: side - square, to: side - square + HANDLE_SIZE };
  }
  return { from: (side - HANDLE_SIZE) / 2, to: (side + HANDLE_SIZE) / 2 };
};

const areaSpan = (place: Place, side: number, outline: number): Span => {
  const { square, area, middle } = handleReach(side, outline);
  const outside = Math.max(AREA_REACH - outline, HANDLE_SIZE - square);
  if (place === "start") return { from: -outside, to: area };
  if (place === "end") return { from: side - area, to: side + outside };
  return { from: side / 2 - middle, to: side / 2 + middle };
};

/** Where a press takes hold of a handle, from the top left corner of the frame. */
export const handleArea = (
  handle: ResizeHandle,
  { width, height, outline }: Frame
): { x: Span; y: Span } => ({
  x: areaSpan(horizontalPlace(handle), width, outline),
  y: areaSpan(verticalPlace(handle), height, outline),
});

/** Where the styles put the middle of a square before it is shifted. */
const anchorOf = (place: Place, side: number, outline: number): number => {
  if (place === "start") return outline;
  return place === "end" ? side - outline : side / 2;
};

/** The variables that the styles of a handle need: its shift, and its area around the square. */
export const handleStyle = (
  handle: ResizeHandle,
  frame: Frame
): Record<string, string> => {
  const { width, height, outline } = frame;
  const across = horizontalPlace(handle);
  const down = verticalPlace(handle);
  const x = squareSpan(across, width, outline);
  const y = squareSpan(down, height, outline);
  const area = handleArea(handle, frame);
  const middleX = (x.from + x.to) / 2;
  const middleY = (y.from + y.to) / 2;
  return {
    "--shift-x": String(middleX - anchorOf(across, width, outline)),
    "--shift-y": String(middleY - anchorOf(down, height, outline)),
    "--area-top": String(y.from - area.y.from),
    "--area-right": String(area.x.to - x.to),
    "--area-bottom": String(area.y.to - y.to),
    "--area-left": String(x.from - area.x.from),
  };
};

/** How far below the outline the size of an element stands, clear of the lower squares. */
export const sizeBadgeGap = ({ height, outline }: Frame): number => {
  const { square } = handleReach(height, outline);
  const squareBelow = HANDLE_SIZE - square + outline;
  return Math.max(BADGE_GAP, squareBelow + BADGE_CLEARANCE);
};
