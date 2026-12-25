import {
  changesToStore,
  scheduleFailure,
  scheduleOf,
} from "./display-schedules";
import * as api from "./studio-api";
import type { DisplaySchedule, HomeAssistant, ScheduledDisplay } from "./types";

interface Change {
  deviceId: string;
  changes: Partial<DisplaySchedule>;
}

/**
 * The changes that are on their way to the backend. Each is shown at once. When its answer
 * is there, what the backend tells counts again, whether it stored the change or not.
 */
export class ScheduleChanges {
  private sent: Change[] = [];
  private readonly failures = new Map<string, string>();
  private readonly onChange: () => void;

  public constructor(onChange: () => void) {
    this.onChange = onChange;
  }

  /** A display as it is once all its changes are stored. */
  public applyTo(display: ScheduledDisplay): ScheduledDisplay {
    const mine = this.sent.filter(
      ({ deviceId }) => deviceId === display.deviceId
    );
    if (mine.length === 0) return display;
    const schedule = Object.assign(
      { ...scheduleOf(display) },
      ...mine.map(({ changes }) => changes)
    ) as DisplaySchedule;
    return { ...display, schedule };
  }

  /** Why the last change for a display was not stored. */
  public failureOf(deviceId: string): string {
    return this.failures.get(deviceId) ?? "";
  }

  public async send(
    hass: HomeAssistant,
    display: ScheduledDisplay,
    change: Partial<DisplaySchedule>
  ): Promise<void> {
    const { deviceId } = display;
    const changes = changesToStore(this.applyTo(display), change);
    const sent = { deviceId, changes };
    this.sent = [...this.sent, sent];
    this.failures.delete(deviceId);
    this.onChange();
    try {
      await api.setDisplaySchedule(hass, deviceId, changes);
    } catch (error) {
      this.failures.set(deviceId, scheduleFailure(error));
    }
    this.sent = this.sent.filter((one) => one !== sent);
    this.onChange();
  }
}
