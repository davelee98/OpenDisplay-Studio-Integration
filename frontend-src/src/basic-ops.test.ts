import { describe, expect, it } from "vitest";
import {
  applyReadyMade,
  mergeRegionsIn,
  placeWidget,
  regionForNewWidget,
  resizeGridIn,
  splitRegionIn,
  widgetInRegion,
  widgetsOf,
  withMode,
} from "./basic-ops";
import { rectangleBetween } from "./grid-layout";
import {
  READY_MADE_LAYOUTS,
  readyMadeById,
  type ReadyMadeLayout,
} from "./ready-made-layouts";
import { dashboardWith, widgetDefinition } from "./test-support";
import type { Dashboard, GridLayout } from "./types";

const FRAME = { x: 0, y: 0, width: 100, height: 50 };

const basicDashboard = (): Dashboard => withMode(dashboardWith(), "basic", 8);

const layoutOf = (dashboard: Dashboard): GridLayout => {
  if (!dashboard.layout) throw new Error("The dashboard has no layout");
  return dashboard.layout;
};

const fill = (dashboard: Dashboard, regionId: string): void => {
  const region = layoutOf(dashboard).regions.find((r) => r.id === regionId);
  if (!region) throw new Error("No such region");
  placeWidget(dashboard, widgetDefinition("sensor-card"), region, FRAME);
};

describe("withMode", () => {
  it("starts a basic dashboard with a grid of single-cell regions", () => {
    const dashboard = basicDashboard();

    expect(dashboard.mode).toBe("basic");
    expect(layoutOf(dashboard).regions).toHaveLength(4);
    expect(layoutOf(dashboard).gap).toBe(8);
  });

  it("keeps the layout when basic is chosen once more", () => {
    const dashboard = basicDashboard();
    resizeGridIn(dashboard, { columns: 1, rows: 3 });

    const again = withMode(dashboard, "basic", 8);

    expect(again.layout).toEqual(dashboard.layout);
  });

  it("leaves an advanced dashboard without a layout", () => {
    const dashboard = withMode(basicDashboard(), "advanced", 8);

    expect(dashboard.mode).toBe("advanced");
    expect(dashboard.layout).toBeUndefined();
  });
});

describe("placeWidget", () => {
  it("fills a region with a widget that takes the region's frame", () => {
    const dashboard = basicDashboard();
    const [first] = layoutOf(dashboard).regions;

    const widget = placeWidget(
      dashboard,
      widgetDefinition("sensor-card"),
      first,
      FRAME
    );

    expect(widget.region).toBe(first.id);
    expect(widget.frame).toEqual(FRAME);
    expect(widgetInRegion(dashboard, first.id)).toBe(widget);
  });
});

describe("regionForNewWidget", () => {
  it("prefers the chosen region while it is free", () => {
    const dashboard = basicDashboard();
    const layout = layoutOf(dashboard);

    const region = regionForNewWidget(dashboard, layout, layout.regions[2].id);

    expect(region?.id).toBe(layout.regions[2].id);
  });

  it("falls back to the first free region when the chosen one is taken", () => {
    const dashboard = basicDashboard();
    const layout = layoutOf(dashboard);
    fill(dashboard, layout.regions[0].id);

    const region = regionForNewWidget(dashboard, layout, layout.regions[0].id);

    expect(region?.id).toBe(layout.regions[1].id);
  });

  it("finds nothing when every region holds a widget", () => {
    const dashboard = basicDashboard();
    const layout = layoutOf(dashboard);
    layout.regions.forEach((region) => fill(dashboard, region.id));

    expect(regionForNewWidget(dashboard, layout, "")).toBeUndefined();
  });
});

/** Fills the regions that start in the given cells, each with a widget named by its cell. */
const fillCells = (dashboard: Dashboard, ...cells: string[]): void => {
  for (const cell of cells) {
    const region = layoutOf(dashboard).regions.find(
      ({ row, column }) => `${row},${column}` === cell
    );
    if (!region) throw new Error(`No region starts in ${cell}`);
    fill(dashboard, region.id);
    dashboard.items[dashboard.items.length - 1].name = cell;
  }
};

/** The first cell of the region each widget is in now, by the name of the widget. */
const places = (dashboard: Dashboard): Record<string, string> =>
  Object.fromEntries(
    widgetsOf(dashboard).map((widget) => {
      const region = layoutOf(dashboard).regions.find(
        ({ id }) => id === widget.region
      );
      return [widget.name, region ? `${region.row},${region.column}` : "none"];
    })
  );

const names = (widgets: { name: string }[]): string[] =>
  widgets.map(({ name }) => name);

const readyMade = (id: string): ReadyMadeLayout => {
  const found = readyMadeById(id);
  if (!found) throw new Error(`No layout ${id}`);
  return found;
};

/** Every choice of some of the items, from none to all of them. */
const subsetsOf = <T>(items: readonly T[]): T[][] =>
  items.reduce<T[][]>(
    (subsets, item) => [
      ...subsets,
      ...subsets.map((subset) => [...subset, item]),
    ],
    [[]]
  );

const TOP_ROW = rectangleBetween({ row: 0, column: 0 }, { row: 0, column: 1 });
const WHOLE = rectangleBetween({ row: 0, column: 0 }, { row: 1, column: 1 });

describe("mergeRegionsIn", () => {
  it("keeps the first widget in the joined region and moves the other to a free one", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "0,1", "0,0", "1,0");

    const leftOut = mergeRegionsIn(dashboard, TOP_ROW);

    expect(leftOut).toEqual([]);
    expect(places(dashboard)).toEqual({
      "0,0": "0,0",
      "1,0": "1,0",
      "0,1": "1,1",
    });
  });

  it("keeps the widget of the only filled region", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "0,1");

    mergeRegionsIn(dashboard, TOP_ROW);

    expect(places(dashboard)).toEqual({ "0,1": "0,0" });
  });

  it("names the widgets that no region is left for", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "1,1", "1,0", "0,1", "0,0");

    const leftOut = mergeRegionsIn(dashboard, WHOLE);

    expect(names(leftOut)).toEqual(["0,1", "1,0", "1,1"]);
    expect(places(dashboard)).toEqual({ "0,0": "0,0" });
  });
});

describe("splitRegionIn", () => {
  it("keeps the widget in the first cell of the region it was cut from", () => {
    const dashboard = basicDashboard();
    mergeRegionsIn(dashboard, WHOLE);
    fillCells(dashboard, "0,0");

    splitRegionIn(dashboard, layoutOf(dashboard).regions[0].id);

    expect(layoutOf(dashboard).regions).toHaveLength(4);
    expect(places(dashboard)).toEqual({ "0,0": "0,0" });
  });
});

describe("resizeGridIn", () => {
  it("leaves the widgets alone whose region is still there", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "0,1", "1,0");

    const leftOut = resizeGridIn(dashboard, { columns: 1, rows: 2 });

    // "1,0" stays although "0,1" comes first in reading order.
    expect(leftOut).toEqual([]);
    expect(places(dashboard)).toEqual({ "1,0": "1,0", "0,1": "0,0" });
  });

  it("names the widgets that no region is left for, in reading order", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "1,1", "0,0", "0,1", "1,0");

    const leftOut = resizeGridIn(dashboard, { columns: 1, rows: 2 });

    expect(names(leftOut)).toEqual(["0,1", "1,1"]);
    expect(places(dashboard)).toEqual({ "0,0": "0,0", "1,0": "1,0" });
  });

  it("moves the widget of a joined region the new edge cuts", () => {
    const dashboard = basicDashboard();
    mergeRegionsIn(dashboard, TOP_ROW);
    fillCells(dashboard, "0,0", "1,0");

    resizeGridIn(dashboard, { columns: 1, rows: 2 });

    expect(places(dashboard)).toEqual({ "0,0": "0,0", "1,0": "1,0" });
  });

  it("moves nothing when the grid grows", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "0,1", "1,1");

    resizeGridIn(dashboard, { columns: 4, rows: 3 });

    expect(places(dashboard)).toEqual({ "0,1": "0,1", "1,1": "1,1" });
  });
});

describe("applyReadyMade", () => {
  it("fills the new regions in reading order, by where the old ones were", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "1,1", "0,1", "1,0");

    const leftOut = applyReadyMade(dashboard, readyMade("large-bottom"));

    expect(leftOut).toEqual([]);
    expect(places(dashboard)).toEqual({
      "0,1": "0,0",
      "1,0": "0,1",
      "1,1": "1,0",
    });
  });

  it("names the last widgets when there are too few regions", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "1,1", "1,0", "0,1", "0,0");

    const leftOut = applyReadyMade(dashboard, readyMade("two-columns"));

    expect(names(leftOut)).toEqual(["1,0", "1,1"]);
    expect(places(dashboard)).toEqual({ "0,0": "0,0", "0,1": "0,1" });
  });

  it("changes only the region of a widget, also of a hidden, locked or unknown one", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "1,0", "1,1");
    const [first, second] = widgetsOf(dashboard);
    Object.assign(first, { hidden: true, locked: true });
    first.widget.type = "a-package-that-is-gone";
    first.widget.options = { decimals: 2 };
    first.expressions = { visible: "{{ is_state('sun.sun', 'up') }}" };
    second.widget.sources = { entity: { id: "sensor.hall" } };
    const before = structuredClone([first, second]);

    applyReadyMade(dashboard, readyMade("three-rows"));

    expect(places(dashboard)).toEqual({ "1,0": "0,0", "1,1": "1,0" });
    const regions = layoutOf(dashboard).regions;
    before[0].region = regions[0].id;
    before[1].region = regions[1].id;
    expect(widgetsOf(dashboard)).toEqual(before);
  });

  it("keeps the gap of the dashboard", () => {
    const dashboard = basicDashboard();
    dashboard.layout = { ...layoutOf(dashboard), gap: 20 };

    applyReadyMade(dashboard, readyMade("three-rows"));

    expect(layoutOf(dashboard).gap).toBe(20);
  });

  const pairs = READY_MADE_LAYOUTS.flatMap((from) =>
    READY_MADE_LAYOUTS.map((to) => ({ from, to }))
  );

  it.each(pairs)(
    "from $from.id to $to.id leaves out only widgets there is no region for",
    ({ from, to }) => {
      for (const filled of subsetsOf(from.regions)) {
        const cells = filled.map(({ row, column }) => `${row},${column}`);
        const dashboard = basicDashboard();
        applyReadyMade(dashboard, from);
        fillCells(dashboard, ...cells);

        const leftOut = applyReadyMade(dashboard, to);

        const taken = Object.values(places(dashboard));
        const fitting = Math.min(cells.length, to.regions.length);
        expect(taken).not.toContain("none");
        expect(new Set(taken).size).toBe(fitting);
        expect(
          [...names(widgetsOf(dashboard)), ...names(leftOut)].sort()
        ).toEqual(cells.sort());
        expect(leftOut).toHaveLength(cells.length - fitting);
      }
    }
  );
});
