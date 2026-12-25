import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { displayFromDevice } from "./display-choice";
import { freshDashboard } from "./dashboards";
import {
  ASK_DELAY_MS,
  dashboardFromStarter,
  isMadeFor,
  pickFrom,
  starterFailure,
  StarterOffers,
  starterRequest,
} from "./starters";
import { strings } from "./strings";
import type {
  Dashboard,
  HomeAssistant,
  Starter,
  StarterRequest,
} from "./types";

const REQUEST: StarterRequest = {
  width: 800,
  height: 480,
  padding: 0,
  palette: "bwr",
  language: "en",
};
const PORTRAIT: StarterRequest = { ...REQUEST, width: 480, height: 800 };

const starter = (id: string, request = REQUEST): Starter => {
  const { language, ...display } = request;
  return {
    id,
    icon: "mdi:home",
    name: `Starter ${id}`,
    description: "Something",
    mode: "basic",
    picture: null,
    file: { dashboard: { language, display } },
  };
};

const draft = (): Dashboard => {
  const dashboard = freshDashboard("en", "custom", "12");
  const device = {
    id: "hallway",
    name: "Hallway",
    manufacturer: null,
    model: null,
    width: 800,
    height: 480,
    palette: "bwr" as const,
    colors: [],
  };
  return {
    ...dashboard,
    display: displayFromDevice(dashboard.display, device),
  };
};

describe("the starters that are offered", () => {
  interface Question {
    request: StarterRequest;
    answer: (starters: Starter[]) => Promise<void>;
    fail: () => Promise<void>;
  }
  let questions: Question[];
  let answers: number;
  let offers: StarterOffers;

  beforeEach(() => {
    vi.useFakeTimers();
    questions = [];
    answers = 0;
    offers = new StarterOffers(
      (request) =>
        new Promise((resolve, reject) => {
          questions.push({
            request,
            answer: async (starters) => {
              resolve(starters);
              await vi.advanceTimersByTimeAsync(0);
            },
            fail: async () => {
              reject(new Error("Connection lost"));
              await vi.advanceTimersByTimeAsync(0);
            },
          });
        }),
      () => {
        answers += 1;
      }
    );
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("are asked for at once, and only again for something new", async () => {
    offers.update(REQUEST);
    offers.update({ ...REQUEST });
    expect(questions.map(({ request }) => request)).toEqual([REQUEST]);

    await questions[0].answer([starter("a")]);

    expect(offers.starters?.map(({ id }) => id)).toEqual(["a"]);
    expect(answers).toBe(1);
  });

  it("are asked for once while a size is typed", async () => {
    offers.update(REQUEST);
    await questions[0].answer([starter("a")]);

    offers.update({ ...REQUEST, width: 120 });
    offers.update({ ...REQUEST, width: 1200 });
    expect(offers.starters).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(ASK_DELAY_MS);

    expect(questions.map(({ request }) => request.width)).toEqual([800, 1200]);
  });

  it("are not those of an answer that comes too late", async () => {
    offers.update(REQUEST);
    offers.update(PORTRAIT);
    await questions[1].answer([starter("tall", PORTRAIT)]);
    await questions[0].answer([starter("wide")]);

    expect(offers.starters?.map(({ id }) => id)).toEqual(["tall"]);
    expect(answers).toBe(1);
  });

  it("do not change for a size that cannot be, and are asked for after it", async () => {
    offers.update(REQUEST);
    offers.update(undefined);
    await questions[0].answer([starter("wide")]);
    expect(offers.starters).toBeUndefined();

    offers.update(REQUEST);
    await questions[1].answer([starter("wide")]);

    expect(offers.starters).toHaveLength(1);
  });

  it("are none when the backend cannot be reached, until the next display", async () => {
    offers.update(REQUEST);
    await questions[0].fail();
    expect([offers.starters, offers.failed]).toEqual([[], true]);

    offers.update(PORTRAIT);
    await vi.advanceTimersByTimeAsync(ASK_DELAY_MS);
    await questions[1].answer([starter("tall")]);

    expect([offers.starters?.length, offers.failed]).toEqual([1, false]);
  });

  it("are none after they were cleared, and are asked for at once after that", async () => {
    offers.update(REQUEST);
    await questions[0].answer([starter("a")]);
    offers.update(PORTRAIT);
    offers.clear();
    await vi.advanceTimersByTimeAsync(ASK_DELAY_MS);
    expect(offers.starters).toBeUndefined();
    expect([answers, questions.length]).toEqual([2, 1]);

    offers.update(REQUEST);
    expect(questions).toHaveLength(2);
  });

  it("are no longer waited for once their list is gone", async () => {
    offers.update(REQUEST);
    offers.leave();
    await questions[0].answer([starter("a")]);

    expect(answers).toBe(0);
  });
});

describe("the starter that is picked", () => {
  const [a, b] = [starter("a"), starter("b")];

  it("stays the same one, with the file for the new display", () => {
    const renewed = starter("b", PORTRAIT);

    expect(pickFrom([a, renewed], b, false)).toBe(renewed);
  });

  it("gives way to an empty dashboard, or to the first one", () => {
    expect(pickFrom([a], b, false)).toBeUndefined();
    expect(pickFrom([a], b, true)).toBe(a);
    expect(pickFrom([a], undefined, false)).toBeUndefined();
    expect(pickFrom([a], undefined, true)).toBe(a);
    expect(pickFrom([], b, true)).toBeUndefined();
  });

  it("is of use only for the display and language it was made for", () => {
    const now = draft();
    const turned = { ...now.display, width: 480, height: 800 };

    expect(isMadeFor(a, now)).toBe(true);
    expect(isMadeFor(a, { ...now, display: turned })).toBe(false);
    expect(isMadeFor(a, { ...now, language: "de" })).toBe(false);
    for (const changes of [{ padding: 8 }, { palette: "bw" as const }]) {
      const display = { ...now.display, ...changes };
      expect(isMadeFor(a, { ...now, display })).toBe(false);
    }
  });

  it("is not asked for on a display that cannot be", () => {
    const now = draft();

    expect(starterRequest(now)).toEqual(REQUEST);
    for (const changes of [{ width: 6 }, { padding: 240 }]) {
      const display = { ...now.display, ...changes };
      expect(starterRequest({ ...now, display })).toBeUndefined();
    }
  });
});

describe("a dashboard from a starter", () => {
  const choices = {
    colorMap: {},
    leaveOut: [],
    entities: {},
    slots: { weather: ["weather.home"] },
  };
  const design = {
    name: "My day",
    mode: "basic" as const,
    language: "en",
    display: {
      ...freshDashboard("en").display,
      width: 800,
      height: 480,
    },
    layout: { columns: 1, rows: 1, gap: 8, regions: [] },
    items: [],
  };

  const made = async (own: Dashboard, all: Dashboard[] = []) => {
    const messages: Array<Record<string, unknown>> = [];
    const hass: HomeAssistant = {
      language: "en",
      callWS: <T>(message: Record<string, unknown>): Promise<T> => {
        messages.push(message);
        return Promise.resolve({ design } as T);
      },
    };
    const picked = starter("my-day");
    const dashboard = await dashboardFromStarter(
      hass,
      picked,
      choices,
      own,
      all
    );
    return { dashboard, messages, picked };
  };

  it("fills the slots of its file and stores nothing", async () => {
    const { messages, picked } = await made(draft());

    expect(messages).toEqual([
      {
        type: "opendisplay_studio/read_dashboard_file",
        file: picked.file,
        choices: {
          leaveOut: [],
          entities: {},
          slots: { weather: ["weather.home"] },
        },
      },
    ]);
  });

  it("keeps the whole display, the device and the time format of the user", async () => {
    const own = draft();
    Object.assign(own.display, {
      rotation: 180,
      padding: 6,
      background: "red",
    });

    const { dashboard } = await made(own);

    expect(dashboard.display).toEqual(own.display);
    expect(dashboard.display.deviceId).toBe("hallway");
    expect(dashboard).toMatchObject({
      id: "",
      status: "draft",
      mode: "basic",
      layout: design.layout,
      timeFormat: "12",
    });
  });

  it("has the name of the user, or that of the starter when it is free", async () => {
    const other = { ...draft(), name: "My day" };

    const named = await made({ ...draft(), name: "Hall" }, [other]);
    const unnamed = await made({ ...draft(), name: "  " });
    const second = await made(draft(), [other]);

    expect(
      [named, unnamed, second].map(({ dashboard }) => dashboard.name)
    ).toEqual(["Hall", "My day", "My day copy"]);
  });

  it("says why it could not be made, in the words of the user", () => {
    const text = strings.starters;

    expect(starterFailure({ code: "entity_does_not_fit" })).toBe(
      text.sourceDoesNotFit
    );
    expect(starterFailure({ code: "entity_not_here" })).toBe(
      text.sourceNotHere
    );
    expect(starterFailure({ code: "other", message: "limit reached" })).toBe(
      "limit reached"
    );
  });
});
