import type { Dashboard, DashboardPicture } from "./types";

/** `?hold-pictures` lets each drawing wait until a test finishes it. */
const IS_HELD = new URLSearchParams(location.search).has("hold-pictures");

/**
 * The backend's memory of the pictures it drew for the list of dashboards: one for each saved
 * version, until the widgets are loaded again.
 */
export class MockPictures {
  private readonly drawn = new Map<string, Dashboard>();
  private readonly waiting: Array<(error?: string) => void> = [];
  private readonly draw: (dashboard: Dashboard) => string;

  constructor(draw: (dashboard: Dashboard) => string) {
    this.draw = draw;
  }

  public async answer(
    dashboard: Dashboard,
    isToBeDrawn: boolean
  ): Promise<DashboardPicture> {
    if (isToBeDrawn) {
      if (IS_HELD) await this.finished();
      this.drawn.set(dashboard.id, dashboard);
    }
    const drawn = this.drawn.get(dashboard.id);
    return {
      picture: drawn ? this.draw(drawn) : null,
      isCurrent: drawn?.updatedAt === dashboard.updatedAt,
    };
  }

  /** Ends the oldest drawing that waits, with an error if there is one. */
  public finish(error?: string): void {
    this.waiting.shift()?.(error);
  }

  public forget(): void {
    this.drawn.clear();
  }

  private async finished(): Promise<void> {
    const error = await new Promise<string | undefined>((resolve) => {
      this.waiting.push(resolve);
    });
    if (error !== undefined) throw { code: "preview_failed", message: error };
  }
}
