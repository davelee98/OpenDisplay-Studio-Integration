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
let changes: number;
let hass: HomeAssistant;
let watch: DeliveryWatch;

const dashboardOn = (deviceId: string | null, id = "hall"): Dashboard => {
  const dashboard = { ...dashboardWith(), id };
  return { ...dashboard, display: { ...dashboard.display, deviceId } };
};
const text = (): string => watch.message(hass)?.text ?? "";
const settle = () => vi.advanceTimersByTimeAsync(0);
const answer = (delivery: Delivery) => ({ delivery, sourcePrompts: [] });

beforeEach(() => {
  vi.useFakeTimers();
  subscriptions = [];
  isRefused = false;
  changes = 0;
  const connection: HomeAssistant["connection"] = {
    subscribeMessage: async (tell, message) => {
      const subscription: Subscription = {
        message,
        tell: (news) => tell(news as never),
        isEnded: false,
      };
      subscriptions.push(subscription);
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

describe("a send from this page", () => {
  it("shows its answer for five seconds", () => {
    watch.follow(hass, dashboardOn("hallway"));
    watch.beginSend()(answer(picture(1, "delivered")));
    vi.advanceTimersByTime(4900);
    expect(text()).toBe("The picture is on the display");

    vi.advanceTimersByTime(200);
    expect(text()).toBe("");
  });

  it("gives the next answer its whole time", () => {
    watch.follow(hass, dashboardOn("hallway"));
    watch.beginSend()(answer(picture(1, "delivered")));
    vi.advanceTimersByTime(3000);
    watch.beginSend()(answer(picture(2, "unconfirmed")));
    vi.advanceTimersByTime(3000);

    expect(text()).toContain("does not report");
  });

  it("still shows the answer when there is no subscription", async () => {
    isRefused = true;
    watch.follow(hass, dashboardOn("hallway"));
    await settle();
    watch.beginSend()(answer(QUEUED));

    expect(text()).toContain("The display is asleep");
  });

  it("does not answer in another dashboard", () => {
    watch.follow(hass, dashboardOn("hallway"));
    const take = watch.beginSend();
    watch.follow(hass, dashboardOn("hallway", "other"));
    take(answer(picture(1, "delivered")));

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
