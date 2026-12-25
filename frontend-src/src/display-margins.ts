import type { Size } from "./display-shape";
import { codeFrom } from "./error-message";
import { scheduleFailure, scheduleOf } from "./display-schedules";
import { strings } from "./strings";
import type {
  Dashboard,
  ItemBounds,
  Margins,
  Rotation,
  ScheduledDisplay,
} from "./types";

/**
 * How many pixels the frame of a display hides at each edge. These are pure functions. The
 * backend stores the margins and makes the dashboards smaller; the panel shows them.
 */

/** Clockwise, so a quarter turn moves each to the place of the next one. */
const EDGES = ["top", "right", "bottom", "left"] as const;
export type Edge = (typeof EDGES)[number];

/** The margins as a dashboard sees them whose picture is turned clockwise by `rotation`. */
export const turnedMargins = (margins: Margins, rotation: number): Margins => {
  const steps = rotation / 90 + EDGES.length;
  const [top, right, bottom, left] = EDGES.map(
    (_edge, index) => margins[EDGES[(index + steps) % EDGES.length]]
  );
  return { top, right, bottom, left };
};

export const hasSameMargins = (one: Margins, other: Margins): boolean =>
  EDGES.every((edge) => one[edge] === other[edge]);

/** A typed number of pixels; anything else counts as none. */
export const pixelsFrom = (text: string): number => {
  const value = Math.trunc(Number(text));
  return Number.isFinite(value) && value > 0 ? value : 0;
};

/** What is wrong with margins that leave too little of a display. */
export const roomProblem = (
  margins: Margins,
  { width, height }: Size,
  hiddenShare: number
): string => {
  const { tooWide, tooHigh } = strings.displays.margins;
  const mostAcross = Math.floor(width * hiddenShare);
  if (margins.left + margins.right > mostAcross) return tooWide(mostAcross);
  const mostDown = Math.floor(height * hiddenShare);
  if (margins.top + margins.bottom > mostDown) return tooHigh(mostDown);
  return "";
};

/**
 * How a display hangs: its usual dashboard is upright on it. Without one the dashboards that
 * were made for it tell, if they agree.
 */
export const hangingRotation = (
  display: ScheduledDisplay,
  dashboards: Dashboard[]
): Rotation => {
  const { dashboardId } = scheduleOf(display);
  const usual = dashboards.find(({ id }) => id === dashboardId);
  if (usual) return usual.display.rotation;
  const rotations = new Set(
    dashboards
      .filter((dashboard) => dashboard.display.deviceId === display.deviceId)
      .map((dashboard) => dashboard.display.rotation)
  );
  const [only = 0] = rotations;
  return rotations.size === 1 ? only : 0;
};

/** Where a dashboard is drawn between margins, as the backend places it. */
export const fittedBox = (
  { width, height }: Size,
  margins: Margins
): ItemBounds => {
  const across = Math.max(0, width - margins.left - margins.right);
  const down = Math.max(0, height - margins.top - margins.bottom);
  const scale = Math.min(across / width, down / height);
  const fitted = { width: width * scale, height: height * scale };
  return {
    x: margins.left + (across - fitted.width) / 2,
    y: margins.top + (down - fitted.height) / 2,
    ...fitted,
  };
};

/** Why margins were not stored. */
export const marginsFailure = (error: unknown): string => {
  const { refused, unreachable } = strings.displays.margins;
  const code = codeFrom(error);
  if (code === "invalid_margins") return refused;
  if (code === "display_unavailable") return unreachable;
  return scheduleFailure(error);
};
