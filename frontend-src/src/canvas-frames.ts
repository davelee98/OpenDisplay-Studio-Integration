import { isAutomatic, isContainer, withOffsets } from "./tree";
import type { StudioItem, ItemBounds } from "./types";

type Bounds = Record<string, ItemBounds>;

const findFrames = (items: StudioItem[], pictured: Bounds): Bounds => {
  const frames = { ...pictured };
  let shift = { x: 0, y: 0 };
  for (const { item, offset, arranged } of withOffsets(items)) {
    const frame = pictured[item.id];
    if (arranged) {
      if (frame) {
        const { x, y } = frame;
        frames[item.id] = { ...frame, x: x + shift.x, y: y + shift.y };
      }
    } else if (isContainer(item) && isAutomatic(item)) {
      const [x, y] = [offset.x + item.x, offset.y + item.y];
      shift = frame ? { x: x - frame.x, y: y - frame.y } : { x: 0, y: 0 };
      frames[item.id] = { x, y, width: item.width, height: item.height };
    }
  }
  return frames;
};

const known = new WeakMap<Bounds, { items: StudioItem[]; frames: Bounds }>();

/**
 * Where everything is on the canvas now. `pictured` is where the last picture had it. An
 * automatic container that was moved since then has taken along what is in it.
 */
export const canvasFrames = (items: StudioItem[], pictured: Bounds): Bounds => {
  const last = known.get(pictured);
  if (last?.items === items) return last.frames;
  const frames = findFrames(items, pictured);
  known.set(pictured, { items, frames });
  return frames;
};
