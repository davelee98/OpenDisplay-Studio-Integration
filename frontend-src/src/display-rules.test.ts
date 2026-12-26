import { afterEach, describe, expect, it } from "vitest";
import {
  canShowUsual,
  hasOtherTimes,
  isChangedAs,
  isUsable,
  nextMoment,
  problemText,
  ruleFailure,
  ruleSentence,
  runningText,
  storableRule,
  usualHelp,
} from "./display-rules";
import { applyLanguage } from "./i18n";
import type { Clock } from "./moment-text";
import { strings } from "./strings";
import { dashboardWith } from "./test-support";
import type {
  DisplayRule,
  RuleErrorCode,
  RuleProblem,
  RunningRule,
  ScheduledDisplay,
  StoredRule,
  UsualDashboard,
} from "./types";

const CLOCK: Clock = {
  language: "en",
  locale: { language: "en", time_format: "24" },
  timeZone: "UTC",
  now: new Date("2026-12-25T10:00:00Z"),
};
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
const DAMAGED: StoredRule = { id: "d", name: null, problem: "invalid_rule" };
const DASHBOARDS = [{ ...dashboardWith(), id: "laundry", name: "Laundry" }];
const hall = (values: Partial<ScheduledDisplay> = {}): ScheduledDisplay =>
  ({
    deviceId: "hall",
    dashboard: { id: "weather", name: "Weather", state: "ready" },
    rules: [RULE],
    running: null,
    pause: null,
    ...values,
  }) as ScheduledDisplay;

const sentence = (values: Partial<DisplayRule> & { problem?: RuleProblem }) =>
  ruleSentence({ ...RULE, ...values }, hall(), DASHBOARDS, CLOCK);

afterEach(() => applyLanguage("en"));

describe("what a rule does", () => {
  const usual = { show: { dashboardId: null } };
  it.each([
    [{}, "Shows Laundry for 10 minutes"],
    [{ forMinutes: 120 }, "Shows Laundry for 2 hours"],
    [{ forMinutes: null, until: "09:00" }, "Shows Laundry until 09:00"],
    [{ forMinutes: null }, "Shows Laundry until something else changes it"],
    [usual, "Goes back to the usual dashboard for 10 minutes"],
    [
      { ...usual, forMinutes: null, until: "21:30" },
      "Goes back to the usual dashboard until 21:30",
    ],
    [{ ...usual, forMinutes: null }, "Goes back to the usual dashboard"],
  ])("%j", (values, text) => {
    expect(sentence(values)).toBe(text);
  });

  it("knows the name of the usual dashboard, also if the list lacks it", () => {
    expect(sentence({ show: { dashboardId: "weather" } })).toBe(
      "Shows Weather for 10 minutes"
    );
  });

  it("never shows an ID", () => {
    const show = { dashboardId: "0f3a" };
    expect(sentence({ show, problem: "dashboard_unknown" })).toBe(
      "Shows a deleted dashboard for 10 minutes"
    );
    // Another browser may have made it a moment ago.
    expect(sentence({ show })).toBe("Shows a dashboard for 10 minutes");
    expect(sentence({ problem: "dashboard_unknown" })).toBe(
      "Shows a deleted dashboard for 10 minutes"
    );
  });

  it("a step in the list", () => {
    expect(sentence({ show: { move: "next" } })).toBe(
      "Goes to the next dashboard"
    );
    expect(sentence({ show: { move: "previous" } })).toBe(
      "Goes to the previous dashboard"
    );
  });

  it.each([{ move: "sideways" }, {}, null, undefined, "next"])(
    "stays neutral about a newer way to show something: %j",
    (show) => {
      const text = sentence({ show: show as unknown as DisplayRule["show"] });
      expect(text).toBe("Changes what the display shows");
    }
  );

  it("uses the clock of the user", () => {
    const clock: Clock = {
      ...CLOCK,
      locale: { language: "en", time_format: "12" },
      timeZone: "Asia/Tokyo",
    };
    const rule = { ...RULE, forMinutes: null, until: "09:05" };
    expect(ruleSentence(rule, hall(), DASHBOARDS, clock)).toMatch(
      /^Shows Laundry until 9:05\sAM$/
    );
  });

  it("speaks German", () => {
    applyLanguage("de");
    const clock = { ...CLOCK, language: "de" };
    const say = (values: Partial<DisplayRule>) =>
      ruleSentence({ ...RULE, ...values }, hall(), DASHBOARDS, clock);
    expect(say({})).toBe("Zeigt Laundry 10 Minuten lang");
    expect(say({ forMinutes: null, until: "09:00" })).toBe(
      "Zeigt Laundry bis 9:00"
    );
    expect(say({ forMinutes: null })).toBe(
      "Zeigt Laundry, bis etwas anderes das ändert"
    );
  });
});

describe("what is wrong with a rule", () => {
  /** Every problem of the backend. A missing one does not compile. */
  const PROBLEMS: Record<Exclude<RuleProblem, "too_often">, string> = {
    no_normal_dashboard: "no usual dashboard",
    no_list: "uses no list of dashboards",
    invalid_trigger: "so that does not start it",
    trigger_missing: "no longer in Home Assistant",
    dashboard_unknown: "so this rule has no dashboard to show.",
    dashboard_draft: "Set it to Ready",
    dashboard_broken: "The dashboard is broken",
    display_size: "another size than the display",
  };
  it.each(Object.entries(PROBLEMS))("%s", (problem, text) => {
    const rule = { ...RULE, problem: problem as RuleProblem };
    expect(problemText(rule, CLOCK)).toContain(text);
  });

  it("nothing", () => expect(problemText(RULE, CLOCK)).toBe(""));

  it("a damaged rule can only be deleted", () => {
    expect(problemText(DAMAGED, CLOCK)).toContain("can only be deleted");
    expect(isUsable(DAMAGED)).toBe(false);
    expect(isUsable(RULE)).toBe(true);
  });

  it("repeats what Home Assistant says about a trigger", () => {
    const problemWords = "required key not provided @ data['at']";
    const rule: StoredRule = {
      ...RULE,
      problem: "invalid_trigger",
      problemText: problemWords,
    };
    expect(problemText(rule, CLOCK)).toContain(`“${problemWords}”`);
  });

  it("says until when a rule is ignored, but not once that is over", () => {
    const rule = (ignoredUntil?: string): StoredRule => ({
      ...RULE,
      problem: "too_often",
      ignoredUntil,
    });
    const why = "because it wanted to change the display 12 times in an hour.";
    expect(problemText(rule("2026-12-25T10:40:00Z"), CLOCK)).toBe(
      `Ignored until 10:40, ${why}`
    );
    expect(problemText(rule(), CLOCK)).toBe(`Ignored for now, ${why}`);
    expect(problemText(rule("2026-12-25T10:00:00Z"), CLOCK)).toBe("");
  });

  it("stays neutral about a problem of a newer backend", () => {
    for (const problem of ["not_known", "toString"]) {
      const rule = { ...RULE, problem: problem as RuleProblem };
      expect(problemText(rule, CLOCK)).toBe(
        "This rule has a problem that this page does not know. Reload the page."
      );
    }
  });
});

describe("the rule that runs", () => {
  const running = (values: Partial<RunningRule> = {}): RunningRule => ({
    kind: "rule",
    ruleId: RULE.id,
    dashboardId: "laundry",
    endsAt: "2026-12-25T10:10:00Z",
    ...values,
  });
  const text = (values: Partial<RunningRule> | null) =>
    runningText(
      hall({ running: values && running(values) }),
      DASHBOARDS,
      CLOCK
    );

  it.each([
    [null, ""],
    [{}, "Laundry until 10:10"],
    [{ endsAt: "2026-12-26T09:00:00Z" }, "Laundry until Sat 09:00"],
    [{ endsAt: undefined }, "Laundry"],
    [{ endsAt: "2026-12-25T09:59:00Z" }, "Laundry"],
    [{ endsAt: "2026-12-25T10:00:00Z" }, "Laundry"],
    [{ endsAt: "soon" }, "Laundry"],
    [{ dashboardId: "weather" }, "Weather until 10:10"],
    [{ dashboardId: "0f3a" }, "A dashboard until 10:10"],
  ])("%j", (values, expected) => expect(text(values)).toBe(expected));

  it.each([
    [undefined, false, "Choose a usual dashboard to end this rule."],
    ["ready", true, ""],
    ["draft", false, "cannot be shown now"],
    ["broken", false, "cannot be shown now"],
    ["other_size", false, "cannot be shown now"],
    ["deleted", false, "cannot be shown now"],
  ] as const)(
    "goes back to a usual dashboard only if it can be shown: %s",
    (state: UsualDashboard["state"] | undefined, canGoBack, help) => {
      const dashboard = state
        ? { id: "weather", name: "Weather", state }
        : null;
      const display = hall({ running: running(), dashboard });
      expect(canShowUsual(display)).toBe(canGoBack);
      if (help) expect(usualHelp(display)).toContain(help);
      else expect(usualHelp(display)).toBe("");
      expect(usualHelp({ ...display, running: null })).toBe("");
    }
  );

  it("says whose times these are only if the reader has others", () => {
    const tokyo = { ...CLOCK, timeZone: "Asia/Tokyo" };
    const until = { ...RULE, forMinutes: null, until: "09:00" };
    const other = (values: Partial<ScheduledDisplay>, reader = tokyo) =>
      hasOtherTimes(hall(values), CLOCK, reader);
    expect(other({ running: running() })).toBe(true);
    expect(other({ rules: [until] })).toBe(true);
    const ignored = { ignoredUntil: "2026-12-25T10:40:00Z" };
    const often = { ...RULE, problem: "too_often" as const, ...ignored };
    expect(other({ rules: [often] })).toBe(true);
    // Nothing here is a time of the day.
    expect(other({})).toBe(false);
    expect(other({ running: running({ endsAt: undefined }) })).toBe(false);
    const isOver = { endsAt: "2026-12-25T09:00:00Z" };
    expect(other({ running: running(isOver) })).toBe(false);
    // Another name for the same time.
    const reykjavik = { ...CLOCK, timeZone: "Atlantic/Reykjavik" };
    expect(other({ rules: [until] }, reykjavik)).toBe(false);
  });

  it("knows when to look at the clock again", () => {
    const ignored: StoredRule = {
      ...RULE,
      problem: "too_often",
      ignoredUntil: "2026-12-25T10:05:00Z",
    };
    const next = (values: Partial<ScheduledDisplay>) =>
      nextMoment(hall(values), CLOCK.now);
    expect(next({ running: running() })).toBe(10 * 60_000);
    expect(next({ running: running(), rules: [ignored, DAMAGED] })).toBe(
      5 * 60_000
    );
    expect(next({ running: running({ endsAt: undefined }) })).toBeUndefined();
    const isOver = { endsAt: "2026-12-25T09:00:00Z" };
    expect(next({ running: running(isOver) })).toBeUndefined();
  });
});

describe("what is stored", () => {
  it("sends back only what the backend takes", () => {
    const told = {
      ...RULE,
      problem: "too_often" as const,
      problemText: "words",
      ignoredUntil: "2026-12-25T10:40:00Z",
      somethingNew: true,
    };
    expect(Object.keys(storableRule(told)).toSorted()).toEqual(
      [
        "enabled",
        "forMinutes",
        "id",
        "name",
        "show",
        "triggers",
        "until",
        "urgent",
      ].toSorted()
    );
    expect(storableRule(told)).toEqual(RULE);
  });

  it("is known from what the display has", () => {
    const off = { type: "store", rule: { ...RULE, enabled: false } } as const;
    expect(isChangedAs(hall(), off)).toBe(false);
    expect(isChangedAs(hall({ rules: [off.rule] }), off)).toBe(true);
    expect(isChangedAs(hall({ rules: [] }), off)).toBe(false);
    const other = { ...off.rule, name: "Another name" };
    expect(isChangedAs(hall({ rules: [other] }), off)).toBe(false);
    const gone = { type: "delete", id: RULE.id, name: RULE.name } as const;
    expect(isChangedAs(hall(), gone)).toBe(false);
    expect(isChangedAs(hall({ rules: [DAMAGED] }), gone)).toBe(true);
    const end = { type: "end" } as const;
    expect(isChangedAs(hall(), end)).toBe(true);
    const running = { kind: "rule", ruleId: "a", dashboardId: "b" } as const;
    expect(isChangedAs(hall({ running }), end)).toBe(false);
  });
});

/** Every code of the backend. A missing one does not compile. */
const CODES = Object.keys({
  display_unknown: 1,
  display_unavailable: 1,
  display_size: 1,
  dashboard_unknown: 1,
  dashboard_draft: 1,
  dashboard_broken: 1,
  save_unconfirmed: 1,
  no_normal_dashboard: 1,
  invalid_rule: 1,
  invalid_trigger: 1,
  rule_unknown: 1,
  too_many_rules: 1,
} satisfies Record<RuleErrorCode, 1>);

describe.each(["en", "de"])("a refusal in %s", (language) => {
  it.each(CODES)("%s has a sentence of our own", (code) => {
    applyLanguage(language);
    const text = ruleFailure({ code, message: "words of the backend" });
    expect(text).toMatch(/\.$/);
    expect(text).not.toContain("backend");
  });

  it("no answer is no refusal", () => {
    applyLanguage(language);
    expect(ruleFailure(new Error("lost"))).toBe(strings.displays.noAnswer);
  });
});

it("says that a rule was already deleted", () => {
  expect(ruleFailure({ code: "rule_unknown", message: "" })).toBe(
    "This rule was already deleted."
  );
});
