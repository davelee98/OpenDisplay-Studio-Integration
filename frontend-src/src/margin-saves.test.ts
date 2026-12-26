import { describe, expect, it, vi } from "vitest";
import { MarginSaves } from "./margin-saves";
import { strings } from "./strings";
import type { HomeAssistant, Margins, ScheduledDisplay } from "./types";

const MARGINS = { top: 7, right: 13, bottom: 21, left: 2 };

const hassWith = (callWS: () => Promise<unknown>): HomeAssistant =>
  ({ callWS: vi.fn(callWS) }) as unknown as HomeAssistant;

it("stores the margins of one display", async () => {
  const saves = new MarginSaves(vi.fn());
  const hass = hassWith(async () => undefined);

  const saving = saves.send(hass, "hall", MARGINS);

  expect(saves.of("hall").isSaving).toBe(true);
  expect(saves.of("office").isSaving).toBe(false);
  expect(await saving).toBe("");
  expect(saves.of("hall")).toEqual({ isSaving: false, failure: "" });
  expect(hass.callWS).toHaveBeenCalledWith({
    type: "opendisplay_studio/set_display_margins",
    device_id: "hall",
    margins: MARGINS,
  });
});

it("keeps why it did not work until the next try", async () => {
  const saves = new MarginSaves(vi.fn());
  const refusing = hassWith(() => Promise.reject({ code: "invalid_margins" }));
  const { refused } = strings.displays.margins;

  expect(await saves.send(refusing, "hall", MARGINS)).toBe(refused);
  expect(saves.of("hall")).toEqual({
    isSaving: false,
    failure: refused,
    code: "invalid_margins",
  });
  const news = { deviceId: "hall", margins: MARGINS } as ScheduledDisplay;
  saves.noteDisplays([news]);
  expect(saves.of("hall").failure).toBe(refused);
  const again = saves.send(
    hassWith(async () => undefined),
    "hall",
    MARGINS
  );
  expect(saves.of("hall").failure).toBe("");
  await again;
});

it("forgets a failure that was told elsewhere, but not a save", async () => {
  const saves = new MarginSaves(vi.fn());
  const refusing = hassWith(() => Promise.reject({ code: "invalid_margins" }));
  await saves.send(refusing, "hall", MARGINS);
  saves.forgetFailure("hall");
  expect(saves.of("hall").failure).toBe("");

  const saving = saves.send(refusing, "hall", MARGINS);
  saves.forgetFailure("hall");
  expect(saves.of("hall").isSaving).toBe(true);
  await saving;
});

describe("without an answer", () => {
  const silent = hassWith(() => Promise.reject({ code: 3 }));
  const hall = (margins: Margins, marginsError?: string) =>
    ({ deviceId: "hall", margins, marginsError }) as ScheduledDisplay;

  it("nobody knows whether the margins were stored", async () => {
    const saves = new MarginSaves(vi.fn());
    const { noAnswer, margins } = strings.displays;

    expect(await saves.send(silent, "hall", MARGINS)).toBe(noAnswer);
    expect(saves.of("hall").failure).toBe(margins.noAnswer);
    saves.noteDisplays([
      hall({ ...MARGINS, top: 0 }),
      hall(MARGINS, "damaged"),
    ]);
    expect(saves.of("hall").failure).toBe(margins.noAnswer);
  });

  it("it is over once the display has them", async () => {
    const saves = new MarginSaves(vi.fn());
    await saves.send(silent, "hall", MARGINS);

    saves.noteDisplays([hall(MARGINS)]);

    expect(saves.of("hall")).toEqual({ isSaving: false, failure: "" });
  });
});
