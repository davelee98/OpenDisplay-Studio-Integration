import { hasSameMargins, marginsFailure } from "./display-margins";
import { isUnanswered } from "./error-message";
import { strings } from "./strings";
import * as api from "./studio-api";
import type { HomeAssistant, Margins, ScheduledDisplay } from "./types";

/** What became of the margins that were last saved for a display. */
export interface MarginSave {
  isSaving: boolean;
  /** Why they were not stored. */
  failure: string;
}

const NONE: MarginSave = { isSaving: false, failure: "" };

/** The margins that are on their way to the backend, one save for each display. */
export class MarginSaves {
  private readonly saves = new Map<string, MarginSave>();
  /** The margins that got no answer. They may be stored. */
  private readonly unsure = new Map<string, Margins>();
  private readonly onChange: () => void;

  public constructor(onChange: () => void) {
    this.onChange = onChange;
  }

  public of(deviceId: string): MarginSave {
    return this.saves.get(deviceId) ?? NONE;
  }

  /** A save without an answer worked after all if the display has its margins now. */
  public noteDisplays(displays: ScheduledDisplay[]): void {
    for (const { deviceId, margins, marginsError } of displays) {
      const sent = this.unsure.get(deviceId);
      if (!sent || marginsError || !hasSameMargins(sent, margins)) continue;
      this.unsure.delete(deviceId);
      this.saves.delete(deviceId);
    }
  }

  /** Stores margins. Says why that did not work, in words for any place of the panel. */
  public async send(
    hass: HomeAssistant,
    deviceId: string,
    margins: Margins
  ): Promise<string> {
    this.unsure.delete(deviceId);
    this.note(deviceId, { isSaving: true, failure: "" });
    try {
      await api.setDisplayMargins(hass, deviceId, margins);
      this.note(deviceId, NONE);
      return "";
    } catch (error) {
      const text = marginsFailure(error);
      const isUnsure = isUnanswered(error);
      if (isUnsure) this.unsure.set(deviceId, margins);
      const failure = isUnsure ? strings.displays.margins.noAnswer : text;
      this.note(deviceId, { isSaving: false, failure });
      return text;
    }
  }

  private note(deviceId: string, save: MarginSave): void {
    this.saves.set(deviceId, save);
    this.onChange();
  }
}
