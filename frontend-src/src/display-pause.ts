import {
  returningDashboard,
  scheduleFailure,
  unitText,
  type Choice,
  type TimeUnit,
} from "./display-schedules";
import { codeFrom } from "./error-message";
import { momentText, type Clock } from "./moment-text";
import { strings } from "./strings";
import type { PauseChange, ScheduledDisplay } from "./types";

/**
 * The pause of a display in words. These are pure functions. The backend decides when a pause
 * is over, because the clock of the browser may be wrong.
 */

const HOUR = 60;
const DAY = 24 * HOUR;
const LENGTHS: Array<{ count: number; unit: TimeUnit; minutes: number }> = [
  { count: 1, unit: "hour", minutes: HOUR },
  { count: 4, unit: "hour", minutes: 4 * HOUR },
  { count: 1, unit: "day", minutes: DAY },
  { count: 1, unit: "week", minutes: 7 * DAY },
];

/** How long a pause can last, in minutes. `null` stands for one without an end. */
export const pauseChoices = (
  language: string
): Array<Choice<number | null>> => [
  ...LENGTHS.map(({ count, unit, minutes }) => ({
    value: minutes,
    label: unitText(count, unit, language),
  })),
  { value: null, label: strings.displays.pause.withoutEnd },
];

/** That the display is paused, and until when. Empty if it is not. */
export const pausedText = (
  { pause }: ScheduledDisplay,
  clock: Clock
): string => {
  if (!pause) return "";
  const { until, untilResumed } = strings.displays.pause;
  const end = momentText(pause.until ?? undefined, clock);
  return end ? until(end) : untilResumed;
};

/** Whether the pause of a display is now as this change makes it. */
export const isChangedAs = (
  { pause }: ScheduledDisplay,
  change: PauseChange
): boolean => {
  if (change.type === "resume") return pause === null;
  if (pause === null) return false;
  if (change.minutes === null) return pause.until === null;
  // The one before can have an end as well. It is not known when the new one ends.
  return pause.until !== null && pause.until !== change.replaces?.until;
};

/** Why a pause was not stored or not ended, or that nobody knows. */
export const pauseFailure = (error: unknown): string =>
  codeFrom(error) === "invalid_pause"
    ? strings.displays.pause.refused
    : scheduleFailure(error);

/**
 * What comes after a picture that a person sent, if Studio knows. In a pause it stays, but
 * only if it is there.
 */
export const afterSendText = (
  display: ScheduledDisplay,
  sentId: string,
  isThere: boolean
): string | undefined => {
  if (display.pause) {
    const { afterSend } = strings.displays.pause;
    return isThere ? afterSend(display.name) : undefined;
  }
  const name = returningDashboard(display, sentId);
  return name && strings.displays.offer.returns(display.name, name);
};
