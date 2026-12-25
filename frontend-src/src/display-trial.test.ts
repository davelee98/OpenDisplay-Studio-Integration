import { describe, expect, it } from "vitest";
import {
  displayName,
  sizeProblem,
  trialNotes,
  tryOn,
  type TriedPicture,
} from "./display-trial";
import type { DrawnDashboard } from "./display-review";
import { strings } from "./strings";
import { dashboardWith, rectangleItem } from "./test-support";
import type {
  Dashboard,
  Display,
  DisplayChange,
  DisplayDevice,
  HomeAssistant,
  SendingPreview,
} from "./types";

const SMALL = { width: 200, height: 100 };

const CHANGE = "opendisplay_studio/change_display";
const DRAW = "opendisplay_studio/preview_sending";

const picture: SendingPreview = { imageUrl: "/tried.png", sourcePrompts: [] };

const fitted: DisplayChange = {
  content: { items: [rectangleItem("fitted")] },
  colorsToMap: [],
  moved: [],
};

type Message = { type: string } & Record<string, unknown>;

/** A Home Assistant that answers as told, and what it was asked. */
const backend = (
  change: Partial<DisplayChange> = {},
  onCall: (message: Message) => void = () => undefined
) => {
  const calls: Message[] = [];
  const callWS = async (message: Message): Promise<unknown> => {
    calls.push(message);
    onCall(message);
    return message.type === CHANGE ? { ...fitted, ...change } : picture;
  };
  return { hass: { callWS } as unknown as HomeAssistant, calls };
};

const deepFrozen = <Value>(value: Value): Value => {
  if (typeof value === "object" && value !== null) {
    Object.values(value).forEach(deepFrozen);
    Object.freeze(value);
  }
  return value;
};

/** The elements of the dashboard reach further than the small display. */
const drawn: DrawnDashboard = {
  itemBounds: { rect: { x: 0, y: 0, width: 300, height: 50 } },
};

const tried = (
  hass: HomeAssistant,
  dashboard: Dashboard,
  display: Partial<Display>,
  isWanted = () => true
): Promise<TriedPicture | undefined> =>
  tryOn(
    hass,
    deepFrozen({
      dashboard,
      display: { ...dashboard.display, ...display },
    }),
    { draw: async () => drawn, isWanted }
  );

const typesOf = (calls: Message[]): string[] => calls.map(({ type }) => type);

describe("trying another display", () => {
  it("draws the dashboard as it is on the display it has", async () => {
    const dashboard = dashboardWith([rectangleItem()]);
    const { hass, calls } = backend();

    const result = await tried(hass, dashboard, {});

    expect(calls).toEqual([{ type: DRAW, dashboard }]);
    expect(result).toEqual({ ...picture, notes: [] });
  });

  it("draws a copy with the size, colors, turn and device of the tried one", async () => {
    const display = {
      width: 800,
      height: 480,
      rotation: 180,
      deviceId: "wall",
    } as const;
    const dashboard = dashboardWith([rectangleItem()]);
    const { hass, calls } = backend();

    await tried(hass, dashboard, display);

    expect(typesOf(calls)).toEqual([CHANGE, DRAW]);
    expect(calls[1].dashboard).toMatchObject({
      id: dashboard.id,
      display,
      items: [{ id: "fitted" }],
    });
    expect(dashboard.display).toMatchObject({ width: 400, deviceId: null });
  });

  it("shows colors the display lacks as the nearest ones, and says so", async () => {
    const dashboard = dashboardWith([rectangleItem()], { palette: "bwr" });
    const { hass, calls } = backend({
      colorsToMap: [{ source: "red", suggestion: "black" }],
    });

    const result = await tried(hass, dashboard, { ...SMALL, palette: "bw" });

    expect(typesOf(calls)).toEqual([CHANGE, CHANGE, DRAW]);
    expect(calls[0]).not.toHaveProperty("colorMap");
    expect(calls[1]).toMatchObject({ colorMap: { red: "black" } });
    expect(result?.notes).toEqual([
      { ...strings.displayTrial.colors, names: [] },
      {
        title: strings.displayTrial.outside.title,
        help: strings.displayTrial.outside.help,
        names: ["rect"],
      },
    ]);
  });

  it.each([
    [CHANGE, 1],
    [DRAW, 2],
  ])("stops after %s once another one is chosen", async (type, count) => {
    let isWanted = true;
    const { hass, calls } = backend({}, (message) => {
      if (message.type === type) isWanted = false;
    });

    const result = await tried(
      hass,
      dashboardWith([rectangleItem()]),
      { width: 800, height: 480 },
      () => isWanted
    );

    expect(result).toBeUndefined();
    expect(calls).toHaveLength(count);
  });

  it("fails with the words of the backend when it is refused", async () => {
    const refusal = { code: "layout_does_not_fit", message: "Too small" };
    const { hass, calls } = backend({}, () => {
      throw refusal;
    });

    await expect(
      tried(hass, dashboardWith([rectangleItem()]), SMALL)
    ).rejects.toEqual(refusal);
    expect(calls).toHaveLength(1);
  });
});

describe("what a trial tells", () => {
  const of = dashboardWith([]);

  it("tells nothing without a review", () => {
    expect(trialNotes(undefined)).toEqual([]);
  });

  it("speaks of the trial, not of applying", () => {
    const { outside, moved, cannotTell } = strings.displayTrial;
    const review = { of, colors: [], outside: ["a"], moved: ["b"] };

    expect(trialNotes(review)).toEqual([
      { title: outside.title, help: outside.helpWithMoved, names: ["a"] },
      { ...moved, names: ["b"] },
    ]);
    expect(trialNotes({ of, colors: [], moved: [] })).toEqual([
      { ...cannotTell, names: [] },
    ]);
  });
});

describe("the size of a tried display", () => {
  const { display } = dashboardWith([]);

  it("has nothing wrong with it as a rule", () => {
    expect(sizeProblem(display)).toBe("");
  });

  it("is not drawn while it is typed, or when the padding leaves no room", () => {
    expect(sizeProblem({ ...display, width: 6, padding: 20 })).toBe(
      strings.displayTrial.wrongSize
    );
    expect(sizeProblem({ ...display, ...SMALL, padding: 60 })).toBe(
      strings.dashboardSettings.paddingTooLarge(49)
    );
  });
});

describe("the name of a tried display", () => {
  const { display } = dashboardWith([]);
  const device = { id: "wall", name: "Wall" } as DisplayDevice;

  it("is that of the device or the predefined display, and a size has none", () => {
    const linked = { ...display, deviceId: "wall" };

    expect(displayName(linked, [device])).toBe("Wall");
    expect(displayName(linked, [])).toBe(strings.displayPicker.missingDevice);
    expect(displayName({ ...display, profileId: "solum-2-6" }, [])).toMatch(
      /SOLUM · .+/
    );
    expect(displayName(display, [device])).toBe("");
  });
});
