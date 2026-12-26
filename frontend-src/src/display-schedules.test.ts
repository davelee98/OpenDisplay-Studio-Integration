import { afterEach, describe, expect, it } from "vitest";
import {
  changesToStore,
  dashboardChoices,
  durationText,
  intervalsOf,
  isHardOnBattery,
  longestChoices,
  nextUpdateText,
  replacedDashboard,
  returningDashboard,
  scheduleFailure,
  shortestChoices,
  usualLabel,
} from "./display-schedules";
import { applyLanguage } from "./i18n";
import type { Clock } from "./moment-text";
import { strings } from "./strings";
import { dashboardWith } from "./test-support";
import type {
  Dashboard,
  Display,
  DisplaySchedule,
  ScheduledDisplay,
  ScheduleErrorCode,
  UsualDashboard,
  WaitingReason,
} from "./types";

const SCHEDULE: DisplaySchedule = {
  dashboardId: "weather",
  automatic: true,
  minimumMinutes: null,
  longestMinutes: null,
  quietHours: null,
};
const usual = (
  state: UsualDashboard["state"] = "ready",
  name: string | null = "The weather"
): UsualDashboard => ({ id: "weather", name, state });
const displayWith = (
  schedule: Partial<DisplaySchedule> | null = {},
  values: Partial<ScheduledDisplay> = {}
): ScheduledDisplay => ({
  deviceId: "hall",
  name: "Hall",
  isLoaded: true,
  width: 800,
  height: 480,
  power: "battery",
  battery: null,
  schedule: schedule && { ...SCHEDULE, ...schedule },
  dashboard: schedule && usual(),
  rules: [],
  defaults: { minimumMinutes: 15, longestMinutes: 60 },
  limits: {
    minimumMinutes: [1, 1440],
    longestMinutes: [5, 10_080],
    batteryMinutes: 15,
    hiddenShare: 0.5,
  },
  margins: { top: 0, right: 0, bottom: 0, left: 0 },
  pending: null,
  running: null,
  pause: null,
  ...values,
});

const dashboard = (
  id: string,
  display: Partial<Display> = {},
  values: Partial<Dashboard> = {}
): Dashboard => {
  const base = dashboardWith();
  return {
    ...base,
    id,
    name: `The ${id}`,
    status: "ready",
    display: { ...base.display, width: 800, height: 480, ...display },
    ...values,
  };
};
const WEATHER = [dashboard("weather")];

const CLOCK: Clock = {
  language: "en",
  locale: { language: "en", time_format: "24" },
  timeZone: "UTC",
  now: new Date("2026-12-25T10:00:00Z"),
};

/** Every reason of the backend. A missing one does not compile. */
const REASONS = Object.keys({
  minimum_interval: 1,
  uploading: 1,
  queued_picture: 1,
  automation: 1,
  quiet_hours: 1,
  paused: 1,
  other_display: 1,
  retry: 1,
  starting: 1,
  display_unavailable: 1,
  display_size: 1,
  dashboard_missing: 1,
  dashboard_draft: 1,
  dashboard_broken: 1,
} satisfies Record<WaitingReason, 1>) as WaitingReason[];
const CODES = Object.keys({
  display_unknown: 1,
  display_unavailable: 1,
  display_size: 1,
  dashboard_unknown: 1,
  dashboard_draft: 1,
  dashboard_broken: 1,
  invalid_schedule: 1,
  turn_too_short: 1,
  save_unconfirmed: 1,
} satisfies Record<ScheduleErrorCode, 1>) as ScheduleErrorCode[];

afterEach(() => applyLanguage("en"));

const waitingFor = (
  reason: WaitingReason,
  values: { dashboardId?: string; sendAt?: string } = {}
): string | undefined =>
  nextUpdateText(
    displayWith({}, { pending: { reason, dashboardId: "weather", ...values } }),
    WEATHER,
    CLOCK
  );

describe("what the user can choose", () => {
  it("goes from 5 minutes to 7 days for the longest interval, the default first", () => {
    const choices = longestChoices(displayWith({ minimumMinutes: 1 }), "en");

    expect(choices[0]).toEqual({ value: null, label: "Default (1 hour)" });
    expect(choices[1]).toEqual({ value: 5, label: "5 minutes" });
    expect(choices.at(-1)).toEqual({ value: 10_080, label: "7 days" });
  });

  it("goes from 1 minute to 1 day for the shortest interval", () => {
    const choices = shortestChoices(displayWith(), "en");

    expect(choices[0]).toEqual({ value: null, label: "Default (15 minutes)" });
    expect(choices[1].value).toBe(1);
    expect(choices.at(-1)).toEqual({ value: 1440, label: "1 day" });
  });

  it("offers no longest interval below the shortest one", () => {
    const values = longestChoices(
      displayWith({ minimumMinutes: 120 }),
      "en"
    ).map(({ value }) => value);

    expect(values.slice(0, 2)).toEqual([null, 120]);
    expect(
      longestChoices(displayWith({ minimumMinutes: 120 }), "en")[0]
    ).toEqual({ value: null, label: "Default (2 hours)" });
  });

  it("stays within the limits that the backend tells", () => {
    const { limits } = displayWith();
    const display = displayWith(
      {},
      {
        limits: {
          ...limits,
          minimumMinutes: [5, 10],
          longestMinutes: [20, 30],
        },
      }
    );
    const valuesOf = (choices: Array<{ value: number | null }>) =>
      choices.map(({ value }) => value);

    expect(valuesOf(shortestChoices(display, "en"))).toEqual([null, 5, 10]);
    expect(valuesOf(longestChoices(display, "en"))).toEqual([null, 20, 30]);
  });

  it("shows a value that something else set, in its place", () => {
    const values = shortestChoices(displayWith({ minimumMinutes: 7 }), "en");

    expect(values.map(({ value }) => value).slice(0, 5)).toEqual([
      null,
      1,
      2,
      5,
      7,
    ]);
  });

  it.each([
    ["en", 60, "1 hour"],
    ["en", 90, "90 minutes"],
    ["de", 2880, "2 Tage"],
    ["pl", 300, "5 godzin"],
  ])("is written in the words of %s", (language, minutes, text) => {
    expect(durationText(minutes, language)).toBe(text);
  });
});

describe("a change", () => {
  it("turns the updates on with the first dashboard only", () => {
    const change = { dashboardId: "weather" };

    expect(changesToStore(displayWith(null), change)).toEqual({
      dashboardId: "weather",
      automatic: true,
    });
    const isOff = displayWith({ dashboardId: "day", automatic: false });
    expect(changesToStore(isOff, change)).toEqual(change);
  });

  it("leaves them off when a dashboard takes the place of a list", () => {
    const list = [{ id: "one", dashboardId: "day", minutes: 30 }];
    const change = { dashboardId: "weather" };

    const isOff = displayWith({ dashboardId: null, automatic: false, list });
    expect(changesToStore(isOff, change)).toEqual(change);
    const isEmpty = displayWith({ dashboardId: null, list: [] });
    expect(changesToStore(isEmpty, change)).toEqual({
      ...change,
      automatic: true,
    });
  });

  it("raises the longest interval that would be below the shortest one", () => {
    const display = displayWith({ longestMinutes: 30 });

    expect(changesToStore(display, { minimumMinutes: 60 })).toEqual({
      minimumMinutes: 60,
      longestMinutes: 60,
    });
    expect(changesToStore(display, { minimumMinutes: 20 })).toEqual({
      minimumMinutes: 20,
    });
  });

  it("does so too when the default takes the place of a shorter one", () => {
    const display = displayWith({ minimumMinutes: 5, longestMinutes: 5 });

    expect(changesToStore(display, { minimumMinutes: null })).toEqual({
      minimumMinutes: null,
      longestMinutes: 15,
    });
  });
});

describe("the intervals", () => {
  it("are those that apply, not only those that were chosen", () => {
    expect(intervalsOf(displayWith())).toEqual({ shortest: 15, longest: 60 });
    expect(intervalsOf(displayWith({ minimumMinutes: 120 }))).toEqual({
      shortest: 120,
      longest: 120,
    });
  });

  it.each([
    ["battery", 14, true],
    ["battery", 15, false],
    ["unknown", 5, true],
    ["external", 1, false],
  ] as const)(
    "on %s with %i minutes are hard: %s",
    (power, minutes, isHard) => {
      const display = displayWith({ minimumMinutes: minutes }, { power });

      expect(isHardOnBattery(display)).toBe(isHard);
    }
  );
});

describe("the dashboards of a display", () => {
  const labels = (
    display: ScheduledDisplay,
    dashboards: Dashboard[]
  ): string[] =>
    dashboardChoices(display, dashboards).map(({ label }) => label);

  it("are those that are Ready and fit, also turned", () => {
    const all = [
      dashboard("draft", {}, { status: "draft" }),
      dashboard("fits"),
      dashboard("turned", { width: 480, height: 800, rotation: 90 }),
      dashboard("small", { width: 296, height: 128 }),
      dashboard("own", { width: 296, height: 128, deviceId: "hall" }),
    ];

    expect(labels(displayWith(null), all)).toEqual([
      "The fits",
      "The turned",
      "The own",
    ]);
  });

  it("are only its own while its size is not known", () => {
    const away = displayWith(null, {
      isLoaded: false,
      width: null,
      height: null,
    });
    const all = [dashboard("other"), dashboard("own", { deviceId: "hall" })];

    expect(labels(away, all)).toEqual(["The own"]);
  });

  it.each([
    ["is gone", usual("deleted", null), "A deleted dashboard"],
    ["is broken", usual("broken"), "The weather (broken)"],
    [
      "is broken and lost its name",
      usual("broken", ""),
      "Dashboard without a name (broken)",
    ],
    ["is a draft", usual("draft"), "The weather (draft)"],
    ["does not fit", usual("other_size"), "The weather (other size)"],
    ["was made in another browser", usual("ready", "New"), "New"],
  ])("still show the chosen one when it %s", (_name, chosen, label) => {
    const display = displayWith({}, { dashboard: chosen });

    expect(labels(display, [])).toEqual([label]);
  });

  it("show one that was just chosen by the name it has in the list", () => {
    const display = displayWith({ dashboardId: "day" });

    expect(labels(display, [dashboard("day")])).toEqual(["The day"]);
  });
});

describe("the next update", () => {
  it("needs no words for a display that is not kept up to date", () => {
    const display = displayWith({ automatic: false });

    expect(nextUpdateText(display, WEATHER, CLOCK)).toBeUndefined();
  });

  it("names the longest interval when nothing waits", () => {
    const display = displayWith({ longestMinutes: 360 });

    expect(nextUpdateText(display, WEATHER, CLOCK)).toBe(
      "When something in the dashboard changes. Longest interval: 6 hours."
    );
  });

  it("says when and why it waits", () => {
    const text = waitingFor("minimum_interval", {
      sendAt: "2026-12-25T10:15:00Z",
    });

    expect(text).toBe(
      "About 10:15. The display was updated a short time ago. Shortest interval: 15 minutes."
    );
  });

  it.each(["en", "de", "pl"])("is after a pause in %s", (language) => {
    applyLanguage(language);
    const { paused } = strings.displays.waiting;
    const pause = { until: "2026-12-25T10:15:00Z" };
    const nextWith = (values: Partial<ScheduledDisplay>) =>
      nextUpdateText(displayWith({}, { pause, ...values }), WEATHER, CLOCK);

    // Nothing is due yet, so nothing waits.
    expect(nextWith({})).toBe(paused);
    const held: WaitingReason[] = ["paused", "starting", "display_unavailable"];
    for (const reason of held) {
      const pending = { reason, dashboardId: "weather", sendAt: pause.until };
      expect(nextWith({ pending })).toBe(paused);
    }
  });

  it("names what keeps the dashboard away also after the pause", () => {
    const pending = {
      reason: "dashboard_draft",
      dashboardId: "weather",
    } as const;
    const display = displayWith({}, { pause: { until: null }, pending });

    expect(nextUpdateText(display, WEATHER, CLOCK)).toBe(
      "After the pause. The dashboard is a draft. Set it to Ready and save it, and Studio goes on."
    );
  });

  it("is not promised after a pause to a display that is not kept", () => {
    const pause = { until: null };
    const display = displayWith({ automatic: false }, { pause });

    expect(nextUpdateText(display, WEATHER, CLOCK)).toBeUndefined();
  });

  it("promises no time that depends on another picture", () => {
    const sendAt = "2026-12-25T10:15:00Z";

    expect(waitingFor("uploading", { sendAt })).not.toContain("10:15");
    expect(waitingFor("queued_picture", { sendAt })).not.toContain("10:15");
  });

  it("names the dashboard that an automation asked for", () => {
    const all = [dashboard("weather"), dashboard("alarm")];
    const pending = { reason: "uploading", dashboardId: "alarm" } as const;

    expect(nextUpdateText(displayWith({}, { pending }), all, CLOCK)).toContain(
      "“The alarm” is waiting for this display."
    );
    expect(waitingFor("uploading", { dashboardId: "gone" })).not.toContain("“");
  });

  it.each(["en", "de", "pl"])(
    "has a text for every reason in %s",
    (language) => {
      applyLanguage(language);
      const texts = REASONS.map((reason) => waitingFor(reason));

      expect(new Set(texts).size).toBe(REASONS.length);
      expect(texts).not.toContain(strings.displays.waiting.unknown);
    }
  );

  it("still says that something waits for a reason it does not know", () => {
    expect(waitingFor("a_new_one" as WaitingReason)).toBe(
      "An update is waiting."
    );
  });
});

describe("the dashboard that comes back", () => {
  it("is the usual one until it is on the display again", () => {
    expect(returningDashboard(displayWith(), "day")).toBe("The weather");
    const isBack = displayWith({}, { lastDashboardId: "weather" });
    expect(returningDashboard(isBack, "day")).toBeUndefined();
    const isNot = displayWith({}, { lastDashboardId: "day" });
    expect(returningDashboard(isNot, "day")).toBe("The weather");
  });

  it("is none if that was sent, or nothing goes out by itself", () => {
    expect(returningDashboard(displayWith(), "weather")).toBeUndefined();
    const isOff = displayWith({ automatic: false });
    expect(returningDashboard(isOff, "day")).toBeUndefined();
    expect(returningDashboard(displayWith(null), "day")).toBeUndefined();
  });

  it("is not told while a rule shows another one", () => {
    const rule = { kind: "rule", ruleId: "r" } as const;
    const isLaundry = { running: { ...rule, dashboardId: "laundry" } };
    expect(
      returningDashboard(displayWith({}, isLaundry), "day")
    ).toBeUndefined();
    const isUsual = { running: { ...rule, dashboardId: "weather" } };
    expect(returningDashboard(displayWith({}, isUsual), "day")).toBe(
      "The weather"
    );
  });

  it.each(["draft", "broken", "other_size", "deleted"] as const)(
    "is not promised when it is %s",
    (state) => {
      const display = displayWith({}, { dashboard: usual(state) });

      expect(returningDashboard(display, "day")).toBeUndefined();
    }
  );
});

describe("the dashboard that another one takes the place of", () => {
  it("is named, also when its switch is off or it is a draft", () => {
    const isOff = displayWith({ automatic: false });

    expect(replacedDashboard(isOff, "day")).toBe("The weather");
    const isDraft = displayWith({}, { dashboard: usual("draft") });
    expect(replacedDashboard(isDraft, "day")).toBe("The weather");
  });

  it("is none if it is the same, was deleted, or there is none", () => {
    expect(replacedDashboard(displayWith(), "weather")).toBeUndefined();
    const isGone = displayWith({}, { dashboard: usual("deleted", null) });
    expect(replacedDashboard(isGone, "day")).toBeUndefined();
    expect(replacedDashboard(displayWith(null), "day")).toBeUndefined();
  });
});

describe("a refusal", () => {
  it.each(["en", "de", "pl"])("has a text for every code in %s", (language) => {
    applyLanguage(language);
    const texts = CODES.map((code) =>
      scheduleFailure({ code, message: "in the words of the backend" })
    );

    expect(new Set(texts).size).toBe(CODES.length);
    expect(texts.join()).not.toContain("in the words of the backend");
  });

  it("is not claimed when no answer came", () => {
    const text = scheduleFailure({ code: 3, message: "Connection lost" });

    expect(text).toContain("No answer came");
  });

  it("is told in the words of the backend when it is a new one", () => {
    expect(scheduleFailure({ code: "new", message: "The reason" })).toBe(
      "The reason"
    );
  });
});

describe("the usual dashboard in a few words", () => {
  it("has its name, and what is wrong with it", () => {
    expect(usualLabel(displayWith(), [])).toBe("The weather");
    const dashboard = usual("draft");
    expect(usualLabel(displayWith({}, { dashboard }), [])).toBe(
      "The weather (draft)"
    );
  });

  it("can be none", () => {
    expect(usualLabel(displayWith(null), [])).toBe("No usual dashboard");
  });
});
