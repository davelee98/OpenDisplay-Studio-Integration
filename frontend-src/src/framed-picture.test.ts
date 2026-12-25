import { describe, expect, it } from "vitest";
import { displayBox, shownArea } from "./framed-picture";

const SIZE = { width: 800, height: 480 };
const FIT = { scale: 0.5, x: 0, y: 120, width: 400, height: 240 };

describe("the display around a dashboard", () => {
  it("is the dashboard itself if nothing is hidden", () => {
    const box = { x: 0, y: 0, width: 800, height: 480 };
    expect(displayBox(SIZE)).toEqual(box);
    expect(shownArea(SIZE)).toEqual({ ...SIZE, offsetX: 0, offsetY: 0 });
  });

  it("grows by what hangs out of the picture", () => {
    const box = { x: -20, y: -20, width: 840, height: 520 };
    expect(displayBox(SIZE, undefined, 20)).toEqual(box);
  });

  it("is in the pixels of the dashboard that was made smaller", () => {
    const box = { x: 0, y: -240, width: 1600, height: 960 };
    expect(displayBox(SIZE, FIT)).toEqual(box);
    const larger = { x: -40, y: -280, width: 1680, height: 1040 };
    expect(displayBox(SIZE, FIT, 20)).toEqual(larger);
  });

  it("puts each corner of the dashboard at its pixel, also when sides round apart", () => {
    const fit = { scale: 0.98125, x: 2, y: 4, width: 785, height: 472 };
    const box = displayBox(SIZE, fit);
    expect(box.x + (fit.x / 800) * box.width).toBeCloseTo(0);
    expect(box.x + ((fit.x + 785) / 800) * box.width).toBeCloseTo(800);
    expect(box.y + ((fit.y + 472) / 480) * box.height).toBeCloseTo(480);
  });

  it("is what the view fits, in its middle", () => {
    const area = { width: 1600, height: 960, offsetX: 400, offsetY: 0 };
    expect(shownArea(SIZE, FIT)).toEqual(area);
  });
});
