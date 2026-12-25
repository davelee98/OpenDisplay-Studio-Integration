import { describe, expect, it } from "vitest";
import { canvasFrames } from "./canvas-frames";
import { containerItem, textItem } from "./test-support";
import type { ItemBounds } from "./types";

const at = (x: number, y: number): ItemBounds => ({
  x,
  y,
  width: 40,
  height: 20,
});

describe("where elements are on the canvas", () => {
  const nested = containerItem("nested", [textItem("deep")]);
  const row = containerItem("row", [textItem("a"), nested], {
    layoutRules: { display: "flex" },
  });
  const wrapper = containerItem("wrapper", [row], { x: 10, y: 20 });
  const pictured = {
    row: { x: 110, y: 70, width: 200, height: 120 },
    a: at(110, 70),
    nested: at(160, 70),
    deep: at(165, 75),
    free: at(3, 4),
  };

  it("is where the picture has them while nothing has moved", () => {
    expect(canvasFrames([wrapper, textItem("free")], pictured)).toEqual(
      pictured
    );
  });

  it("follows an automatic container, and one around it, that moved since then", () => {
    const moved = { ...wrapper, x: 15, children: [{ ...row, y: 40 }] };
    const frames = canvasFrames([moved, textItem("free")], pictured);
    expect(frames.row).toMatchObject({ x: 115, y: 60 });
    expect(frames.a).toEqual(at(115, 60));
    expect(frames.nested).toEqual(at(165, 60));
    expect(frames.deep).toEqual(at(170, 65));
    expect(frames.free).toEqual(pictured.free);
  });

  it("does not make up a frame for what the picture does not show", () => {
    const frames = canvasFrames([wrapper], { row: pictured.row });
    expect(frames.a).toBeUndefined();
  });
});
