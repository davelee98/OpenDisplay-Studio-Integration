import { hasSameMargins, marginsFailure } from "./display-margins";
import { DisplaySaves } from "./display-saves";
import { strings } from "./strings";
import * as api from "./studio-api";
import type { Margins } from "./types";

/** The margins that are on their way to the backend. */
export class MarginSaves extends DisplaySaves<Margins> {
  public constructor(onChange: () => void) {
    super(
      {
        store: api.setDisplayMargins,
        isStored: ({ margins, marginsError }, sent) =>
          !marginsError && hasSameMargins(sent, margins),
        failureText: marginsFailure,
        noAnswerOnCard: () => strings.displays.margins.noAnswer,
      },
      onChange
    );
  }
}
