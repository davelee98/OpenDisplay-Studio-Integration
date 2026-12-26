import { BAR_GAP, BAR_ROOM, type CanvasBars } from "./canvas-bars";

/** What a narrow Studio leaves of the canvas, in px. */
export interface CanvasRoom {
  width: number;
  /** Without the toolbars. */
  height: number;
  /** All that is below it: the sheet and the bar with the tabs. */
  below: number;
  tabBar: number;
}

export interface HintPlace {
  /** How far the hints begin from the left. */
  left: number;
  bottom: number;
  maxHeight: number;
  /** Over the sheet and not over the canvas. */
  isOverSheet: boolean;
}

const SHEET_HEADER = 40;
/** Less than this does not show a whole hint. */
const LEAST_ROOM = 60;

/**
 * Where the hints of a narrow Studio are: over the canvas and clear of its bars. While the sheet
 * leaves too little of the canvas, they are over the end of the sheet, so that they never cover
 * the toolbar or the buttons at the top. A hint that is longer than its place scrolls.
 */
export const hintPlace = (
  { height, below, tabBar }: CanvasRoom,
  { hasZoomBar, selection, below: rows }: CanvasBars,
  hasSelectionBar: boolean
): HintPlace => {
  // A low canvas has no height for both, but the bar lies beside the display there.
  const isBesideBar = hasSelectionBar && !hasZoomBar && rows === 0;
  const zoomBar = hasZoomBar ? BAR_ROOM : 0;
  const selectionBar =
    hasSelectionBar && !isBesideBar ? selection.bottom + BAR_ROOM - BAR_GAP : 0;
  const covered = BAR_GAP + Math.max(zoomBar, selectionBar);
  const maxHeight = height - covered - BAR_GAP;
  const sheet = below - tabBar;
  if (sheet <= 0 || maxHeight >= LEAST_ROOM) {
    return {
      left: BAR_GAP + (isBesideBar ? selection.maxWidth + BAR_GAP : 0),
      bottom: below + covered,
      maxHeight: Math.max(0, maxHeight),
      isOverSheet: false,
    };
  }
  return {
    left: BAR_GAP,
    bottom: tabBar + BAR_GAP,
    maxHeight: Math.max(0, sheet - SHEET_HEADER - 2 * BAR_GAP),
    isOverSheet: true,
  };
};
