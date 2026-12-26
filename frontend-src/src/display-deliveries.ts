import { DeliveryWatch, type PendingSend } from "./delivery-watch";
import type { DeliveryMessage } from "./delivery-status";
import type { SendTarget } from "./send-targets";
import { strings } from "./strings";
import type {
  Dashboard,
  DisplaySendResult,
  HomeAssistant,
  SentToDisplays,
} from "./types";

/** What is said of one display. One without a name is about all of them. */
export interface DeliveryLine {
  deviceId: string;
  name: string;
  message: DeliveryMessage;
  /** Whether the display has the picture that was sent, or still gets it. */
  isSentThere: boolean;
}

/** One of the displays that the user chose, and why nothing was sent to it, if so. */
interface Addressee {
  target: Pick<SendTarget, "id" | "name">;
  watch: DeliveryWatch;
  send: PendingSend;
  error?: string;
}

interface SeveralSend {
  addressees: Addressee[];
  /** The widgets that ask for sources. They are the same on every display. */
  sourcePrompts: string[];
  isAnswered: boolean;
}

/** A send to displays that the user chose, whose end may come when something else is open. */
interface PendingSeveralSend {
  isWanted: () => boolean;
  answer: (answer: SentToDisplays) => void;
}

/**
 * Follows the pictures of the open dashboard: those for its own display all the time, and
 * those for others from a send to them until its lines are closed or the dashboard is left.
 */
export class DisplayDeliveries {
  private readonly own: DeliveryWatch;
  private readonly onChange: () => void;
  private several?: SeveralSend;
  private hass?: HomeAssistant;
  private dashboard?: Dashboard;
  private isPaused = false;

  constructor(onChange: () => void) {
    this.onChange = onChange;
    this.own = new DeliveryWatch(onChange);
  }

  /** Takes the open dashboard as it is now, and listens to the news about its displays. */
  public follow(hass?: HomeAssistant, dashboard?: Dashboard): void {
    if (!this.isAbout(dashboard)) this.endSeveral();
    this.hass = hass;
    this.dashboard = dashboard;
    this.isPaused = false;
    this.own.follow(hass, dashboard);
    this.followOthers();
  }

  /** Stops while the editor is not shown. */
  public pause(): void {
    this.isPaused = true;
    this.own.pause();
    for (const { watch } of this.several?.addressees ?? []) watch.pause();
  }

  /** A send to its own display alone begins. */
  public beginSend(): PendingSend {
    this.endSeveral();
    return this.own.beginSend();
  }

  /** A send to these displays begins. What it leads to is told of each by its name. */
  public beginSendTo(targets: Array<Addressee["target"]>): PendingSeveralSend {
    this.endSeveral();
    const { dashboard } = this;
    const addressees = targets.map((target) => this.addresseeFor(target));
    const several: SeveralSend = {
      addressees,
      sourcePrompts: [],
      isAnswered: false,
    };
    this.several = several;
    const isWanted = (): boolean => this.isAbout(dashboard);
    return {
      isWanted,
      answer: (answer) => {
        if (isWanted()) this.showAnswer(several, answer);
      },
    };
  }

  /** Nothing was sent at all, so there is nothing to follow at others than its own display. */
  public giveUpSend(): void {
    this.endSeveral();
  }

  public close(): void {
    this.endSeveral();
    this.own.close();
  }

  /** What is said of its own display, unless there are lines for several. */
  public message(hass?: HomeAssistant): DeliveryMessage | undefined {
    return this.several?.isAnswered ? undefined : this.own.message(hass);
  }

  /** Whether a display has the picture that was sent. Nobody knows of one not followed. */
  public isSentThere(deviceId: string): boolean {
    const addressee = this.several?.addressees.find(
      ({ target }) => target.id === deviceId
    );
    if (addressee) return !addressee.error && addressee.watch.isSentThere;
    return deviceId === this.ownId && this.own.isSentThere;
  }

  /** What is said of each display after a send to others than its own. */
  public lines(
    hass: HomeAssistant | undefined,
    ownName: string
  ): DeliveryLine[] {
    const { several } = this;
    if (!several?.isAnswered) return [];
    const { addressees, sourcePrompts } = several;
    const lines = addressees.flatMap(({ target, watch, error }) =>
      this.lineFor(
        target,
        error ? { type: "warning", text: error } : watch.message(hass)
      )
    );
    const isOwnAmong = addressees.some(({ watch }) => watch === this.own);
    const own = { id: this.ownId ?? "", name: ownName };
    return [
      ...(isOwnAmong ? [] : this.lineFor(own, this.own.message(hass))),
      ...lines,
      ...(lines.length > 0 ? this.promptsLine(sourcePrompts) : []),
    ];
  }

  private get ownId(): string | null | undefined {
    return this.dashboard?.display.deviceId;
  }

  private lineFor(
    { id, name }: Addressee["target"],
    message?: DeliveryMessage
  ): DeliveryLine[] {
    if (!message) return [];
    const isSentThere = this.isSentThere(id);
    return [{ deviceId: id, name, message, isSentThere }];
  }

  private promptsLine(prompts: string[]): DeliveryLine[] {
    if (prompts.length === 0) return [];
    const text = strings.delivery.asksForSources(prompts.join(", "));
    return this.lineFor({ id: "", name: "" }, { type: "info", text });
  }

  private isAbout(dashboard?: Dashboard): boolean {
    return (
      this.dashboard?.id === dashboard?.id &&
      this.ownId === dashboard?.display.deviceId
    );
  }

  private addresseeFor(target: Addressee["target"]): Addressee {
    const isOwn = target.id === this.ownId;
    const watch = isOwn ? this.own : new DeliveryWatch(this.onChange);
    watch.follow(this.hass, this.dashboard, target.id);
    return { target, watch, send: watch.beginSend() };
  }

  private followOthers(): void {
    for (const { target, watch } of this.several?.addressees ?? []) {
      watch.follow(this.hass, this.dashboard, target.id);
    }
  }

  private showAnswer(
    several: SeveralSend,
    { results, sourcePrompts }: SentToDisplays
  ): void {
    // The user may have been elsewhere meanwhile, which ended what was followed.
    this.several = several;
    this.followOthers();
    if (this.isPaused) this.pause();
    const isOne = several.addressees.length === 1;
    several.isAnswered = true;
    several.sourcePrompts = isOne ? [] : sourcePrompts;
    const byDevice = new Map<string, DisplaySendResult>(
      results.map((result) => [result.deviceId, result])
    );
    for (const addressee of several.addressees) {
      const result = byDevice.get(addressee.target.id);
      addressee.error = result?.error;
      if (!result?.delivery) continue;
      const { delivery, isReplaced } = result;
      const prompts = isOne ? sourcePrompts : [];
      addressee.send.answer(
        { delivery, isReplaced, sourcePrompts: prompts },
        !isOne
      );
    }
    this.onChange();
  }

  private endSeveral(): void {
    const { several } = this;
    if (!several) return;
    this.several = undefined;
    for (const { watch } of several.addressees) {
      if (watch !== this.own) watch.follow();
    }
    this.onChange();
  }
}
