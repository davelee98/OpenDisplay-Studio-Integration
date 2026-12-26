import { refusal } from "./dev-refusal";
import type { HomeAssistant, LastSend, SendsNews, SentPicture } from "./types";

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
  // A test that looks at the pictures says so.
  picture: null,
};

/** A picture of 800 x 480 with an arrow that points up, turned as the backend turns it. */
const drawnPicture = (rotation: number): string => {
  const isOnSide = rotation % 180 !== 0;
  const [width, height] = isOnSide ? [480, 800] : [800, 480];
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480">' +
    `<g transform="translate(400 240) rotate(${rotation}) ` +
    `translate(${-width / 2} ${-height / 2})">` +
    `<rect width="${width}" height="${height}" fill="white"/>` +
    `<path d="M${width / 2} 60l90 120h-180z" fill="red"/>` +
    `<text x="40" y="${height - 60}" font-size="64">12 °C</text></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

/** The harness's log of the last sends. It has only what a test puts into it. */
export class MockSends {
  private readonly listeners = new Map<string, Set<Tell>>();
  private readonly sends = new Map<string, LastSend[]>();
  private readonly pictures = new Map<string, Partial<SentPicture>>();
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

  /** What is told of the picture of a send from now on. Its entry stays as it is. */
  public setPicture(
    deviceId: string,
    sendId: string,
    changes: Partial<SentPicture>
  ): void {
    const key = `${deviceId}/${sendId}`;
    this.pictures.set(key, { ...this.pictures.get(key), ...changes });
  }

  /** The answer of `sent_picture`. */
  public picture(deviceId: string, sendId: string): SentPicture {
    const send = this.sends.get(deviceId)?.find(({ id }) => id === sendId);
    if (!send?.picture) throw refusal("not_found", "No such picture");
    if (send.picture !== "kept") throw refusal("picture_gone", send.picture);
    const known = this.pictures.get(`${deviceId}/${sendId}`) ?? {};
    const rotation = known.rotation ?? 0;
    return {
      rotation,
      picture: drawnPicture(rotation),
      digest: sendId,
      at: send.at,
      ...known,
    };
  }

  /** Notes that the picture of a send went out again. */
  public resend(deviceId: string, sendId: string, digest: string): LastSend {
    const picture = this.picture(deviceId, sendId);
    if (picture.digest !== digest) {
      throw refusal("picture_changed", "The entry has a newer picture now");
    }
    const sends = this.sends.get(deviceId) ?? [];
    const send = sends.find(({ id }) => id === sendId) ?? ENTRY;
    const now = new Date().toISOString();
    const again: LastSend = {
      ...send,
      id: `again-${sends.length}`,
      at: now,
      endedAt: now,
      cause: "resent",
      detail: picture.at,
      result: "delivered",
      reason: null,
      count: 1,
    };
    this.set(deviceId, [again, ...sends]);
    return again;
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
