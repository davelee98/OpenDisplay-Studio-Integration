import { durationText, labelOf, scheduleFailure } from "./display-schedules";
import { codeFrom } from "./error-message";
import { momentText, timeOfDayText, type Clock } from "./moment-text";
import { sortedJson } from "./sorted-json";
import { strings } from "./strings";
import type {
  Dashboard,
  DisplayRule,
  RuleChange,
  ScheduledDisplay,
  StoredRule,
} from "./types";

/**
 * The rules of a display in words, and what of a rule is stored. These are pure functions. The
 * backend decides when a rule starts and ends; the clock of the browser may be wrong.
 */

type UsableRule = Extract<StoredRule, DisplayRule>;

/** Of a damaged rule only its name is known, if that. */
export const isUsable = (rule: StoredRule): rule is UsableRule =>
  "triggers" in rule;

export const ruleName = ({ name }: StoredRule): string =>
  name || strings.displays.rules.unnamed;

/** The part of a rule that the backend takes. It refuses what it only tells. */
export const storableRule = ({
  id,
  name,
  enabled,
  triggers,
  show,
  forMinutes,
  until,
  urgent,
}: DisplayRule): DisplayRule => ({
  id,
  name,
  enabled,
  triggers,
  show,
  forMinutes,
  until,
  urgent,
});

export const isSameRule = (one: DisplayRule, other: DisplayRule): boolean =>
  sortedJson(storableRule(one)) === sortedJson(storableRule(other));

/** The name of a dashboard, if the panel knows it. The list can be older than a rule. */
export const nameOf = (
  dashboardId: string,
  { dashboard }: ScheduledDisplay,
  dashboards: Dashboard[]
): string | undefined => {
  const known = dashboards.find(({ id }) => id === dashboardId);
  if (known) return labelOf(known.name);
  return dashboard?.id === dashboardId ? labelOf(dashboard.name) : undefined;
};

/** A dashboard or a step in a list. It is neither if only a newer Studio knows it. */
export const targetOf = ({
  show,
}: {
  show: unknown;
}): { move?: unknown; dashboardId?: string | null } =>
  typeof show === "object" && show !== null ? show : {};

/** What a rule shows, and for how long. */
export const ruleSentence = (
  rule: UsableRule,
  display: ScheduledDisplay,
  dashboards: Dashboard[],
  clock: Clock
): string => {
  const text = strings.displays.rules;
  const { move, dashboardId } = targetOf(rule);
  if (move === "next" || move === "previous") return text.moves[move];
  if (dashboardId === undefined) return text.otherShow;
  const { forMinutes, until } = rule;
  const duration =
    forMinutes === null ? "" : durationText(forMinutes, clock.language);
  const end = until === null ? "" : timeOfDayText(until, clock);
  if (dashboardId === null) {
    if (duration) return text.usualFor(duration);
    return end ? text.usualUntil(end) : text.usual;
  }
  const isDeleted = rule.problem === "dashboard_unknown";
  const name = isDeleted
    ? text.deletedDashboard
    : (nameOf(dashboardId, display, dashboards) ?? text.someDashboard);
  if (duration) return text.showsFor(name, duration);
  return end ? text.showsUntil(name, end) : text.shows(name);
};

const isOver = (moment: string | undefined, { now }: Clock): boolean =>
  Date.parse(moment ?? "") <= now.getTime();

type PlainProblem = keyof typeof strings.displays.rules.problems;

const isPlainProblem = (problem: string): problem is PlainProblem =>
  Object.hasOwn(strings.displays.rules.problems, problem);

/** Why a rule does not work and what to do about it, or nothing. */
export const problemText = (rule: StoredRule, clock: Clock): string => {
  const { problem } = rule;
  const text = strings.displays.rules;
  if (!problem) return "";
  if (problem === "invalid_rule") return text.damaged;
  if (problem === "invalid_trigger") {
    return text.triggerRefused(rule.problemText);
  }
  if (problem === "too_often") {
    if (isOver(rule.ignoredUntil, clock)) return "";
    return text.tooOften(momentText(rule.ignoredUntil, clock));
  }
  // A newer backend may know another problem.
  return isPlainProblem(problem) ? text.problems[problem] : text.unknownProblem;
};

/** Whether a rule runs as far as the page knows. Its end can come before the news of it. */
export const isRunning = (
  { running }: ScheduledDisplay,
  ruleId: string,
  clock: Clock
): boolean => running?.ruleId === ruleId && !isOver(running.endsAt, clock);

/** What a display shows because of a rule, and until when. Empty if none runs. */
export const runningText = (
  display: ScheduledDisplay,
  dashboards: Dashboard[],
  clock: Clock
): string => {
  const { running } = display;
  if (!running) return "";
  const text = strings.displays.rules;
  const name =
    nameOf(running.dashboardId, display, dashboards) ?? text.runningDashboard;
  const end = isOver(running.endsAt, clock)
    ? ""
    : momentText(running.endsAt, clock);
  return end ? text.runningUntil(name, end) : name;
};

const isUsualHidden = ({ running, dashboard }: ScheduledDisplay): boolean =>
  running !== null && running.dashboardId !== dashboard?.id;

/** Whether the display gets another picture if the rule ends now. */
export const canShowUsual = (display: ScheduledDisplay): boolean =>
  isUsualHidden(display) && display.dashboard?.state === "ready";

/** What to do first if there is no usual dashboard to go back to, or nothing. */
export const usualHelp = (display: ScheduledDisplay): string => {
  if (!isUsualHidden(display) || canShowUsual(display)) return "";
  const { chooseUsual, usualNotShown } = strings.displays.rules;
  return display.dashboard ? usualNotShown : chooseUsual;
};

/** Whether a time shown here is another one on the clock of the reader. */
export const hasOtherTimes = (
  { running, rules }: ScheduledDisplay,
  clock: Clock,
  reader: Clock
): boolean => {
  const now = clock.now.toISOString();
  const shown = [
    running?.endsAt,
    ...rules.filter(isUsable).map(({ ignoredUntil }) => ignoredUntil),
  ].filter((moment) => !isOver(moment, clock));
  // That is a time of any day, so the difference of today counts.
  const hasUntil = rules.some((rule) => isUsable(rule) && rule.until !== null);
  return [...shown, ...(hasUntil ? [now] : [])].some(
    (moment) => momentText(moment, clock) !== momentText(moment, reader)
  );
};

/** In how many milliseconds the first of the times shown here is over, if there is one. */
export const nextMoment = (
  { running, rules }: ScheduledDisplay,
  now: Date
): number | undefined => {
  const ignored = rules.map((rule) =>
    isUsable(rule) ? rule.ignoredUntil : undefined
  );
  const left = [running?.endsAt, ...ignored]
    .map((moment) => Date.parse(moment ?? "") - now.getTime())
    .filter((time) => time > 0);
  return left.length > 0 ? Math.min(...left) : undefined;
};

/** Whether a display is now as this change makes it. */
export const isChangedAs = (
  { rules, running }: ScheduledDisplay,
  change: RuleChange
): boolean => {
  if (change.type === "end") return running === null;
  if (change.type === "delete") {
    return !rules.some(({ id }) => id === change.id);
  }
  return rules.some((rule) => isUsable(rule) && isSameRule(rule, change.rule));
};

/** Why a change of a rule was not stored, or that nobody knows. */
export const ruleFailure = (error: unknown): string => {
  const failures: Record<string, string> = strings.displays.rules.failures;
  const code = codeFrom(error) ?? "";
  return Object.hasOwn(failures, code)
    ? failures[code]
    : scheduleFailure(error);
};
