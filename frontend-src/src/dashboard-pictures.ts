import type { Dashboard, DashboardPicture, PictureShape } from "./types";

/** Asks the backend for a picture: `draw` makes one unless there is a current one. */
type AskForPicture = (
  dashboardId: string,
  draw: boolean
) => Promise<DashboardPicture>;

/**
 * What is known about the picture of one version of a dashboard since the list was opened.
 * An answer counts only while its request is still the one for that dashboard.
 */
interface PictureRequest {
  updatedAt: string;
  step: "looking-up" | "outdated" | "settled";
}

/** A picture and the display it is for, because it does not suit another one. */
interface KeptPicture {
  url: string;
  shape: string;
}

export const shapeOf = ({ width, height, rotation }: PictureShape): string =>
  `${width}x${height}, ${rotation}°`;

/**
 * The pictures of the cards in the list of dashboards. The owner says which dashboards there
 * are, which cards are seen and when the list is left. Pictures the backend has are asked for
 * at once; those it has to draw come one after another, so that nobody has to wait for them.
 */
export class DashboardPictures {
  private dashboards: readonly Dashboard[] = [];
  /** The cards on the screen, in the order they are shown. */
  private seen: readonly string[] = [];
  private readonly requests = new Map<string, PictureRequest>();
  private readonly kept = new Map<string, KeptPicture>();
  private isDrawing = false;

  private readonly ask: AskForPicture;
  private readonly onChange: () => void;

  constructor(ask: AskForPicture, onChange: () => void) {
    this.ask = ask;
    this.onChange = onChange;
  }

  /** The address of each picture that can be shown now, by dashboard id. */
  public get shown(): ReadonlyMap<string, string> {
    return new Map([...this.kept].map(([id, { url }]) => [id, url]));
  }

  /** Takes the dashboards as they are saved now. */
  public update(dashboards: readonly Dashboard[]): void {
    if (dashboards === this.dashboards) return;
    this.dashboards = dashboards;
    for (const [id, picture] of this.kept) {
      const dashboard = this.find(id);
      if (!dashboard || shapeOf(dashboard.display) !== picture.shape) {
        this.kept.delete(id);
      }
    }
    for (const [id, request] of this.requests) {
      if (this.find(id)?.updatedAt !== request.updatedAt) {
        this.requests.delete(id);
      }
    }
    this.goOn();
  }

  /** Takes the cards that are on the screen now, in the order they are shown. */
  public see(dashboardIds: readonly string[]): void {
    this.seen = dashboardIds;
    this.goOn();
  }

  /** Looks every picture up again, because the widgets may draw something else now. */
  public askAgain(): void {
    this.requests.clear();
    this.goOn();
  }

  /** Stops asking. The next visit looks every picture up again, as it may be too old. */
  public leave(): void {
    this.seen = [];
    this.requests.clear();
  }

  private find(dashboardId: string): Dashboard | undefined {
    return this.dashboards.find(({ id }) => id === dashboardId);
  }

  private goOn(): void {
    for (const id of this.seen) {
      const dashboard = this.find(id);
      if (dashboard && !this.requests.has(id)) void this.lookUp(dashboard);
    }
    void this.drawNext();
  }

  private async lookUp(dashboard: Dashboard): Promise<void> {
    const request: PictureRequest = {
      updatedAt: dashboard.updatedAt,
      step: "looking-up",
    };
    this.requests.set(dashboard.id, request);
    const answer = await this.answerTo(dashboard, request, false);
    request.step = answer && !answer.isCurrent ? "outdated" : "settled";
    void this.drawNext();
  }

  private async drawNext(): Promise<void> {
    if (this.isDrawing) return;
    const dashboard = this.nextToDraw();
    const request = dashboard && this.requests.get(dashboard.id);
    if (!request) return;
    // One that fails is not tried again before the list is opened the next time.
    request.step = "settled";
    this.isDrawing = true;
    await this.answerTo(dashboard, request, true);
    this.isDrawing = false;
    void this.drawNext();
  }

  /** The first card without a current picture, once it is known which ones those are. */
  private nextToDraw(): Dashboard | undefined {
    const steps = this.seen.map((id) => this.requests.get(id)?.step);
    if (steps.includes("looking-up")) return undefined;
    const index = steps.indexOf("outdated");
    return index < 0 ? undefined : this.find(this.seen[index]);
  }

  /** Asks, and keeps the picture if the answer is still wanted. Without one, says nothing. */
  private async answerTo(
    dashboard: Dashboard,
    request: PictureRequest,
    draw: boolean
  ): Promise<DashboardPicture | undefined> {
    let answer: DashboardPicture;
    try {
      answer = await this.ask(dashboard.id, draw);
    } catch {
      // The card keeps what it shows. Opening the dashboard says what is wrong with it.
      return undefined;
    }
    const isWanted = this.requests.get(dashboard.id) === request;
    if (isWanted) this.keep(dashboard, answer);
    return answer;
  }

  /** Another panel may have changed the display: a picture for that one does not fit here. */
  private keep(
    { id, display }: Dashboard,
    { picture: url, display: drawnFor }: DashboardPicture
  ): void {
    const shape = shapeOf(display);
    if (url === null || !drawnFor || shapeOf(drawnFor) !== shape) return;
    if (this.kept.get(id)?.url === url) return;
    this.kept.set(id, { url, shape });
    this.onChange();
  }
}
