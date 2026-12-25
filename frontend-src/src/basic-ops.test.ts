import { describe, expect, it } from "vitest";
import {
  applyReadyMade,
  breakUpRegionIn,
  splitRegionIn,
  mergeRegionsIn,
  moveWidget,
  placeWidget,
  regionForNewWidget,
  resizeGridIn,
  widgetInRegion,
  widgetsOf,
  withMode,
} from "./basic-ops";
import { rectangleBetween } from "./test-support";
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
  placeWidget(dashboard, widgetDefinition("sensor-card"), regionId, FRAME);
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
      first.id,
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

    const regionId = regionForNewWidget(
      dashboard,
      layout,
      layout.regions[2].id
    );

    expect(regionId).toBe(layout.regions[2].id);
  });

  it("falls back to the first free region when the chosen one is taken", () => {
    const dashboard = basicDashboard();
    const layout = layoutOf(dashboard);
    fill(dashboard, layout.regions[0].id);

    const regionId = regionForNewWidget(
      dashboard,
      layout,
      layout.regions[0].id
    );

    expect(regionId).toBe(layout.regions[1].id);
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

describe("moveWidget", () => {
  const regionIn = (dashboard: Dashboard, index: number): string =>
    layoutOf(dashboard).regions[index].id;

  it("moves a widget to a free region and leaves the others alone", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "0,0", "0,1");
    const [moved] = widgetsOf(dashboard);

    moveWidget(dashboard, moved.id, regionIn(dashboard, 3));

    expect(places(dashboard)).toEqual({ "0,0": "1,1", "0,1": "0,1" });
  });

  it("swaps with the widget of a region that is taken", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "0,0", "0,1");
    const [moved] = widgetsOf(dashboard);

    moveWidget(dashboard, moved.id, regionIn(dashboard, 1));

    expect(places(dashboard)).toEqual({ "0,0": "0,1", "0,1": "0,0" });
  });

  it("changes only the region of a widget", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "0,0", "0,1");
    const [first, second] = widgetsOf(dashboard);
    first.widget.options = { decimals: 2 };
    second.widget.sources = { entity: { id: "sensor.hall" } };
    const expected = structuredClone(dashboard);
    const [firstRegion, secondRegion] = [first.region, second.region];

    moveWidget(dashboard, first.id, regionIn(dashboard, 1));

    widgetsOf(expected)[0].region = secondRegion;
    widgetsOf(expected)[1].region = firstRegion;
    expect(dashboard).toEqual(expected);
  });

  it("changes nothing for its own region, an unknown one or an unknown widget", () => {
    const dashboard = basicDashboard();
    fillCells(dashboard, "0,0", "0,1");
    const [widget] = widgetsOf(dashboard);
    const before = structuredClone(dashboard);

    moveWidget(dashboard, widget.id, regionIn(dashboard, 0));
    moveWidget(dashboard, widget.id, "region-99");
    moveWidget(dashboard, "nobody", regionIn(dashboard, 1));

    expect(dashboard).toEqual(before);
  });
});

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

describe("breakUpRegionIn", () => {
  it("keeps the widget in the first cell of the region it was cut from", () => {
    const dashboard = basicDashboard();
    mergeRegionsIn(dashboard, WHOLE);
    fillCells(dashboard, "0,0");

    breakUpRegionIn(dashboard, layoutOf(dashboard).regions[0].id);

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

describe("a layout with splits", () => {
  /** Two by two regions; the first is cut into upper and lower, the last into left and right. */
  const splitDashboard = (): Dashboard => {
    const dashboard = basicDashboard();
    dashboard.layout = {
      ...layoutOf(dashboard),
      splits: [
        {
          region: "region-1",
          newRegion: "lower",
          direction: "rows",
          sizes: [1, 1],
        },
        {
          region: "region-4",
          newRegion: "right",
          direction: "columns",
          sizes: [1, 1],
        },
      ],
    };
    return dashboard;
  };

  const fillRegions = (dashboard: Dashboard, ...regionIds: string[]): void => {
    for (const regionId of regionIds) {
      fill(dashboard, regionId);
      dashboard.items[dashboard.items.length - 1].name = regionId;
    }
  };

  const regionsOf = (
    dashboard: Dashboard
  ): Record<string, string | undefined> =>
    Object.fromEntries(
      widgetsOf(dashboard).map(({ name, region }) => [name, region])
    );

  it("takes new and moved widgets in its new regions", () => {
    const dashboard = splitDashboard();
    fillRegions(dashboard, "region-1", "region-2", "region-3", "region-4");
    const [first] = widgetsOf(dashboard);

    expect(regionForNewWidget(dashboard, layoutOf(dashboard), "")).toBe(
      "lower"
    );
    moveWidget(dashboard, first.id, "right");

    expect(first.region).toBe("right");
  });

  it("keeps the widget of a part when its region is broken up", () => {
    const dashboard = splitDashboard();
    fillRegions(dashboard, "lower", "region-2");

    expect(breakUpRegionIn(dashboard, "region-1")).toEqual([]);

    expect(layoutOf(dashboard).regions[0].id).toBe("lower");
    expect(regionsOf(dashboard)).toEqual({
      lower: "lower",
      "region-2": "region-2",
    });
  });

  it("moves the second widget of a region that is broken up to a free one", () => {
    const dashboard = splitDashboard();
    fillRegions(dashboard, "lower", "region-1", "region-2");

    expect(breakUpRegionIn(dashboard, "region-1")).toEqual([]);

    expect(regionsOf(dashboard)).toEqual({
      "region-1": "region-1",
      "region-2": "region-2",
      lower: "region-3",
    });
  });

  it("names the widget that has no place when a full dashboard loses a part", () => {
    const dashboard = splitDashboard();
    fillRegions(
      dashboard,
      ...["region-1", "region-2", "region-3", "region-4", "lower", "right"]
    );

    expect(names(breakUpRegionIn(dashboard, "region-1"))).toEqual(["lower"]);
    expect(names(mergeRegionsIn(dashboard, TOP_ROW))).toEqual(["region-2"]);
    expect(names(applyReadyMade(dashboard, readyMade("two-rows")))).toEqual([
      "region-4",
      "right",
    ]);
  });

  it("leaves the widget in the first half of a region that is split", () => {
    const dashboard = splitDashboard();
    fillRegions(dashboard, "region-1", "lower", "region-2");
    const before = structuredClone(dashboard.layout);

    splitRegionIn(dashboard, "lower", "columns");

    expect(regionsOf(dashboard)).toEqual({
      "region-1": "region-1",
      lower: "lower",
      "region-2": "region-2",
    });
    expect(dashboard.layout?.regions).toEqual(before?.regions);
    expect(dashboard.layout?.splits).toEqual([
      ...(before?.splits ?? []),
      {
        region: "lower",
        newRegion: "region-5",
        direction: "columns",
        sizes: [1, 1],
      },
    ]);
  });

  it("splits nothing for a region that is not there", () => {
    const dashboard = splitDashboard();
    const before = structuredClone(dashboard);

    splitRegionIn(dashboard, "gone", "rows");

    expect(dashboard).toEqual(before);
  });
});
