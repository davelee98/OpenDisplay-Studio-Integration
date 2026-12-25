import { expect, it, vi } from "vitest";
import { MarginSaves } from "./margin-saves";
import { strings } from "./strings";
import type { HomeAssistant } from "./types";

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
  expect(saves.of("hall")).toEqual({ isSaving: false, failure: refused });
  const again = saves.send(
    hassWith(async () => undefined),
    "hall",
    MARGINS
  );
  expect(saves.of("hall").failure).toBe("");
  await again;
});

it("points to the card if no answer came", async () => {
  const saves = new MarginSaves(vi.fn());
  const silent = hassWith(() => Promise.reject({ code: 3 }));
  const { noAnswer, noAnswerOnCard } = strings.displays;

  expect(await saves.send(silent, "hall", MARGINS)).toBe(noAnswer);
  expect(saves.of("hall").failure).toBe(noAnswerOnCard);
});
