import { describe, expect, it } from "vitest";
import {
  handleArea,
  handleReach,
  handleStyle,
  outlinedFrame,
  placedFrame,
  sizeBadgeGap,
  HANDLE_SIZE,
  type Frame,
} from "./handle-areas";
import { RESIZE_HANDLES } from "./resize";

const SIDES = [200, 40, 23, 17, 8, 1];
const FRAMES: Frame[] = SIDES.flatMap((side) => [
  outlinedFrame(side, 200),
  outlinedFrame(200, side),
  outlinedFrame(side, side),
  placedFrame(side, side),
  outlinedFrame(side, side, 1),
]);
const sizeOf = ({ width, height, outline }: Frame) =>
  `${width} x ${height}, outline ${outline}`;

describe("handleReach", () => {
  it.each([
    // side, square inside, area inside, half of the area of a handle in the middle
    [200, 6, 12, 10],
    [44, 6, 12, 10],
    [40, 6, 11, 9],
    [24, 6, 7, 5],
    [20, 6, 6, 4],
    [16, 4, 4, 4],
    [8, 0, 0, 4],
    [4, -1, 0, 4],
  ])("on a side of %d px with an outline", (side, square, area, middle) => {
    expect(handleReach(side, 2)).toEqual({ square, area, middle });
  });

  it.each([
    [200, 4, 10, 10],
    [40, 4, 10, 10],
    [16, 4, 4, 4],
    [8, 0, 0, 4],
    [1, -1, 0, 4],
  ])("on a side of %d px without one", (side, square, area, middle) => {
    expect(handleReach(side, 0)).toEqual({ square, area, middle });
  });
});

describe("handleArea", () => {
  it.each(FRAMES.map((frame) => [sizeOf(frame), frame] as const))(
    "leaves 8 px of the middle free, or all there is: %s",
    (_name, frame) => {
      const { width, height } = frame;
      const free = { x: Math.min(8, width) / 2, y: Math.min(8, height) / 2 };
      for (const handle of RESIZE_HANDLES) {
        const { x, y } = handleArea(handle, frame);
        const covers =
          x.from < width / 2 + free.x &&
          x.to > width / 2 - free.x &&
          y.from < height / 2 + free.y &&
          y.to > height / 2 - free.y;
        expect(covers, handle).toBe(false);
      }
    }
  );

  it.each(FRAMES.map((frame) => [sizeOf(frame), frame] as const))(
    "covers the square of the handle: %s",
    (_name, frame) => {
      for (const handle of RESIZE_HANDLES) {
        const { x, y } = handleArea(handle, frame);
        expect(x.to - x.from, handle).toBeGreaterThanOrEqual(HANDLE_SIZE);
        expect(y.to - y.from, handle).toBeGreaterThanOrEqual(HANDLE_SIZE);
        for (const [name, value] of Object.entries(
          handleStyle(handle, frame)
        )) {
          if (!name.startsWith("--area")) continue;
          expect(Number(value), name).toBeGreaterThanOrEqual(0);
        }
      }
    }
  );

  it("is 20 px wide and high on a large element", () => {
    for (const handle of RESIZE_HANDLES) {
      const { x, y } = handleArea(handle, outlinedFrame(200, 44));
      expect([x.to - x.from, y.to - y.from], handle).toEqual([20, 20]);
    }
  });

  it("stays below the area of the round handle, 10 px above the frame", () => {
    for (const side of SIDES) {
      const { y } = handleArea("n", outlinedFrame(200, side));
      expect(y.from).toBeGreaterThanOrEqual(-10);
    }
  });
});

describe("handleStyle", () => {
  it("leaves the squares of a large element on its outline", () => {
    for (const handle of RESIZE_HANDLES) {
      expect(handleStyle(handle, outlinedFrame(200, 41))).toMatchObject({
        "--shift-x": "0",
        "--shift-y": "0",
      });
    }
  });

  it("moves the squares of a small element out of the frame", () => {
    const small = outlinedFrame(8, 8);
    expect(handleStyle("nw", small)).toMatchObject({
      "--shift-x": "-6",
      "--shift-y": "-6",
    });
    expect(handleStyle("e", small)).toMatchObject({
      "--shift-x": "6",
      "--shift-y": "0",
    });
  });
});

describe("the frame", () => {
  it("is never thinner than its own lines, also in a layout", () => {
    expect(outlinedFrame(60, 1)).toEqual({ width: 60, height: 4, outline: 2 });
    expect(placedFrame(60, 1)).toEqual({ width: 60, height: 4, outline: 0 });
  });

  it("has squares in the middle of a thinner line", () => {
    const frame = outlinedFrame(8, 8, 1);
    expect(handleStyle("e", frame)).toMatchObject({ "--shift-x": "5" });
  });
});

describe("sizeBadgeGap", () => {
  it.each([
    [200, 9],
    [16, 9],
    [8, 12],
    [1, 13],
  ])("for a height of %d px", (height, gap) => {
    expect(sizeBadgeGap(outlinedFrame(60, height))).toBe(gap);
  });
});
