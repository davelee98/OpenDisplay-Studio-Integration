import {
  afterAnswer,
  afterClose,
  afterListeningEnded,
  afterNews,
  afterSendBegan,
  deliveryMessage,
  type DeliveryMessage,
  type DeliveryState,
} from "./delivery-status";
import { profileTimeZone } from "./dashboards";
import * as api from "./studio-api";
import type { Dashboard, HomeAssistant, SentDashboard } from "./types";

/** How long the editor says that something was done. */
export const NOTICE_MS = 5000;

type Connection = HomeAssistant["connection"];

/** The open dashboard and its display. What is known counts for these alone. */
interface Subject {
  dashboardId: string;
  deviceId: string;
}

/** What Home Assistant was asked for, and what ends it once that is granted. */
interface Subscription {
  isWanted: boolean;
  end?: () => void;
}

/** A send from this page, whose end may come when something else is open. */
export interface PendingSend {
  isWanted: () => boolean;
  answer: (answer: SentDashboard) => void;
}

/**
 * Follows the pictures for the display of the open dashboard. The owner says which dashboard
 * that is, when it sends, and when the editor goes.
 */
export class DeliveryWatch {
  private subject?: Subject;
  private state: DeliveryState = {};
  /** The connection of the editor, as long as it is shown. */
  private connection?: Connection;
  /** Without one, nobody listens. */
  private subscription?: Subscription;
  private answerTimer?: ReturnType<typeof setTimeout>;
  private readonly onChange: () => void;

  constructor(onChange: () => void) {
    this.onChange = onChange;
  }

  /** Takes the open dashboard as it is now, and listens to the news about its display. */
  public follow(hass?: HomeAssistant, dashboard?: Dashboard): void {
    const deviceId = dashboard?.display.deviceId;
    const subject =
      dashboard && deviceId
        ? { dashboardId: dashboard.id, deviceId }
        : undefined;
    if (!this.isAbout(subject)) this.leave();
    if (!hass || !subject || this.connection) return;
    this.subject = subject;
    this.connection = hass.connection;
    this.connection.addEventListener("disconnected", this.forgetSubscription);
    this.connection.addEventListener("ready", this.subscribe);
    this.subscribe();
  }

  /** Stops while the editor is not shown. What was seen waiting is not forgotten. */
  public pause(): void {
    if (!this.connection) return;
    this.connection.removeEventListener(
      "disconnected",
      this.forgetSubscription
    );
    this.connection.removeEventListener("ready", this.subscribe);
    this.connection = undefined;
    this.stopListening();
    this.hideAnswer();
  }

  /** A send begins. What it leads to counts only while the same dashboard is open. */
  public beginSend(): PendingSend {
    const { subject } = this;
    const isWanted = (): boolean => this.isAbout(subject);
    // It may have been refused because Home Assistant was still starting.
    if (!this.subscription) this.subscribe();
    this.change(afterSendBegan(this.state));
    return {
      isWanted,
      answer: (answer) => {
        if (isWanted()) this.showAnswer(answer);
      },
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
      timeZone: profileTimeZone(hass),
      now: new Date(),
    });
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

  /** Ends the subscription, also one that Home Assistant has not granted yet. */
  private stopListening(): void {
    const { subscription } = this;
    this.forgetSubscription();
    subscription?.end?.();
  }

  /** Without a subscription, what was told last does not count any more. */
  private forgetSubscription = (): void => {
    if (this.subscription) this.subscription.isWanted = false;
    this.subscription = undefined;
    this.change(afterListeningEnded(this.state));
  };

  private subscribe = (): void => {
    if (!this.connection || !this.subject) return;
    // One asked for without a connection may still be granted once there is one.
    this.stopListening();
    const subscription: Subscription = { isWanted: true };
    this.subscription = subscription;
    api
      .subscribeDelivery(this.connection, this.subject.deviceId, (news) => {
        if (subscription.isWanted) this.change(afterNews(this.state, news));
      })
      .then((unsubscribe) => {
        // The connection may be gone, and the subscription with it.
        const end = (): void => void unsubscribe().catch(() => undefined);
        if (subscription.isWanted) subscription.end = end;
        else end();
      })
      .catch(() => {
        // Sending works without the news, and its answer is shown.
        if (subscription.isWanted) this.forgetSubscription();
      });
  };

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
