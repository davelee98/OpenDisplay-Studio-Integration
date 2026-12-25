import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeliveryWatch } from "./delivery-watch";
import { dashboardWith } from "./test-support";
import type { Dashboard, Delivery, DeliveryNews, HomeAssistant } from "./types";

const EXPIRY = "2026-12-25T18:20:00+00:00";
const picture = (
  uploadId: number,
  status: Delivery["status"],
  changes: Partial<Delivery> = {}
): Delivery => ({
  uploadId,
  dashboardId: "hall",
  dashboardName: "Hall",
  status,
  ...changes,
});
const QUEUED = picture(1, "queued", { expiresAt: EXPIRY });
const ARRIVED = picture(1, "delivered", {
  expiresAt: EXPIRY,
  settledAt: EXPIRY,
});
const WAITS: DeliveryNews = { latest: QUEUED, waiting: [QUEUED], ended: null };
const ENDED: DeliveryNews = { latest: ARRIVED, waiting: [], ended: ARRIVED };

/** One subscription of the panel, and whether it was ended. */
interface Subscription {
  message: Record<string, unknown>;
  tell: (news: DeliveryNews) => void;
  isEnded: boolean;
}

let subscriptions: Subscription[];
let isRefused: boolean;
/** A subscription that is asked for without a connection, until there is one. */
let connected: Promise<void> | undefined;
let changes: number;
let listeners: Map<string, () => void>;
let hass: HomeAssistant;
let watch: DeliveryWatch;

const dashboardOn = (deviceId: string | null, id = "hall"): Dashboard => {
  const dashboard = { ...dashboardWith(), id };
  return { ...dashboard, display: { ...dashboard.display, deviceId } };
};
const text = (): string => watch.message(hass)?.text ?? "";
/** Holds subscriptions back until what is returned is called. */
const waitForConnection = (): (() => void) => {
  let connect = (): void => undefined;
  connected = new Promise((resolve) => {
    connect = resolve;
  });
  return () => connect();
};
const settle = () => vi.advanceTimersByTimeAsync(0);
const answer = (delivery: Delivery) => ({
  delivery,
  sourcePrompts: [],
  isReplaced: false,
});

beforeEach(() => {
  vi.useFakeTimers();
  subscriptions = [];
  isRefused = false;
  connected = undefined;
  listeners = new Map();
  changes = 0;
  const connection: HomeAssistant["connection"] = {
    addEventListener: (name, listener) => void listeners.set(name, listener),
    removeEventListener: (name) => void listeners.delete(name),
    subscribeMessage: async (tell, message) => {
      const subscription: Subscription = {
        message,
        tell: (news) => tell(news as never),
        isEnded: false,
      };
      subscriptions.push(subscription);
      await connected;
      if (isRefused) throw { code: "unknown_command", message: "unknown" };
      return async () => {
        subscription.isEnded = true;
      };
    },
  };
  hass = { language: "en", callWS: vi.fn(), connection };
  watch = new DeliveryWatch(() => {
    changes += 1;
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the subscription", () => {
  it("is one for the display of the open dashboard", async () => {
    watch.follow(hass, dashboardOn("hallway"));
    watch.follow({ ...hass }, dashboardOn("hallway"));
    await settle();

    expect(subscriptions.map(({ message }) => message)).toEqual([
      {
        type: "opendisplay_studio/subscribe_delivery",
        device_id: "hallway",
      },
    ]);
  });

  it("is not made without a device, a dashboard or Home Assistant", () => {
    watch.follow(hass, dashboardOn(null));
    watch.follow(hass, undefined);
    watch.follow(undefined, dashboardOn("hallway"));

    expect(subscriptions).toEqual([]);
  });

  it.each([
    ["another display", dashboardOn("kitchen"), 2],
    ["another dashboard", dashboardOn("hallway", "other"), 2],
    ["no display", dashboardOn(null), 1],
    ["no dashboard", undefined, 1],
  ])("ends with %s, and what it said goes", async (_name, next, count) => {
    watch.follow(hass, dashboardOn("hallway"));
    subscriptions[0].tell(WAITS);
    expect(text()).toContain("waiting");

    watch.follow(hass, next);
    await settle();
    subscriptions[0].tell(WAITS);

    expect(subscriptions[0].isEnded).toBe(true);
    expect(subscriptions).toHaveLength(count);
    expect(text()).toBe("");
  });

  it("leaves no end of a wait behind for another display", async () => {
    watch.follow(hass, dashboardOn("hallway"));
    subscriptions[0].tell(WAITS);
    subscriptions[0].tell(ENDED);
    expect(text()).toContain("The waiting picture arrived");

    watch.follow(hass, dashboardOn("kitchen"));

    expect(text()).toBe("");
  });

  it("tells times in the time zone of the profile", () => {
    vi.setSystemTime(EXPIRY);
    watch.follow(hass, dashboardOn("hallway"));
    subscriptions[0].tell(WAITS);
    subscriptions[0].tell(ENDED);
    hass = {
      ...hass,
      locale: { language: "en", time_format: "24", time_zone: "server" },
      config: { time_zone: "Asia/Kathmandu" },
    };

    // 18:20 UTC is five hours and 45 minutes earlier.
    expect(text()).toContain("arrived at 00:05");
  });

  it("ends while the panel is away, which then still learns what happened", async () => {
    watch.follow(hass, dashboardOn("hallway"));
    subscriptions[0].tell(WAITS);
    watch.pause();
    await settle();
    expect(subscriptions[0].isEnded).toBe(true);

    watch.follow(hass, dashboardOn("hallway"));
    subscriptions[1].tell({ ...ENDED, ended: null });

    expect(text()).toContain("The waiting picture arrived");
  });

  it("is not tried again and again when it is refused", async () => {
    isRefused = true;
    watch.follow(hass, dashboardOn("hallway"));
    await settle();
    watch.follow(hass, dashboardOn("hallway"));
    watch.pause();
    await settle();

    expect(subscriptions).toHaveLength(1);
  });

  it("tells the panel of every change", () => {
    watch.follow(hass, dashboardOn("hallway"));
    const before = changes;
    subscriptions[0].tell(WAITS);
    subscriptions[0].tell(ENDED);

    expect(changes).toBe(before + 2);
  });
});

describe("a lost connection", () => {
  const reconnect = () => {
    listeners.get("disconnected")?.();
    listeners.get("ready")?.();
  };

  it("is followed by a subscription of our own, and no old one is ended", async () => {
    watch.follow(hass, dashboardOn("hallway"));
    await settle();
    subscriptions[0].tell(WAITS);
    listeners.get("disconnected")?.();
    expect(text()).toBe("");

    listeners.get("ready")?.();
    expect(subscriptions).toHaveLength(2);
    subscriptions[1].tell({ ...ENDED, ended: null });
    await settle();

    expect(text()).toContain("The waiting picture arrived");
    // Its number may be that of another subscription in the new connection.
    expect(subscriptions[0].isEnded).toBe(false);
  });

  it("leaves no old wait when nobody answers after a restart", async () => {
    watch.follow(hass, dashboardOn("hallway"));
    subscriptions[0].tell(WAITS);
    isRefused = true;
    reconnect();
    await settle();
    expect(text()).toBe("");

    watch.beginSend().answer(answer(QUEUED));
    expect(text()).toContain("The display is asleep");
  });

  it("is made up for with the next send", async () => {
    isRefused = true;
    watch.follow(hass, dashboardOn("hallway"));
    await settle();
    isRefused = false;
    watch.beginSend();
    subscriptions[1].tell(WAITS);

    expect(text()).toContain("The display is asleep");
  });

  it.each([
    ["a dashboard is opened", false],
    ["something is sent", true],
  ])("leaves one subscription when %s meanwhile", async (_name, isSend) => {
    if (isSend) watch.follow(hass, dashboardOn("hallway"));
    await settle();
    listeners.get("disconnected")?.();
    const connect = waitForConnection();
    if (isSend) watch.beginSend();
    else watch.follow(hass, dashboardOn("hallway"));
    const [early] = subscriptions.slice(-1);

    connect();
    listeners.get("ready")?.();
    await settle();
    const [renewed] = subscriptions.slice(-1);
    expect(early.isEnded).toBe(true);
    expect(renewed.isEnded).toBe(false);

    watch.follow(hass, dashboardOn("kitchen", "other"));
    await settle();
    early.tell(WAITS);
    renewed.tell(WAITS);
    expect(renewed.isEnded).toBe(true);
    expect(text()).toBe("");
  });

  it("ends a subscription that is granted only after the next loss", async () => {
    const connect = waitForConnection();
    watch.follow(hass, dashboardOn("hallway"));
    listeners.get("disconnected")?.();
    connect();
    await settle();
    subscriptions[0].tell(WAITS);

    expect(subscriptions[0].isEnded).toBe(true);
    expect(text()).toBe("");
  });

  it("keeps the new subscription when an earlier one is refused late", async () => {
    const connect = waitForConnection();
    watch.follow(hass, dashboardOn("hallway"));
    connected = undefined;
    listeners.get("ready")?.();
    await settle();
    subscriptions[1].tell(WAITS);
    isRefused = true;
    connect();
    await settle();

    expect(text()).toContain("The display is asleep");
  });

  it("does not matter once the panel is gone", () => {
    watch.follow(hass, dashboardOn("hallway"));
    watch.pause();

    expect(listeners.size).toBe(0);
  });
});

describe("a send from this page", () => {
  it("shows its answer for five seconds", () => {
    watch.follow(hass, dashboardOn("hallway"));
    watch.beginSend().answer(answer(picture(1, "delivered")));
    vi.advanceTimersByTime(4900);
    expect(text()).toBe("The picture is on the display");

    vi.advanceTimersByTime(200);
    expect(text()).toBe("");
  });

  it("gives the next answer its whole time", () => {
    watch.follow(hass, dashboardOn("hallway"));
    watch.beginSend().answer(answer(picture(1, "delivered")));
    vi.advanceTimersByTime(3000);
    watch.beginSend().answer(answer(picture(2, "unconfirmed")));
    vi.advanceTimersByTime(3000);

    expect(text()).toContain("does not report");
  });

  it("still shows the answer when there is no subscription", async () => {
    isRefused = true;
    watch.follow(hass, dashboardOn("hallway"));
    await settle();
    watch.beginSend().answer(answer(QUEUED));

    expect(text()).toContain("The display is asleep");
  });

  it("answers when the user is back from another dashboard", () => {
    watch.follow(hass, dashboardOn("hallway"));
    const send = watch.beginSend();
    watch.follow(hass, dashboardOn("hallway", "other"));
    watch.follow(hass, dashboardOn("hallway"));
    expect(send.isWanted()).toBe(true);
    send.answer(answer(picture(1, "delivered")));

    expect(text()).toBe("The picture is on the display");
  });

  it("does not answer when the dashboard has another display now", () => {
    watch.follow(hass, dashboardOn("hallway"));
    const send = watch.beginSend();
    watch.follow(hass, dashboardOn("kitchen"));

    expect(send.isWanted()).toBe(false);
  });

  it("does not answer in another dashboard", () => {
    watch.follow(hass, dashboardOn("hallway"));
    const send = watch.beginSend();
    expect(send.isWanted()).toBe(true);
    watch.follow(hass, dashboardOn("hallway", "other"));
    send.answer(answer(picture(1, "delivered")));
    expect(send.isWanted()).toBe(false);

    expect(text()).toBe("");
  });

  it("ends what is still said of the one before", () => {
    watch.follow(hass, dashboardOn("hallway"));
    subscriptions[0].tell(WAITS);
    subscriptions[0].tell(ENDED);
    expect(text()).toContain("arrived");

    watch.beginSend();

    expect(text()).toBe("");
  });

  it("can be closed", () => {
    watch.follow(hass, dashboardOn("hallway"));
    subscriptions[0].tell(WAITS);
    watch.close();

    expect(text()).toBe("");
  });
});
