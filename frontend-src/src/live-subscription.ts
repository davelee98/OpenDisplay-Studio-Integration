import type { HomeAssistant } from "./types";

type Connection = HomeAssistant["connection"];
type End = () => Promise<void>;

/** What Home Assistant was asked for, and what ends it once that is granted. */
interface Granted {
  isWanted: boolean;
  end?: () => void;
}

interface Listener<News> {
  /** Asks Home Assistant for the news. Without an answer nothing is asked. */
  ask: (
    connection: Connection,
    tell: (news: News) => void
  ) => Promise<End> | undefined;
  tell: (news: News) => void;
  /** Nobody tells any more. It was refused, or else ended or lost the connection. */
  ended: (isRefused: boolean) => void;
}

/**
 * Listens to news of Home Assistant while somebody looks. After the connection was lost it
 * asks again, because Home Assistant does not say when its own way to renew that fails.
 */
export class LiveSubscription<News> {
  private readonly listener: Listener<News>;
  private connection?: Connection;
  private granted?: Granted;

  public constructor(listener: Listener<News>) {
    this.listener = listener;
  }

  public get isStarted(): boolean {
    return this.connection !== undefined;
  }

  public start(connection: Connection): void {
    if (this.connection) return;
    this.connection = connection;
    connection.addEventListener("disconnected", this.forget);
    connection.addEventListener("ready", this.subscribe);
    this.subscribe();
  }

  /** Ends it, also one that Home Assistant has not granted yet. */
  public stop(): void {
    if (!this.connection) return;
    this.connection.removeEventListener("disconnected", this.forget);
    this.connection.removeEventListener("ready", this.subscribe);
    this.connection = undefined;
    this.end();
  }

  /** Asks again if it was refused, for example while Home Assistant was still starting. */
  public askAgain(): void {
    if (!this.granted) this.subscribe();
  }

  private end(): void {
    const { granted } = this;
    this.forget();
    granted?.end?.();
  }

  private giveUp(isRefused: boolean): void {
    if (this.granted) this.granted.isWanted = false;
    this.granted = undefined;
    this.listener.ended(isRefused);
  }

  private readonly forget = (): void => this.giveUp(false);

  private readonly subscribe = (): void => {
    if (!this.connection) return;
    // One asked for without a connection may still be granted once there is one.
    this.end();
    const granted: Granted = { isWanted: true };
    this.granted = granted;
    this.listener
      .ask(this.connection, (news) => {
        if (granted.isWanted) this.listener.tell(news);
      })
      ?.then((unsubscribe) => {
        // The connection may be gone, and the subscription with it.
        const end = (): void => void unsubscribe().catch(() => undefined);
        if (granted.isWanted) granted.end = end;
        else end();
      })
      .catch(() => {
        if (granted.isWanted) this.giveUp(true);
      });
  };
}
