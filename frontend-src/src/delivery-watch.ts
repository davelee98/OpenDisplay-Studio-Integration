import {
  afterAnswer,
  afterClose,
  afterNews,
  afterSendBegan,
  deliveryMessage,
  type DeliveryMessage,
  type DeliveryState,
} from "./delivery-status";
import * as api from "./studio-api";
import type { Dashboard, HomeAssistant, SentDashboard } from "./types";

/** How long the editor says that something was done. */
export const NOTICE_MS = 5000;

/** The open dashboard and its display. What is known counts for these alone. */
interface Subject {
  dashboardId: string;
  deviceId: string;
}

/**
 * Follows the pictures for the display of the open dashboard. The owner says which dashboard
 * that is, when it sends, and when the panel goes.
 */
export class DeliveryWatch {
  private subject?: Subject;
  private state: DeliveryState = {};
  private unsubscribe?: () => void;
  private answerTimer?: ReturnType<typeof setTimeout>;
  private readonly onChange: () => void;

  constructor(onChange: () => void) {
    this.onChange = onChange;
  }

  /** Takes the open dashboard as it is now, and listens to the news about its display. */
  public follow(hass?: HomeAssistant, dashboard?: Dashboard): void {
    const deviceId = dashboard?.display.deviceId;
    const isSame =
      this.subject?.dashboardId === dashboard?.id &&
      this.subject?.deviceId === (deviceId ?? undefined);
    if (!isSame) this.leave();
    if (!hass || !dashboard || !deviceId) return;
    this.subject ??= { dashboardId: dashboard.id, deviceId };
    if (!this.unsubscribe) this.subscribe(hass, deviceId);
  }

  /** Stops listening while the panel is away. What was seen waiting is not forgotten. */
  public pause(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.hideAnswer();
  }

  /** A send begins. Returns what takes its answer, unless something else is open by then. */
  public beginSend(): (answer: SentDashboard) => void {
    const { subject } = this;
    this.change(afterSendBegan(this.state));
    return (answer) => {
      if (this.subject === subject) this.showAnswer(answer);
    };
  }

  public close(): void {
    this.change(afterClose(this.state));
  }

  /** What the editor shows now, in the language and with the clock of the user. */
  public message(hass?: HomeAssistant): DeliveryMessage | undefined {
    if (!hass || !this.subject) return undefined;
    return deliveryMessage(this.state, {
      dashboardId: this.subject.dashboardId,
      language: hass.language,
      locale: hass.locale,
      now: new Date(),
    });
  }

  private leave(): void {
    this.pause();
    this.subject = undefined;
    this.state = {};
  }

  private subscribe(hass: HomeAssistant, deviceId: string): void {
    let isWanted = true;
    const subscription = api
      .subscribeDelivery(hass.connection, deviceId, (news) => {
        if (isWanted) this.change(afterNews(this.state, news));
      })
      // Sending works without the news, and its answer is shown.
      .catch(() => undefined);
    this.unsubscribe = () => {
      isWanted = false;
      // The connection may be gone, and the subscription with it.
      void subscription.then((end) => end?.()).catch(() => undefined);
    };
  }

  private showAnswer(answer: SentDashboard): void {
    this.hideAnswer();
    this.change(afterAnswer(this.state, answer));
    this.answerTimer = setTimeout(() => this.hideAnswer(), NOTICE_MS);
  }

  private hideAnswer(): void {
    if (this.answerTimer) clearTimeout(this.answerTimer);
    if (this.state.answer) this.change({ ...this.state, answer: undefined });
  }

  private change(state: DeliveryState): void {
    this.state = state;
    this.onChange();
  }
}
