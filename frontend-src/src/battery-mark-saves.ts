import { scheduleFailure } from "./display-schedules";
import { DisplaySaves } from "./display-saves";
import { strings } from "./strings";
import * as api from "./studio-api";
import type { ScheduledDisplay } from "./types";

/** Whether a low battery is shown in the pictures, on its way to the backend. */
export class BatteryMarkSaves extends DisplaySaves<boolean> {
  public constructor(onChange: () => void) {
    super(
      {
        store: api.setDisplayBatteryMark,
        isStored: ({ battery }, shown) => battery?.isMarkShown === shown,
        failureText: scheduleFailure,
        noAnswerOnCard: () => strings.displays.noAnswerOnCard,
        // An old error would contradict a mark that was changed elsewhere.
        told: ({ battery }) => String(battery?.isMarkShown),
      },
      onChange
    );
  }

  /** A display as it is once the last choice is stored, so that the switch does not wait. */
  public applyTo(display: ScheduledDisplay): ScheduledDisplay {
    const shown = this.valueOnItsWay(display.deviceId);
    if (shown === undefined || !display.battery) return display;
    return { ...display, battery: { ...display.battery, isMarkShown: shown } };
  }
}
