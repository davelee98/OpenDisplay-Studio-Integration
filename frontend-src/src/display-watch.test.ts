import type { ReactiveController } from "lit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DisplayWatch } from "./display-watch";
import type { DisplaysNews, HomeAssistant } from "./types";

const NEWS: DisplaysNews = { displays: [] };
const LATER: DisplaysNews = { displays: [], error: "schedules_unreadable" };

interface Subscription {
  tell: (news: DisplaysNews) => void;
  isEnded: boolean;
}

let subscriptions: Subscription[];
let listeners: Map<string, () => void>;
let isRefused: boolean;
let updates: number;
let controller: ReactiveController;
let watch: DisplayWatch;

const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  subscriptions = [];
  listeners = new Map();
  isRefused = false;
  updates = 0;
  const connection: HomeAssistant["connection"] = {
    addEventListener: (name, listener) => void listeners.set(name, listener),
    removeEventListener: (name) => void listeners.delete(name),
    subscribeMessage: async (tell) => {
      if (isRefused) throw { code: "unknown_command", message: "unknown" };
      const subscription: Subscription = {
        tell: (news) => tell(news as never),
        isEnded: false,
      };
      subscriptions.push(subscription);
      return async () => {
        subscription.isEnded = true;
      };
    },
  };
  watch = new DisplayWatch({
    hass: { language: "en", callWS: vi.fn(), connection },
    addController: (added) => {
      controller = added;
    },
    removeController: vi.fn(),
    requestUpdate: () => {
      updates += 1;
    },
    updateComplete: Promise.resolve(true),
  });
});
afterEach(() => vi.useRealTimers());

describe("the displays", () => {
  it("are asked for once, as long as the element is shown", async () => {
    controller.hostUpdated?.();
    controller.hostUpdated?.();
    await settle();
    subscriptions[0].tell(NEWS);

    expect(subscriptions).toHaveLength(1);
    expect(watch.news).toBe(NEWS);
    expect(updates).toBe(1);
    controller.hostDisconnected?.();
    expect(subscriptions[0].isEnded).toBe(true);
    expect(listeners.size).toBe(0);

    // A late answer can still draw an element that was taken away.
    controller.hostUpdated?.();
    await settle();
    expect(subscriptions).toHaveLength(1);
    expect(listeners.size).toBe(0);
    controller.hostConnected?.();
    controller.hostUpdated?.();
    await settle();
    expect(subscriptions).toHaveLength(2);
  });

  it("stay while the connection is lost, and are asked for again after it", async () => {
    controller.hostUpdated?.();
    await settle();
    subscriptions[0].tell(NEWS);
    listeners.get("disconnected")?.();
    subscriptions[0].tell(LATER);

    expect(watch.news).toBe(NEWS);
    listeners.get("ready")?.();
    await settle();
    subscriptions[1].tell(LATER);
    expect(watch.news).toBe(LATER);
  });

  it("are asked for again after a refusal, as while Home Assistant starts", async () => {
    isRefused = true;
    controller.hostUpdated?.();
    await settle();
    expect(watch.isRefused).toBe(true);

    isRefused = false;
    await vi.advanceTimersByTimeAsync(10_000);
    subscriptions[0].tell(NEWS);
    expect(watch.isRefused).toBe(false);
  });

  it("are not asked for again once the element is gone", async () => {
    isRefused = true;
    controller.hostUpdated?.();
    await settle();
    controller.hostDisconnected?.();
    isRefused = false;
    await vi.advanceTimersByTimeAsync(20_000);

    expect(subscriptions).toEqual([]);
  });
});
