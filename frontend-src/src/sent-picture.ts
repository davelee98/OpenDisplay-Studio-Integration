import { returningDashboard } from "./display-schedules";
import { codeFrom, isUnanswered, messageFrom } from "./error-message";
import { strings } from "./strings";
import type { ScheduledDisplay, SentPictureState } from "./types";

/** Looks at the picture of an earlier send, and says why it cannot be sent again. */

/** Why something did not work, and what the user can do then. */
export interface PictureProblem {
  text: string;
  next: "again" | "newer" | "none";
}

interface Size {
  width: number;
  height: number;
}

/** Where a picture goes that the dashboard turned clockwise, so that it is upright again. */
export const uprightPlacement = (
  { width, height }: Size,
  rotation: number
): Size & { transform: string } => {
  const isOnSide = rotation % 180 !== 0;
  const upright = isOnSide
    ? { width: height, height: width }
    : { width, height };
  const transform =
    `translate(${upright.width / 2} ${upright.height / 2}) ` +
    `rotate(${-rotation}) ` +
    `translate(${-width / 2} ${-height / 2})`;
  return { ...upright, transform };
};

/**
 * The dashboard that replaces an earlier picture with the next update, if one does. It can be
 * the one that the picture is of, now with the data of then.
 */
export const nextDashboard = (display: ScheduledDisplay): string | undefined =>
  display.pause
    ? undefined
    : returningDashboard({ ...display, lastDashboardId: undefined }, "");

/** Why the picture of a send is no longer there. Empty if it is, or if there was none. */
export const goneText = (picture: SentPictureState | null): string => {
  const { noRoom, restarted } = strings.displays.sentPicture;
  if (picture === "no_room") return noRoom;
  return picture === "restarted" ? restarted : "";
};

/** What is wrong with the picture itself, whatever was tried with it. */
const pictureProblem = (error: unknown): PictureProblem | undefined => {
  const { gone, changed } = strings.displays.sentPicture;
  switch (codeFrom(error)) {
    case "picture_gone": {
      const reason = messageFrom(error, "") as SentPictureState;
      return { text: goneText(reason) || gone, next: "none" };
    }
    case "not_found":
      return { text: gone, next: "none" };
    case "picture_changed":
      return { text: changed, next: "newer" };
    default:
      return undefined;
  }
};

export const loadProblem = (error: unknown): PictureProblem =>
  pictureProblem(error) ?? {
    text: strings.displays.sentPicture.loadFailed,
    next: "again",
  };

export const resendProblem = (error: unknown): PictureProblem => {
  const { noAnswer, failed } = strings.displays.sentPicture;
  const text = isUnanswered(error) ? noAnswer : messageFrom(error, failed);
  return pictureProblem(error) ?? { text, next: "again" };
};
