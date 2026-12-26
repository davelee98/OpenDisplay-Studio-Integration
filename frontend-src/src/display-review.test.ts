import { describe, expect, it } from "vitest";
import arrangedAnew from "../../tests/fixtures/arranged_anew.json";
import {
  leftOutside,
  reviewNotes,
  settledChange,
  startMapping,
  type DrawnDashboard,
} from "./display-review";
import { settingsOf } from "./dashboards";
import type { LayoutRules } from "./layout-controls";
import { strings } from "./strings";
import {
  containerItem,
  dashboardWith,
  primitiveItem,
  rectangleItem,
  textItem,
  widgetItem,
} from "./test-support";
import type {
  ContainerItem,
  Dashboard,
  DisplayChange,
  HomeAssistant,
  ItemBounds,
  StudioItem,
} from "./types";

const SMALL = { width: 200, height: 100 };

const box = (
  x: number,
  y: number,
  width: number,
  height: number
): ItemBounds => ({ x, y, width, height });

/** The names of what a display of 400 by 300 loses on one of 200 by 100. */
const outside = (
  items: StudioItem[],
  itemBounds: DrawnDashboard["itemBounds"],
  fitted = items,
  itemPivots: DrawnDashboard["itemPivots"] = {}
): string[] =>
  leftOutside(dashboardWith(items), SMALL, fitted, { itemBounds, itemPivots });

const grid = (
  id: string,
  children: StudioItem[],
  overrides: Partial<ContainerItem> = {}
): ContainerItem =>
  containerItem(id, children, {
    layoutRules: { display: "flex" },
    ...overrides,
  });

describe("what a smaller display leaves outside", () => {
  it.each([
    ["stays inside", box(10, 10, 100, 50), false],
    ["fits to the pixel", box(0, 0, 200, 100), false],
    ["is cut", box(150, 10, 100, 50), true],
    ["is gone", box(250, 10, 100, 50), true],
    ["begins at the new edge", box(200, 10, 100, 50), true],
    ["was partly out and is gone", box(350, 10, 100, 50), true],
    ["was partly out and is still partly there", box(-20, 10, 100, 50), false],
    ["was already out", box(500, 10, 100, 50), false],
  ])("an element that %s", (_what, bounds, isNamed) => {
    const named = outside([textItem("a")], { a: bounds });

    expect(named).toEqual(isNamed ? ["a"] : []);
  });

  it("names an element by its name, and by its id without one", () => {
    const items = [
      { ...textItem("a"), name: "Clock" },
      { ...textItem("b"), name: "" },
    ];

    expect(
      outside(items, { a: box(300, 0, 10, 10), b: box(300, 0, 10, 10) })
    ).toEqual(["Clock", "b"]);
  });

  it("does not name what is not drawn, and names a hidden one that has bounds", () => {
    const items = [textItem("a"), { ...textItem("b"), hidden: true }];

    expect(outside(items, { b: box(300, 0, 10, 10) })).toEqual(["b"]);
  });

  it("goes by the place an element has after its turn", () => {
    const text = primitiveItem("text", "a", { rotation: 90 });

    // Upright it would fit; turned about its middle, it is cut at the bottom.
    expect(outside([text], { a: box(20, 75, 160, 20) })).toEqual(["a"]);
    // Upright it would be cut on the right; turned about its beginning, it fits.
    const bounds = { a: box(140, 10, 80, 20) };
    const pivots = { a: { x: 150, y: 20 } };
    expect(outside([text], bounds, [text], pivots)).toEqual([]);
  });

  it("does not name a debug grid, which covers every display", () => {
    const item = primitiveItem("debug_grid", "a");

    expect(outside([item], { a: box(0, 0, 400, 300) })).toEqual([]);
  });

  it("names a container that is gone, and not everything in it", () => {
    const items = [containerItem("box", [textItem("a")])];

    expect(
      outside(items, { box: box(250, 0, 100, 100), a: box(260, 0, 20, 20) })
    ).toEqual(["box"]);
  });

  it("does not name a full container, but what is lost in it", () => {
    const full = { fillsWidth: true, fillsHeight: true };
    const whole = box(0, 0, 400, 300);
    const page = containerItem("page", [textItem("near"), textItem("far")], {
      ...whole,
      ...full,
    });
    const row = grid("row", [textItem("arranged")], { ...whole, ...full });
    const fitted = [page, row].map((item) => ({
      ...item,
      ...box(0, 0, 200, 100),
    }));
    const drawn = {
      page: whole,
      row: whole,
      near: box(10, 10, 50, 20),
      far: box(180, 10, 50, 20),
      arranged: box(300, 200, 50, 20),
    };

    expect(outside([page, row], drawn, fitted)).toEqual(["far"]);
  });

  it("moves what is in a full container together with it", () => {
    const page = containerItem("page", [textItem("a")], {
      ...box(0, 0, 400, 300),
      fillsWidth: true,
      fillsHeight: true,
    });
    const fitted = [{ ...page, ...box(20, 20, 160, 60) }];
    const drawn = { page: box(0, 0, 400, 300), a: box(140, 10, 50, 20) };

    expect(outside([page], drawn, fitted)).toEqual(["a"]);
    expect(
      outside([page], { ...drawn, a: box(120, 10, 50, 20) }, fitted)
    ).toEqual([]);
  });

  it("names a bar of the full width that lies below the new display", () => {
    const bar = containerItem("bar", [], {
      ...box(0, 200, 400, 30),
      fillsWidth: true,
    });
    const fitted = [{ ...bar, width: 200 }];

    expect(outside([bar], { bar: box(0, 200, 400, 30) }, fitted)).toEqual([
      "bar",
    ]);
  });

  it("names what is lost in a container that was outside already", () => {
    const items = [containerItem("box", [textItem("a")])];

    expect(
      outside(items, { box: box(410, 0, 100, 100), a: box(300, 0, 20, 20) })
    ).toEqual(["a"]);
  });

  it("does not name what drew nothing, but looks into it", () => {
    const items = [containerItem("box", [textItem("a")]), textItem("empty")];

    expect(
      outside(items, {
        box: box(300, 0, 0, 0),
        a: box(300, 0, 20, 20),
        empty: box(300, 0, 0, 20),
      })
    ).toEqual(["a"]);
  });

  it("names a container that is cut, and what is cut in it", () => {
    const items = [containerItem("box", [textItem("a"), textItem("b")])];

    expect(
      outside(items, {
        box: box(100, 0, 200, 100),
        a: box(110, 0, 20, 20),
        b: box(250, 0, 20, 20),
      })
    ).toEqual(["box", "b"]);
  });

  it("looks into an automatic container that keeps its size", () => {
    const items = [grid("auto", [widgetItem("a")])];

    expect(
      outside(items, { auto: box(0, 0, 300, 50), a: box(250, 0, 50, 50) })
    ).toEqual(["auto", "a"]);
  });

  it("names only an automatic container that gets smaller", () => {
    const items = [grid("auto", [widgetItem("a")])];
    const fitted = [grid("auto", [widgetItem("a")], { width: 150 })];

    expect(
      outside(
        items,
        { auto: box(0, 0, 390, 50), a: box(300, 0, 50, 50) },
        fitted
      )
    ).toEqual(["auto"]);
  });
});

describe("the notes of a review", () => {
  const outsideHelp = (moved: string[]): string => {
    const review = { of: dashboardWith(), colors: [], outside: ["a"], moved };
    return reviewNotes(review)[0].help;
  };

  it("say that nothing is moved, except when something is", () => {
    const text = strings.displayReview.outside;

    expect(outsideHelp([])).toBe(text.help);
    expect(outsideHelp(["b"])).toBe(text.helpWithMoved);
  });
});

describe("the colors a review starts with", () => {
  const colors = [
    { source: "red", suggestion: "black" },
    { source: "yellow", suggestion: "white" },
  ];

  it("are the nearest ones", () => {
    expect(startMapping(colors, {}, "bw")).toEqual({
      red: "black",
      yellow: "white",
    });
  });

  it("keep an earlier choice that the display still has", () => {
    const before = { red: "white", yellow: "blue", green: "black" };

    expect(startMapping(colors, before, "bw")).toEqual({
      red: "white",
      yellow: "white",
    });
  });
});

describe("settledChange", () => {
  it("asks again when the elements change while it waits, and then stops", async () => {
    const dashboards = [
      dashboardWith([rectangleItem("first")]),
      dashboardWith([rectangleItem("second")]),
    ];
    let current: Dashboard | undefined = dashboards[0];
    const asked: string[] = [];
    const answers = [
      () => (current = dashboards[1]),
      () => (current = undefined),
    ];
    const hass = {
      callWS: async ({ dashboard }: { dashboard: Dashboard }) => {
        asked.push(dashboard.items[0].id);
        answers[asked.length - 1]();
        return answer();
      },
    } as unknown as HomeAssistant;

    const result = await settledChange(
      hass,
      {
        ...settingsOf(dashboards[0]),
        display: { ...dashboards[0].display, ...SMALL },
      },
      { now: () => current, draw: async () => drawn }
    );

    expect(asked).toEqual(["first", "second"]);
    expect(result).toBeUndefined();
  });

  const answer = (changes: Partial<DisplayChange> = {}): DisplayChange => ({
    content: { items: [rectangleItem("fitted")] },
    colorsToMap: [],
    moved: [],
    ...changes,
  });

  const drawn: DrawnDashboard = { itemBounds: { rect: box(0, 0, 300, 50) } };

  const settle = async (
    current: Dashboard,
    display: Partial<Dashboard["display"]>,
    change: DisplayChange,
    options: {
      agreed?: Parameters<typeof settledChange>[2]["agreed"];
      picture?: DrawnDashboard;
    } = {}
  ) => {
    const calls: Array<Record<string, unknown>> = [];
    const hass = {
      callWS: async (message: Record<string, unknown>) => {
        calls.push(message);
        return change;
      },
    } as unknown as HomeAssistant;
    let drawings = 0;
    const settings = {
      ...settingsOf(current),
      display: { ...current.display, ...display },
    };
    const result = await settledChange(hass, settings, {
      now: () => current,
      draw: async () => {
        drawings += 1;
        return options.picture;
      },
      agreed: options.agreed,
    });
    return { result, calls, drawings };
  };

  describe("a container that the new display arranges anew", () => {
    type Places = Partial<Record<string, number[]>>;
    type Case = (typeof arrangedAnew)[number];
    const NEW_DISPLAY = { width: 296, height: 128 };
    const FULL = { fillsWidth: true, fillsHeight: true };

    const drawnAt = (places: Places): DrawnDashboard => ({
      itemBounds: Object.fromEntries(
        Object.entries(places).map(([id, place = []]) => {
          const [x, y, width, height] = place;
          return [id, { x, y, width, height }];
        })
      ),
    });

    const arrangedBy = ({ rules, before }: Case): ContainerItem => {
      const cells = Object.keys(before).filter((id) => id !== "full");
      return containerItem(
        "full",
        cells.map((id) => containerItem(id)),
        { ...box(0, 0, 400, 300), ...FULL, layoutRules: rules as LayoutRules }
      );
    };

    const reviewed = async (
      item: ContainerItem,
      fitted: ContainerItem,
      pictures: DrawnDashboard[],
      display: Partial<Dashboard["display"]> = NEW_DISPLAY
    ) => {
      const drawings: Dashboard[] = [];
      const current = dashboardWith([item], { palette: "bwr" });
      const settings = {
        ...settingsOf(current),
        display: {
          ...current.display,
          ...display,
          palette: "bw" as const,
        },
      };
      const change = answer({ content: { items: [fitted] } });
      const hass = { callWS: async () => change } as unknown as HomeAssistant;
      const result = await settledChange(hass, settings, {
        now: () => current,
        draw: async (dashboard) => {
          drawings.push(dashboard);
          return pictures[drawings.length - 1];
        },
      });
      return { review: result?.review, drawings };
    };

    it.each(arrangedAnew)("names what is lost in $case", async (one) => {
      const item = arrangedBy(one);
      const fitted = { ...item, ...NEW_DISPLAY };

      const { review, drawings } = await reviewed(item, fitted, [
        drawnAt(one.before),
        drawnAt(one.after),
      ]);

      expect(review?.outside ?? []).toEqual(one.lost);
      // The new picture has the colors of before, because none is chosen yet.
      expect(drawings).toHaveLength(2);
      expect(drawings[1]).toMatchObject({
        display: { ...NEW_DISPLAY, palette: "bwr" },
        items: [fitted],
      });
    });

    it("names an element that gets no room at all", async () => {
      const item = arrangedBy(arrangedAnew[3]);
      const { before, after } = arrangedAnew[3];

      const { review } = await reviewed(item, { ...item, ...NEW_DISPLAY }, [
        drawnAt(before),
        drawnAt({ ...after, "cell-2": [0, 32, 296, 0] }),
      ]);

      expect(review?.outside).toEqual(["cell-2"]);
    });

    it("looks also when only the padding takes the room", async () => {
      const [one] = arrangedAnew;
      const item = arrangedBy(one);
      const padding = 80;
      const inside = box(padding, padding, 240, 140);

      const { review } = await reviewed(
        item,
        { ...item, ...inside },
        [
          drawnAt(one.before),
          drawnAt({ ...one.before, "cell-8": [200, 260, 120, 60] }),
        ],
        { padding }
      );

      expect(review?.outside).toEqual(["cell-8"]);
    });

    it("says that it cannot tell without the new picture", async () => {
      const [one] = arrangedAnew;
      const item = arrangedBy(one);

      const { review } = await reviewed(item, { ...item, ...NEW_DISPLAY }, [
        drawnAt(one.before),
      ]);

      expect(review).toBeDefined();
      expect(review?.outside).toBeUndefined();
    });
  });

  it("asks nobody when the elements stay as they are", async () => {
    const { result, calls } = await settle(
      dashboardWith([rectangleItem()]),
      { background: "black" },
      answer()
    );

    expect(calls).toEqual([]);
    expect(result).toEqual({ content: {} });
    expect(result?.review).toBeUndefined();
  });

  it("has nothing to tell of a larger display with the same colors", async () => {
    const { result, drawings } = await settle(
      dashboardWith([rectangleItem()]),
      { width: 800, height: 480 },
      answer()
    );

    expect(drawings).toBe(0);
    expect(result?.review).toBeUndefined();
    expect(result?.content.items).toHaveLength(1);
  });

  it("tells the colors, what is left outside and what moved", async () => {
    const colorsToMap = [{ source: "red", suggestion: "black" }];
    const current = dashboardWith([rectangleItem()], { palette: "bwr" });
    const { result } = await settle(
      current,
      { ...SMALL, palette: "bw" },
      answer({ colorsToMap, moved: ["rect"] }),
      { picture: drawn }
    );

    expect(result?.review).toEqual({
      of: current,
      colors: colorsToMap,
      outside: ["rect"],
      moved: ["rect"],
    });
  });

  it("does not ask about foreign colors when the palette stays", async () => {
    const { result } = await settle(
      dashboardWith([rectangleItem()]),
      { padding: 10 },
      answer({ colorsToMap: [{ source: "red", suggestion: "black" }] })
    );

    expect(result?.review).toBeUndefined();
  });

  it("says that it cannot tell without a picture", async () => {
    const { result } = await settle(
      dashboardWith([rectangleItem()]),
      SMALL,
      answer()
    );

    expect(result?.review).toMatchObject({ colors: [], outside: undefined });
    expect(reviewNotes(result!.review!)).toEqual([
      { ...strings.displayReview.cannotTell, names: [] },
    ]);
  });

  it("names no elements of a basic dashboard, whose regions adapt", async () => {
    const { result, drawings } = await settle(
      { ...dashboardWith([widgetItem()]), mode: "basic" },
      SMALL,
      answer()
    );

    expect(drawings).toBe(0);
    expect(result?.review).toBeUndefined();
  });

  it("maps the colors of a review that the user has seen", async () => {
    const current = dashboardWith([rectangleItem()], { palette: "bwr" });
    const agreed = { of: current, colorMap: { red: "white" } };
    const { result, calls } = await settle(
      current,
      { palette: "bw" },
      answer({ moved: ["rect"] }),
      { agreed }
    );

    expect(calls).toMatchObject([{ colorMap: { red: "white" } }]);
    expect(result?.review).toBeUndefined();
  });

  it("reviews again when the elements are not those the user has seen", async () => {
    const current = dashboardWith([rectangleItem()], { palette: "bwr" });
    const agreed = {
      of: dashboardWith([], { palette: "bwr" }),
      colorMap: { red: "white" },
    };
    const colorsToMap = [{ source: "red", suggestion: "black" }];
    const { result, calls } = await settle(
      current,
      { palette: "bw" },
      answer({ colorsToMap }),
      { agreed }
    );

    expect(calls[0]).not.toHaveProperty("colorMap");
    expect(result?.review?.colors).toEqual(colorsToMap);
  });
});
