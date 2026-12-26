import { describe, expect, it } from "vitest";
import { hasZoomBar, roomForFit, selectionBarPlace } from "./canvas-bars";
import { fitViewport, type ShownArea, type Stage } from "./viewport";

const LANDSCAPE = { width: 800, height: 480 };
const UPRIGHT = { width: 480, height: 800 };
const LABEL = { width: 296, height: 128 };
const FLAT = { width: 792, height: 272 };

const widthOf = (stage: Stage, area: ShownArea): number =>
  fitViewport(stage, area).zoom * area.width;

describe("roomForFit", () => {
  it("has a row for each bar on a phone", () => {
    const phone = { width: 360, height: 420 };
    expect(roomForFit(phone, UPRIGHT, true)).toEqual({ ...phone, below: 96 });
    expect(roomForFit(phone, UPRIGHT, false)).toEqual({ ...phone, below: 48 });
  });

  it("has one row where both bars fit into it", () => {
    const tablet = { width: 768, height: 746 };
    expect(roomForFit(tablet, UPRIGHT, true)).toEqual({ ...tablet, below: 48 });
  });

  it("has the bars beside a display that gets larger that way", () => {
    const stage = { width: 898, height: 400 };
    const label = { width: 122, height: 250 };
    expect(roomForFit(stage, label, true)).toEqual({ ...stage, beside: 316 });
  });

  it("gives the zoom bar alone a row, and a low canvas nothing", () => {
    const phone = { width: 360, height: 260 };
    expect(roomForFit(phone, LANDSCAPE, false).below).toBe(48);
    const low = { width: 360, height: 240 };
    expect([hasZoomBar(phone), hasZoomBar(low)]).toEqual([true, false]);
    expect(roomForFit(low, LANDSCAPE, false)).toEqual({ ...low, below: 0 });
  });

  it.each([
    ["740x360", { width: 740, height: 165 }, LABEL, 308],
    ["740x360", { width: 740, height: 165 }, FLAT, 308],
    ["568x320", { width: 568, height: 85 }, LABEL, 136],
    ["568x320", { width: 568, height: 85 }, FLAT, 136],
  ])("a few px too few beside a flat display take a few px: %s", (...size) => {
    const [, stage, area, width] = size;
    const room = roomForFit(stage, area, true);
    expect(widthOf(room, area)).toBeCloseTo(width, 0);
    expect(selectionBarPlace(stage, area).maxWidth).toBeCloseTo(200, 0);
  });
});

describe("selectionBarPlace", () => {
  it("is above the zoom bar on a phone, and at its left in a wider Studio", () => {
    expect(selectionBarPlace({ width: 360, height: 420 }, UPRIGHT)).toEqual({
      bottom: 56,
      maxWidth: 344,
      isAtLeft: false,
      isBeside: false,
    });
    expect(selectionBarPlace({ width: 768, height: 746 }, UPRIGHT)).toEqual({
      bottom: 8,
      maxWidth: 444,
      isAtLeft: true,
      isBeside: false,
    });
  });

  it("ends before the display on a phone held sideways", () => {
    const stage = { width: 740, height: 125 };
    const { maxWidth, isBeside } = selectionBarPlace(stage, LANDSCAPE);
    expect(isBeside).toBe(true);
    const free = (stage.width - widthOf(stage, LANDSCAPE)) / 2;
    expect(8 + maxWidth).toBeLessThan(free);
  });

  it("has a row below a display that fills the width", () => {
    const wide = { width: 1600, height: 200 };
    const place = selectionBarPlace({ width: 740, height: 125 }, wide);
    expect(place).toMatchObject({ maxWidth: 724, isBeside: false });
  });
});
