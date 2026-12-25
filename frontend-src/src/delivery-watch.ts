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
  /** Ends the subscription; without one, nobody listens. */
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
    if (!hass || !dashboard || !deviceId || this.connection) return;
    this.subject ??= { dashboardId: dashboard.id, deviceId };
    this.connection = hass.connection;
    this.connection.addEventListener("disconnected", this.onDisconnected);
    this.connection.addEventListener("ready", this.subscribe);
    this.subscribe();
  }

  /** Stops while the editor is not shown. What was seen waiting is not forgotten. */
  public pause(): void {
    if (!this.connection) return;
    this.connection.removeEventListener("disconnected", this.onDisconnected);
    this.connection.removeEventListener("ready", this.subscribe);
    this.connection = undefined;
    this.unsubscribe?.();
    this.stopListening();
    this.hideAnswer();
  }

  /** A send begins. What it leads to counts only while the same dashboard is open. */
  public beginSend(): PendingSend {
    const { subject } = this;
    const isWanted = (): boolean => this.subject === subject;
    // It may have been refused because Home Assistant was still starting.
    if (!this.unsubscribe) this.subscribe();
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

  private leave(): void {
    this.pause();
    this.subject = undefined;
    this.state = {};
  }

  private stopListening(): void {
    this.unsubscribe = undefined;
    this.change(afterListeningEnded(this.state));
  }

  /** The subscription went with the connection, and its number may be used again. */
  private onDisconnected = (): void => this.stopListening();

  private subscribe = (): void => {
    if (!this.connection || !this.subject) return;
    let isWanted = true;
    const unsubscribe = (): void => {
      isWanted = false;
      // The connection may be gone, and the subscription with it.
      void subscription.then((end) => end()).catch(() => undefined);
    };
    this.unsubscribe = unsubscribe;
    const subscription = api.subscribeDelivery(
      this.connection,
      this.subject.deviceId,
      (news) => {
        if (isWanted) this.change(afterNews(this.state, news));
      }
    );
    // Sending works without the news, and its answer is shown.
    subscription.catch(() => {
      if (this.unsubscribe === unsubscribe) this.stopListening();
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
