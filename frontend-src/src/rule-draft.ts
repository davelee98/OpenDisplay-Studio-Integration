import { isSameRule, nameOf, storableRule } from "./display-rules";
import {
  canShow,
  chosenLabel,
  scheduleOf,
  type Choice,
} from "./display-schedules";
import { sortedJson } from "./sorted-json";
import { strings } from "./strings";
import type {
  Dashboard,
  DisplayRule,
  ScheduledDisplay,
  StoredRule,
  UsualDashboard,
} from "./types";

/**
 * What the user changed of a rule and did not store yet. Everything else is as the backend tells
 * it, so what somebody else changes there meanwhile is kept. These are pure functions.
 */

type EditedKey = "name" | "show";

interface Edit<Value> {
  value: Value;
  /** What the rule had when the user began to change this. */
  before: Value;
}

export type RuleDraft = { [Key in EditedKey]?: Edit<DisplayRule[Key]> };

const KEYS: EditedKey[] = ["name", "show"];

const isSame = (one: unknown, other: unknown): boolean =>
  sortedJson(one) === sortedJson(other);

export const withEdit = <Key extends EditedKey>(
  draft: RuleDraft,
  told: DisplayRule,
  key: Key,
  value: DisplayRule[Key]
): RuleDraft => {
  const { [key]: edit, ...others } = draft;
  if (isSame(value, told[key])) return others;
  return { ...others, [key]: { value, before: edit?.before ?? told[key] } };
};

/** The rule as it is stored if the user saves now. */
export const editedRule = (
  told: DisplayRule,
  { name, show }: RuleDraft
): DisplayRule =>
  storableRule({
    ...told,
    name: name ? name.value.trim() : told.name,
    show: show ? show.value : told.show,
  });

export const isEdited = (told: DisplayRule, draft: RuleDraft): boolean =>
  !isSameRule(told, editedRule(told, draft));

/** Whether saving would take back what somebody else changed meanwhile. */
export const replacesChange = (told: DisplayRule, draft: RuleDraft): boolean =>
  KEYS.some((key) => {
    const edit = draft[key];
    if (!edit || isSame(edit.before, told[key])) return false;
    return !isSame(edit.value, told[key]);
  });

/** What the backend refuses about the dashboard of a rule, and not about the whole rule. */
const DASHBOARD_REFUSALS = new Set([
  "dashboard_broken",
  "dashboard_draft",
  "dashboard_unknown",
  "display_size",
  "display_unavailable",
  "no_normal_dashboard",
]);

export const isAboutDashboard = (code: string | undefined): boolean =>
  code !== undefined && DASHBOARD_REFUSALS.has(code);

/** What a rule shows: a dashboard, `null` for the usual one, or nothing if it moves a list. */
export const shownBy = ({ show }: DisplayRule): string | null | undefined =>
  show !== null && "dashboardId" in show ? show.dashboardId : undefined;

const STATES: Partial<Record<string, UsualDashboard["state"]>> = {
  dashboard_unknown: "deleted",
  dashboard_draft: "draft",
  dashboard_broken: "broken",
  display_size: "other_size",
};

/** A dashboard that cannot be chosen, but is, with what is wrong with it as far as known. */
const chosenChoice = (
  id: string,
  problem: string | undefined,
  display: ScheduledDisplay,
  dashboards: Dashboard[]
): Choice<string> => {
  const known = dashboards.find((dashboard) => dashboard.id === id);
  const isDraft = known !== undefined && known.status !== "ready";
  const state = STATES[problem ?? ""] ?? (isDraft ? "draft" : "ready");
  const name =
    nameOf(id, display, dashboards) ?? strings.displays.rules.runningDashboard;
  return { value: id, label: chosenLabel({ id, name, state }) };
};

const hasUsual = (display: ScheduledDisplay): boolean => {
  const { dashboardId, list } = scheduleOf(display);
  return dashboardId !== null || Boolean(list?.length);
};

/** What a rule can show: the usual dashboard, what it shows already and all that fit. */
export const ruleChoices = (
  told: StoredRule & DisplayRule,
  draft: RuleDraft,
  display: ScheduledDisplay,
  dashboards: Dashboard[]
): Array<Choice<string | null>> => {
  const stored = shownBy(told);
  const chosen = shownBy(editedRule(told, draft));
  const fitting = dashboards.filter((dashboard) => canShow(display, dashboard));
  const others = [...new Set([stored, chosen])]
    .filter((id) => typeof id === "string")
    .filter((id) => !fitting.some((dashboard) => dashboard.id === id));
  const isUsualOffered = hasUsual(display) || [stored, chosen].includes(null);
  const { usual } = strings.displays.rules.page;
  return [
    ...(isUsualOffered ? [{ value: null, label: usual }] : []),
    ...others.map((id) =>
      chosenChoice(
        id,
        id === stored ? told.problem : undefined,
        display,
        dashboards
      )
    ),
    ...fitting.map(({ id, name }) => ({ value: id, label: name })),
  ];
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
