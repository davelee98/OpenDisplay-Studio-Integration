import { canvasSize, hasSameCanvas } from "./dashboards";
import { codeFrom, isUnanswered, messageFrom } from "./error-message";
import { momentText, type Clock } from "./moment-text";
import { strings } from "./strings";
import type {
  BrokenDashboard,
  Dashboard,
  DisplaySchedule,
  ScheduledDisplay,
  ScheduleErrorCode,
  WaitingReason,
} from "./types";

/**
 * What a display shows by itself, and how to say it. These are pure functions. The backend
 * decides when a display is updated; the panel only shows and changes the settings.
 */

/** How a display is as long as the user decided nothing for it. */
const NO_SCHEDULE: DisplaySchedule = {
  dashboardId: null,
  automatic: false,
  minimumMinutes: null,
  longestMinutes: null,
  quietHours: null,
};

const HOUR = 60;
const DAY = 24 * HOUR;
/** What is offered, in minutes. The backend takes anything between the first and the last. */
const SHORTEST_CHOICES = [1, 2, 5, 10, 15, 20, 30, 45].concat(
  [1, 2, 3, 4, 6, 8, 12, 24].map((hours) => hours * HOUR)
);
const LONGEST_CHOICES = [5, 10, 15, 20, 30, 45].concat(
  [1, 2, 3, 4, 6, 8, 12].map((hours) => hours * HOUR),
  [1, 2, 3, 4, 5, 6, 7].map((days) => days * DAY)
);
/** More updates than this are many for a battery. */
const BATTERY_MINUTES = 15;

export const scheduleOf = ({ schedule }: ScheduledDisplay): DisplaySchedule =>
  schedule ?? NO_SCHEDULE;

/** The intervals that apply, whether the user chose them or not. */
export const intervalsOf = (
  display: ScheduledDisplay
): { shortest: number; longest: number } => {
  const { minimumMinutes, longestMinutes } = scheduleOf(display);
  const shortest = minimumMinutes ?? display.defaults.minimumMinutes;
  const longest = longestMinutes ?? display.defaults.longestMinutes;
  return { shortest, longest: Math.max(shortest, longest) };
};

/** Whether a battery may have to give more pictures than it should. */
export const isHardOnBattery = (display: ScheduledDisplay): boolean =>
  display.power !== "external" &&
  intervalsOf(display).shortest < BATTERY_MINUTES;

/**
 * What to store for a change of the user, so that the settings fit together:
 * the first dashboard turns the updates on, and the longest interval is never the shorter
 * one. A schedule that cannot be used is replaced as a whole by what the panel shows.
 */
export const changesToStore = (
  display: ScheduledDisplay,
  change: Partial<DisplaySchedule>
): Partial<DisplaySchedule> => {
  const before = scheduleOf(display);
  const changes = { ...(display.error && NO_SCHEDULE), ...change };
  if (change.dashboardId && before.dashboardId === null) {
    changes.automatic = true;
  }
  const { minimumMinutes } = change;
  if (minimumMinutes !== undefined && before.longestMinutes !== null) {
    const shortest = minimumMinutes ?? display.defaults.minimumMinutes;
    if (before.longestMinutes < shortest) changes.longestMinutes = shortest;
  }
  return changes;
};

const UNITS = [
  { unit: "day", minutes: DAY },
  { unit: "hour", minutes: HOUR },
];

/** A number of minutes in the largest unit that it fills, such as "2 hours". */
export const durationText = (minutes: number, language: string): string => {
  const larger = UNITS.find((one) => minutes % one.minutes === 0);
  return new Intl.NumberFormat(language, {
    style: "unit",
    unit: larger?.unit ?? "minute",
    unitDisplay: "long",
  }).format(minutes / (larger?.minutes ?? 1));
};

export interface Choice<Value> {
  value: Value;
  label: string;
}

/** The default comes first; `null` stands for it. A value that is set is always there. */
const intervalChoices = (
  offered: number[],
  chosen: number | null,
  byDefault: number,
  language: string
): Array<Choice<number | null>> => {
  const values = new Set(offered);
  if (chosen !== null) values.add(chosen);
  const sorted = [...values].toSorted((one, other) => one - other);
  const label = strings.displays.byDefault(durationText(byDefault, language));
  return [
    { value: null, label },
    ...sorted.map((value) => ({ value, label: durationText(value, language) })),
  ];
};

export const shortestChoices = (
  display: ScheduledDisplay,
  language: string
): Array<Choice<number | null>> =>
  intervalChoices(
    SHORTEST_CHOICES,
    scheduleOf(display).minimumMinutes,
    display.defaults.minimumMinutes,
    language
  );

/** Only those that are not below the shortest interval. */
export const longestChoices = (
  display: ScheduledDisplay,
  language: string
): Array<Choice<number | null>> => {
  const { shortest } = intervalsOf(display);
  return intervalChoices(
    LONGEST_CHOICES.filter((minutes) => minutes >= shortest),
    scheduleOf(display).longestMinutes,
    Math.max(shortest, display.defaults.longestMinutes),
    language
  );
};

/** All dashboards that are stored, also those that no longer validate. */
export interface StoredDashboards {
  dashboards: Dashboard[];
  broken: Array<Pick<BrokenDashboard, "id" | "name">>;
}

/** The name of a dashboard, if it still exists. */
export const nameOf = (
  { dashboards, broken }: StoredDashboards,
  dashboardId: string | null
): string | undefined =>
  [...dashboards, ...broken].find(({ id }) => id === dashboardId)?.name;

/** As the backend decides: the display a dashboard is made for always fits. */
const fits = (
  { display }: Dashboard,
  { deviceId, width, height }: ScheduledDisplay
): boolean => {
  if (display.deviceId === deviceId) return true;
  if (width === null || height === null) return false;
  return hasSameCanvas(
    canvasSize({ width, height }, display.rotation),
    display
  );
};

/** The one that is chosen, with what is wrong with it. */
const chosenLabel = (
  display: ScheduledDisplay,
  stored: StoredDashboards,
  chosen: string
): string => {
  const text = strings.displays;
  const name = nameOf(stored, chosen);
  if (name === undefined) return text.deleted;
  const dashboard = stored.dashboards.find(({ id }) => id === chosen);
  if (!dashboard) return text.broken(name);
  if (dashboard.status !== "ready") return text.draft(name);
  const isKnownMisfit = display.width !== null && !fits(dashboard, display);
  return isKnownMisfit ? text.otherSize(name) : name;
};

/** The dashboards that the display can show, and the one it has. */
export const dashboardChoices = (
  display: ScheduledDisplay,
  stored: StoredDashboards
): Array<Choice<string>> => {
  const { dashboardId } = scheduleOf(display);
  const choices = stored.dashboards
    .filter(
      (dashboard) =>
        dashboard.id !== dashboardId &&
        dashboard.status === "ready" &&
        fits(dashboard, display)
    )
    .map(({ id, name }) => ({ value: id, label: name }));
  if (dashboardId === null) return choices;
  const label = chosenLabel(display, stored, dashboardId);
  return [{ value: dashboardId, label }, ...choices];
};

/** Reasons that end when somebody does something, or at a time that nobody knows. */
const WITHOUT_TIME = new Set<WaitingReason>(["uploading", "queued_picture"]);

const reasonText = (reason: WaitingReason, shortest: string): string => {
  const texts = strings.displays.waiting;
  if (reason === "minimum_interval") return texts.minimum_interval(shortest);
  // A newer backend may know another reason.
  return Object.hasOwn(texts, reason) ? texts[reason] : texts.unknown;
};

/** When the display is updated next, or what it waits for and why. */
export const nextUpdateText = (
  display: ScheduledDisplay,
  stored: StoredDashboards,
  clock: Clock
): string | undefined => {
  const { pending } = display;
  const { dashboardId, automatic } = scheduleOf(display);
  const { shortest, longest } = intervalsOf(display);
  if (!pending) {
    return automatic
      ? strings.displays.whenNeeded(durationText(longest, clock.language))
      : undefined;
  }
  const { waiting } = strings.displays;
  const time = WITHOUT_TIME.has(pending.reason)
    ? ""
    : momentText(pending.sendAt, clock);
  // An automation can ask for another dashboard than the usual one.
  const other =
    pending.dashboardId === dashboardId
      ? undefined
      : nameOf(stored, pending.dashboardId);
  return [
    ...(time ? [waiting.at(time)] : []),
    ...(other ? [waiting.other(other)] : []),
    reasonText(pending.reason, durationText(shortest, clock.language)),
  ].join(" ");
};

/** The dashboard that comes back by itself after another one was sent. */
export const returningDashboard = (
  display: ScheduledDisplay,
  sentId: string,
  dashboards: Dashboard[]
): string | undefined => {
  const { automatic, dashboardId } = scheduleOf(display);
  if (!automatic || dashboardId === sentId) return undefined;
  return dashboards.find(
    ({ id, status }) => id === dashboardId && status === "ready"
  )?.name;
};

export const isKeptWith = (
  display: ScheduledDisplay,
  dashboardId: string
): boolean => {
  const schedule = scheduleOf(display);
  return schedule.automatic && schedule.dashboardId === dashboardId;
};

const isKnownCode = (code: string): code is ScheduleErrorCode =>
  Object.hasOwn(strings.displays.failures, code);

/** Why a change was not stored, or that nobody knows. */
export const scheduleFailure = (error: unknown): string => {
  const { failures, noAnswer, changeFailed } = strings.displays;
  if (isUnanswered(error)) return noAnswer;
  const code = codeFrom(error) ?? "";
  return isKnownCode(code) ? failures[code] : messageFrom(error, changeFailed);
};
