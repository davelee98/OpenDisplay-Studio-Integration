import { refusal } from "./dev-refusal";
import type { HomeAssistant, LastSend, SendsNews } from "./types";

type Tell = (news: SendsNews) => void;

const ENTRY: LastSend = {
  id: "",
  at: "",
  endedAt: null,
  dashboardId: "day",
  dashboardName: "My day",
  cause: "person",
  detail: null,
  result: "delivered",
  reason: null,
  words: null,
  count: 1,
  picture: "kept",
};

/** The harness's log of the last sends. It has only what a test puts into it. */
export class MockSends {
  private readonly listeners = new Map<string, Set<Tell>>();
  private readonly sends = new Map<string, LastSend[]>();
  private isRefusing = false;
  private isSilent = false;

  public readonly subscribe: HomeAssistant["connection"]["subscribeMessage"] =
    async (callback, message) => {
      if (this.isRefusing) throw refusal("unknown_command", "Unknown command.");
      const deviceId = String(message.device_id);
      const tell = callback as Tell;
      const listeners = this.listeners.get(deviceId) ?? new Set();
      this.listeners.set(deviceId, listeners.add(tell));
      if (!this.isSilent) tell(this.news(deviceId));
      return async () => {
        listeners.delete(tell);
      };
    };

  public listening(deviceId: string): number {
    return this.listeners.get(deviceId)?.size ?? 0;
  }

  /** The log of a display from now on, the newest first. */
  public set(deviceId: string, sends: Array<Partial<LastSend>>): void {
    this.sends.set(
      deviceId,
      sends.map((send) => ({ ...ENTRY, ...send }))
    );
    for (const tell of this.listeners.get(deviceId) ?? []) {
      tell(this.news(deviceId));
    }
  }

  /** Home Assistant does not know the command, as while it starts. */
  public refuse(isRefusing: boolean): void {
    this.isRefusing = isRefusing;
  }

  /** The first answer is late: nothing is told until the log is set. */
  public beLate(): void {
    this.isSilent = true;
  }

  private news(deviceId: string): SendsNews {
    return { sends: structuredClone(this.sends.get(deviceId) ?? []) };
  }
}
