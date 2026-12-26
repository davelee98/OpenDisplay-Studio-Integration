import { codeFrom, isUnanswered } from "./error-message";
import type { HomeAssistant, ScheduledDisplay } from "./types";

/** What became of the last value that was stored for a display. */
export interface DisplaySave {
  isSaving: boolean;
  /** Why it was not stored. */
  failure: string;
  /** What the backend calls that. There is none if no answer came. */
  code?: string;
}

/** What differs between the values that a display can have. */
interface SaveKind<Value> {
  store: (hass: HomeAssistant, deviceId: string, value: Value) => Promise<void>;
  /** Whether the display has this value now, as the backend tells it. */
  isStored: (display: ScheduledDisplay, value: Value) => boolean;
  /** Why it was not stored, in words for any place of the panel. */
  failureText: (error: unknown) => string;
  /** What is said beside the setting when no answer came. */
  noAnswerHere: () => string;
  /** What the display has, as text. If given, a failure is forgotten once that is another. */
  told?: (display: ScheduledDisplay) => string;
}

export const NO_SAVE: DisplaySave = { isSaving: false, failure: "" };

/**
 * The values of one kind that are on their way to the backend, one save for each display. The
 * backend stores them in their order, so the last one decides what became of it.
 */
export class DisplaySaves<Value> {
  private readonly saves = new Map<string, DisplaySave>();
  /** The last value of each display that has no answer yet. */
  private readonly onTheirWay = new Map<string, { value: Value }>();
  /** The values that got no answer. They may be stored. */
  private readonly unsure = new Map<string, Value>();
  /** What each display had when it was last told. */
  private readonly lastTold = new Map<string, string>();
  private readonly kind: SaveKind<Value>;
  private readonly onChange: () => void;

  public constructor(kind: SaveKind<Value>, onChange: () => void) {
    this.kind = kind;
    this.onChange = onChange;
  }

  public of(deviceId: string): DisplaySave {
    return this.saves.get(deviceId) ?? NO_SAVE;
  }

  /** For a failure that was told elsewhere, or whose value the user gave up. */
  public forgetFailure(deviceId: string): void {
    if (!this.of(deviceId).failure) return;
    this.unsure.delete(deviceId);
    this.note(deviceId, NO_SAVE);
  }

  public valueOnItsWay(deviceId: string): Value | undefined {
    return this.onTheirWay.get(deviceId)?.value;
  }

  /**
   * Forgets the failures that what the displays have now shows to be over. Only for news that
   * just came: older ones would take a value that was there before for an answer.
   */
  public noteDisplays(displays: ScheduledDisplay[]): void {
    for (const display of displays) {
      const { deviceId } = display;
      const isAnother = this.isAnotherNow(display);
      const isOver = isAnother || this.isStoredNow(display);
      if (!isOver || this.of(deviceId).isSaving) continue;
      this.unsure.delete(deviceId);
      this.saves.delete(deviceId);
    }
  }

  /** A save without an answer worked after all if the display has its value now. */
  private isStoredNow(display: ScheduledDisplay): boolean {
    const sent = this.unsure.get(display.deviceId);
    return sent !== undefined && this.kind.isStored(display, sent);
  }

  /** Whether the display has something else than when it was last told. */
  private isAnotherNow(display: ScheduledDisplay): boolean {
    const told = this.kind.told?.(display);
    if (told === undefined) return false;
    const before = this.lastTold.get(display.deviceId);
    this.lastTold.set(display.deviceId, told);
    return before !== undefined && before !== told;
  }

  /**
   * Stores a value. Says why that did not work, in words for any place of the panel, but
   * nothing if a newer value took its place meanwhile.
   */
  public async send(
    hass: HomeAssistant,
    deviceId: string,
    value: Value
  ): Promise<string> {
    const { store, failureText, noAnswerHere } = this.kind;
    const sent = { value };
    this.onTheirWay.set(deviceId, sent);
    this.unsure.delete(deviceId);
    this.note(deviceId, { isSaving: true, failure: "" });
    try {
      await store(hass, deviceId, value);
      if (this.isLast(deviceId, sent)) this.note(deviceId, NO_SAVE);
      return "";
    } catch (error) {
      const text = failureText(error);
      if (!this.isLast(deviceId, sent)) return "";
      const isUnsure = isUnanswered(error);
      if (isUnsure) this.unsure.set(deviceId, value);
      const failure = isUnsure ? noAnswerHere() : text;
      const code = codeFrom(error);
      this.note(deviceId, { isSaving: false, failure, code });
      return text;
    }
  }

  /** Whether nothing newer is on its way. If so, that has its answer now. */
  private isLast(deviceId: string, sent: { value: Value }): boolean {
    const isLast = this.onTheirWay.get(deviceId) === sent;
    if (isLast) this.onTheirWay.delete(deviceId);
    return isLast;
  }

  private note(deviceId: string, save: DisplaySave): void {
    this.saves.set(deviceId, save);
    this.onChange();
  }
}
