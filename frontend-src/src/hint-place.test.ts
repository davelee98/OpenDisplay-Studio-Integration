import { describe, expect, it } from "vitest";
import { hintPlace } from "./hint-place";

describe("hintPlace", () => {
  it("is above the zoom bar", () => {
    const place = hintPlace({ height: 400, below: 49, tabBar: 49 }, false);
    expect(place).toEqual({ bottom: 105, maxHeight: 336, isOverSheet: false });
  });

  it("is above the bar of the selection too", () => {
    const place = hintPlace({ height: 400, below: 49, tabBar: 49 }, true);
    expect(place).toEqual({ bottom: 153, maxHeight: 288, isOverSheet: false });
  });

  it("is lower over a low canvas, which has no zoom bar", () => {
    expect(hintPlace({ height: 150, below: 300, tabBar: 49 }, false)).toEqual({
      bottom: 308,
      maxHeight: 134,
      isOverSheet: false,
    });
    expect(hintPlace({ height: 132, below: 49, tabBar: 49 }, true)).toEqual({
      bottom: 105,
      maxHeight: 68,
      isOverSheet: false,
    });
  });

  it("is over the end of the sheet when the canvas has no room", () => {
    expect(hintPlace({ height: 70, below: 305, tabBar: 49 }, false)).toEqual({
      bottom: 57,
      maxHeight: 200,
      isOverSheet: true,
    });
    expect(hintPlace({ height: 0, below: 221, tabBar: 49 }, false)).toEqual({
      bottom: 57,
      maxHeight: 116,
      isOverSheet: true,
    });
  });
});
