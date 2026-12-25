import { freeName } from "./dashboards";
import { answerMessage, type DeliveryMessage } from "./delivery-status";
import {
  hasEntityQuestions,
  withEntityChosen,
  withSlotChosen,
} from "./entity-questions";
import {
  isSaveUnconfirmed,
  isUnanswered,
  MaybeStoredError,
  messageFrom,
} from "./error-message";
import { scheduleFailure } from "./display-schedules";
import {
  beginGuide,
  hasStarter,
  isConfirming,
  isOffered,
  isSendMissing,
  NO_CHOICES,
  previousStep,
  withDevices,
  withDisplay,
  withoutDevice,
  withStarter,
  type Guide,
  type GuideAction,
  type GuideWork,
} from "./guide";
import { dashboardFromStarter, starterFailure } from "./starters";
import { strings } from "./strings";
import * as api from "./studio-api";
import type {
  Dashboard,
  Display,
  DisplayDevice,
  HomeAssistant,
  Starter,
} from "./types";

/** What is said in the page once the guide is closed. */
export interface GuideNews {
  type: DeliveryMessage["type"] | "error";
  text: string;
  /** The guide says it itself once it is open again. */
  isUntilGuideOpens?: boolean;
}

/** How a send ended. */
type Outcome = Pick<Guide, "result" | "error" | "isSendUnsure">;

/** After a failed send, or one that nobody answered: the picture can still have got through. */
const outcomeOf = (reason: unknown): Outcome =>
  isUnanswered(reason)
    ? {
        result: { type: "warning", text: strings.guide.maybeSentHint },
        error: "",
        isSendUnsure: true,
      }
    : { error: messageFrom(reason, strings.app.sendFailed) };

/** Where to look for a dashboard that may be stored. */
const newsAboutUnsure = (
  { name }: Dashboard,
  { isListOld }: MaybeStoredError
): GuideNews => {
  const { maybeStored, maybeStoredListOld } = strings.guide;
  const textFor = isListOld ? maybeStoredListOld : maybeStored;
  return { type: "warning", text: textFor(name) };
};

/** After a save that surely failed. An unconfirmed one has no reason to tell. */
const newsAboutFailedSave = (
  { name }: Dashboard,
  reason: unknown
): GuideNews => {
  const text = strings.guide;
  const why = messageFrom(reason, strings.app.createFailed);
  const sentences = [text.notStored(name)];
  if (!isSaveUnconfirmed(reason)) sentences.push(text.reason(why));
  return { type: "error", text: sentences.join(" ") };
};

const newsAbout = (
  { name }: Dashboard,
  { result, error }: Outcome
): GuideNews => {
  const text = strings.guide;
  return result
    ? { type: result.type, text: text.resultOf(name, result.text) }
    : { type: "error", text: text.savedNotSent(name, error) };
};

const notKeptText = (device: string, keepError: string): string =>
  strings.displays.guide.notKept(device, keepError);

/** The display got the picture, or not, and is not kept up to date with the dashboard. */
const withKeepError = (
  news: GuideNews,
  device: string,
  keepError: string
): GuideNews => {
  if (!keepError) return news;
  const type = news.type === "error" ? "error" : "warning";
  const text = news.text.replace(/\.$/, "");
  return { type, text: `${text}. ${notKeptText(device, keepError)}` };
};

/** What the guide needs of the panel, which owns the dashboards and the displays. */
export interface GuideOwner {
  hass: () => HomeAssistant | undefined;
  dashboards: () => Dashboard[];
  devices: () => DisplayDevice[];
  loadDevices: () => Promise<void>;
  /** An empty dashboard with the user's language and clock. */
  freshDashboard: () => Dashboard;
  /** Stores a new dashboard and shows it in the list. */
  store: (dashboard: Dashboard) => Promise<Dashboard>;
  /** Opens a stored dashboard in the editor, unless the user stays with unsaved changes. */
  edit: (dashboard: Dashboard) => boolean;
  startEmpty: (display: Display) => void;
  /** Says in the page what became of a dashboard after the guide was closed. */
  tell: (news: GuideNews) => void;
  closed: () => void;
  changed: () => void;
}

const CLOSED_KEY = "opendisplay_studio.guide_closed";

/** Whether somebody closed the guide in this browser before; it then stays closed. */
export const wasGuideClosed = (): boolean => {
  try {
    return window.localStorage.getItem(CLOSED_KEY) !== null;
  } catch {
    return false;
  }
};

const rememberClosed = (): void => {
  try {
    window.localStorage.setItem(CLOSED_KEY, "1");
  } catch {
    // Without storage the guide opens again next time.
  }
};

/**
 * Runs the guided start. Nothing is stored before the user confirms the last step. What was
 * chosen stays while the guide is closed, until the page is loaded again or a dashboard was
 * stored. Late answers are void, except those about a dashboard that is stored or sent.
 */
export class GuideSession {
  private guide?: Guide;
  private isOpen = false;
  private hadDevices = false;
  private lastId = 0;
  /** Counts the questions and the changes that make an answer to an older one void. */
  private round = 0;
  private readonly owner: GuideOwner;

  public constructor(owner: GuideOwner) {
    this.owner = owner;
  }

  /** The guide, as long as it is open. */
  public get shown(): Guide | undefined {
    return this.isOpen ? this.guide : undefined;
  }

  /** Goes on where it was closed, or starts again with a display chosen elsewhere. */
  public open(display?: Display): void {
    const devices = this.owner.devices();
    const { guide } = this;
    if (!guide || display) {
      this.lastId += 1;
      const draft = this.owner.freshDashboard();
      this.guide = beginGuide(this.lastId, draft, devices, display);
    } else if (!isConfirming(guide)) {
      this.guide = withDevices(guide, devices, this.hadDevices);
    }
    this.hadDevices = devices.length > 0;
    this.isOpen = true;
    this.owner.changed();
    this.drawAgain();
  }

  /** Closes the guide and keeps what was chosen. What is being stored or sent goes on. */
  public close(): void {
    rememberClosed();
    this.isOpen = false;
    const { guide } = this;
    if (guide?.stored) this.guide = undefined;
    else if (guide && !isConfirming(guide)) this.go({});
    this.owner.changed();
    this.owner.closed();
  }

  public act(action: GuideAction): void {
    const { guide } = this;
    if (!guide || !isOffered(guide, action)) return;
    switch (action) {
      case "without-display":
        this.guide = withoutDevice(guide);
        this.go({ step: "starter" });
        break;
      case "back":
        this.go({ step: previousStep(guide) });
        break;
      case "next":
        void this.goOn(guide);
        break;
      case "empty":
        this.end();
        this.owner.startEmpty(guide.draft.display);
        break;
      case "skip-sources":
        this.change({ choices: NO_CHOICES });
        void this.prepare();
        break;
      case "keep":
        void this.keepAsDraft(guide);
        break;
      case "send":
      case "try-again":
        void this.sendFirstDashboard(guide);
        break;
      case "open":
        if (guide.stored && this.owner.edit(guide.stored)) this.end();
        break;
      case "done":
        this.close();
        break;
      case "look-again":
        void this.lookAgain();
        break;
      case "choose-sources":
        this.go({ step: "sources" });
        break;
      case "redraw":
        void this.draw();
        break;
    }
  }

  /** No answer came to that, but the backend tells that it is stored. */
  public noteKept(): void {
    if (this.guide?.keepError) this.change({ isKept: true, keepError: "" });
  }

  public useDisplay(display: Display): void {
    if (this.guide) this.guide = withDisplay(this.guide, display);
    this.go({});
  }

  public useStarter(starter?: Starter): void {
    const { guide } = this;
    if (!guide) return;
    this.guide = withStarter(guide, starter);
    // The one that is there already can be offered again, after a press on Next.
    const isSame = hasStarter(guide) && starter?.id === guide.starter?.id;
    if (isSame) this.owner.changed();
    else this.go({});
  }

  public chooseEntity(choice: { id: string; chosen?: string }): void {
    const { guide } = this;
    if (!guide) return;
    const { id, chosen } = choice;
    this.change({ choices: withEntityChosen(guide.choices, { id, chosen }) });
  }

  public chooseForSlot(choice: { id: string; chosen: string[] }): void {
    const { guide } = this;
    if (guide) this.change({ choices: withSlotChosen(guide.choices, choice) });
  }

  private change(changes: Partial<Guide>): void {
    if (!this.guide) return;
    this.guide = { ...this.guide, ...changes };
    this.owner.changed();
  }

  /** A change that makes everything void that was asked for before. */
  private go(changes: Partial<Guide>): void {
    this.round += 1;
    this.change({
      work: undefined,
      error: "",
      found: undefined,
      ...changes,
    });
  }

  /** The guide is over, and the next one starts from the beginning. */
  private end(): void {
    this.close();
    this.guide = undefined;
  }

  /** Asks something for the guide as it is; no answer once it was changed or closed. */
  private async ask<Answer>(
    work: GuideWork,
    question: (hass: HomeAssistant) => Promise<Answer>,
    reasonFrom: (error: unknown) => string
  ): Promise<Answer | undefined> {
    const hass = this.owner.hass();
    if (!hass) return undefined;
    this.go({ work });
    const { round } = this;
    let answer: Answer | undefined;
    let error = "";
    try {
      answer = await question(hass);
    } catch (reason) {
      error = reasonFrom(reason);
    }
    if (round !== this.round) return undefined;
    this.change({ work: undefined, error });
    return answer;
  }

  private async lookAgain(): Promise<void> {
    const known = new Set(this.owner.devices().map(({ id }) => id));
    await this.ask(
      "looking",
      () => this.owner.loadDevices(),
      () => ""
    );
    const { guide } = this;
    if (!this.isOpen || guide?.step !== "display") return;
    const devices = this.owner.devices();
    this.guide = withDevices(guide, devices, this.hadDevices);
    this.hadDevices = devices.length > 0;
    const found = devices.filter(({ id }) => !known.has(id));
    this.change({ found: found.map(({ name }) => name) });
  }

  private async goOn(guide: Guide): Promise<void> {
    // A second press asks nothing again.
    if (guide.work === "reading") return;
    if (guide.step === "display") this.go({ step: "starter" });
    else if (guide.step === "sources") await this.prepare();
    else if (hasStarter(guide)) await this.askForSources(guide.starter);
  }

  /** The file of a starter has no entities of its own, only the sources it needs. */
  private async askForSources(starter?: Starter): Promise<void> {
    if (!starter) return;
    const questions = await this.ask(
      "reading",
      (hass) => api.readDashboardFile(hass, starter.file),
      starterFailure
    );
    if (!questions) return;
    this.change({ questions });
    if (hasEntityQuestions(questions.entities)) this.go({ step: "sources" });
    else await this.prepare();
  }

  /** Makes the dashboard of what was chosen, and draws what the display would get. */
  private async prepare(): Promise<void> {
    const { starter, choices, draft } = this.guide ?? {};
    if (!starter || !choices || !draft) return;
    const prepared = await this.ask(
      "reading",
      (hass) =>
        dashboardFromStarter(
          hass,
          starter,
          { colorMap: {}, leaveOut: [], ...choices },
          draft,
          this.owner.dashboards()
        ),
      starterFailure
    );
    if (!prepared) return;
    this.go({ step: "send", prepared });
    await this.draw();
  }

  private async draw(saveError = ""): Promise<void> {
    const { prepared } = this.guide ?? {};
    if (!prepared) return;
    this.change({ picture: undefined });
    const drawing = this.ask(
      "drawing",
      (hass) => api.previewSending(hass, prepared),
      (error) => messageFrom(error, strings.app.previewFailed)
    );
    if (saveError) this.change({ error: saveError });
    const picture = await drawing;
    if (picture) this.change({ picture, error: saveError });
  }

  /**
   * The guide was closed at the last step: the data and the names in use may be others. It
   * still says why a save failed after that.
   */
  private drawAgain(): void {
    const { guide } = this;
    if (guide?.step !== "send" || !guide.prepared || isConfirming(guide)) {
      return;
    }
    const { prepared, error } = guide;
    const name = freeName(prepared, this.owner.dashboards(), prepared.language);
    this.change({ prepared: { ...prepared, name } });
    void this.draw(error);
  }

  /**
   * The one confirmation: stores the dashboard as Ready and linked to its display, keeps the
   * display up to date with it, and sends what was stored. To try again only does what did
   * not work before.
   */
  private async sendFirstDashboard(guide: Guide): Promise<void> {
    const stored = guide.stored ?? (await this.store(guide, "ready"));
    if (!stored) return;
    const keepError = guide.isKept
      ? ""
      : await this.keepUpToDate(guide.id, stored);
    if (isSendMissing(guide)) await this.send(guide.id, stored, keepError);
    else if (this.isShown(guide.id)) this.change({ work: undefined });
    else if (keepError) {
      this.owner.tell(this.newsAboutKeeping(stored, keepError));
    }
  }

  private newsAboutKeeping(stored: Dashboard, keepError: string): GuideNews {
    const text = notKeptText(this.deviceNameOf(stored), keepError);
    return { type: "warning", text: strings.guide.resultOf(stored.name, text) };
  }

  private deviceNameOf({ display }: Dashboard): string {
    const devices = this.owner.devices();
    return devices.find(({ id }) => id === display.deviceId)?.name ?? "";
  }

  /** Makes it the usual dashboard of its display. Says why that did not work. */
  private async keepUpToDate(id: number, stored: Dashboard): Promise<string> {
    const hass = this.owner.hass();
    const { deviceId } = stored.display;
    if (!hass || !deviceId) return "";
    if (this.isShown(id)) this.change({ work: "storing" });
    let keepError = "";
    try {
      const changes = { dashboardId: stored.id, automatic: true };
      await api.setDisplaySchedule(hass, deviceId, changes);
    } catch (reason) {
      keepError = scheduleFailure(reason);
    }
    if (this.isShown(id)) this.change({ isKept: !keepError, keepError });
    return keepError;
  }

  private async keepAsDraft(guide: Guide): Promise<void> {
    const stored = await this.store(guide, "draft");
    if (!stored || !this.isShown(guide.id)) return;
    this.end();
    this.owner.edit(stored);
  }

  private isShown(id: number): boolean {
    return this.isOpen && this.guide?.id === id;
  }

  /** Stores the dashboard once. The guide is over with that if it was closed meanwhile. */
  private async store(
    { id, prepared }: Guide,
    status: Dashboard["status"]
  ): Promise<Dashboard | undefined> {
    if (!prepared) return undefined;
    this.go({ work: "storing" });
    try {
      const stored = await this.owner.store({ ...prepared, status });
      if (this.guide?.id === id) {
        this.guide = this.isOpen ? { ...this.guide, stored } : undefined;
      }
      return stored;
    } catch (reason) {
      if (reason instanceof MaybeStoredError) {
        this.endUnsure(id);
        this.owner.tell(newsAboutUnsure(prepared, reason));
        return undefined;
      }
      const error = messageFrom(reason, strings.app.createFailed);
      const isKept = this.guide?.id === id;
      if (isKept) this.change({ work: undefined, error });
      if (!this.isShown(id)) {
        const news = newsAboutFailedSave(prepared, reason);
        this.owner.tell({ ...news, isUntilGuideOpens: isKept });
      }
      return undefined;
    }
  }

  /** A second try could store the dashboard twice, so the user looks in the list first. */
  private endUnsure(id: number): void {
    if (this.isShown(id)) this.end();
    else if (this.guide?.id === id) this.guide = undefined;
  }

  private async send(
    id: number,
    stored: Dashboard,
    keepError: string
  ): Promise<void> {
    const hass = this.owner.hass();
    if (!hass) return;
    const isFresh = { result: undefined, isSendUnsure: false, error: "" };
    if (this.isShown(id)) this.change({ work: "sending", ...isFresh });
    let outcome: Outcome;
    try {
      const answer = await api.sendToDevice(hass, stored);
      const result = answerMessage(hass, stored.id, answer);
      outcome = { result, error: "" };
    } catch (reason) {
      outcome = outcomeOf(reason);
    }
    if (this.isShown(id)) {
      this.change({ work: undefined, ...outcome });
      return;
    }
    const news = newsAbout(stored, outcome);
    this.owner.tell(withKeepError(news, this.deviceNameOf(stored), keepError));
  }
}
