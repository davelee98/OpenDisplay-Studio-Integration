import { displayIsValid } from "./dashboards";
import type { DeliveryMessage } from "./delivery-status";
import {
  displayFromDevice,
  firstDisplay,
  misfitDevice,
} from "./display-choice";
import {
  hasEntityChoices,
  hasEntityQuestions,
  type EntityChoices,
} from "./entity-questions";
import { isMadeFor } from "./starters";
import type {
  Dashboard,
  DashboardImport,
  Display,
  DisplayDevice,
  SendingPreview,
  Starter,
} from "./types";

/**
 * The guided start as a value: pick a display, pick a starter and its sources, send it. These
 * are pure functions; `GuideSession` does the work between the steps.
 */

/** The sources belong to the second step, so there are three steps for the user. */
export type GuideStep = "display" | "starter" | "sources" | "send";
export const STEP_COUNT = 3;

/** What the guide waits for. Storing and sending go on when it is closed. */
export type GuideWork =
  "looking" | "reading" | "drawing" | "storing" | "sending";

export interface Guide {
  /** Tells one run of the guide from the next, for answers that come late. */
  id: number;
  step: GuideStep;
  /** The display, language and time format of the new dashboard. It has nothing in it. */
  draft: Dashboard;
  /** Counts the times the guide chose the display itself, not the user. */
  displayRound: number;
  /** The names of the new displays, after the user looked for them again. */
  found?: string[];
  starter?: Starter;
  /** What there is to ask about the sources of the starter. */
  questions?: Pick<DashboardImport, "report" | "entities">;
  choices: EntityChoices;
  /** The id of the starter that the choices are for. */
  choicesFor: string;
  /** The dashboard as it will be stored, with a name and its sources. */
  prepared?: Dashboard;
  /** What the display would get now. */
  picture?: SendingPreview;
  work?: GuideWork;
  error: string;
  /** Once it is stored there is no way back, and no second dashboard. */
  stored?: Dashboard;
  /** Whether the display is kept up to date with the stored dashboard. */
  isKept?: boolean;
  /** Why it is not. The picture is sent all the same. */
  keepError?: string;
  /** What became of the picture. */
  result?: DeliveryMessage;
  /** No answer came to the send, so the result is that nobody knows. */
  isSendUnsure?: boolean;
}

/** The buttons at the bottom of the guide. */
export type GuideAction =
  | "without-display"
  | "back"
  | "next"
  | "empty"
  | "skip-sources"
  | "keep"
  | "send"
  | "try-again"
  | "open"
  | "done"
  // Beside what they are about.
  | "look-again"
  | "choose-sources"
  | "redraw";

export interface GuideButton {
  action: GuideAction;
  isMain?: boolean;
  isDisabled?: boolean;
}

export const NO_CHOICES: EntityChoices = { entities: {}, slots: {} };

/** Starts with the first display there is, or with the one the user chose elsewhere. */
export const beginGuide = (
  id: number,
  draft: Dashboard,
  devices: DisplayDevice[],
  display = firstDisplay(draft.display, devices)
): Guide => ({
  id,
  step: "display",
  draft: { ...draft, display },
  displayRound: 0,
  choices: NO_CHOICES,
  choicesFor: "",
  error: "",
});

export const stepNumber = ({ step }: Guide): number => {
  if (step === "display") return 1;
  return step === "send" ? STEP_COUNT : 2;
};

/** Whether the dashboard is on its way, so that nothing can be changed. */
export const isConfirming = ({ work }: Guide): boolean =>
  work === "storing" || work === "sending";

const asksForSources = ({ questions }: Guide): boolean =>
  questions !== undefined && hasEntityQuestions(questions.entities);

/** Whether there is a source to choose, and not only something to read. */
export const offersSources = ({ questions }: Guide): boolean =>
  questions !== undefined && hasEntityChoices(questions.entities);

export const previousStep = (guide: Guide): GuideStep => {
  if (guide.step === "sources") return "starter";
  if (guide.step !== "send") return "display";
  return asksForSources(guide) ? "sources" : "starter";
};

/** Whether the starter is one for this display, not for the one from before. */
export const hasStarter = ({ starter, draft }: Guide): boolean =>
  starter !== undefined && isMadeFor(starter, draft);

export const withDisplay = (guide: Guide, display: Display): Guide => ({
  ...guide,
  draft: { ...guide.draft, display },
});

/** A size without a device: the one the user picked, or that of a predefined display. */
export const withoutDevice = (guide: Guide): Guide => {
  const { display } = guide.draft;
  return display.deviceId
    ? withDisplay(guide, firstDisplay(display, []))
    : guide;
};

const isAsLinked = (display: Display, device: DisplayDevice): boolean =>
  !misfitDevice(display, [device]) && display.palette === device.palette;

/**
 * The guide after the displays were read again. It goes back to the first step when its
 * display is gone or was changed, and when the first display there is was found.
 */
export const withDevices = (
  guide: Guide,
  devices: DisplayDevice[],
  hadDevices: boolean
): Guide => {
  const { display } = guide.draft;
  const linked = devices.find(({ id }) => id === display.deviceId);
  const isFirstFound = !hadDevices && devices.length > 0;
  const isKept = display.deviceId
    ? linked !== undefined && isAsLinked(display, linked)
    : !isFirstFound;
  if (isKept) return guide;
  const next = linked
    ? displayFromDevice(display, linked)
    : firstDisplay(display, devices);
  return {
    ...withDisplay(guide, next),
    step: "display",
    displayRound: guide.displayRound + 1,
  };
};

/** Another starter asks for other sources. The same one, also for another display, does not. */
export const withStarter = (guide: Guide, starter?: Starter): Guide => {
  if (!starter) return { ...guide, starter };
  const isSame = starter.id === guide.choicesFor;
  return {
    ...guide,
    starter,
    choices: isSame ? guide.choices : NO_CHOICES,
    choicesFor: starter.id,
  };
};

/** Whether the picture could not be drawn, or was not yet asked for. */
export const canRedraw = ({ step, picture, work, stored }: Guide): boolean =>
  step === "send" && !picture && !work && !stored;

/** Whether the last step leads back to the sources, for a widget that has none. */
export const canChooseSources = (guide: Guide): boolean =>
  guide.step === "send" &&
  !guide.stored &&
  !isConfirming(guide) &&
  offersSources(guide);

/** Whether the picture still has to be sent, as far as anybody knows. */
export const isSendMissing = ({ result, isSendUnsure }: Guide): boolean =>
  !result || isSendUnsure === true;

const displayButtons = ({ draft }: Guide): GuideButton[] => {
  const { display } = draft;
  const isDisabled = !displayIsValid(display);
  return display.deviceId
    ? [{ action: "without-display" }, { action: "next", isMain: true }]
    : [{ action: "without-display", isMain: true, isDisabled }];
};

const sendButtons = (guide: Guide): GuideButton[] => {
  const { draft, stored, result, picture } = guide;
  const isBusy = isConfirming(guide);
  if (result) {
    const tryAgain: GuideButton = { action: "try-again", isDisabled: isBusy };
    return [
      ...(isSendMissing(guide) || guide.keepError ? [tryAgain] : []),
      { action: "open" },
      { action: "done", isMain: true },
    ];
  }
  if (stored && !isBusy) {
    return [{ action: "open" }, { action: "try-again", isMain: true }];
  }
  const back: GuideButton = { action: "back", isDisabled: isBusy };
  if (!draft.display.deviceId) {
    return [back, { action: "keep", isMain: true, isDisabled: isBusy }];
  }
  return [
    back,
    { action: "keep", isDisabled: isBusy },
    { action: "send", isMain: true, isDisabled: isBusy || !picture },
  ];
};

/** The buttons of a step, from the way back to the way on. */
export const guideButtons = (guide: Guide): GuideButton[] => {
  switch (guide.step) {
    case "display":
      return displayButtons(guide);
    case "starter":
      return [
        { action: "back" },
        { action: "empty" },
        { action: "next", isMain: true, isDisabled: !hasStarter(guide) },
      ];
    case "sources":
      return [
        { action: "back" },
        ...(offersSources(guide)
          ? [{ action: "skip-sources" } satisfies GuideButton]
          : []),
        { action: "next", isMain: true },
      ];
    case "send":
      return sendButtons(guide);
  }
};

/** Whether an action can be done now; a press can come late or twice. */
export const isOffered = (guide: Guide, action: GuideAction): boolean => {
  if (action === "redraw") return canRedraw(guide);
  if (action === "look-again") return guide.step === "display";
  if (action === "choose-sources") return canChooseSources(guide);
  return guideButtons(guide).some(
    (button) => button.action === action && !button.isDisabled
  );
};
