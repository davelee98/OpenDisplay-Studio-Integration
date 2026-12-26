import {
  BAR_GAP,
  BAR_ROOM,
  hasZoomBar,
  type SelectionBarPlace,
} from "./canvas-bars";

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
 * the toolbar or the buttons at the top. A hint that is longer than its place scrolls. Only a
 * canvas that is too low without a sheet lets one reach over its lower toolbar.
 */
export const hintPlace = (
  room: CanvasRoom,
  selectionBar?: SelectionBarPlace
): HintPlace => {
  const { height, below, tabBar } = room;
  // A low canvas has no height for both, but the bar lies beside the display there.
  const barBeside =
    selectionBar?.isBeside && !hasZoomBar(room) ? selectionBar : undefined;
  const barBelow = barBeside ? undefined : selectionBar;
  const covered =
    BAR_GAP +
    Math.max(
      hasZoomBar(room) ? BAR_ROOM : 0,
      barBelow ? barBelow.bottom + BAR_ROOM - BAR_GAP : 0
    );
  const maxHeight = height - covered - BAR_GAP;
  const sheet = below - tabBar;
  if (sheet <= 0 || maxHeight >= LEAST_ROOM) {
    return {
      left: BAR_GAP + (barBeside ? barBeside.maxWidth + BAR_GAP : 0),
      bottom: below + covered,
      maxHeight: Math.max(LEAST_ROOM, maxHeight),
      isOverSheet: false,
    };
  }
  return {
    left: BAR_GAP,
    bottom: tabBar + BAR_GAP,
    maxHeight: Math.max(LEAST_ROOM, sheet - SHEET_HEADER - 2 * BAR_GAP),
    isOverSheet: true,
  };
};
