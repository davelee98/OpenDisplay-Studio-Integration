import type { ReactiveController } from "lit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogWatch } from "./catalog-watch";
import type { HomeAssistant, WidgetCatalog, WidgetsNews } from "./types";

const catalog = (widgetsRevision: string): WidgetCatalog => ({
  widgetsRevision,
  dashboards: [],
  brokenDashboards: [],
  widgets: [],
  widgetErrors: [],
});

let subscriptions: Array<(news: WidgetsNews) => void>;
let connected: Map<string, () => void>;
/** The catalog that the backend has, and whether it can be asked. */
let installed: string;
let isLost: boolean;
let asked: number;
let isBusy: boolean;
let disturbs: boolean;
let taken: string[];
let controllers: ReactiveController[];
let watch: CatalogWatch;

const update = () => {
  for (const controller of controllers) controller.hostUpdated?.();
};
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const settle = () => pass(0);
const tell = (widgetsRevision: string) => {
  installed = widgetsRevision;
  subscriptions.at(-1)?.({ widgetsRevision });
};

beforeEach(async () => {
  vi.useFakeTimers();
  subscriptions = [];
  connected = new Map();
  installed = "one";
  isLost = false;
  asked = 0;
  isBusy = false;
  disturbs = false;
  taken = [];
  controllers = [];
  const connection: HomeAssistant["connection"] = {
    addEventListener: (name, listener) => void connected.set(name, listener),
    removeEventListener: (name) => void connected.delete(name),
    subscribeMessage: async (callback) => {
      subscriptions.push(callback as (news: WidgetsNews) => void);
      return async () => undefined;
    },
  };
  const callWS = async <T>(message: { type: string }): Promise<T> => {
    expect(message).toEqual({
      type: "opendisplay_studio/list_widgets",
      language: "de",
    });
    asked += 1;
    const answer = catalog(installed);
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (isLost) throw { code: 3, message: "Connection lost" };
    return answer as T;
  };
  watch = new CatalogWatch(
    {
      hass: { language: "de", callWS, connection },
      addController: (added) => void controllers.push(added),
      removeController: vi.fn(),
      requestUpdate: () => void Promise.resolve().then(update),
      updateComplete: Promise.resolve(true),
    },
    {
      isBusy: () => isBusy,
      take: (found) => {
        if (disturbs) return false;
        watch.has(found);
        taken.push(found.widgetsRevision);
        return true;
      },
    }
  );
  watch.has(catalog("one"));
  for (const controller of controllers) controller.hostConnected?.();
  await settle();
  tell("one");
  await pass(1000);
});
afterEach(() => vi.useRealTimers());

describe("the catalog", () => {
  it("is not asked for while the panel has it", () => {
    expect(asked).toBe(0);
  });

  it("is asked for once after a reload from elsewhere", async () => {
    tell("two");
    await settle();
    update();
    await pass(1000);

    expect(taken).toEqual(["two"]);
    expect(asked).toBe(1);
  });

  it("is not asked for when the panel reloaded it itself", async () => {
    isBusy = true;
    tell("two");
    await pass(1000);
    // The answer of its own reload comes after the news.
    watch.has(catalog("two"));
    isBusy = false;
    await pass(1000);

    expect(asked).toBe(0);
  });

  it("waits until the user is done, and is then the one of that time", async () => {
    isBusy = true;
    tell("two");
    await pass(5000);
    tell("three");
    await pass(5000);
    expect(asked).toBe(0);
    isBusy = false;
    await pass(1000);

    expect(taken).toEqual(["three"]);
    expect(asked).toBe(1);
  });

  it("is dropped when the user began something meanwhile, and asked for again", async () => {
    tell("two");
    await pass(10);
    isBusy = true;
    await pass(1000);
    expect(asked).toBe(1);
    expect(taken).toEqual([]);
    isBusy = false;
    await pass(1000);

    expect(taken).toEqual(["two"]);
  });

  it("is not taken while it would disturb, and asked for again after that", async () => {
    disturbs = true;
    tell("two");
    await pass(100);
    expect(asked).toBe(1);
    expect(taken).toEqual([]);
    disturbs = false;
    await pass(1000);

    expect(taken).toEqual(["two"]);
  });

  it("is asked for again when another reload came before the answer", async () => {
    tell("two");
    await pass(10);
    tell("three");
    await pass(1000);

    expect(taken.at(-1)).toBe("three");
    expect(asked).toBe(2);
  });

  it("is noticed after the connection was lost, also with a new Home Assistant", async () => {
    connected.get("disconnected")?.();
    installed = "two";
    await pass(1000);
    expect(asked).toBe(0);
    connected.get("ready")?.();
    await settle();
    tell(installed);
    await pass(1000);

    expect(taken).toEqual(["two"]);
  });

  it("is asked for later when it failed, however often the panel is drawn", async () => {
    isLost = true;
    tell("two");
    await pass(1000);
    update();
    await pass(1000);
    expect(asked).toBe(1);
    isLost = false;
    await pass(10_000);

    expect(taken).toEqual(["two"]);
    expect(asked).toBe(2);
  });

  it("does not wait for that once there is a connection again", async () => {
    isLost = true;
    tell("two");
    await pass(100);
    connected.get("disconnected")?.();
    isLost = false;
    connected.get("ready")?.();
    await settle();
    tell("two");
    await pass(100);

    expect(taken).toEqual(["two"]);
  });

  it("is left alone while the panel is not shown, and followed after that", async () => {
    isBusy = true;
    tell("two");
    await pass(1000);
    for (const controller of controllers) controller.hostDisconnected?.();
    isBusy = false;
    await pass(1000);
    expect(asked).toBe(0);
    for (const controller of controllers) controller.hostConnected?.();
    await settle();
    tell("two");
    await pass(1000);

    expect(taken).toEqual(["two"]);
  });
});
