/** What a narrow Studio leaves of the canvas, in px. */
export interface CanvasRoom {
  /** Without the toolbars. */
  height: number;
  /** All that is below it: the sheet and the bar with the tabs. */
  below: number;
  tabBar: number;
}

export interface HintPlace {
  bottom: number;
  maxHeight: number;
  /** Over the sheet and not over the canvas. */
  isOverSheet: boolean;
}

/** The bar of the selection with the gap below it, as `ods-panel-sheet` places it. */
export const SELECTION_BAR_ROOM = 48;

const ZOOM_BAR_ROOM = 48;
/** A lower canvas has no zoom bar; `ods-canvas` leaves it out. */
const LOWEST_WITH_ZOOM_BAR = 180;
const SHEET_HEADER = 40;
const GAP = 8;
/** Less than this does not show a whole hint. */
const LEAST_ROOM = 60;

/**
 * Where the hints of a narrow Studio are: over the canvas and its bars. While the sheet leaves
 * too little of the canvas, they are over the end of the sheet, so that they never cover the
 * toolbar or the buttons at the top. A hint that is longer than its place scrolls.
 */
export const hintPlace = (
  { height, below, tabBar }: CanvasRoom,
  hasSelectionBar: boolean
): HintPlace => {
  const zoomBar = height > LOWEST_WITH_ZOOM_BAR ? ZOOM_BAR_ROOM : 0;
  const selectionBar = hasSelectionBar ? SELECTION_BAR_ROOM : 0;
  const covered = GAP + zoomBar + selectionBar;
  const maxHeight = height - covered - GAP;
  const sheet = below - tabBar;
  if (sheet <= 0 || maxHeight >= LEAST_ROOM) {
    return { bottom: below + covered, maxHeight, isOverSheet: false };
  }
  return {
    bottom: tabBar + GAP,
    maxHeight: sheet - SHEET_HEADER - 2 * GAP,
    isOverSheet: true,
  };
};
