import { describe, expect, it } from "vitest";
import cases from "../../tests/fixtures/basic_frames.json";
import { hasRoomFor, layoutFits, mockLayoutFrames } from "./dev-layout";
import { evenLayout } from "./grid-layout";
import { dashboardWith } from "./test-support";
import type { GridLayout, ItemFrame, RegionSplit } from "./types";

const numbers = ({ x, y, width, height }: ItemFrame): number[] => [
  x,
  y,
  width,
  height,
];

const { display } = dashboardWith();

describe("mockLayoutFrames", () => {
  it.each(cases)("has the numbers of the backend: $name", (stored) => {
    const { cells, regions, dividers } = mockLayoutFrames({
      layout: stored.layout as GridLayout,
      display: { ...display, ...stored.display },
    });

    expect(cells.map(numbers)).toEqual(stored.cells);
    expect(regions.map((region) => [region.id, numbers(region)])).toEqual(
      Object.entries(stored.regions)
    );
    expect(
      dividers.map((divider) => ({
        ...divider,
        pieces: divider.pieces.map(numbers),
      }))
    ).toEqual(stored.dividers);
  });
});

describe("the room for a layout", () => {
  const small = { ...display, width: 100, height: 100, padding: 0 };
  const layout = evenLayout(2, 2, 8);
  const split: RegionSplit = {
    region: "region-1",
    newRegion: "region-5",
    direction: "rows",
    sizes: [1, 1],
  };

  it("is asked for by moved lines and by splits, also in empty regions", () => {
    const refused: Partial<GridLayout>[] = [
      { columnSizes: [1, 500] },
      { rowSizes: [500, 1] },
      { splits: [{ ...split, sizes: [1, 500] }] },
    ];
    for (const change of refused) {
      const dashboard = { layout: { ...layout, ...change }, display: small };
      expect(hasRoomFor(dashboard)).toBe(false);
      expect(layoutFits({ ...dashboard, items: [] })).toBe(false);
    }
    expect(
      hasRoomFor({ layout: { ...layout, splits: [split] }, display: small })
    ).toBe(true);
  });

  it("is not asked for by equal cells, which may reach over the edge", () => {
    const dense = evenLayout(12, 1, 20);

    expect(hasRoomFor({ layout: dense, display: small })).toBe(true);
  });
});
