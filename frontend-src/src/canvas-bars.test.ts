import { describe, expect, it } from "vitest";
import { canvasBars } from "./canvas-bars";
import { fitViewport } from "./viewport";

const LANDSCAPE = { width: 800, height: 480 };
const UPRIGHT = { width: 480, height: 800 };

describe("canvasBars", () => {
  it("has the bar of the selection above the zoom bar on a phone", () => {
    const bars = canvasBars({ width: 360, height: 420 }, UPRIGHT, false);
    expect(bars).toEqual({
      hasZoomBar: true,
      selection: { bottom: 56, maxWidth: 344, isAtLeft: false },
      below: 96,
    });
  });

  it("has them in one row where both fit into it", () => {
    const bars = canvasBars({ width: 768, height: 746 }, UPRIGHT, false);
    expect(bars).toEqual({
      hasZoomBar: true,
      selection: { bottom: 8, maxWidth: 444, isAtLeft: true },
      below: 48,
    });
  });

  it("gives a display the whole height that leaves both bars room beside it", () => {
    const label = { width: 122, height: 250 };
    const { selection, below } = canvasBars(
      { width: 898, height: 400 },
      label,
      false
    );
    expect(below).toBe(0);
    expect(selection.maxWidth).toBeGreaterThan(300);
  });

  it("ends the bar beside the display on a phone held sideways", () => {
    const stage = { width: 740, height: 125 };
    const { hasZoomBar, selection, below } = canvasBars(
      stage,
      LANDSCAPE,
      false
    );
    expect([hasZoomBar, below]).toEqual([false, 0]);
    const shown = fitViewport(stage, LANDSCAPE).zoom * LANDSCAPE.width;
    expect(8 + selection.maxWidth).toBeLessThan((stage.width - shown) / 2);
  });

  it("leaves it room below a display that fills the width", () => {
    const wide = { width: 1600, height: 200 };
    const bars = canvasBars({ width: 740, height: 125 }, wide, false);
    expect(bars).toMatchObject({ selection: { maxWidth: 724 }, below: 48 });
  });

  it("leaves room for the zoom bar alone while a panel is open", () => {
    const phone = { width: 360, height: 260 };
    expect(canvasBars(phone, LANDSCAPE, true).below).toBe(48);
    const low = { width: 360, height: 240 };
    expect(canvasBars(low, LANDSCAPE, true).below).toBe(0);
  });
});
