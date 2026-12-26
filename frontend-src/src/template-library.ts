import { templateFailure } from "./group-templates";
import { LiveWatch, type WatchHost } from "./live-watch";
import * as api from "./studio-api";
import type { GroupTemplate, GroupTemplatesNews } from "./types";

interface AboutTemplate {
  template: GroupTemplate;
  /** The templates listed after it, for where the focus goes when it is deleted. */
  followers: GroupTemplate[];
}

/** What the user is asked about a template, and what the answer is about. */
export type TemplateQuestion =
  | { kind: "save"; itemId: string; name: string }
  | ({ kind: "rename" } & AboutTemplate)
  | ({ kind: "delete" } & AboutTemplate);

/** The questions that are answered with a name. */
export type NameQuestion = Exclude<TemplateQuestion, { kind: "delete" }>;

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

  public askAbout(kind: "rename" | "delete", template: GroupTemplate): void {
    const { all } = this;
    const index = all.findIndex(({ id }) => id === template.id);
    this.ask({ kind, template, followers: all.slice(index + 1) });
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

  /** Carries out the answer. A failure keeps the question. */
  public async answer(carryOut: () => Promise<void>): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    this.error = "";
    this.owner.requestUpdate();
    try {
      await carryOut();
      this.question = undefined;
    } catch (error) {
      this.error = templateFailure(error);
    } finally {
      this.isBusy = false;
      this.owner.requestUpdate();
    }
  }
}
