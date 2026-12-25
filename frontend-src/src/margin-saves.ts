import { marginsFailure } from "./display-margins";
import { isUnanswered } from "./error-message";
import { strings } from "./strings";
import * as api from "./studio-api";
import type { HomeAssistant, Margins } from "./types";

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
  private readonly onChange: () => void;

  public constructor(onChange: () => void) {
    this.onChange = onChange;
  }

  public of(deviceId: string): MarginSave {
    return this.saves.get(deviceId) ?? NONE;
  }

  /** Stores margins. Says why that did not work, in words for any place of the panel. */
  public async send(
    hass: HomeAssistant,
    deviceId: string,
    margins: Margins
  ): Promise<string> {
    this.note(deviceId, { isSaving: true, failure: "" });
    try {
      await api.setDisplayMargins(hass, deviceId, margins);
      this.note(deviceId, NONE);
      return "";
    } catch (error) {
      const text = marginsFailure(error);
      const { noAnswerOnCard } = strings.displays;
      const failure = isUnanswered(error) ? noAnswerOnCard : text;
      this.note(deviceId, { isSaving: false, failure });
      return text;
    }
  }

  private note(deviceId: string, save: MarginSave): void {
    this.saves.set(deviceId, save);
    this.onChange();
  }
}
