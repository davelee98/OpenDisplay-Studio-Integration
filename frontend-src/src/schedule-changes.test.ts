import { beforeEach, describe, expect, it, vi } from "vitest";
import { ScheduleChanges } from "./schedule-changes";
import type { HomeAssistant, ScheduledDisplay } from "./types";

const DISPLAY: ScheduledDisplay = {
  deviceId: "hall",
  name: "Hall",
  isLoaded: true,
  width: 800,
  height: 480,
  power: "battery",
  battery: null,
  schedule: null,
  dashboard: null,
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
};

interface Command {
  message: Record<string, unknown>;
  answer: () => void;
  fail: (reason: unknown) => void;
}

let commands: Command[];
let hass: HomeAssistant;
let changes: ScheduleChanges;

beforeEach(() => {
  commands = [];
  hass = {
    language: "en",
    connection: {} as HomeAssistant["connection"],
    callWS: <T>(message: Record<string, unknown>) =>
      new Promise<T>((resolve, reject) => {
        commands.push({
          message,
          answer: () => resolve(undefined as T),
          fail: reject,
        });
      }),
  };
  changes = new ScheduleChanges(vi.fn());
});

describe("the changes of a schedule", () => {
  it("are shown at once, until the backend has answered", async () => {
    const sending = changes.send(hass, DISPLAY, { minimumMinutes: 30 });

    expect(changes.applyTo(DISPLAY).schedule?.minimumMinutes).toBe(30);
    commands[0].answer();
    await sending;
    expect(changes.applyTo(DISPLAY)).toBe(DISPLAY);
  });

  it("build on those that are still on their way", async () => {
    const first = changes.send(hass, DISPLAY, { dashboardId: "weather" });
    const second = changes.send(hass, DISPLAY, { longestMinutes: 30 });
    const third = changes.send(hass, DISPLAY, { minimumMinutes: 45 });

    expect(changes.applyTo(DISPLAY).schedule).toEqual({
      dashboardId: "weather",
      automatic: true,
      minimumMinutes: 45,
      longestMinutes: 45,
      quietHours: null,
    });
    // The answers can come in any order.
    commands[1].answer();
    await second;
    expect(changes.applyTo(DISPLAY).schedule).toMatchObject({
      dashboardId: "weather",
      minimumMinutes: 45,
    });
    commands[2].answer();
    commands[0].answer();
    await Promise.all([first, third]);
  });

  it("go back when they are refused, with the reason for this display alone", async () => {
    const sending = changes.send(hass, DISPLAY, { dashboardId: "weather" });
    commands[0].fail({ code: "dashboard_draft", message: "no" });
    await sending;

    expect(changes.applyTo(DISPLAY)).toBe(DISPLAY);
    expect(changes.failureOf("hall")).toContain("draft");
    expect(changes.failureOf("kitchen")).toBe("");
    void changes.send(hass, DISPLAY, { minimumMinutes: 30 });
    expect(changes.failureOf("hall")).toBe("");
  });

  it("keep the first of two quick ones for settings that are damaged", () => {
    const damaged = { ...DISPLAY, error: "Hall: longestMinutes" };
    void changes.send(hass, damaged, { dashboardId: "weather" });
    void changes.send(hass, damaged, { minimumMinutes: 30 });

    expect(commands.map(({ message }) => message)).toEqual([
      expect.objectContaining({ dashboardId: "weather", automatic: true }),
      {
        type: "opendisplay_studio/set_display_schedule",
        device_id: "hall",
        minimumMinutes: 30,
      },
    ]);
    const shown = changes.applyTo(damaged);
    expect(shown.error).toBeUndefined();
    expect(shown.schedule).toMatchObject({
      dashboardId: "weather",
      minimumMinutes: 30,
    });
  });

  it("are doubted without an answer until the backend tells them", async () => {
    const quietHours = { from: "22:00", to: "06:00" };
    const sending = changes.send(hass, DISPLAY, { quietHours });
    commands[0].fail({ code: 3, message: "Connection lost" });

    expect(await sending).toContain("under Displays");
    expect(changes.failureOf("hall")).toContain("This card shows");
    changes.noteDisplays([DISPLAY]);
    expect(changes.failureOf("hall")).not.toBe("");
    changes.noteDisplays([
      {
        ...DISPLAY,
        schedule: {
          dashboardId: null,
          automatic: false,
          minimumMinutes: null,
          longestMinutes: null,
          quietHours,
        },
      },
    ]);
    expect(changes.failureOf("hall")).toBe("");
  });
});
