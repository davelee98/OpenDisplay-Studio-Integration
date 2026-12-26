import { describe, expect, it } from "vitest";
import { selectionBarPlace } from "./canvas-bars";
import { hintPlace, type CanvasRoom } from "./hint-place";

const DISPLAY = { width: 800, height: 480 };

const placeIn = (room: Partial<CanvasRoom>, hasSelectionBar = false) => {
  const whole = { width: 360, height: 400, below: 49, tabBar: 49, ...room };
  const bar = selectionBarPlace(whole, DISPLAY);
  return hintPlace(whole, hasSelectionBar ? bar : undefined);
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
    const place = placeIn({}, true);
    expect(place).toMatchObject({ left: 8, bottom: 153, maxHeight: 288 });
  });

  it("is above the one row that both bars have in a wider Studio", () => {
    const place = placeIn({ width: 768 }, true);
    expect(place).toMatchObject({ left: 8, bottom: 105, maxHeight: 336 });
  });

  it("is lower over a low canvas, which has no zoom bar", () => {
    expect(placeIn({ height: 150, below: 300 })).toEqual({
      left: 8,
      bottom: 308,
      maxHeight: 134,
      isOverSheet: false,
    });
  });

  it("has the whole height beside the bar on a phone held sideways", () => {
    const room = { width: 740, height: 125 };
    const { left, bottom, maxHeight } = placeIn(room, true);
    expect([bottom, maxHeight]).toEqual([57, 109]);
    const { maxWidth } = selectionBarPlace(room, DISPLAY);
    expect(left).toBe(8 + maxWidth + 8);
  });

  it("is over the end of the sheet when the canvas has no room", () => {
    expect(placeIn({ height: 70, below: 305 })).toEqual({
      left: 8,
      bottom: 57,
      maxHeight: 200,
      isOverSheet: true,
    });
    expect(placeIn({ height: 0, below: 221 })).toMatchObject({
      maxHeight: 116,
      isOverSheet: true,
    });
  });

  it("always has enough height to be read", () => {
    expect(placeIn({ height: 40 }, true).maxHeight).toBe(60);
    expect(placeIn({ height: 100 }, true).maxHeight).toBe(60);
    expect(placeIn({ height: 0, below: 90 }).maxHeight).toBe(60);
  });
});
