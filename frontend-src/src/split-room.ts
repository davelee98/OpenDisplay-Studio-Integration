import { gridFitsDisplay, SMALLEST_SIDE } from "./divider-move";
import type { CutDirection, Dashboard, PlacedLayout } from "./types";

/** Why a region cannot be split in one direction. */
export type SplitRefusal =
  | { reason: "small"; pixels: number; needed: number }
  /** The backend refuses splits in such a grid. */
  | { reason: "grid" }
  | { reason: "many" };

/** The selected region, and the directions in which it cannot be split. */
export interface SplitChoice {
  letter: string;
  refusals: Partial<Record<CutDirection, SplitRefusal>>;
}

/** Says why a region cannot be cut into two parts beside a gap, or nothing if it can. */
export const splitRefusal = (
  placed: PlacedLayout,
  display: Dashboard["display"],
  maxSplits: number,
  regionId: string,
  direction: CutDirection
): SplitRefusal | undefined => {
  const { layout, regions } = placed;
  if ((layout.splits?.length ?? 0) >= maxSplits) return { reason: "many" };
  if (!gridFitsDisplay(placed, display)) return { reason: "grid" };
  const frame = regions.find(({ id }) => id === regionId);
  if (!frame) return undefined;
  const pixels = direction === "columns" ? frame.width : frame.height;
  const needed = 2 * SMALLEST_SIDE + layout.gap;
  return pixels < needed ? { reason: "small", pixels, needed } : undefined;
};
