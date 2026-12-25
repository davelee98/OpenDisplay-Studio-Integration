import { describe, expect, it } from "vitest";
import { mockLayoutFrames } from "./dev-layout";
import { evenLayout } from "./grid-layout";
import { splitRefusal } from "./split-room";
import type { Dashboard, GridLayout, PlacedLayout } from "./types";

const MAX_SPLITS = 144;

const displayOf = (
  width: number,
  height: number,
  padding = 0
): Dashboard["display"] => ({ width, height, padding }) as Dashboard["display"];

const place = (
  layout: GridLayout,
  display: Dashboard["display"]
): PlacedLayout => ({ ...mockLayoutFrames({ layout, display }), layout });

describe("splitRefusal", () => {
  const display = displayOf(56, 55);
  const placed = place(evenLayout(1, 1, 8), display);

  it("allows two parts of 24 pixels with the gap between them", () => {
    expect(
      splitRefusal(placed, display, MAX_SPLITS, "region-1", "columns")
    ).toBeUndefined();
  });

  it("tells how long the region is and how long it has to be", () => {
    expect(
      splitRefusal(placed, display, MAX_SPLITS, "region-1", "rows")
    ).toEqual({ reason: "small", pixels: 55, needed: 56 });
  });

  it("refuses a grid that is larger than the display", () => {
    const small = displayOf(296, 128, 4);
    const wide = place(evenLayout(12, 1, 64), small);

    expect(splitRefusal(wide, small, MAX_SPLITS, "region-1", "rows")).toEqual({
      reason: "grid",
    });
  });

  it("refuses more splits than the backend takes", () => {
    const splits = [
      {
        region: "region-1",
        newRegion: "new",
        direction: "rows" as const,
        sizes: [1, 1] as [number, number],
      },
    ];
    const large = displayOf(800, 480);
    const split = place({ ...evenLayout(1, 1, 8), splits }, large);

    expect(splitRefusal(split, large, 1, "region-1", "columns")).toEqual({
      reason: "many",
    });
    expect(splitRefusal(split, large, 2, "new", "columns")).toBeUndefined();
  });
});
