import { isChangedAs, pauseFailure } from "./display-pause";
import { DisplaySaves } from "./display-saves";
import { strings } from "./strings";
import * as api from "./studio-api";
import type { PauseChange } from "./types";

/** The pauses that are on their way to the backend, and the ends of them. */
export class PauseSaves extends DisplaySaves<PauseChange> {
  public constructor(onChange: () => void) {
    super(
      {
        store: api.changeDisplayPause,
        isStored: isChangedAs,
        failureText: pauseFailure,
        noAnswerOnCard: () => strings.displays.noAnswerOnCard,
        // An old error would contradict a pause that was changed or ended elsewhere.
        told: ({ pause }) => JSON.stringify(pause),
      },
      onChange
    );
  }
}
