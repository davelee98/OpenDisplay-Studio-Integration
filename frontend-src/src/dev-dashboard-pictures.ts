import { shapeOf } from "./dashboard-pictures";
import type { Dashboard, DashboardPicture } from "./types";

/**
 * The backend's memory of the pictures it drew for the list of dashboards: one for each saved
 * version, which is an older one once the widgets are loaded again.
 */
export class MockPictures {
  private readonly drawn = new Map<
    string,
    { dashboard: Dashboard; reloads: number }
  >();
  private reloads = 0;
  private readonly waiting: Array<(error?: string) => void> = [];
  private readonly draw: (dashboard: Dashboard) => string;

  /** Whether each drawing waits until a test finishes it. */
  private readonly isHeld: boolean;

  constructor(draw: (dashboard: Dashboard) => string, isHeld: boolean) {
    this.draw = draw;
    this.isHeld = isHeld;
  }

  public async answer(
    dashboard: Dashboard,
    isToBeDrawn: boolean
  ): Promise<DashboardPicture> {
    if (isToBeDrawn) {
      const { reloads } = this;
      if (this.isHeld) await this.finished();
      this.drawn.set(dashboard.id, { dashboard, reloads });
    }
    const drawn = this.drawn.get(dashboard.id);
    const display = drawn?.dashboard.display;
    if (!display || shapeOf(display) !== shapeOf(dashboard.display)) {
      return { picture: null, display: null, isCurrent: false };
    }
    return {
      picture: this.draw(drawn.dashboard),
      display,
      isCurrent:
        drawn.dashboard.updatedAt === dashboard.updatedAt &&
        drawn.reloads === this.reloads,
    };
  }

  /** Ends the oldest drawing that waits, with an error if there is one. */
  public finish(error?: string): void {
    this.waiting.shift()?.(error);
  }

  public reload(): void {
    this.reloads += 1;
  }

  private async finished(): Promise<void> {
    const error = await new Promise<string | undefined>((resolve) => {
      this.waiting.push(resolve);
    });
    if (error !== undefined) throw { code: "preview_failed", message: error };
  }
}
