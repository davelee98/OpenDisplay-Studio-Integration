import { createWidgetItem } from "./dashboard-ops";
import {
  cutGrid,
  evenLayout,
  mergeRegions,
  readingOrder,
  resizeGrid,
  splitRegion,
  type CellRectangle,
  type GridCut,
} from "./grid-layout";
import type {
  Dashboard,
  GridLayout,
  GridRegion,
  ItemFrame,
  WidgetDefinition,
  WidgetItem,
} from "./types";

/** What a new basic dashboard starts with: a grid of four cells. */
export const STARTING_COLUMNS = 2;
export const STARTING_ROWS = 2;

/**
 * A dashboard of the basic editor, with the layout picked before or else the grid it starts
 * with, or an advanced one without.
 */
export const withMode = (
  dashboard: Dashboard,
  mode: Dashboard["mode"],
  gap: number,
  picked?: GridLayout
): Dashboard => {
  const next = structuredClone(dashboard);
  next.mode = mode;
  if (mode === "basic") {
    next.layout ??= picked ?? evenLayout(STARTING_COLUMNS, STARTING_ROWS, gap);
  } else {
    delete next.layout;
  }
  return next;
};

/** Every widget of a basic dashboard holds one region; the rest of its items are none. */
export const widgetsOf = (dashboard: Dashboard): WidgetItem[] =>
  dashboard.items.filter((item): item is WidgetItem => item.kind === "widget");

export const widgetInRegion = (
  dashboard: Dashboard,
  regionId: string
): WidgetItem | undefined =>
  widgetsOf(dashboard).find((widget) => widget.region === regionId);

export const occupiedRegionIds = (dashboard: Dashboard): Set<string> =>
  new Set(widgetsOf(dashboard).flatMap((widget) => widget.region ?? []));

/** The region a new widget goes to: the chosen one if it is free, else the first free one. */
export const regionForNewWidget = (
  dashboard: Dashboard,
  layout: GridLayout,
  chosenRegionId: string
): GridRegion | undefined => {
  const occupied = occupiedRegionIds(dashboard);
  const free = layout.regions.filter((region) => !occupied.has(region.id));
  return free.find((region) => region.id === chosenRegionId) ?? free[0];
};

/**
 * Puts a new widget of the given kind into a region, as the last item of the dashboard. The
 * frame of the region can still be on its way; the backend sets the final one in any case.
 */
export const placeWidget = (
  dashboard: Dashboard,
  definition: WidgetDefinition,
  region: GridRegion,
  frame?: ItemFrame
): WidgetItem => {
  const widget = createWidgetItem(definition, 0, 0, dashboard);
  widget.region = region.id;
  if (frame) widget.frame = { ...frame };
  dashboard.items.push(widget);
  return widget;
};

/**
 * Moves a widget to another region; the widget that is there takes its place. The backend
 * works out the frames from the regions.
 */
export const moveWidget = (
  dashboard: Dashboard,
  itemId: string,
  regionId: string
): void => {
  const widget = widgetsOf(dashboard).find((item) => item.id === itemId);
  const exists = dashboard.layout?.regions.some(({ id }) => id === regionId);
  if (!widget || !exists) return;
  const other = widgetInRegion(dashboard, regionId);
  if (other) other.region = widget.region;
  widget.region = regionId;
};

/** The widgets of a basic dashboard by where their regions are, not by their order. */
const widgetsInReadingOrder = (
  dashboard: Dashboard,
  layout: GridLayout
): WidgetItem[] =>
  layout.regions
    .toSorted(readingOrder)
    .flatMap((region) => widgetInRegion(dashboard, region.id) ?? []);

/**
 * The one rule for what happens to the widgets when the layout changes. A widget stays where
 * its region is still there. The others move to the free regions, both in reading order, so
 * they all do when the grid is cut anew. The widgets no region is left for are taken away and
 * returned, so that the user can be asked before the change is made.
 */
const changeLayout = (
  dashboard: Dashboard,
  layout: GridLayout,
  next: GridLayout
): WidgetItem[] => {
  const remaining = new Set(next.regions.map((region) => region.id));
  const occupied = occupiedRegionIds(dashboard);
  const free = next.regions
    .filter((region) => !occupied.has(region.id))
    .sort(readingOrder);
  const moving = widgetsInReadingOrder(dashboard, layout).filter(
    (widget) => !remaining.has(widget.region ?? "")
  );
  const leftOut = moving.slice(free.length);
  moving.slice(0, free.length).forEach((widget, index) => {
    widget.region = free[index].id;
  });
  dashboard.items = dashboard.items.filter(
    (item) => item.kind !== "widget" || !leftOut.includes(item)
  );
  dashboard.layout = next;
  return leftOut;
};

/** Joins the regions of a rectangle; returns the widgets that no region is left for. */
export const mergeRegionsIn = (
  dashboard: Dashboard,
  rectangle: CellRectangle
): WidgetItem[] => {
  const { layout } = dashboard;
  if (!layout) return [];
  const occupied = occupiedRegionIds(dashboard);
  const next = mergeRegions(layout, rectangle, occupied);
  return changeLayout(dashboard, layout, next);
};

/** Cuts a region back into cells, which leaves a region for every widget. */
export const splitRegionIn = (dashboard: Dashboard, regionId: string): void => {
  const { layout } = dashboard;
  if (!layout) return;
  changeLayout(dashboard, layout, splitRegion(layout, regionId));
};

/** Gives the grid another size; returns the widgets that no region is left for. */
export const resizeGridIn = (
  dashboard: Dashboard,
  size: { columns: number; rows: number }
): WidgetItem[] => {
  const { layout } = dashboard;
  if (!layout) return [];
  const next = resizeGrid(layout, size.columns, size.rows);
  return changeLayout(dashboard, layout, next);
};

/**
 * Cuts the grid as a ready-made layout does; the gap stays as the user set it. Returns the
 * widgets that no region is left for.
 */
export const applyReadyMade = (
  dashboard: Dashboard,
  readyMade: GridCut
): WidgetItem[] => {
  const { layout } = dashboard;
  if (!layout) return [];
  return changeLayout(dashboard, layout, cutGrid(layout, readyMade));
};

export const setGapIn = (dashboard: Dashboard, gap: number): void => {
  if (!dashboard.layout) return;
  dashboard.layout = { ...dashboard.layout, gap };
};
