import { templateFailure } from "./group-templates";
import { LiveWatch, type WatchHost } from "./live-watch";
import * as api from "./studio-api";
import type { GroupTemplate, GroupTemplatesNews } from "./types";

/** What the user is asked about a template, and what the answer is about. */
export type TemplateQuestion =
  | { kind: "save"; itemId: string; name: string }
  | { kind: "rename"; template: GroupTemplate }
  | { kind: "delete"; template: GroupTemplate };

/** Knows the group templates of every open panel, and the question that is open about one. */
export class TemplateLibrary extends LiveWatch<GroupTemplatesNews> {
  public question?: TemplateQuestion;
  public error = "";
  public isBusy = false;
  private readonly owner: WatchHost;

  public constructor(host: WatchHost) {
    super(host, api.subscribeGroupTemplates);
    this.owner = host;
  }

  public get all(): GroupTemplate[] {
    return this.news?.templates ?? [];
  }

  /** Whether the file with the templates could not be read, so that none can be saved. */
  public get isUnreadable(): boolean {
    return this.news?.error !== undefined;
  }

  public find(id: string): GroupTemplate | undefined {
    return this.all.find((template) => template.id === id);
  }

  public ask(question: TemplateQuestion): void {
    this.question = question;
    this.error = "";
    this.owner.requestUpdate();
  }

  /** Closes the question, but not while the answer is on its way. */
  public close(): void {
    if (this.isBusy) return;
    this.question = undefined;
    this.owner.requestUpdate();
  }

  /** Carries out the answer, and says whether that worked. A failure keeps the question. */
  public async answer(carryOut: () => Promise<void>): Promise<boolean> {
    if (this.isBusy) return false;
    this.isBusy = true;
    this.error = "";
    this.owner.requestUpdate();
    try {
      await carryOut();
      this.question = undefined;
      return true;
    } catch (error) {
      this.error = templateFailure(error);
      return false;
    } finally {
      this.isBusy = false;
      this.owner.requestUpdate();
    }
  }
}
