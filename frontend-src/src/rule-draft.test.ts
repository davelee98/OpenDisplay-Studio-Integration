import { describe, expect, it } from "vitest";
import { choicesHelp } from "./display-schedules";
import {
  editedRule,
  isEdited,
  replacesChange,
  rebased,
  ruleChoices,
  shownBy,
  withEdit,
} from "./rule-draft";
import { dashboardWith } from "./test-support";
import type {
  Dashboard,
  DisplayRule,
  DisplaySchedule,
  RuleProblem,
  ScheduledDisplay,
  StoredRule,
} from "./types";

const RULE: DisplayRule = {
  id: "laundry-rule",
  name: "Washing machine",
  enabled: true,
  triggers: [{ trigger: "state", entity_id: "sensor.washer" }],
  show: { dashboardId: "laundry" },
  forMinutes: 10,
  until: null,
  urgent: false,
};
type Told = Extract<StoredRule, DisplayRule>;
const named = (value: string) => withEdit({}, RULE, "name", value);

const dashboard = (id: string, values: Partial<Dashboard> = {}): Dashboard => ({
  ...dashboardWith(),
  id,
  name: `The ${id}`,
  status: "ready",
  ...values,
});
const NO_SCHEDULE: DisplaySchedule = {
  dashboardId: null,
  automatic: false,
  minimumMinutes: null,
  longestMinutes: null,
  quietHours: null,
};
const { width, height } = dashboardWith().display;
const hall = (values: Partial<ScheduledDisplay> = {}): ScheduledDisplay =>
  ({
    deviceId: "hall",
    width,
    height,
    dashboard: null,
    schedule: { ...NO_SCHEDULE, dashboardId: "weather" },
    ...values,
  }) as ScheduledDisplay;

describe("a rule with what the user changed", () => {
  it("keeps everything that somebody else changed and the user did not", () => {
    const show = { dashboardId: "weather" };
    const draft = withEdit(named(" Laundry "), RULE, "show", show);
    const other = {
      ...RULE,
      enabled: false,
      triggers: [{ trigger: "time", at: "08:00" }],
      forMinutes: null,
      until: "09:00",
      urgent: true,
    };

    expect(replacesChange(other, draft)).toBe(false);
    const told: Told = { ...other, problem: "too_often" };
    expect(editedRule(told, draft)).toEqual({
      ...other,
      name: "Laundry",
      show,
    });
  });

  it("is not changed once it is as before again, or only has spaces around", () => {
    expect(isEdited(RULE, named("Laundry"))).toBe(true);
    expect(isEdited(RULE, named("Washing machine "))).toBe(false);
    const draft = withEdit(named("Laundry"), RULE, "name", RULE.name);
    expect(draft).toEqual({});
  });

  it("says when it takes back a change of somebody else", () => {
    const draft = withEdit(named("Laund"), RULE, "name", "Laundry");
    expect(replacesChange(RULE, draft)).toBe(false);
    expect(replacesChange({ ...RULE, name: "Washer" }, draft)).toBe(true);
    // The other one had the same idea.
    expect(replacesChange({ ...RULE, name: "Laundry" }, draft)).toBe(false);
  });

  it("compares the name as it would be stored", () => {
    const told = { ...RULE, name: "Laundry" };
    expect(replacesChange(told, named("Laundry "))).toBe(false);
  });

  it("keeps a value that was taken back while a save may have changed it", () => {
    const sent = named("Laundry");
    const draft = withEdit(sent, RULE, "name", RULE.name, true);
    const stored = { ...RULE, name: "Laundry" };
    expect(editedRule(stored, draft).name).toBe(RULE.name);
    expect(isEdited(stored, draft)).toBe(true);
    // The other name was the user's own, and nobody else's.
    expect(replacesChange(stored, rebased(draft, stored))).toBe(false);
  });

  it.each([undefined, null, "next", {}, { move: "sideways" }])(
    "keeps what only a newer Studio knows when it gets another name: %j",
    (show) => {
      const newer = { ...RULE, show: show as DisplayRule["show"] };
      const draft = withEdit({}, newer, "name", "Laundry");
      expect(shownBy(newer)).toBeUndefined();
      expect(editedRule(newer, draft)).toEqual({ ...newer, name: "Laundry" });
    }
  );

  it("goes on from the first value while the user types on", () => {
    const other = { ...RULE, name: "Washer" };
    const draft = withEdit(named("Laund"), other, "name", "Laundry");
    expect(replacesChange(other, draft)).toBe(true);
  });
});

describe("the dashboards that a rule can show", () => {
  const all = [
    dashboard("laundry"),
    dashboard("weather"),
    dashboard("draft", { status: "draft" }),
  ];
  const labels = (
    told: Partial<DisplayRule> & { problem?: RuleProblem },
    display = hall(),
    dashboards = all
  ) =>
    ruleChoices({ ...RULE, ...told }, {}, display, dashboards).map(
      ({ label }) => label
    );

  it("are the usual one and those that are ready and fit", () => {
    expect(labels({})).toEqual([
      "The usual dashboard",
      "The laundry",
      "The weather",
    ]);
  });

  it("have the usual one only if there is one, or if the rule shows it", () => {
    const none = hall({ schedule: null });
    expect(labels({}, none)).not.toContain("The usual dashboard");
    const back = { show: { dashboardId: null } };
    expect(labels(back, none)).toContain("The usual dashboard");
    const list = [{ id: "1", dashboardId: "weather", minutes: 5 }];
    const schedule: DisplaySchedule = { ...NO_SCHEDULE, list };
    expect(labels({}, hall({ schedule }))).toContain("The usual dashboard");
  });

  it.each<[RuleProblem, string, string]>([
    ["dashboard_unknown", "gone", "A deleted dashboard"],
    ["dashboard_draft", "draft", "The draft (draft)"],
    ["dashboard_broken", "gone", "A dashboard (broken)"],
    // The problem that is told can be another one.
    ["trigger_missing", "gone", "A dashboard"],
  ])("have the one of the rule with %s", (problem, dashboardId, label) => {
    expect(labels({ show: { dashboardId }, problem })).toContain(label);
  });

  it("still have the one that was just chosen and is a draft meanwhile", () => {
    const draft = withEdit({}, RULE, "show", { dashboardId: "draft" });
    const ids = ruleChoices(RULE, draft, hall(), all).map(({ value }) => value);
    expect(ids).toEqual([null, "draft", "laundry", "weather"]);
  });

  it("are explained if one is missing", () => {
    expect(choicesHelp(hall(), all)).toBe("");
    expect(choicesHelp(hall({ width: null }), all)).toMatch(
      /reach the display/
    );
    expect(choicesHelp(hall(), [])).toMatch(/^No dashboard fits/);
  });
});
