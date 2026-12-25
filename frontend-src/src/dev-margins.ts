import { fittedBox, turnedMargins } from "./display-margins";
import type { Display, Margins, PictureFit } from "./types";

/** What the backend answers for a dashboard on a display whose frame hides something. */
interface FramedAnswer {
  fit: PictureFit;
  hidden: Margins;
}

const NONE: Margins = { top: 0, right: 0, bottom: 0, left: 0 };

/** Whether nothing is hidden. */
const isEmpty = (margins: Margins): boolean =>
  Object.values(margins).every((pixels) => pixels === 0);

/** In whole pixels, as `margins.py` places a dashboard. */
export const framedAnswer = (
  display: Display,
  margins: Margins = NONE
): FramedAnswer | undefined => {
  if (isEmpty(margins)) return undefined;
  const hidden = turnedMargins(margins, display.rotation);
  const place = fittedBox(display, hidden);
  const width = Math.round(place.width);
  const height = Math.round(place.height);
  const across = display.width - hidden.left - hidden.right;
  const down = display.height - hidden.top - hidden.bottom;
  const fit = {
    scale: Math.min(across / display.width, down / display.height),
    x: hidden.left + Math.floor((across - width) / 2),
    y: hidden.top + Math.floor((down - height) / 2),
    width,
    height,
  };
  return { fit, hidden };
};

/** The picture of a dashboard at its place on the display. */
export const framedPicture = (
  imageUrl: string,
  display: Display,
  { x, y, width, height }: PictureFit
): string => {
  const place = `x="${x}" y="${y}" width="${width}" height="${height}"`;
  const picture = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${display.width}" height="${display.height}">`,
    `<rect width="100%" height="100%" fill="${display.background}"/>`,
    `<image href="${imageUrl}" ${place} preserveAspectRatio="none"/>`,
    "</svg>",
  ].join("");
  return `data:image/svg+xml,${encodeURIComponent(picture)}`;
};
