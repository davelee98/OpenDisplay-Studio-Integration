import { expect, it, vi } from "vitest";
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

  await saves.send(hass, "hall", { type: "pause", minutes: 240 });
  await saves.send(hass, "hall", { type: "pause", minutes: null });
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
  expect(saves.of("hall").failure).toBe(strings.displays.noAnswerOnCard);
  saves.noteDisplays([hall(null)]);
  expect(saves.of("hall").failure).toBe("");
});
