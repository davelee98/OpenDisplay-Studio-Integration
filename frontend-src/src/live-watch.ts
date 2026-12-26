import type { ReactiveController, ReactiveControllerHost } from "lit";
import { LiveSubscription } from "./live-subscription";
import type { HomeAssistant } from "./types";

/** How long after a refusal it asks again. Home Assistant may still be starting. */
const RETRY_MS = 10_000;

type Connection = HomeAssistant["connection"];

export interface WatchHost extends ReactiveControllerHost {
  hass?: HomeAssistant;
}

/** Knows the last news of one kind, as long as its element is shown. */
export class LiveWatch<News> implements ReactiveController {
  /** The last news. They stay while the connection is lost, until there are others. */
  public news?: News;
  /** Home Assistant refused to tell. What is known may be old. */
  public isRefused = false;
  private readonly host: WatchHost;
  private readonly subscription: LiveSubscription<News>;
  /** An answer that comes late can still draw an element that was taken away. */
  private isGone = false;
  private retryTimer?: ReturnType<typeof setTimeout>;

  public constructor(
    host: WatchHost,
    ask: (
      connection: Connection,
      tell: (news: News) => void
    ) => Promise<() => Promise<void>>
  ) {
    this.host = host;
    this.subscription = new LiveSubscription<News>({
      ask,
      tell: (news) => this.onNews(news),
      ended: (isRefused) => this.onEnd(isRefused),
    });
    host.addController(this);
  }

  public hostConnected(): void {
    this.isGone = false;
    // Home Assistant puts the same panel back after a while; it then listens again.
    this.host.requestUpdate();
  }

  public hostUpdated(): void {
    if (this.isGone) return;
    if (this.host.hass) this.subscription.start(this.host.hass.connection);
  }

  public hostDisconnected(): void {
    this.isGone = true;
    this.subscription.stop();
  }

  protected onNews(news: News): void {
    this.isRefused = false;
    this.news = news;
    this.host.requestUpdate();
  }

  private onEnd(isRefused: boolean): void {
    clearTimeout(this.retryTimer);
    if (!isRefused) return;
    this.isRefused = true;
    this.retryTimer = setTimeout(() => this.subscription.askAgain(), RETRY_MS);
    this.host.requestUpdate();
  }
}
