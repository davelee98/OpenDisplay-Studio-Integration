import { clamp } from "./math";

/**
 * Pan and zoom of the canvas stage, after the reference designer. The canvas is drawn from
 * this and reports changes to it. The canvas sits in the middle of the stage; a display
 * point `d` (from the centre of the display) is on screen at `pan + zoom * d` from the
 * centre of the stage, so a point of the stage can be kept fixed while zooming.
 */
export interface Viewport {
  zoom: number;
  panX: number;
  panY: number;
}

/** How far the user can zoom out. Only fitting goes further, for the low canvas of a phone. */
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 5;
const FIT_SHARE = 0.95;
const FIT_MARGIN = 32;
/** A low or narrow stage has less to give away. */
const FIT_MARGIN_SHARE = 0.1;
/** Without any room there is still a view to go back from. */
const MIN_FIT_ZOOM = 0.02;
const BUTTON_ZOOM_FACTOR = 1.2;

export const DEFAULT_VIEWPORT: Viewport = { zoom: 1, panX: 0, panY: 0 };

export const withZoom = (viewport: Viewport, zoom: number): Viewport => ({
  ...viewport,
  zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM),
});

/** A point of the stage, measured from the centre of the stage. */
export interface StagePoint {
  x: number;
  y: number;
}

/**
 * Zoom by `factor` and keep the display point under `point` where it is on screen. From a fit
 * below the minimum one can zoom in, but not further out.
 */
export const zoomAt = (
  viewport: Viewport,
  factor: number,
  point: StagePoint
): Viewport => {
  const smallest = Math.min(MIN_ZOOM, viewport.zoom);
  const zoom = clamp(viewport.zoom * factor, smallest, MAX_ZOOM);
  const applied = zoom / viewport.zoom;
  return {
    zoom,
    panX: point.x - applied * (point.x - viewport.panX),
    panY: point.y - applied * (point.y - viewport.panY),
  };
};

/** The `+` and `-` buttons: one step of 1.2 times, around the centre of the stage. */
export const zoomStep = (viewport: Viewport, direction: 1 | -1): Viewport =>
  zoomAt(
    viewport,
    direction === 1 ? BUTTON_ZOOM_FACTOR : 1 / BUTTON_ZOOM_FACTOR,
    { x: 0, y: 0 }
  );

export const panBy = (
  viewport: Viewport,
  dx: number,
  dy: number
): Viewport => ({
  ...viewport,
  panX: viewport.panX + dx,
  panY: viewport.panY + dy,
});

/** The places of two fingers on the stage. */
export type FingerPair = readonly [StagePoint, StagePoint];

/** Fingers closer than this count as this far apart, or a small tremble would zoom a lot. */
const CLOSEST_FINGERS = 20;

const distanceOf = ([first, second]: FingerPair): number =>
  Math.max(CLOSEST_FINGERS, Math.hypot(second.x - first.x, second.y - first.y));

const middleOf = ([first, second]: FingerPair): StagePoint => ({
  x: (first.x + second.x) / 2,
  y: (first.y + second.y) / 2,
});

/**
 * Two fingers zoom by how far they go apart. The display point that was between them at the
 * `start` stays between them, wherever they go.
 */
export const pinchViewport = (
  start: Viewport,
  before: FingerPair,
  now: FingerPair
): Viewport => {
  const from = middleOf(before);
  const to = middleOf(now);
  const zoomed = zoomAt(start, distanceOf(now) / distanceOf(before), from);
  return panBy(zoomed, to.x - from.x, to.y - from.y);
};

interface Size {
  width: number;
  height: number;
}

/** The room for the display, and what a fitted view leaves of it to the bars. */
export interface Stage extends Size {
  /** At the lower end. */
  below?: number;
  /** At each of the two sides, at least. */
  beside?: number;
}

/** What is shown, and how far its middle is from the middle of the display. */
export interface ShownArea extends Size {
  offsetX?: number;
  offsetY?: number;
}

const fitLength = (length: number): number =>
  length - Math.min(FIT_MARGIN, FIT_MARGIN_SHARE * length);

/** Zoom so the display fills 95 % of the stage less a margin, centred above the bars. */
export const fitViewport = (stage: Stage, area: ShownArea): Viewport => {
  const { below = 0, beside = 0 } = stage;
  const { width, height, offsetX = 0, offsetY = 0 } = area;
  const share = Math.min(
    fitLength(stage.width) / width,
    fitLength(Math.max(0, stage.height - below)) / height
  );
  const between = (stage.width - 2 * beside) / width;
  const zoom = clamp(
    Math.min(FIT_SHARE * share, between),
    MIN_FIT_ZOOM,
    MAX_ZOOM
  );
  return {
    zoom,
    panX: 0 - zoom * offsetX,
    panY: 0 - zoom * offsetY - below / 2,
  };
};

const sameView = (first: Viewport, second: Viewport): boolean =>
  Math.abs(first.zoom - second.zoom) < 0.005 &&
  Math.abs(first.panX - second.panX) < 1 &&
  Math.abs(first.panY - second.panY) < 1;

export const isFitted = (
  viewport: Viewport,
  stage: Stage,
  area: ShownArea
): boolean => sameView(viewport, fitViewport(stage, area));

/** `Fit`: fit the display, or go back to 100 % when it is already fitted. */
export const toggleFit = (
  viewport: Viewport,
  stage: Stage,
  area: ShownArea
): Viewport =>
  isFitted(viewport, stage, area) ? DEFAULT_VIEWPORT : fitViewport(stage, area);

const LINE_HEIGHT = 16;
const PAGE_HEIGHT = 800;

/** Wheel deltas in pixels, whatever unit the browser reported them in. */
export const wheelPixels = (delta: number, mode: number): number => {
  if (mode === 1) return delta * LINE_HEIGHT;
  if (mode === 2) return delta * PAGE_HEIGHT;
  return delta;
};

export interface WheelInput {
  deltaX: number;
  deltaY: number;
  deltaMode?: number;
  ctrlKey: boolean;
  metaKey: boolean;
}

const WHEEL_ZOOM_RATE = 0.0032;
const WHEEL_REFERENCE = 120;
const WHEEL_BOOST_LIMIT = 1.2;

/** The factor one wheel event zooms by: exponential, faster for a harder turn. */
export const wheelZoomFactor = (deltaY: number): number =>
  Math.exp(
    -deltaY *
      WHEEL_ZOOM_RATE *
      (1 + Math.min(WHEEL_BOOST_LIMIT, Math.abs(deltaY) / WHEEL_REFERENCE))
  );

/**
 * The wheel over the stage: it pans, and with `Ctrl` or `Cmd` it zooms toward `point`.
 * With `Pan` off the wheel always zooms.
 */
export const wheelViewport = (
  viewport: Viewport,
  wheel: WheelInput,
  point: StagePoint,
  panMode = true
): Viewport => {
  const deltaY = wheelPixels(wheel.deltaY, wheel.deltaMode ?? 0);
  if (wheel.ctrlKey || wheel.metaKey || !panMode) {
    return zoomAt(viewport, wheelZoomFactor(deltaY), point);
  }
  const deltaX = wheelPixels(wheel.deltaX, wheel.deltaMode ?? 0);
  return panBy(viewport, -deltaX, -deltaY);
};
