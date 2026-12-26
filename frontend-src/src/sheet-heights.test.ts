import { describe, expect, it } from "vitest";
import { heightAfterDrag, sheetSizes, Speed } from "./sheet-heights";

const sizes = { half: 300, high: 550 };

describe("sheetSizes", () => {
  it("has all of the room for high", () => {
    expect(sheetSizes(296, 460)).toEqual({ half: 296, high: 460 });
  });

  it("has no more than the room", () => {
    expect(sheetSizes(144, 120)).toEqual({ half: 120, high: 120 });
  });
});

describe("heightAfterDrag", () => {
  it("takes the nearest height when the pointer rests before it lets go", () => {
    expect(heightAfterDrag(540, 0, sizes)).toBe("high");
    expect(heightAfterDrag(430, 0, sizes)).toBe("high");
    expect(heightAfterDrag(420, 0, sizes)).toBe("half");
    expect(heightAfterDrag(160, 0, sizes)).toBe("half");
    expect(heightAfterDrag(140, 0, sizes)).toBe("closed");
  });

  it("closes after a fling down, from any height", () => {
    expect(heightAfterDrag(540, 1, sizes)).toBe("closed");
    expect(heightAfterDrag(280, 1, sizes)).toBe("closed");
  });

  it("is high after a fling up", () => {
    expect(heightAfterDrag(310, -1, sizes)).toBe("high");
  });

  it("takes a slow drag for what it is", () => {
    expect(heightAfterDrag(520, 0.2, sizes)).toBe("high");
  });

  it("is half when there is no room for more", () => {
    expect(heightAfterDrag(110, 0, { half: 120, high: 120 })).toBe("half");
  });
});

describe("Speed", () => {
  it("is measured over the last moment, downwards", () => {
    const speed = new Speed({ clientY: 0, timeStamp: 0 });
    speed.add({ clientY: 10, timeStamp: 500 });
    speed.add({ clientY: 60, timeStamp: 550 });
    expect(speed.at(550)).toBeCloseTo(1);
  });

  it("is nothing after a rest", () => {
    const speed = new Speed({ clientY: 0, timeStamp: 0 });
    speed.add({ clientY: 100, timeStamp: 50 });
    expect(speed.at(400)).toBe(0);
  });

  it("is nothing without time or movement", () => {
    expect(new Speed({ clientY: 5, timeStamp: 10 }).at(10)).toBe(0);
  });
});
