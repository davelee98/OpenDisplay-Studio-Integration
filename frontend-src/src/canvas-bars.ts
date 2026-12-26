import { fitViewport, type ShownArea, type Stage } from "./viewport";

/**
 * Where the zoom bar and the bar of the selection lie over a narrow canvas, and what a fitted
 * view leaves free for them. Nothing here asks whether something is selected, so that selecting
 * moves neither a bar nor the view.
 */

export interface SelectionBarPlace {
  bottom: number;
  maxWidth: number;
  /** At the left, and not in the middle. */
  isAtLeft: boolean;
  /** Beside the fitted display, and not below it. */
  isBeside: boolean;
}

/** A bar with the gap below it. */
export const BAR_ROOM = 48;
export const BAR_GAP = 8;
/** The canvas over the panel of a phone is lower. The display needs its room more there. */
const LOWEST_WITH_ZOOM_BAR = 240;
/** What the longest language needs for the zoom bar. */
const ZOOM_BAR_WIDTH = 300;
/** What the longest language needs for the buttons of the selection, with a bit of its name. */
const LEAST_SELECTION_BAR = 200;
const ONE_ROW = LEAST_SELECTION_BAR + ZOOM_BAR_WIDTH + 3 * BAR_GAP;

export const hasZoomBar = ({ height }: Stage): boolean =>
  height > LOWEST_WITH_ZOOM_BAR;

const hasOneRow = (stage: Stage): boolean =>
  !hasZoomBar(stage) || stage.width >= ONE_ROW;

/** How far the bar of the selection is from the end of the canvas, without its gap. */
const selectionRow = (stage: Stage): number =>
  hasOneRow(stage) ? 0 : BAR_ROOM;

/** The stage with a row for each bar below the display. */
const withRoomBelow = (
  { width, height }: Stage,
  hasSelectionBar: boolean
): Stage => {
  const stage = { width, height };
  const zoomBar = hasZoomBar(stage) ? BAR_ROOM : 0;
  const selectionBar = hasSelectionBar ? selectionRow(stage) + BAR_ROOM : 0;
  return { ...stage, below: Math.max(zoomBar, selectionBar) };
};

/** The stage with room for the wider bar at both sides, because the display is in the middle. */
const withRoomBeside = ({ width, height }: Stage): Stage => {
  const stage = { width, height };
  const widest = hasZoomBar(stage) ? ZOOM_BAR_WIDTH : LEAST_SELECTION_BAR;
  return { ...stage, beside: widest + 2 * BAR_GAP };
};

/**
 * The stage with the room that a fitted view leaves to the bars: below the display or beside
 * it, where the display gets larger. Some canvases never have a bar for the selection.
 */
export const roomForFit = (
  stage: Stage,
  area: ShownArea,
  canHaveSelectionBar: boolean
): Stage => {
  const below = withRoomBelow(stage, canHaveSelectionBar);
  if (!below.below || !hasOneRow(stage)) return below;
  const beside = withRoomBeside(stage);
  const isLarger =
    fitViewport(beside, area).zoom >= fitViewport(below, area).zoom;
  return isLarger ? beside : below;
};

/** The bar of the selection ends before the fitted display, or has a row of its own below it. */
export const selectionBarPlace = (
  stage: Stage,
  area: ShownArea
): SelectionBarPlace => {
  const { width } = stage;
  const room = roomForFit(stage, area, true);
  const place = {
    bottom: selectionRow(stage) + BAR_GAP,
    isAtLeft: hasOneRow(stage),
  };
  if (room.beside) {
    const shown = fitViewport(room, area).zoom * area.width;
    const maxWidth = (width - shown) / 2 - 2 * BAR_GAP;
    return { ...place, maxWidth, isBeside: true };
  }
  const isBesideZoomBar = hasZoomBar(stage) && place.isAtLeft;
  const zoomBar = isBesideZoomBar ? ZOOM_BAR_WIDTH + BAR_GAP : 0;
  const maxWidth = width - 2 * BAR_GAP - zoomBar;
  return { ...place, maxWidth, isBeside: false };
};
