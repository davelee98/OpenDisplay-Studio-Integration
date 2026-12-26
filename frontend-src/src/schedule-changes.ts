import {
  changesToStore,
  scheduleFailure,
  scheduleOf,
} from "./display-schedules";
import { isUnanswered } from "./error-message";
import { strings } from "./strings";
import * as api from "./studio-api";
import type { DisplaySchedule, HomeAssistant, ScheduledDisplay } from "./types";

interface Change {
  deviceId: string;
  changes: Partial<DisplaySchedule>;
}

interface Failure extends Change {
  text: string;
  /** No answer came, so the change may be stored. */
  isUnsure: boolean;
}

/** Whether a display has everything that was to be changed. */
const hasAll = (
  display: ScheduledDisplay,
  changes: Partial<DisplaySchedule>
): boolean => {
  const schedule = scheduleOf(display);
  return (
    JSON.stringify({ ...schedule, ...changes }) === JSON.stringify(schedule)
  );
};

/**
 * The changes that are on their way to the backend. Each is shown at once. When its answer
 * is there, what the backend tells counts again, whether it stored the change or not.
 */
export class ScheduleChanges {
  private sent: Change[] = [];
  private readonly failures = new Map<string, Failure>();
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
    return { ...display, schedule, error: undefined };
  }

  /** Why the last change for a display was not stored. */
  public failureOf(deviceId: string): string {
    const failure = this.failures.get(deviceId);
    if (!failure) return "";
    return failure.isUnsure ? strings.displays.noAnswerHere : failure.text;
  }

  /** For a failure that was told elsewhere. */
  public forgetFailure(deviceId: string): void {
    if (this.failures.delete(deviceId)) this.onChange();
  }

  /** The backend just told how the displays are. A change that nobody answered may be stored. */
  public noteDisplays(displays: ScheduledDisplay[]): void {
    for (const display of displays) {
      const failure = this.failures.get(display.deviceId);
      if (failure?.isUnsure && hasAll(display, failure.changes)) {
        this.failures.delete(display.deviceId);
      }
    }
  }

  /** Stores a change. Says why that did not work, in words for any place of the panel. */
  public async send(
    hass: HomeAssistant,
    display: ScheduledDisplay,
    change: Partial<DisplaySchedule>
  ): Promise<string> {
    const { deviceId } = display;
    const changes = changesToStore(this.applyTo(display), change);
    const sent = { deviceId, changes };
    this.sent = [...this.sent, sent];
    this.failures.delete(deviceId);
    this.onChange();
    let text = "";
    try {
      await api.setDisplaySchedule(hass, deviceId, changes);
    } catch (error) {
      text = scheduleFailure(error);
      const isUnsure = isUnanswered(error);
      this.failures.set(deviceId, { ...sent, text, isUnsure });
    }
    this.sent = this.sent.filter((one) => one !== sent);
    this.onChange();
    return text;
  }
}
