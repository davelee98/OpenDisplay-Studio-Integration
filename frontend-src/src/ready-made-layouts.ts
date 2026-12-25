import { applyReadyMade } from "./basic-ops";
import type { CellRectangle, GridCut } from "./grid-layout";
import layouts from "./ready-made-layouts.json";
import { isAdjusted } from "./region-splits";
import { strings } from "./strings";
import type { Dashboard, GridLayout } from "./types";

/** A layout to pick from: a grid already cut into regions. */
export interface ReadyMadeLayout extends GridCut {
  id: string;
}

/** The part of a display that decides how large the regions of a layout are. */
export type LayoutSpace = Pick<
  Dashboard["display"],
  "width" | "height" | "padding"
>;

/** The one list of them, which the tests of the backend check too. */
export const READY_MADE_LAYOUTS: readonly ReadyMadeLayout[] = layouts;

const DEFAULT_ID = "two-by-two";
/** The one that suits every display. */
const SIMPLEST_ID = "one-region";

/** Below this size, in pixels, a widget can no longer be read. */
const MIN_REGION = { width: 72, height: 64 };
/** Text runs across, so a region may be a wide strip but not a narrow column. */
const MAX_WIDE = 8;
const MAX_TALL = 4;

export const readyMadeById = (id: string): ReadyMadeLayout | undefined =>
  READY_MADE_LAYOUTS.find((layout) => layout.id === id);

export const layoutName = (id: string): string => {
  const names: Record<string, string> = strings.basic.readyMade;
  return names[id];
};

/** The cells of the regions as text, the same for the same cut in any order. */
const cutKey = (regions: CellRectangle[]): string =>
  regions
    .map(({ row, column, rowSpan, columnSpan }) =>
      [row, column, rowSpan, columnSpan].join()
    )
    .sort()
    .join(";");

/**
 * The ready-made layout the grid is cut like, whatever its gap. The number of cells is part
 * of a layout: a finer grid that only looks the same is one of the user's own. So is a grid
 * with lines that were moved or regions that were split.
 */
export const matchingLayout = (
  layout: GridLayout
): ReadyMadeLayout | undefined =>
  READY_MADE_LAYOUTS.find(
    (readyMade) =>
      !isAdjusted(layout) &&
      readyMade.columns === layout.columns &&
      readyMade.rows === layout.rows &&
      cutKey(readyMade.regions) === cutKey(layout.regions)
  );

const spanLength = (
  total: number,
  lines: number,
  gap: number,
  span: number
): number => ((total + gap) / lines) * span - gap;

/**
 * Whether every region is large enough to read and no narrow column. It only decides what
 * to offer; where the regions really are is up to the backend.
 */
const suits = (
  layout: ReadyMadeLayout,
  { width, height, padding }: LayoutSpace,
  gap: number
): boolean =>
  layout.regions.every((region) => {
    const regionWidth = spanLength(
      width - 2 * padding,
      layout.columns,
      gap,
      region.columnSpan
    );
    const regionHeight = spanLength(
      height - 2 * padding,
      layout.rows,
      gap,
      region.rowSpan
    );
    return (
      regionWidth >= MIN_REGION.width &&
      regionHeight >= MIN_REGION.height &&
      regionWidth <= MAX_WIDE * regionHeight &&
      regionHeight <= MAX_TALL * regionWidth
    );
  });

/**
 * The layouts to pick from on a display: those that suit it, one region at least, and the
 * one the dashboard already has.
 */
export const offeredLayouts = (
  space: LayoutSpace,
  gap: number,
  current?: GridLayout
): ReadyMadeLayout[] => {
  const currentId = current && matchingLayout(current)?.id;
  return READY_MADE_LAYOUTS.filter(
    (layout) =>
      layout.id === SIMPLEST_ID ||
      layout.id === currentId ||
      suits(layout, space, gap)
  );
};

/**
 * A new dashboard as it will be made: when its display was turned or made smaller after the
 * layout was picked, with a layout that suits it.
 */
export const withFittingLayout = (dashboard: Dashboard): Dashboard => {
  const { layout, display } = dashboard;
  if (!layout) return dashboard;
  const offered = offeredLayouts(display, layout.gap);
  const picked = matchingLayout(layout);
  if (!picked || offered.includes(picked)) return dashboard;
  const fitting = offered.find(({ id }) => id === DEFAULT_ID) ?? offered[0];
  const next = structuredClone(dashboard);
  applyReadyMade(next, fitting);
  return next;
};
