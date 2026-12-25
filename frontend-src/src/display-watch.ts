import type { ReactiveController, ReactiveControllerHost } from "lit";
import { LiveSubscription } from "./live-subscription";
import * as api from "./studio-api";
import type { DisplaysNews, HomeAssistant, ScheduledDisplay } from "./types";

/** How long after a refusal it asks again. Home Assistant may still be starting. */
const RETRY_MS = 10_000;

interface Host extends ReactiveControllerHost {
  hass?: HomeAssistant;
}

/** Knows the displays and what they show by themselves, as long as its element is shown. */
export class DisplayWatch implements ReactiveController {
  /** The last news. They stay while the connection is lost, until there are others. */
  public news?: DisplaysNews;
  /** Home Assistant refused to tell. What is known may be old. */
  public isRefused = false;
  private readonly host: Host;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private readonly subscription = new LiveSubscription<DisplaysNews>({
    ask: api.subscribeDisplays,
    tell: (news) => {
      this.isRefused = false;
      this.news = news;
      this.host.requestUpdate();
    },
    ended: (isRefused) => {
      clearTimeout(this.retryTimer);
      if (!isRefused) return;
      this.isRefused = true;
      this.retryTimer = setTimeout(
        () => this.subscription.askAgain(),
        RETRY_MS
      );
      this.host.requestUpdate();
    },
  });

  public constructor(host: Host) {
    this.host = host;
    host.addController(this);
  }

  public find(deviceId?: string | null): ScheduledDisplay | undefined {
    return this.news?.displays.find((display) => display.deviceId === deviceId);
  }

  public hostConnected(): void {
    // Home Assistant puts the same panel back after a while; it then listens again.
    this.host.requestUpdate();
  }

  public hostUpdated(): void {
    if (this.host.hass) this.subscription.start(this.host.hass.connection);
  }

  public hostDisconnected(): void {
    this.subscription.stop();
  }
}
