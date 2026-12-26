import { afterEach, describe, expect, it } from "vitest";
import { applyLanguage } from "./i18n";
import {
  loadProblem,
  nextDashboard,
  resendProblem,
  uprightPlacement,
} from "./sent-picture";
import type { ScheduledDisplay } from "./types";

const displayWith = (values: Partial<ScheduledDisplay>): ScheduledDisplay =>
  ({
    name: "Kitchen",
    pause: null,
    lastDashboardId: "weather",
    schedule: {
      dashboardId: "weather",
      automatic: true,
      minimumMinutes: null,
      longestMinutes: null,
      quietHours: null,
    },
    dashboard: { id: "weather", name: "Weather", state: "ready" },
    ...values,
  }) as ScheduledDisplay;

afterEach(() => applyLanguage("en"));

describe("a picture that the dashboard turned", () => {
  // The backend turned a corner of the upright picture; it has to come back to its place.
  it.each([
    [0, { width: 800, height: 480 }],
    [90, { width: 480, height: 800 }],
    [180, { width: 800, height: 480 }],
    [270, { width: 480, height: 800 }],
  ] as const)("is shown upright: %s", (rotation, upright) => {
    const placement = uprightPlacement({ width: 800, height: 480 }, rotation);

    expect(placement).toMatchObject(upright);
    expect(placement.transform).toContain(`rotate(${-rotation})`);
  });
});

describe("what the display shows after the picture", () => {
  it("is its usual dashboard, also if the picture is of that one", () => {
    expect(nextDashboard(displayWith({}))).toBe("Weather");
    expect(nextDashboard(displayWith({ lastDashboardId: undefined }))).toBe(
      "Weather"
    );
  });

  it("is not told if nothing returns with the next update", () => {
    expect(nextDashboard(displayWith({ schedule: null }))).toBeUndefined();
    expect(
      nextDashboard(displayWith({ pause: { until: null } }))
    ).toBeUndefined();
    const running = {
      kind: "rule",
      ruleId: "r",
      dashboardId: "laundry",
    } as const;
    expect(nextDashboard(displayWith({ running }))).toBeUndefined();
  });
});

describe("a picture that is not sent again", () => {
  const problem = (code: unknown, message = "words") =>
    resendProblem({ code, message });

  it("says why it is gone", () => {
    expect(problem("picture_gone", "no_room")).toEqual({
      text: "The picture is no longer there. Studio keeps only the latest ones.",
      next: "none",
    });
    expect(problem("picture_gone", "restarted").text).toContain(
      "until Home Assistant restarts"
    );
    expect(problem("picture_gone", "magic").text).toBe(
      "The picture is no longer there."
    );
    expect(problem("not_found").next).toBe("none");
  });

  it("offers the newer one", () => {
    expect(problem("picture_changed").next).toBe("newer");
  });

  it("can be tried again after a refusal or without an answer", () => {
    expect(problem("send_failed", "Kitchen is not available")).toEqual({
      text: "Kitchen is not available",
      next: "again",
    });
    expect(problem(3)).toEqual({
      text: expect.stringContaining("No answer came"),
      next: "again",
    });
  });
});

it("says why a picture is not shown", () => {
  expect(loadProblem({ code: "picture_gone", message: "no_room" }).next).toBe(
    "none"
  );
  expect(loadProblem({ code: 3 })).toEqual({
    text: "The picture could not be loaded.",
    next: "again",
  });
});
