import { afterEach, describe, expect, it } from "vitest";
import { applyReadyMade, placeWidget, withMode } from "./basic-ops";
import { DISPLAY_PROFILES } from "./display-profiles";
import { evenLayout, mergeRegions } from "./grid-layout";
import { applyLanguage } from "./i18n";
import {
  layoutName,
  matchingLayout,
  offeredLayouts,
  READY_MADE_LAYOUTS,
  readyMadeById,
  withFittingLayout,
  type ReadyMadeLayout,
} from "./ready-made-layouts";
import { dashboardWith, widgetDefinition } from "./test-support";
import type { Dashboard, GridLayout } from "./types";

const FRAME = { x: 0, y: 0, width: 100, height: 50 };

const readyMade = (id: string): ReadyMadeLayout => {
  const found = readyMadeById(id);
  if (!found) throw new Error(`No layout ${id}`);
  return found;
};

const basicDashboard = (width = 800, height = 480): Dashboard => {
  const dashboard = withMode(dashboardWith(), "basic", 8);
  Object.assign(dashboard.display, { width, height, padding: 0 });
  return dashboard;
};

const layoutOf = (dashboard: Dashboard): GridLayout => {
  if (!dashboard.layout) throw new Error("The dashboard has no layout");
  return dashboard.layout;
};

const withLayout = (id: string): Dashboard => {
  const dashboard = basicDashboard();
  applyReadyMade(dashboard, readyMade(id));
  return dashboard;
};

/** Puts a widget named by its region's letter into each of the given regions. */
const fill = (dashboard: Dashboard, letters: string): void => {
  for (const letter of letters) {
    const region = layoutOf(dashboard).regions["ABCDEF".indexOf(letter)];
    const definition = widgetDefinition("sensor-card");
    placeWidget(dashboard, definition, region, FRAME).name = letter;
  }
};

/** Where each widget is: the name of the widget, and the first cell of its region. */
const places = (dashboard: Dashboard): Record<string, string> =>
  Object.fromEntries(
    dashboard.items.map((item) => {
      const region = layoutOf(dashboard).regions.find(
        ({ id }) => item.kind === "widget" && id === item.region
      );
      return [item.name, region ? `${region.row},${region.column}` : "none"];
    })
  );

const offeredIds = (
  width: number,
  height: number,
  padding = 0,
  current?: GridLayout
): string[] =>
  offeredLayouts({ width, height, padding }, 8, current).map(({ id }) => id);

afterEach(() => applyLanguage("en"));

describe("the ready-made layouts", () => {
  it.each(READY_MADE_LAYOUTS)("$id has a name in every language", ({ id }) => {
    const names = ["en", "de", "pl"].map((language) => {
      applyLanguage(language);
      return layoutName(id);
    });

    expect(names.every(Boolean)).toBe(true);
    expect(names[1]).not.toBe(names[0]);
    expect(names[2]).not.toBe(names[0]);
  });

  it("differ from each other", () => {
    const cuts = READY_MADE_LAYOUTS.map(({ columns, rows, regions }) =>
      JSON.stringify([columns, rows, regions])
    );

    expect(new Set(cuts).size).toBe(READY_MADE_LAYOUTS.length);
  });

  it("are the grid and regions the user can make by hand", () => {
    const grid = evenLayout(2, 3, 8);
    const large = { row: 0, column: 0, rowSpan: 2, columnSpan: 2 };
    const byHand = mergeRegions(grid, large, new Set()).layout;

    expect(matchingLayout(byHand)?.id).toBe("large-top");
    expect(matchingLayout(evenLayout(3, 1, 8))?.id).toBe("three-columns");
  });
});

describe("matchingLayout", () => {
  it.each(READY_MADE_LAYOUTS)("finds $id after it was applied", ({ id }) => {
    expect(matchingLayout(layoutOf(withLayout(id)))?.id).toBe(id);
  });

  it("does not depend on the gap or the order of the regions", () => {
    const layout = layoutOf(withLayout("large-left"));
    const reordered = { ...layout, regions: layout.regions.toReversed() };

    expect(matchingLayout({ ...reordered, gap: 0 })?.id).toBe("large-left");
  });

  it("finds nothing for a grid of the user's own", () => {
    expect(matchingLayout(evenLayout(4, 2, 8))).toBeUndefined();
  });

  it("does not take a finer grid that looks the same for it", () => {
    let layout = evenLayout(4, 2, 8);
    for (const column of [0, 2]) {
      const half = { row: 0, column, rowSpan: 2, columnSpan: 2 };
      layout = mergeRegions(layout, half, new Set()).layout;
    }

    expect(layout.regions).toHaveLength(2);
    expect(matchingLayout(layout)).toBeUndefined();
  });

  it("knows the grid a new dashboard starts with", () => {
    expect(matchingLayout(layoutOf(basicDashboard()))?.id).toBe("two-by-two");
  });
});

describe("offeredLayouts", () => {
  it("offers everything on a large landscape display", () => {
    expect(offeredIds(800, 480)).toHaveLength(READY_MADE_LAYOUTS.length);
  });

  it("leaves out the columns that would be narrow strips in portrait", () => {
    const ids = offeredIds(480, 800);

    expect(ids).not.toContain("three-columns");
    expect(ids).toContain("three-rows");
    expect(ids).toContain("large-top");
  });

  it("offers a small display only regions that can still be read", () => {
    expect(offeredIds(200, 200)).toEqual([
      "one-region",
      "two-columns",
      "two-rows",
      "two-by-two",
    ]);
  });

  it("offers one region however small the display is", () => {
    expect(offeredIds(64, 64)).toEqual(["one-region"]);
  });

  it("counts the outer padding", () => {
    expect(offeredIds(200, 200, 40)).toEqual(["one-region"]);
  });

  it("still shows the layout the dashboard has, so it can be marked", () => {
    expect(offeredIds(64, 64, 0, evenLayout(2, 2, 8))).toEqual([
      "one-region",
      "two-by-two",
    ]);
  });

  it.each(DISPLAY_PROFILES)(
    "offers the default on $name, level and turned",
    ({ width, height }) => {
      expect(offeredIds(width, height)).toContain("two-by-two");
      expect(offeredIds(height, width)).toContain("two-by-two");
    }
  );
});

describe("withFittingLayout", () => {
  it("keeps a layout that suits the display, and an advanced dashboard", () => {
    const dashboard = withLayout("three-rows");
    const advanced = dashboardWith();

    expect(withFittingLayout(dashboard)).toBe(dashboard);
    expect(withFittingLayout(advanced)).toBe(advanced);
  });

  it("goes back to the default when the display became too narrow", () => {
    const dashboard = withLayout("three-columns");
    Object.assign(dashboard.display, { width: 480, height: 800 });

    const fitting = withFittingLayout(dashboard);

    expect(matchingLayout(layoutOf(fitting))?.id).toBe("two-by-two");
    expect(matchingLayout(layoutOf(dashboard))?.id).toBe("three-columns");
  });

  it("starts a display too small for the default with one region", () => {
    const fitting = withFittingLayout(basicDashboard(100, 100));

    expect(matchingLayout(layoutOf(fitting))?.id).toBe("one-region");
  });
});

describe("applyReadyMade", () => {
  it("keeps the gap of the dashboard", () => {
    const dashboard = basicDashboard();
    dashboard.layout = { ...layoutOf(dashboard), gap: 20 };

    applyReadyMade(dashboard, readyMade("three-rows"));

    expect(layoutOf(dashboard).gap).toBe(20);
  });

  it("changes nothing when the dashboard already has that layout", () => {
    const dashboard = basicDashboard();
    fill(dashboard, "ABCD");
    const before = structuredClone(dashboard);

    applyReadyMade(dashboard, readyMade("two-by-two"));

    expect(dashboard).toEqual(before);
  });

  it("keeps each widget in the part of the display it was in", () => {
    const dashboard = basicDashboard();
    fill(dashboard, "ABCD");

    applyReadyMade(dashboard, readyMade("large-top"));

    // A and B were both on top, so as when joining them by hand the first one stays.
    expect(places(dashboard)).toEqual({ A: "0,0", C: "2,0", D: "2,1" });
  });

  it("keeps the first widget of a joined region, not an empty one", () => {
    const dashboard = basicDashboard();
    fill(dashboard, "BD");

    applyReadyMade(dashboard, readyMade("one-region"));

    expect(places(dashboard)).toEqual({ B: "0,0" });
  });

  it("keeps a widget in the first part of a region that is cut up", () => {
    const dashboard = withLayout("one-region");
    fill(dashboard, "A");

    applyReadyMade(dashboard, readyMade("large-right"));
    expect(places(dashboard)).toEqual({ A: "0,1" });

    applyReadyMade(dashboard, readyMade("two-by-two"));
    expect(Object.keys(places(dashboard))).toEqual(["A"]);
  });

  it("never puts two widgets in one region or a widget in none", () => {
    for (const from of READY_MADE_LAYOUTS) {
      for (const to of READY_MADE_LAYOUTS) {
        const dashboard = withLayout(from.id);
        fill(dashboard, "ABCD".slice(0, from.regions.length));
        applyReadyMade(dashboard, to);

        const taken = Object.values(places(dashboard));
        const ids = layoutOf(dashboard).regions.map(({ id }) => id);
        expect(taken).not.toContain("none");
        expect(new Set(taken).size).toBe(taken.length);
        expect(new Set(ids).size).toBe(to.regions.length);
      }
    }
  });
});
