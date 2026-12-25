import { refusal } from "./dev-refusal";
import type {
  Dashboard,
  DisplayDevice,
  DisplaySchedule,
  DisplaysNews,
  HomeAssistant,
  ScheduledDisplay,
} from "./types";

type Tell = (news: DisplaysNews) => void;

const NO_SCHEDULE: DisplaySchedule = {
  dashboardId: null,
  automatic: false,
  minimumMinutes: null,
  longestMinutes: null,
  quietHours: null,
};

const KEYS = Object.keys(NO_SCHEDULE) as Array<keyof DisplaySchedule>;

/** The harness's memory of what each display shows by itself. Nothing is ever sent by it. */
export class MockDisplays {
  private readonly listeners = new Set<Tell>();
  private readonly known = new Map<string, Partial<ScheduledDisplay>>();
  private readonly devices: () => DisplayDevice[];
  private readonly dashboards: () => Dashboard[];
  private isUnreadable = false;
  private isRefusing = false;

  constructor(devices: () => DisplayDevice[], dashboards: () => Dashboard[]) {
    this.devices = devices;
    this.dashboards = dashboards;
  }

  public readonly subscribe: HomeAssistant["connection"]["subscribeMessage"] =
    async (callback) => {
      if (this.isRefusing) throw refusal("unknown_command", "Unknown command.");
      const tell = callback as Tell;
      this.listeners.add(tell);
      tell(this.news());
      return async () => {
        this.listeners.delete(tell);
      };
    };

  public get listening(): number {
    return this.listeners.size;
  }

  /** What a display is like from now on, as if the backend found that out. */
  public change(deviceId: string, changes: Partial<ScheduledDisplay>): void {
    this.known.set(deviceId, { ...this.known.get(deviceId), ...changes });
    this.tell();
  }

  /** The file with the schedules cannot be read. */
  public loseSchedules(): void {
    this.isUnreadable = true;
    this.tell();
  }

  /** Home Assistant does not know the command, as while it starts. */
  public refuse(isRefusing: boolean): void {
    this.isRefusing = isRefusing;
  }

  public setSchedule(message: Record<string, unknown>): {
    schedule: DisplaySchedule;
  } {
    const deviceId = String(message.device_id);
    const display = this.news().displays.find(
      (one) => one.deviceId === deviceId
    );
    if (!display) throw refusal("display_unknown", "Unknown display");
    if (this.isUnreadable) throw refusal("save_unconfirmed", "Not readable");
    const changes = Object.fromEntries(
      KEYS.filter((key) => key in message).map((key) => [key, message[key]])
    ) as Partial<DisplaySchedule>;
    if (changes.dashboardId) this.check(changes.dashboardId);
    const before = display.schedule ?? NO_SCHEDULE;
    const isFirst = before.dashboardId === null && changes.dashboardId;
    const schedule: DisplaySchedule = {
      ...before,
      ...(isFirst && { automatic: true }),
      ...changes,
    };
    const { minimumMinutes, longestMinutes } = schedule;
    const shortest = minimumMinutes ?? display.defaults.minimumMinutes;
    if (longestMinutes !== null && longestMinutes < shortest) {
      throw refusal("invalid_schedule", "longestMinutes is too short");
    }
    this.change(deviceId, { schedule, error: undefined });
    return { schedule };
  }

  private check(dashboardId: string): void {
    const dashboard = this.dashboards().find(({ id }) => id === dashboardId);
    if (!dashboard) throw refusal("dashboard_unknown", "Unknown dashboard");
    if (dashboard.status !== "ready") {
      throw refusal("dashboard_draft", "This dashboard is a Draft");
    }
  }

  private news(): DisplaysNews {
    const displays = this.devices().map(
      ({ id, name, width, height }): ScheduledDisplay => ({
        deviceId: id,
        name,
        isLoaded: true,
        width,
        height,
        power: "battery",
        schedule: null,
        defaults: { minimumMinutes: 15, longestMinutes: 60 },
        pending: null,
        ...this.known.get(id),
      })
    );
    if (!this.isUnreadable) return { displays };
    return {
      displays: displays.map((display) => ({ ...display, schedule: null })),
      error: "schedules_unreadable",
    };
  }

  private tell(): void {
    for (const tell of this.listeners) tell(structuredClone(this.news()));
  }
}
