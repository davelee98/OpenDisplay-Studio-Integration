import { expect, it, vi } from "vitest";
import { BatteryMarkSaves } from "./battery-mark-saves";
import { strings } from "./strings";
import type { HomeAssistant, ScheduledDisplay } from "./types";

const hall = (isMarkShown: boolean) =>
  ({
    deviceId: "hall",
    battery: { level: 80, isLow: false, isMarkShown },
  }) as ScheduledDisplay;

/** Home Assistant that answers each command only when the test says so. */
const slowHass = () => {
  const answers: Array<{ accept: () => void; refuse: (why: unknown) => void }> =
    [];
  const callWS = vi.fn(
    () =>
      new Promise<void>((accept, refuse) => {
        answers.push({ accept: () => accept(), refuse });
      })
  );
  return { hass: { callWS } as unknown as HomeAssistant, callWS, answers };
};

const isShown = (saves: BatteryMarkSaves, stored: boolean) =>
  saves.applyTo(hall(stored)).battery?.isMarkShown;

it("shows the choice at once, and what is stored after a refusal", async () => {
  const saves = new BatteryMarkSaves(vi.fn());
  const { hass, callWS, answers } = slowHass();
  const send = saves.send(hass, "hall", false);

  expect(callWS).toHaveBeenCalledWith({
    type: "opendisplay_studio/set_display_battery_mark",
    device_id: "hall",
    shown: false,
  });
  expect(isShown(saves, true)).toBe(false);
  answers[0].refuse({ code: "display_unknown" });

  const text = strings.displays.failures.display_unknown;
  expect(await send).toBe(text);
  expect(isShown(saves, true)).toBe(true);
  expect(saves.of("hall").failure).toBe(text);
});

it("changes nothing of a display without a battery", () => {
  const saves = new BatteryMarkSaves(vi.fn());
  void saves.send(slowHass().hass, "attic", false);
  const attic = { deviceId: "attic", battery: null } as ScheduledDisplay;

  expect(saves.applyTo(attic)).toBe(attic);
});

it.each(["accept", "refuse"] as const)(
  "lets the last of two choices decide if the first is answered with %s",
  async (answer) => {
    const saves = new BatteryMarkSaves(vi.fn());
    const { hass, answers } = slowHass();
    const off = saves.send(hass, "hall", false);
    const on = saves.send(hass, "hall", true);
    answers[0][answer]({ code: "save_unconfirmed" });
    // Nobody has to know what became of a choice that another one replaced.
    expect(await off).toBe("");

    // The backend tells of the first, and the second is still on its way.
    expect(isShown(saves, false)).toBe(true);
    expect(saves.of("hall")).toEqual({ isSaving: true, failure: "" });
    answers[1].refuse({ code: "display_unknown" });
    await on;

    expect(isShown(saves, false)).toBe(false);
    expect(saves.of("hall").failure).toBe(
      strings.displays.failures.display_unknown
    );
  }
);

it("doubts a choice without an answer until the display has it", async () => {
  const saves = new BatteryMarkSaves(vi.fn());
  const { hass, answers } = slowHass();
  saves.noteDisplays([hall(true)]);
  const send = saves.send(hass, "hall", false);
  answers[0].refuse({ code: 3 });
  await send;

  saves.noteDisplays([hall(true)]);
  expect(saves.of("hall").failure).toBe(strings.displays.noAnswerOnCard);
  saves.noteDisplays([hall(false)]);
  expect(saves.of("hall").failure).toBe("");
});

it("tells only once that the connection broke", async () => {
  const saves = new BatteryMarkSaves(vi.fn());
  const { hass, answers } = slowHass();
  const both = [
    saves.send(hass, "hall", false),
    saves.send(hass, "hall", true),
  ];
  for (const { refuse } of answers) refuse({ code: 3 });

  expect((await Promise.all(both)).filter(Boolean)).toHaveLength(1);
});

it("forgets an old refusal once the mark is changed elsewhere", async () => {
  const saves = new BatteryMarkSaves(vi.fn());
  const { hass, answers } = slowHass();
  saves.noteDisplays([hall(true)]);
  const send = saves.send(hass, "hall", true);
  answers[0].refuse({ code: "save_unconfirmed" });
  await send;
  saves.noteDisplays([hall(true)]);
  expect(saves.of("hall").failure).not.toBe("");
  saves.noteDisplays([hall(false)]);

  expect(saves.of("hall").failure).toBe("");
});

it("believes news that came before the connection broke", async () => {
  const saves = new BatteryMarkSaves(vi.fn());
  const { hass, answers } = slowHass();
  saves.noteDisplays([hall(true)]);
  const send = saves.send(hass, "hall", false);
  saves.noteDisplays([hall(false)]);
  answers[0].refuse({ code: 3 });
  await send;
  saves.noteDisplays([hall(false)]);

  expect(saves.of("hall").failure).toBe("");
});
