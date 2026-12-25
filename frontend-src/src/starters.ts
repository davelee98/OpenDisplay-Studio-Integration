import {
  displayIsValid,
  freeName,
  freshDashboard,
  settingsOf,
} from "./dashboards";
import { codeFrom, messageFrom } from "./error-message";
import { strings } from "./strings";
import { readDashboardFile } from "./studio-api";
import type {
  Dashboard,
  DashboardDesign,
  HomeAssistant,
  ImportChoices,
  Starter,
  StarterRequest,
} from "./types";

/**
 * The starters: ready-made dashboards to begin with. The backend says which of them fit a
 * display and gives each as a dashboard file made for that display.
 */

/** While a size is typed, every key gives another display. */
export const ASK_DELAY_MS = 250;

type Draft = Pick<Dashboard, "display" | "language">;

/** What to ask the backend for; nothing for a display that cannot exist. */
export const starterRequest = ({
  display,
  language,
}: Draft): StarterRequest | undefined => {
  if (!displayIsValid(display)) return undefined;
  const { width, height, padding, palette } = display;
  return { width, height, padding, palette, language };
};

/** Whether the file of a starter was made for the display and language the draft has now. */
export const isMadeFor = (starter: Starter, draft: Draft): boolean => {
  const { display, language } = starter.file.dashboard;
  const wanted = starterRequest(draft);
  return (
    wanted !== undefined &&
    language === wanted.language &&
    display.width === wanted.width &&
    display.height === wanted.height &&
    display.padding === wanted.padding &&
    display.palette === wanted.palette
  );
};

/** The starters that fit a display. An answer that comes after another question is void. */
export class StarterOffers {
  /** Until the first answer there are none. */
  public starters?: Starter[];
  /** The backend did not answer the last question. */
  public failed = false;
  private asked = "";
  private round = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private readonly ask: (request: StarterRequest) => Promise<Starter[]>;
  private readonly onAnswer: () => void;

  public constructor(
    ask: (request: StarterRequest) => Promise<Starter[]>,
    onAnswer: () => void
  ) {
    this.ask = ask;
    this.onAnswer = onAnswer;
  }

  /** Asks when something about the display is new. The last answer stays until the next. */
  public update(request: StarterRequest | undefined): void {
    const question = request ? JSON.stringify(request) : "";
    if (question === this.asked) return;
    this.leave();
    this.asked = question;
    if (!request) return;
    if (!this.starters) {
      void this.fetch(request);
      return;
    }
    this.timer = setTimeout(() => void this.fetch(request), ASK_DELAY_MS);
  }

  /** There are none for this display, whatever the last answer was. */
  public clear(): void {
    this.leave();
    this.starters = undefined;
    this.failed = false;
    this.onAnswer();
  }

  /** Nobody waits for an answer any more. */
  public leave(): void {
    this.round += 1;
    this.asked = "";
    clearTimeout(this.timer);
  }

  private async fetch(request: StarterRequest): Promise<void> {
    const { round } = this;
    let starters: Starter[] = [];
    let failed = false;
    try {
      starters = await this.ask(request);
    } catch {
      failed = true;
    }
    if (round !== this.round) return;
    this.starters = starters;
    this.failed = failed;
    this.onAnswer();
  }
}

/**
 * The starter that is picked once other ones are offered: the same one, with its new file. If
 * it is no longer there, it is the first one when `needsOne`, and an empty dashboard otherwise.
 */
export const pickFrom = (
  offered: Starter[],
  picked: Starter | undefined,
  needsOne: boolean
): Starter | undefined =>
  offered.find(({ id }) => id === picked?.id) ??
  (needsOne ? offered[0] : undefined);

/** The name a dashboard gets that begins with a starter: the user's own, or a free one. */
export const nameWith = (
  starter: { name: string },
  draft: Pick<Dashboard, "name" | "language">,
  all: Dashboard[]
): string =>
  draft.name.trim() ? draft.name : freeName(starter, all, draft.language);

/**
 * A new draft with the design of a starter and the settings of the user, among them the whole
 * display with its device. Without a name of its own it has that of the starter.
 */
export const draftWithDesign = (
  design: DashboardDesign,
  draft: Dashboard,
  all: Dashboard[]
): Dashboard => ({
  ...freshDashboard(draft.language),
  ...design,
  ...settingsOf(draft),
  name: nameWith(design, draft, all),
});

/** What a starter becomes with the sources the user chose. Nothing is stored or opened. */
export const dashboardFromStarter = async (
  hass: HomeAssistant,
  starter: Starter,
  choices: ImportChoices,
  draft: Dashboard,
  all: Dashboard[]
): Promise<Dashboard> => {
  const { design } = await readDashboardFile(hass, starter.file, choices);
  return draftWithDesign(design, draft, all);
};

/** Why no dashboard was made of a starter; the user can still choose something else. */
export const starterFailure = (error: unknown): string => {
  switch (codeFrom(error)) {
    case "entity_does_not_fit":
    case "too_many_choices":
      return strings.starters.sourceDoesNotFit;
    case "entity_not_here":
      return strings.starters.sourceNotHere;
    default:
      return messageFrom(error, strings.app.createFailed);
  }
};
