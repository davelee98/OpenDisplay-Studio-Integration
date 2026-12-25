import type { Size } from "./display-shape";
import type { ItemBounds, PictureFit } from "./types";
import type { ShownArea } from "./viewport";

/**
 * Where the picture and the display are around a dashboard that was made smaller, because the
 * frame of the display hides its edges. All boxes are in pixels of the dashboard, so the
 * elements on the canvas stay where they are and only what is around them moves.
 */

/** The box of the whole display with `margin` pixels more on each side. */
export const displayBox = (
  { width, height }: Size,
  fit?: PictureFit,
  margin = 0
): ItemBounds => {
  const across = fit ? fit.width / width : 1;
  const down = fit ? fit.height / height : 1;
  return {
    x: 0 - ((fit?.x ?? 0) + margin) / across,
    y: 0 - ((fit?.y ?? 0) + margin) / down,
    width: (width + 2 * margin) / across,
    height: (height + 2 * margin) / down,
  };
};

/** The display with its hidden edges, as the view of the canvas fits it. */
export const shownArea = (size: Size, fit?: PictureFit): ShownArea => {
  const { x, y, width, height } = displayBox(size, fit);
  return {
    width,
    height,
    offsetX: x + width / 2 - size.width / 2,
    offsetY: y + height / 2 - size.height / 2,
  };
};
