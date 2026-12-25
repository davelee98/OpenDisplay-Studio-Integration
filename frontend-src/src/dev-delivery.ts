import { refusal } from "./dev-refusal";
import type { Delivery, DeliveryNews, HomeAssistant } from "./types";

type Tell = (news: DeliveryNews) => void;
/** Whose picture it is; the name of the card of "Find out which way up" is empty. */
type Sender = Pick<Delivery, "dashboardId" | "dashboardName">;
type Known = Pick<DeliveryNews, "latest" | "waiting">;

const DAY = 24 * 60 * 60 * 1000;
/** The backend outlives the page, so what it knows is kept while the page is loaded again. */
const STORAGE_KEY = "dev-deliveries";

/** The backend's memory of the pictures it sent, and OpenDisplay's queue behind it. */
export class MockDeliveries {
  private readonly listeners = new Map<string, Set<Tell>>();
  /** Whether every display sleeps, so that a picture waits until a test wakes it. */
  private readonly isAsleep: boolean;
  private readonly canSubscribe: boolean;

  constructor(isAsleep: boolean, canSubscribe: boolean) {
    this.isAsleep = isAsleep;
    this.canSubscribe = canSubscribe;
  }

  /** The connection of the harness is never lost. */
  public readonly addEventListener = (): void => undefined;
  public readonly removeEventListener = (): void => undefined;

  /** How many pages listen to the news about a display. */
  public listening(deviceId: string): number {
    return this.listeners.get(deviceId)?.size ?? 0;
  }

  public readonly subscribeMessage: HomeAssistant["connection"]["subscribeMessage"] =
    async (callback, message) => {
      if (!this.canSubscribe) {
        throw refusal("unknown_command", "Unknown command.");
      }
      const deviceId = String(message.device_id);
      const tell = callback as Tell;
      const listeners = this.listeners.get(deviceId) ?? new Set();
      this.listeners.set(deviceId, listeners.add(tell));
      tell({ ...this.known(deviceId), ended: null });
      return async () => {
        listeners.delete(tell);
      };
    };

  /** Sends a picture; one that still waits loses its place to the next that has to wait. */
  public send(deviceId: string, sender: Sender): Delivery {
    const { latest, waiting } = this.known(deviceId);
    const uploadId = (latest?.uploadId ?? 0) + 1;
    if (!this.isAsleep) {
      const delivered = this.settled(
        { ...sender, uploadId, status: "sending" },
        "delivered"
      );
      this.note(deviceId, { latest: delivered, waiting });
      return delivered;
    }
    const queued: Delivery = {
      ...sender,
      uploadId,
      status: "queued",
      expiresAt: new Date(Date.now() + DAY).toISOString(),
    };
    const [older] = waiting;
    this.note(
      deviceId,
      { latest: queued, waiting: [queued] },
      older && this.settled(older, "dropped", "replaced")
    );
    return queued;
  }

  /** Ends the wait of the picture for a display. */
  public end(
    deviceId: string,
    status: "delivered" | "dropped",
    reason?: Delivery["reason"]
  ): void {
    const { latest, waiting } = this.known(deviceId);
    const [picture] = waiting;
    if (!picture) return;
    const ended = this.settled(picture, status, reason);
    const isLatest = latest?.uploadId === ended.uploadId;
    this.note(
      deviceId,
      { latest: isLatest ? ended : latest, waiting: [] },
      ended
    );
  }

  private settled(
    delivery: Delivery,
    status: Delivery["status"],
    reason?: Delivery["reason"]
  ): Delivery {
    const settledAt = new Date().toISOString();
    return { ...delivery, status, settledAt, ...(reason && { reason }) };
  }

  private get stored(): Record<string, Known | undefined> {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}") as Record<
      string,
      Known | undefined
    >;
  }

  private known(deviceId: string): Known {
    return this.stored[deviceId] ?? { latest: null, waiting: [] };
  }

  private note(deviceId: string, known: Known, ended?: Delivery): void {
    const stored = { ...this.stored, [deviceId]: known };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    for (const tell of this.listeners.get(deviceId) ?? []) {
      tell({ ...known, ended: ended ?? null });
    }
  }
}
