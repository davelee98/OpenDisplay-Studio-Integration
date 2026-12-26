import { expect, it, vi } from "vitest";
import { RuleSaves } from "./rule-saves";
import { strings } from "./strings";
import type {
  DisplayRule,
  HomeAssistant,
  RunningRule,
  ScheduledDisplay,
} from "./types";

const rule = (id: string, values: Partial<DisplayRule> = {}): DisplayRule => ({
  id,
  name: `Rule ${id}`,
  enabled: true,
  triggers: [],
  show: { dashboardId: null },
  forMinutes: null,
  until: null,
  urgent: false,
  ...values,
});
const hall = (
  rules: DisplayRule[],
  running: RunningRule | null = null
): ScheduledDisplay =>
  ({ deviceId: "hall", rules, running }) as unknown as ScheduledDisplay;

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
const turn = (one: DisplayRule, enabled: boolean) =>
  ({ type: "store", rule: { ...one, enabled } }) as const;
const enabledIn = (display: ScheduledDisplay) =>
  display.rules.map((one) => "enabled" in one && one.enabled);

it("sends each command with what it needs", () => {
  const saves = new RuleSaves(vi.fn());
  const { hass, callWS } = slowHass();
  void saves.send(hass, "hall", turn(rule("a"), false));
  void saves.send(hass, "hall", { type: "delete", id: "a", name: "Rule a" });
  void saves.send(hass, "hall", { type: "end" });

  expect(callWS.mock.calls).toEqual([
    [
      {
        type: "opendisplay_studio/set_display_rule",
        device_id: "hall",
        rule: rule("a", { enabled: false }),
      },
    ],
    [
      {
        type: "opendisplay_studio/delete_display_rule",
        device_id: "hall",
        rule_id: "a",
      },
    ],
    [{ type: "opendisplay_studio/end_display_rules", device_id: "hall" }],
  ]);
});

it("keeps the last of two quick turns, whatever the first answer is", async () => {
  const saves = new RuleSaves(vi.fn());
  const { hass, answers } = slowHass();
  const told = hall([rule("a")]);
  const off = saves.send(hass, "hall", turn(rule("a"), false));
  expect(enabledIn(saves.applyTo(told))).toEqual([false]);
  const on = saves.send(hass, "hall", turn(rule("a"), true));
  answers[0].accept();
  await off;

  expect(
    enabledIn(saves.applyTo(hall([rule("a", { enabled: false })])))
  ).toEqual([true]);
  answers[1].accept();
  expect(await on).toBe("");
});

it("keeps two rules apart, and names the one that failed", async () => {
  const saves = new RuleSaves(vi.fn());
  const { hass, answers } = slowHass();
  const told = hall([rule("a"), rule("b")]);
  const first = saves.send(hass, "hall", turn(rule("a"), false));
  const second = saves.send(hass, "hall", turn(rule("b"), false));
  expect(enabledIn(saves.applyTo(told))).toEqual([false, false]);
  answers[1].accept();
  await second;
  answers[0].refuse({ code: "save_unconfirmed" });

  const text = `Rule “Rule a”: ${strings.displays.failures.save_unconfirmed}`;
  expect(await first).toBe(text);
  expect(saves.of("hall").failures).toEqual([text]);
  expect(enabledIn(saves.applyTo(told))).toEqual([true, true]);
  expect(saves.of("attic").failures).toEqual([]);
});

it("applies a turn to what is told now, not to what was told then", () => {
  const saves = new RuleSaves(vi.fn());
  void saves.send(slowHass().hass, "hall", turn(rule("a"), false));
  const edited = rule("a", { name: "Edited elsewhere", forMinutes: 5 });

  expect(saves.applyTo(hall([edited])).rules).toEqual([
    { ...edited, enabled: false },
  ]);
});

it.each([true, false])(
  "without an answer, and stored: %s",
  async (isStored) => {
    const saves = new RuleSaves(vi.fn());
    const { hass, answers } = slowHass();
    const send = saves.send(hass, "hall", turn(rule("a"), false));
    answers[0].refuse(new Error("lost"));
    await send;
    saves.noteDisplays([hall([rule("a", { enabled: !isStored })])]);

    expect(saves.of("hall").failures).toEqual(
      isStored ? [] : [`Rule “Rule a”: ${strings.displays.noAnswerHere}`]
    );
  }
);

it("still says that a rule was deleted once it is gone, until that is forgotten", async () => {
  const saves = new RuleSaves(vi.fn());
  const { hass, answers } = slowHass();
  saves.noteDisplays([hall([rule("a"), rule("b")])]);
  const send = saves.send(hass, "hall", turn(rule("a"), false));
  // The news of the deletion and the refusal can come in either order.
  saves.noteDisplays([hall([rule("a"), rule("b")])]);
  answers[0].refuse({ code: "rule_unknown" });
  await send;
  saves.noteDisplays([hall([rule("b")])]);
  saves.noteDisplays([hall([rule("b")])]);
  const text = "Rule “Rule a”: This rule was already deleted.";
  expect(saves.of("hall").failures).toEqual([text]);

  // Another rule can be saved on its page, where nobody sees this.
  void saves.send(hass, "hall", turn(rule("b"), false));
  saves.forgetFailure("hall", "b");
  expect(saves.of("hall").failures).toEqual([text]);
  saves.forgetFailure("hall");
  expect(saves.of("hall").failures).toEqual([]);
});

it("forgets another failure once the rule is another or gone", async () => {
  for (const next of [[rule("a", { name: "New" })], []]) {
    const saves = new RuleSaves(vi.fn());
    const { hass, answers } = slowHass();
    saves.noteDisplays([hall([rule("a")])]);
    const send = saves.send(hass, "hall", turn(rule("a"), false));
    answers[0].refuse({ code: "save_unconfirmed" });
    await send;
    expect(saves.of("hall").failures).toHaveLength(1);
    saves.noteDisplays([hall(next)]);
    expect(saves.of("hall").failures).toEqual([]);
  }
});

it("knows what is being deleted or ended", async () => {
  const saves = new RuleSaves(vi.fn());
  const { hass, answers } = slowHass();
  void saves.send(hass, "hall", { type: "delete", id: "a", name: "Rule a" });
  const end = saves.send(hass, "hall", { type: "end" });
  expect(saves.of("hall").isDeleting("a")).toBe(true);
  expect(saves.of("hall").isDeleting("b")).toBe(false);
  expect(saves.of("hall").isEnding).toBe(true);
  answers[1].refuse({ code: "display_unknown" });

  expect(await end).toBe(strings.displays.failures.display_unknown);
  expect(saves.of("hall").isEnding).toBe(false);
  saves.forgetFailure("hall");
  expect(saves.of("hall").failures).toEqual([]);
});
