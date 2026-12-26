import { hasSizeOf } from "./display-choice";
import { codeFrom, isUnanswered, messageFrom } from "./error-message";
import { momentText, type Clock } from "./moment-text";
import { strings } from "./strings";
import type {
  Dashboard,
  DisplaySchedule,
  MinuteRange,
  ScheduledDisplay,
  ScheduleErrorCode,
  UsualDashboard,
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
/** What is offered, in minutes, as far as the backend takes it. */
const SHORTEST_CHOICES = [1, 2, 5, 10, 15, 20, 30, 45].concat(
  [1, 2, 3, 4, 6, 8, 12, 24].map((hours) => hours * HOUR)
);
const LONGEST_CHOICES = [5, 10, 15, 20, 30, 45].concat(
  [1, 2, 3, 4, 6, 8, 12].map((hours) => hours * HOUR),
  [1, 2, 3, 4, 5, 6, 7].map((days) => days * DAY)
);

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
  intervalsOf(display).shortest < display.limits.batteryMinutes;

/**
 * What to store for a change of the user, so that the settings fit together:
 * the first dashboard turns the updates on, but not one that takes the place of a list, and
 * the longest interval is never the shorter one. The backend starts from the defaults if it
 * cannot use what is stored.
 */
export const changesToStore = (
  display: ScheduledDisplay,
  change: Partial<DisplaySchedule>
): Partial<DisplaySchedule> => {
  const before = scheduleOf(display);
  const changes = { ...change };
  const hadNone = before.dashboardId === null && !before.list?.length;
  if (change.dashboardId && hadNone) {
    changes.automatic = true;
  }
  const { minimumMinutes } = change;
  if (minimumMinutes !== undefined && before.longestMinutes !== null) {
    const shortest = minimumMinutes ?? display.defaults.minimumMinutes;
    if (before.longestMinutes < shortest) changes.longestMinutes = shortest;
  }
  return changes;
};

export type TimeUnit = "minute" | "hour" | "day" | "week";

const UNITS: Array<{ unit: TimeUnit; minutes: number }> = [
  { unit: "day", minutes: DAY },
  { unit: "hour", minutes: HOUR },
];

export const unitText = (
  count: number,
  unit: TimeUnit,
  language: string
): string =>
  new Intl.NumberFormat(language, {
    style: "unit",
    unit,
    unitDisplay: "long",
  }).format(count);

/** A number of minutes in the largest unit that it fills, such as "2 hours". */
export const durationText = (minutes: number, language: string): string => {
  const larger = UNITS.find((one) => minutes % one.minutes === 0);
  const { unit, minutes: size } = larger ?? { unit: "minute", minutes: 1 };
  return unitText(minutes / size, unit, language);
};

export interface Choice<Value> {
  value: Value;
  label: string;
}

/** The default comes first; `null` stands for it. A value that is set is always there. */
const intervalChoices = (
  offered: number[],
  [first, last]: MinuteRange,
  chosen: number | null,
  byDefault: number,
  language: string
): Array<Choice<number | null>> => {
  const values = new Set(
    offered.filter((minutes) => minutes >= first && minutes <= last)
  );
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
    display.limits.minimumMinutes,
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
  const [first, last] = display.limits.longestMinutes;
  return intervalChoices(
    LONGEST_CHOICES,
    [Math.max(first, shortest), last],
    scheduleOf(display).longestMinutes,
    Math.max(shortest, display.defaults.longestMinutes),
    language
  );
};

export const labelOf = (name: string | null): string =>
  name || strings.gallery.broken.unnamed;

/** The usual dashboard of a display. One that was just chosen here is known from the list. */
const usualOf = (
  display: ScheduledDisplay,
  dashboards: Dashboard[]
): UsualDashboard | null => {
  const { dashboardId } = scheduleOf(display);
  if (dashboardId === null) return null;
  if (display.dashboard?.id === dashboardId) return display.dashboard;
  const chosen = dashboards.find(({ id }) => id === dashboardId);
  return {
    id: dashboardId,
    name: chosen?.name ?? null,
    state: chosen ? "ready" : "deleted",
  };
};

/** The usual dashboard that another one would take the place of. */
export const replacedDashboard = (
  { dashboard }: ScheduledDisplay,
  newId: string
): string | undefined =>
  dashboard && dashboard.id !== newId && dashboard.state !== "deleted"
    ? labelOf(dashboard.name)
    : undefined;

/** As the backend decides: the display a dashboard is made for always fits. */
const fits = (
  { display }: Dashboard,
  { deviceId, width, height }: ScheduledDisplay
): boolean => {
  if (display.deviceId === deviceId) return true;
  if (width === null || height === null) return false;
  return hasSizeOf(display, { width, height });
};

export const canShow = (
  display: ScheduledDisplay,
  dashboard: Dashboard
): boolean => dashboard.status === "ready" && fits(dashboard, display);

/** The one that is chosen, with what is wrong with it. */
export const chosenLabel = ({ name, state }: UsualDashboard): string => {
  const { deleted, draft, broken, otherSize } = strings.displays;
  const known = labelOf(name);
  const labels: Record<UsualDashboard["state"], string> = {
    ready: known,
    draft: draft(known),
    broken: broken(known),
    other_size: otherSize(known),
    deleted,
  };
  return labels[state];
};

/** The usual dashboard in a few words, or that there is none. */
export const usualLabel = (
  display: ScheduledDisplay,
  dashboards: Dashboard[]
): string => {
  const usual = usualOf(display, dashboards);
  return usual ? chosenLabel(usual) : strings.displays.noUsual;
};

/** The dashboards that the display can show, and the one it has. */
export const dashboardChoices = (
  display: ScheduledDisplay,
  dashboards: Dashboard[]
): Array<Choice<string>> => {
  const usual = usualOf(display, dashboards);
  const choices = dashboards
    .filter(
      (dashboard) => dashboard.id !== usual?.id && canShow(display, dashboard)
    )
    .map(({ id, name }) => ({ value: id, label: name }));
  if (!usual) return choices;
  return [{ value: usual.id, label: chosenLabel(usual) }, ...choices];
};

/** Why there is no dashboard to choose, or not every one that there is. */
export const choicesHelp = (
  display: ScheduledDisplay,
  dashboards: Dashboard[]
): string => {
  if (display.width === null) return strings.displays.sizeUnknown;
  const isAnyThere = dashboards.some((one) => canShow(display, one));
  return isAnyThere ? "" : strings.displays.noneFits;
};

/** Reasons that end at a time that nobody knows, or that is told elsewhere. */
const WITHOUT_TIME = new Set<WaitingReason>([
  "uploading",
  "queued_picture",
  "paused",
]);

/** Reasons that only the user can end. They are still there after a pause. */
const NEEDS_USER = new Set<WaitingReason>([
  "display_size",
  "dashboard_missing",
  "dashboard_draft",
  "dashboard_broken",
]);

const reasonText = (reason: WaitingReason, shortest: string): string => {
  const texts = strings.displays.waiting;
  if (reason === "minimum_interval") return texts.minimum_interval(shortest);
  // A newer backend may know another reason.
  return Object.hasOwn(texts, reason) ? texts[reason] : texts.unknown;
};

/** Nothing goes out by itself before the end of a pause, whatever else it waits for. */
const nextAfterPause = (display: ScheduledDisplay): string | undefined => {
  const { pending } = display;
  if (!pending && !scheduleOf(display).automatic) return undefined;
  const { paused } = strings.displays.waiting;
  return pending && NEEDS_USER.has(pending.reason)
    ? `${paused} ${reasonText(pending.reason, "")}`
    : paused;
};

/** When the display is updated next, or what it waits for and why. */
export const nextUpdateText = (
  display: ScheduledDisplay,
  dashboards: Dashboard[],
  clock: Clock
): string | undefined => {
  if (display.pause) return nextAfterPause(display);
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
      : dashboards.find(({ id }) => id === pending.dashboardId)?.name;
  return [
    ...(time ? [waiting.at(time)] : []),
    ...(other ? [waiting.other(other)] : []),
    reasonText(pending.reason, durationText(shortest, clock.language)),
  ].join(" ");
};

/**
 * The usual dashboard, if the next update brings it back after another one was sent. Not once
 * it is back, and not while a rule shows another one.
 */
export const returningDashboard = (
  display: ScheduledDisplay,
  sentId: string
): string | undefined => {
  const { dashboard, lastDashboardId, running } = display;
  // The next update brings the dashboard of a rule while that runs.
  if (running && running.dashboardId !== dashboard?.id) return undefined;
  const isBack = dashboard?.id === lastDashboardId;
  if (dashboard?.state !== "ready" || isBack) return undefined;
  return scheduleOf(display).automatic
    ? replacedDashboard(display, sentId)
    : undefined;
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
