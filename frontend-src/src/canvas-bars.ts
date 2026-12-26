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
}

export interface CanvasBars {
  hasZoomBar: boolean;
  selection: SelectionBarPlace;
  /** The height at the lower end of the canvas that a fitted view leaves to the bars. */
  below: number;
}

/** A bar with the gap below it. */
export const BAR_ROOM = 48;
export const BAR_GAP = 8;
/** A lower canvas, as over the panel of a phone, has no zoom bar; `ods-canvas` leaves it out. */
const LOWEST_WITH_ZOOM_BAR = 240;
/** What the longest language needs for the zoom bar. */
const ZOOM_BAR_WIDTH = 300;
/** What the longest language needs for the buttons of the selection, with a bit of its name. */
const LEAST_SELECTION_BAR = 200;
const ONE_ROW = LEAST_SELECTION_BAR + ZOOM_BAR_WIDTH + 3 * BAR_GAP;

/** The width that a display that fills the canvas leaves free at each side. */
const besideDisplay = (stage: Stage, area: ShownArea): number =>
  (stage.width - fitViewport(stage, area).zoom * area.width) / 2;

/** While a panel is open there is no bar for the selection. */
export const canvasBars = (
  { width, height }: Stage,
  area: ShownArea,
  isPanelOpen: boolean
): CanvasBars => {
  const hasZoomBar = height > LOWEST_WITH_ZOOM_BAR;
  const zoomRow = hasZoomBar ? BAR_ROOM : 0;
  const isOneRow = width >= ONE_ROW;
  const beside = besideDisplay({ width, height }, area) - 2 * BAR_GAP;
  const widest = hasZoomBar ? ZOOM_BAR_WIDTH : LEAST_SELECTION_BAR;
  const isBeside = isOneRow && beside >= widest;
  const besideZoomBar = isOneRow && hasZoomBar ? ZOOM_BAR_WIDTH + BAR_GAP : 0;
  const inItsRow = width - 2 * BAR_GAP - besideZoomBar;
  const selectionRow = isOneRow ? 0 : zoomRow;
  const rows = isPanelOpen
    ? zoomRow
    : Math.max(zoomRow, selectionRow + BAR_ROOM);
  return {
    hasZoomBar,
    selection: {
      bottom: selectionRow + BAR_GAP,
      maxWidth: isBeside ? beside : inItsRow,
      isAtLeft: isOneRow,
    },
    below: isBeside ? 0 : rows,
  };
};
