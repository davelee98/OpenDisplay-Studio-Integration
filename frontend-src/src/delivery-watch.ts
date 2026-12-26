import {
  afterAnswer,
  afterClose,
  afterListeningEnded,
  afterNews,
  afterSendBegan,
  deliveryMessage,
  isSentThere,
  messageContext,
  type DeliveryMessage,
  type DeliveryState,
} from "./delivery-status";
import { LiveSubscription } from "./live-subscription";
import * as api from "./studio-api";
import type {
  Dashboard,
  DeliveryNews,
  Display,
  HomeAssistant,
  SentDashboard,
} from "./types";

/** How long the editor says that something was done. */
export const NOTICE_MS = 5000;

/** The open dashboard and its display. What is known counts for these alone. */
interface Subject {
  dashboardId: string;
  deviceId: string;
}

/** What the pictures belong to: the open dashboard, or none with an empty ID. */
type Followed = Pick<Dashboard, "id"> & { display: Pick<Display, "deviceId"> };

/** A send from this page, whose end may come when something else is open. */
export interface PendingSend {
  isWanted: () => boolean;
  answer: (answer: SentDashboard, stays?: boolean) => void;
}

/**
 * Follows the pictures for one display, as a rule that of the open dashboard. The owner says
 * which dashboard that is, when it sends, and when the editor goes.
 */
export class DeliveryWatch {
  private subject?: Subject;
  private state: DeliveryState = {};
  private readonly subscription = new LiveSubscription<DeliveryNews>({
    ask: (connection, tell) =>
      this.subject &&
      api.subscribeDelivery(connection, this.subject.deviceId, tell),
    tell: (news) => this.change(afterNews(this.state, news)),
    // What was told last does not count any more. Sending works without the news, and its
    // answer is shown.
    ended: () => this.change(afterListeningEnded(this.state)),
  });
  private answerTimer?: ReturnType<typeof setTimeout>;
  private readonly onChange: () => void;

  constructor(onChange: () => void) {
    this.onChange = onChange;
  }

  /** Takes the open dashboard as it is now, and listens to the news about its display. */
  public follow(
    hass?: HomeAssistant,
    dashboard?: Followed,
    deviceId = dashboard?.display.deviceId
  ): void {
    const subject =
      dashboard && deviceId
        ? { dashboardId: dashboard.id, deviceId }
        : undefined;
    if (!this.isAbout(subject)) this.leave();
    if (!hass || !subject || this.subscription.isStarted) return;
    this.subject = subject;
    this.subscription.start(hass.connection);
  }

  /** Stops while the editor is not shown. What was seen waiting is not forgotten. */
  public pause(): void {
    if (!this.subscription.isStarted) return;
    this.subscription.stop();
    // One without a timer stays until it is closed.
    if (this.answerTimer) this.hideAnswer();
  }

  /** A send begins. What it leads to counts only while the same dashboard is open. */
  public beginSend(): PendingSend {
    const { subject } = this;
    const isWanted = (): boolean => this.isAbout(subject);
    // It may have been refused because Home Assistant was still starting.
    this.subscription.askAgain();
    this.change(afterSendBegan(this.state));
    return {
      isWanted,
      answer: (answer, stays = false) => {
        if (isWanted()) this.showAnswer(answer, stays);
      },
    };
  }

  public close(): void {
    this.change(afterClose(this.state));
  }

  /** What the editor shows now, in the language and with the clock of the user. */
  public message(hass?: HomeAssistant): DeliveryMessage | undefined {
    if (!hass || !this.subject) return undefined;
    const context = messageContext(hass, this.subject.dashboardId);
    return deliveryMessage(this.state, context);
  }

  /** Whether the display has the last picture sent from here, or still gets it. */
  public get isSentThere(): boolean {
    return isSentThere(this.state);
  }

  private isAbout(subject?: Subject): boolean {
    return (
      this.subject?.dashboardId === subject?.dashboardId &&
      this.subject?.deviceId === subject?.deviceId
    );
  }

  private leave(): void {
    this.pause();
    this.subject = undefined;
    this.state = {};
  }

  /** Shows it for a few seconds, or until it is closed. */
  private showAnswer(answer: SentDashboard, stays: boolean): void {
    this.hideAnswer();
    this.change(afterAnswer(this.state, answer));
    if (stays) return;
    this.answerTimer = setTimeout(() => this.hideAnswer(), NOTICE_MS);
  }

  private hideAnswer(): void {
    clearTimeout(this.answerTimer);
    this.answerTimer = undefined;
    if (this.state.answer) this.change({ ...this.state, answer: undefined });
  }

  private change(state: DeliveryState): void {
    this.state = state;
    this.onChange();
  }
}
