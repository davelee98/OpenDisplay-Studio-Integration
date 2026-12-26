import { LiveWatch, type WatchHost } from "./live-watch";
import * as api from "./studio-api";
import type { WidgetCatalog, WidgetsNews } from "./types";

/** How long it waits before it looks again whether the user is done. */
const LOOK_AGAIN_MS = 250;
/** How long after a failure it asks again. */
const RETRY_MS = 10_000;

interface CatalogUser {
  /** Whether new widgets would disturb now, for example a drag. */
  isBusy: () => boolean;
  /**
   * Shows a catalog that was loaded elsewhere, and says with `has` that it is there. Returns
   * false if just this one would disturb; from then on the user counts as busy.
   */
  take: (catalog: WidgetCatalog) => boolean;
}

/**
 * Notices when the widgets were loaded again: in another window, by an action, or while the
 * connection was lost. It then asks for the new ones, as soon as the user is done with what
 * they would disturb. A panel that reloads them itself has them already.
 */
export class CatalogWatch extends LiveWatch<WidgetsNews> {
  private readonly owner: WatchHost;
  private readonly user: CatalogUser;
  /** The catalog that the panel shows; none before the first one is there. */
  private revision?: string;
  /** The last news that were answered, so that nothing asks twice about the same. */
  private answered?: WidgetsNews;
  private isAsking = false;
  private isShown = false;
  private timer?: ReturnType<typeof setTimeout>;

  public constructor(host: WatchHost, user: CatalogUser) {
    super(host, api.subscribeWidgets);
    this.owner = host;
    this.user = user;
  }

  public has({ widgetsRevision }: WidgetCatalog): void {
    this.revision = widgetsRevision;
  }

  public override hostConnected(): void {
    this.isShown = true;
    super.hostConnected();
  }

  public override hostUpdated(): void {
    super.hostUpdated();
    if (this.timer === undefined) void this.follow();
  }

  public override hostDisconnected(): void {
    super.hostDisconnected();
    this.isShown = false;
    this.stopWaiting();
  }

  protected override onNews(news: WidgetsNews): void {
    // After a failure nobody has to wait any longer.
    this.stopWaiting();
    super.onNews(news);
  }

  private get isBehind(): boolean {
    const { news, revision, answered } = this;
    if (!news || revision === undefined || news === answered) return false;
    return news.widgetsRevision !== revision;
  }

  private stopWaiting(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private followIn(delay: number): void {
    this.stopWaiting();
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.follow();
    }, delay);
  }

  private async follow(): Promise<void> {
    const { hass } = this.owner;
    if (!hass || !this.isShown || this.isAsking || !this.isBehind) return;
    if (this.user.isBusy()) {
      this.followIn(LOOK_AGAIN_MS);
      return;
    }
    const asked = this.news;
    this.isAsking = true;
    const catalog = await api.listWidgets(hass).catch(() => undefined);
    this.isAsking = false;
    if (!this.isShown) return;
    if (this.news !== asked) {
      // The answer may be from before the news that came meanwhile.
      void this.follow();
    } else if (!catalog) {
      this.followIn(RETRY_MS);
    } else if (this.user.isBusy()) {
      // Later it may be too old, because dashboards are saved in the meantime.
      this.followIn(LOOK_AGAIN_MS);
    } else if (this.isBehind) {
      if (this.user.take(catalog)) this.answered = asked;
      else this.followIn(LOOK_AGAIN_MS);
    }
  }
}
