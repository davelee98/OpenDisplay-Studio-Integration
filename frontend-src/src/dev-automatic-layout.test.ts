import { describe, expect, it } from "vitest";
import lines from "../../tests/fixtures/full_lines.json";
import { mockAutomaticFrames } from "./dev-automatic-layout";
import { itemBounds } from "./geometry";
import type { ContainerItem } from "./types";

/** The engine says how long the elements are (`tests/test_full_lines.py`). */
describe("the stand-in for the layout engine", () => {
  it.each(lines)("has the lengths of the engine: $name", (line) => {
    const container = line.container as unknown as ContainerItem;
    const frames = mockAutomaticFrames(container, container, itemBounds);
    const isRow = line.name.startsWith("row");
    const along = Object.entries(frames).map(([id, frame]) => [
      id,
      isRow ? [frame.x, frame.width] : [frame.y, frame.height],
    ]);
    const expected = Object.entries(line.frames).map(
      ([id, [x, y, width, height]]) => [id, isRow ? [x, width] : [y, height]]
    );
    expect(along).toEqual(expected);
  });
});
