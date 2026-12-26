import { describe, expect, it } from "vitest";
import { canvasBars } from "./canvas-bars";
import { hintPlace, type CanvasRoom } from "./hint-place";

const DISPLAY = { width: 800, height: 480 };

const placeIn = (
  room: Partial<CanvasRoom>,
  { isPanelOpen = false, hasSelectionBar = false } = {}
) => {
  const whole = { width: 360, height: 400, below: 49, tabBar: 49, ...room };
  const bars = canvasBars(whole, DISPLAY, isPanelOpen);
  return hintPlace(whole, bars, hasSelectionBar);
};

describe("hintPlace", () => {
  it("is above the zoom bar", () => {
    expect(placeIn({})).toEqual({
      left: 8,
      bottom: 105,
      maxHeight: 336,
      isOverSheet: false,
    });
  });

  it("is above the bar of the selection too", () => {
    const place = placeIn({}, { hasSelectionBar: true });
    expect(place).toMatchObject({ left: 8, bottom: 153, maxHeight: 288 });
  });

  it("is above the one row that both bars have in a wider Studio", () => {
    const place = placeIn({ width: 768 }, { hasSelectionBar: true });
    expect(place).toMatchObject({ left: 8, bottom: 105, maxHeight: 336 });
  });

  it("is lower over a low canvas, which has no zoom bar", () => {
    expect(placeIn({ height: 150, below: 300 }, { isPanelOpen: true })).toEqual(
      { left: 8, bottom: 308, maxHeight: 134, isOverSheet: false }
    );
  });

  it("has the whole height beside the bar on a phone held sideways", () => {
    const room = { width: 740, height: 125 };
    const { left, bottom, maxHeight } = placeIn(room, {
      hasSelectionBar: true,
    });
    expect([bottom, maxHeight]).toEqual([57, 109]);
    const { selection } = canvasBars({ ...room }, DISPLAY, false);
    expect(left).toBe(8 + selection.maxWidth + 8);
  });

  it("is over the end of the sheet when the canvas has no room", () => {
    const open = { isPanelOpen: true };
    expect(placeIn({ height: 70, below: 305 }, open)).toEqual({
      left: 8,
      bottom: 57,
      maxHeight: 200,
      isOverSheet: true,
    });
    expect(placeIn({ height: 0, below: 221 }, open)).toMatchObject({
      maxHeight: 116,
      isOverSheet: true,
    });
  });

  it("never has a height below nothing", () => {
    const bar = { hasSelectionBar: true };
    expect(placeIn({ height: 40 }, bar).maxHeight).toBe(0);
    const open = { isPanelOpen: true };
    expect(placeIn({ height: 0, below: 90 }, open).maxHeight).toBe(0);
  });
});
