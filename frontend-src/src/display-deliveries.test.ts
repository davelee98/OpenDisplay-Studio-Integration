import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DisplayDeliveries } from "./display-deliveries";
import { dashboardWith } from "./test-support";
import type {
  Dashboard,
  Delivery,
  DeliveryNews,
  DisplaySendResult,
  HomeAssistant,
} from "./types";

const EXPIRY = "2026-12-25T18:20:00+00:00";
const picture = (
  status: Delivery["status"],
  changes: Partial<Delivery> = {}
): Delivery => ({
  uploadId: 1,
  dashboardId: "day",
  dashboardName: "Day",
  status,
  ...changes,
});
const QUEUED = picture("queued", { expiresAt: EXPIRY });
const ARRIVED = picture("delivered", { expiresAt: EXPIRY, settledAt: EXPIRY });
const DROPPED = picture("dropped", { expiresAt: EXPIRY, reason: "expired" });

const OWN = { id: "own", name: "Own" };
const FIRST = { id: "first", name: "First" };
const SECOND = { id: "second", name: "Second" };

let tellers: Map<string, (news: DeliveryNews) => void>;
let hass: HomeAssistant;
let deliveries: DisplayDeliveries;

const dashboardOn = (deviceId: string | null, id = "day"): Dashboard => {
  const dashboard = { ...dashboardWith(), id };
  return { ...dashboard, display: { ...dashboard.display, deviceId } };
};
const sent = (
  deviceId: string,
  delivery = picture("delivered")
): DisplaySendResult => ({ deviceId, delivery, isReplaced: false });
/** A subscription ends a moment after nobody needs it. */
const settle = () => vi.advanceTimersByTimeAsync(0);
const lines = (): string[] =>
  deliveries
    .lines(hass, OWN.name)
    .map(({ name, message }) => `${name}: ${message.type}: ${message.text}`);
const tell = (deviceId: string, delivery: Delivery): void => {
  const isWaiting = delivery.status === "queued";
  tellers.get(deviceId)?.({
    latest: delivery,
    waiting: isWaiting ? [delivery] : [],
    ended: isWaiting ? null : delivery,
  });
};
const sendTo = (
  targets: Array<typeof OWN>,
  results: DisplaySendResult[],
  sourcePrompts: string[] = []
): void => deliveries.beginSendTo(targets).answer({ results, sourcePrompts });

beforeEach(() => {
  vi.useFakeTimers();
  tellers = new Map();
  hass = {
    language: "en",
    callWS: vi.fn(),
    connection: {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      subscribeMessage: async (callback, message) => {
        const deviceId = String(message.device_id);
        tellers.set(deviceId, (news) => callback(news as never));
        return async () => void tellers.delete(deviceId);
      },
    },
  };
  deliveries = new DisplayDeliveries(() => undefined);
  deliveries.follow(hass, dashboardOn("own"));
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a send to several displays", () => {
  it("has a line for each, which stays until it is closed", async () => {
    sendTo(
      [OWN, FIRST, SECOND],
      [
        sent("own"),
        sent("first", QUEUED),
        { deviceId: "second", error: "The display is not available" },
      ]
    );
    vi.advanceTimersByTime(60_000);

    expect(lines()).toEqual([
      "Own: success: The picture is on the display",
      expect.stringMatching(/^First: info: The display is asleep\./),
      "Second: warning: The display is not available",
    ]);

    deliveries.close();
    expect(lines()).toEqual([]);
    await settle();
    expect(tellers.has("first")).toBe(false);
  });

  it("tells later of each what became of a picture that waited", () => {
    sendTo([OWN, FIRST], [sent("own", QUEUED), sent("first", QUEUED)]);
    tell("own", QUEUED);
    tell("first", QUEUED);
    tell("first", ARRIVED);
    tell("own", DROPPED);

    expect(lines()).toEqual([
      expect.stringMatching(/^Own: warning: .*did not reach the display/),
      expect.stringMatching(/^First: success: The waiting picture arrived/),
    ]);
  });

  it("knows of a wait that ended before the last display had its picture", () => {
    const send = deliveries.beginSendTo([FIRST, SECOND]);
    tell("first", QUEUED);
    tell("first", ARRIVED);
    expect(lines()).toEqual([]);
    send.answer({
      results: [sent("first", QUEUED), sent("second")],
      sourcePrompts: [],
    });

    expect(lines()).toEqual([
      expect.stringMatching(/^First: success: The waiting picture arrived/),
      "Second: success: The picture is on the display",
    ]);
  });

  it("says which picture took the place of this one", () => {
    const other = picture("delivered", {
      dashboardId: "night",
      dashboardName: "Night",
    });
    sendTo(
      [OWN, FIRST],
      [sent("own"), { deviceId: "first", delivery: other, isReplaced: true }]
    );

    expect(lines()[1]).toBe(
      "First: info: A newer picture was sent to this display meanwhile: “Night”"
    );
  });

  it("says once which widgets ask for sources", () => {
    sendTo([OWN, FIRST], [sent("own"), sent("first")], ["Agenda"]);

    expect(lines()).toEqual([
      "Own: success: The picture is on the display",
      "First: success: The picture is on the display",
      ": info: The display asks for sources for: Agenda",
    ]);
  });

  it("does not hide what is told of its own display", () => {
    sendTo([FIRST, SECOND], [sent("first"), sent("second")]);
    tell("own", QUEUED);

    expect(lines()[0]).toMatch(/^Own: info: The display is asleep/);
    expect(lines()).toHaveLength(3);
  });

  it("is forgotten once something is sent to its own display alone", async () => {
    sendTo([OWN, FIRST], [sent("own"), sent("first", QUEUED)]);
    deliveries.beginSend().answer({
      delivery: picture("delivered"),
      sourcePrompts: [],
      isReplaced: false,
    });

    expect(lines()).toEqual([]);
    expect(deliveries.message(hass)?.text).toBe(
      "The picture is on the display"
    );
    await settle();
    expect(tellers.has("first")).toBe(false);
  });
});

describe("a send to one other display", () => {
  it("names it, and goes by itself", () => {
    sendTo([FIRST], [sent("first")], ["Agenda"]);
    expect(lines()).toEqual([
      "First: success: The picture is on the display. " +
        "The display asks for sources for: Agenda",
    ]);
    vi.advanceTimersByTime(5100);

    expect(lines()).toEqual([]);
  });

  it("works for a dashboard without a display", () => {
    deliveries.follow(hass, dashboardOn(null));
    sendTo([FIRST], [sent("first")]);

    expect(lines()).toHaveLength(1);
  });
});

describe("a dashboard that was left", () => {
  it.each([
    ["another dashboard", dashboardOn("own", "other")],
    ["another display", dashboardOn("first")],
    ["another dashboard without one", dashboardOn(null, "other")],
  ])("ends the lines and the answer with %s", async (_name, next) => {
    sendTo([OWN, FIRST], [sent("own"), sent("first")]);
    const send = deliveries.beginSendTo([FIRST, SECOND]);
    deliveries.follow(hass, next);
    send.answer({
      results: [sent("first"), sent("second")],
      sourcePrompts: [],
    });

    expect(send.isWanted()).toBe(false);
    expect(lines()).toEqual([]);
    await settle();
    expect(tellers.has("second")).toBe(false);
  });

  it("is not mistaken for another one that has no display either", () => {
    deliveries.follow(hass, dashboardOn(null));
    const send = deliveries.beginSendTo([FIRST]);
    deliveries.follow(hass, dashboardOn(null, "other"));

    expect(send.isWanted()).toBe(false);
  });

  it("has its answer when the user is back", () => {
    const send = deliveries.beginSendTo([OWN, FIRST]);
    deliveries.follow(hass, dashboardOn("own", "other"));
    deliveries.follow(hass, dashboardOn("own"));
    send.answer({
      results: [sent("own"), sent("first", QUEUED)],
      sourcePrompts: [],
    });
    tell("first", QUEUED);

    expect(lines()).toHaveLength(2);
    expect(tellers.has("first")).toBe(true);
  });

  it("keeps its lines while the list of dashboards is shown", async () => {
    sendTo([OWN, FIRST], [sent("own"), sent("first")]);
    deliveries.pause();
    await settle();
    expect(tellers.size).toBe(0);
    deliveries.follow(hass, dashboardOn("own"));

    expect(lines()).toHaveLength(2);
    expect(tellers.has("first")).toBe(true);
  });

  it("does not listen for an answer that comes in the list of dashboards", async () => {
    const send = deliveries.beginSendTo([OWN, FIRST]);
    deliveries.follow(hass, dashboardOn("own", "other"));
    deliveries.follow(hass, dashboardOn("own"));
    deliveries.pause();
    send.answer({
      results: [sent("own"), sent("first")],
      sourcePrompts: [],
    });
    await settle();

    expect(tellers.size).toBe(0);
    deliveries.follow(hass, dashboardOn("own"));
    expect(lines()).toHaveLength(2);
  });
});

describe("whether a display has the sent picture", () => {
  const there = (): string[] =>
    [OWN, FIRST, SECOND]
      .map(({ id }) => id)
      .filter((id) => deliveries.isSentThere(id));

  it("is known of each, also when the answer is hidden", () => {
    sendTo(
      [OWN, FIRST, SECOND],
      [
        sent("own", QUEUED),
        sent("first", QUEUED),
        { deviceId: "second", error: "The display is not available" },
      ]
    );
    tell("own", QUEUED);
    tell("first", QUEUED);
    expect(there()).toEqual(["own", "first"]);
    tell("own", DROPPED);
    vi.advanceTimersByTime(60_000);

    expect(there()).toEqual(["first"]);
    const isThere = deliveries
      .lines(hass, OWN.name)
      .map((line) => line.isSentThere);
    expect(isThere).toEqual([false, true, false]);
  });

  it("is not claimed of others that nobody follows any more", () => {
    sendTo([OWN, FIRST], [sent("own"), sent("first")]);
    expect(there()).toEqual(["own", "first"]);
    deliveries.close();

    expect(there()).toEqual(["own"]);
  });

  it("is known after a send to its own display alone", () => {
    deliveries.beginSend().answer({
      delivery: QUEUED,
      sourcePrompts: [],
      isReplaced: false,
    });
    tell("own", QUEUED);
    expect(there()).toEqual(["own"]);
    tell("own", DROPPED);
    deliveries.close();

    expect(there()).toEqual([]);
  });
});
