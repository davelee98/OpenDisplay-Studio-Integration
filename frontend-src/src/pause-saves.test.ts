import { describe, expect, it, vi } from "vitest";
import { PauseSaves } from "./pause-saves";
import { strings } from "./strings";
import type { HomeAssistant, Pause, ScheduledDisplay } from "./types";

const hassWith = (callWS: () => Promise<unknown>): HomeAssistant =>
  ({ callWS: vi.fn(callWS) }) as unknown as HomeAssistant;
const hall = (pause: Pause | null) =>
  ({ deviceId: "hall", pause }) as ScheduledDisplay;

it("asks the backend for a length, or for the end of the pause", async () => {
  const saves = new PauseSaves(vi.fn());
  const hass = hassWith(async () => undefined);

  await saves.send(hass, "hall", {
    type: "pause",
    minutes: 240,
    replaces: null,
  });
  await saves.send(hass, "hall", {
    type: "pause",
    minutes: null,
    replaces: { until: null },
  });
  await saves.send(hass, "hall", { type: "resume" });

  expect(vi.mocked(hass.callWS).mock.calls.map(([message]) => message)).toEqual(
    [
      {
        type: "opendisplay_studio/pause_display",
        device_id: "hall",
        minutes: 240,
      },
      {
        type: "opendisplay_studio/pause_display",
        device_id: "hall",
        minutes: null,
      },
      { type: "opendisplay_studio/resume_display", device_id: "hall" },
    ]
  );
});

it("doubts an end without an answer until the display is not paused", async () => {
  const saves = new PauseSaves(vi.fn());
  const silent = hassWith(() => Promise.reject({ code: 3 }));

  await saves.send(silent, "hall", { type: "resume" });

  saves.noteDisplays([hall({ until: null })]);
  expect(saves.of("hall").failure).toBe(strings.displays.noAnswerHere);
  saves.noteDisplays([hall(null)]);
  expect(saves.of("hall").failure).toBe("");
});

it("does not take the old pause for the new one without an answer", async () => {
  const saves = new PauseSaves(vi.fn());
  const before = { until: "2026-12-24T19:20:00Z" };
  saves.noteDisplays([hall(before)]);
  const silent = hassWith(() => Promise.reject({ code: 3 }));

  await saves.send(silent, "hall", {
    type: "pause",
    minutes: 10_080,
    replaces: before,
  });

  saves.noteDisplays([hall({ ...before })]);
  expect(saves.of("hall").failure).toBe(strings.displays.noAnswerHere);
  saves.noteDisplays([hall({ until: "2026-12-31T18:20:00Z" })]);
  expect(saves.of("hall").failure).toBe("");
});

describe("a failure that is shown", () => {
  const until = "2026-12-24T19:20:00Z";
  const failWith = async (error: unknown, pause: Pause | null) => {
    const saves = new PauseSaves(vi.fn());
    saves.noteDisplays([hall(pause)]);
    const hass = hassWith(() => Promise.reject(error));
    await saves.send(hass, "hall", {
      type: "pause",
      minutes: 60,
      replaces: pause,
    });
    return saves;
  };
  const refused = { code: "save_unconfirmed" };

  it.each([
    ["set elsewhere", null, { until: null }],
    ["ended", { until }, null],
    ["changed", { until }, { until: null }],
  ])("is forgotten once the pause is %s", async (_what, before, after) => {
    const saves = await failWith(refused, before);
    saves.noteDisplays([hall(before)]);
    expect(saves.of("hall").failure).not.toBe("");
    saves.noteDisplays([hall(after)]);

    expect(saves.of("hall").failure).toBe("");
    // The same pause again does not bring it back.
    saves.noteDisplays([hall(before)]);
    expect(saves.of("hall").failure).toBe("");
  });

  it("is forgotten also if no answer came and the pause is another", async () => {
    const saves = await failWith({ code: 3 }, null);
    saves.noteDisplays([hall({ until: null })]);

    expect(saves.of("hall").failure).toBe("");
  });

  it("counts from when it failed, not from when it was sent", async () => {
    const saves = new PauseSaves(vi.fn());
    saves.noteDisplays([hall(null)]);
    let fail: (error: unknown) => void = () => undefined;
    const hass = hassWith(
      () => new Promise((_resolve, reject) => void (fail = reject))
    );
    const send = saves.send(hass, "hall", { type: "resume" });
    saves.noteDisplays([hall({ until })]);
    expect(saves.of("hall").isSaving).toBe(true);
    fail(refused);
    await send;
    saves.noteDisplays([hall({ until })]);
    expect(saves.of("hall").failure).not.toBe("");
    saves.noteDisplays([hall(null)]);

    expect(saves.of("hall").failure).toBe("");
  });
});
