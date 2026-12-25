import { afterEach, describe, expect, it } from "vitest";
import {
  changesToStore,
  dashboardChoices,
  durationText,
  intervalsOf,
  isHardOnBattery,
  longestChoices,
  nextUpdateText,
  returningDashboard,
  scheduleFailure,
  shortestChoices,
  type StoredDashboards,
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
  WaitingReason,
} from "./types";

const SCHEDULE: DisplaySchedule = {
  dashboardId: "weather",
  automatic: true,
  minimumMinutes: null,
  longestMinutes: null,
  quietHours: null,
};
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
  schedule: schedule && { ...SCHEDULE, ...schedule },
  defaults: { minimumMinutes: 15, longestMinutes: 60 },
  pending: null,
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
const stored = (
  dashboards: Dashboard[],
  broken: StoredDashboards["broken"] = []
): StoredDashboards => ({ dashboards, broken });
const WEATHER = stored([dashboard("weather")]);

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

  it("replaces a schedule that cannot be used as a whole", () => {
    const damaged = displayWith(null, { error: "Hall: longestMinutes" });

    expect(changesToStore(damaged, { dashboardId: "weather" })).toEqual({
      ...SCHEDULE,
      dashboardId: "weather",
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
    dashboards: StoredDashboards
  ): string[] =>
    dashboardChoices(display, dashboards).map(({ label }) => label);

  it("are those that are Ready and fit, also turned", () => {
    const all = stored([
      dashboard("draft", {}, { status: "draft" }),
      dashboard("fits"),
      dashboard("turned", { width: 480, height: 800, rotation: 90 }),
      dashboard("small", { width: 296, height: 128 }),
      dashboard("own", { width: 296, height: 128, deviceId: "hall" }),
    ]);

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
    const all = stored([
      dashboard("other"),
      dashboard("own", { deviceId: "hall" }),
    ]);

    expect(labels(away, all)).toEqual(["The own"]);
  });

  it.each([
    ["is gone", stored([]), "A deleted dashboard"],
    [
      "is broken",
      stored([], [{ id: "weather", name: "Weather" }]),
      "Weather (broken)",
    ],
    [
      "is a draft",
      stored([dashboard("weather", {}, { status: "draft" })]),
      "The weather (draft)",
    ],
    [
      "does not fit any more",
      stored([dashboard("weather", { width: 200 })]),
      "The weather (other size)",
    ],
  ])("still show the chosen one when it %s", (_name, dashboards, label) => {
    expect(labels(displayWith(), dashboards)).toEqual([label]);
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

  it("promises no time that depends on another picture", () => {
    const sendAt = "2026-12-25T10:15:00Z";

    expect(waitingFor("uploading", { sendAt })).not.toContain("10:15");
    expect(waitingFor("queued_picture", { sendAt })).not.toContain("10:15");
  });

  it("names the dashboard that an automation asked for", () => {
    const all = stored([dashboard("weather"), dashboard("alarm")]);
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
  it("is the usual one, unless that was sent or cannot be shown", () => {
    const { dashboards } = WEATHER;
    const isDraft = [dashboard("weather", {}, { status: "draft" })];

    expect(returningDashboard(displayWith(), "day", dashboards)).toBe(
      "The weather"
    );
    expect(
      returningDashboard(displayWith(), "weather", dashboards)
    ).toBeUndefined();
    expect(returningDashboard(displayWith(), "day", isDraft)).toBeUndefined();
    expect(
      returningDashboard(displayWith({ automatic: false }), "day", dashboards)
    ).toBeUndefined();
    expect(
      returningDashboard(displayWith(null), "day", dashboards)
    ).toBeUndefined();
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
