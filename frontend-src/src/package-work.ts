import { codeFrom, detailsOf } from "./error-message";
import type { GuideNews } from "./guide-session";
import {
  installedResult,
  notDone,
  notReviewed,
  plainText,
  removedResult,
  wrongFile,
  type PackageAction,
  type PackageLists,
  type PackageResult,
} from "./package-results";
import { strings } from "./strings";
import * as api from "./studio-api";
import type { HomeAssistant, PackageReview, WidgetCatalog } from "./types";
import { fileAsBase64, MAX_UPLOAD_BYTES } from "./upload-file";

export const PACKAGE_ACCEPT = ".zip";

/** The names of what a change of the packages would take away. */
export interface PackageLosses {
  dashboards: string[];
  templates: string[];
  widgets: string[];
}

/** An integration that brings a widget with the same ID as a package of the user. */
export interface Successor {
  integration: string;
  /** False if its widget did not load. */
  takesOver: boolean;
}

/** An installed package. One that did not load has only the name of its folder. */
export interface PackageReference {
  folder: string;
  name: string;
}

interface AboutUpload {
  /** The file as it was read once. The same bytes are reviewed and installed. */
  data: string;
  review: PackageReview;
}

/** What the user is asked about a package. */
export type PackageQuestion =
  | ({
      kind: "install";
      /** What is installed changed after the user had seen the first review. */
      isAgain: boolean;
    } & AboutUpload)
  | ({ kind: "breaks"; losses: PackageLosses } & AboutUpload)
  | ({ kind: "remove" } & PackageReference)
  | ({
      kind: "in-use";
      losses: PackageLosses;
      successor?: Successor;
    } & PackageReference);

type InstallQuestion = Extract<PackageQuestion, { data: string }>;
type RemoveQuestion = Exclude<PackageQuestion, InstallQuestion>;

const isAboutUpload = (
  question: PackageQuestion
): question is InstallQuestion =>
  question.kind === "install" || question.kind === "breaks";

const actionOf = (question: PackageQuestion): PackageAction =>
  isAboutUpload(question) ? "install" : "remove";

export const nameIn = (question: PackageQuestion): string =>
  isAboutUpload(question) ? question.review.name : question.name;

export interface PackageState {
  question?: PackageQuestion;
  result?: PackageResult;
  /** The backend reads the file that was chosen. */
  isReading: boolean;
  /** The backend does what the question was about. */
  isWorking: boolean;
  /** The user closed the dialog, and the work goes on. */
  isClosed: boolean;
}

export const NO_PACKAGE_WORK: PackageState = {
  isReading: false,
  isWorking: false,
  isClosed: false,
};

interface PackageOwner {
  hass: () => HomeAssistant | undefined;
  /** Sends a request that loads the widgets again, and shows the ones it answers. */
  load: <Answer extends WidgetCatalog>(
    ask: () => Promise<Answer>
  ) => Promise<Answer>;
  /** What does not work now, to tell it from what a change breaks. */
  lists: () => PackageLists;
  /** Whether the user has the packages before them. */
  isLooking: () => boolean;
  /** Says it wherever the user is. */
  tell: (news: GuideNews) => void;
  /** Takes back what was told and is not true any more. */
  withdraw: (news: GuideNews) => void;
  changed: () => void;
}

/** The names in a list that came with a refusal. */
const namesIn = (error: unknown, key: string): string[] => {
  if (typeof error !== "object" || error === null) return [];
  const details: unknown = Reflect.get(error, "translation_placeholders");
  if (typeof details !== "object" || details === null) return [];
  const entries: unknown = Reflect.get(details, key);
  if (!Array.isArray(entries)) return [];
  return entries.map((entry: { id: string; name: string }) => {
    return entry.name || entry.id;
  });
};

const lossesIn = (error: unknown, dashboards: string): PackageLosses => ({
  dashboards: namesIn(error, dashboards),
  templates: namesIn(error, "templates"),
  widgets: namesIn(error, "widgets"),
});

const successorIn = (error: unknown): Successor | undefined => {
  const details = detailsOf(error);
  const integration = details.get("integration");
  if (integration === undefined) return undefined;
  return { integration, takesOver: details.get("takesOver") === "true" };
};

/**
 * Adds, updates and removes the packages of the user, from the file to the result. It belongs
 * to the shell, so that an installation goes on while the user looks at something else.
 */
export class PackageWork {
  public state = NO_PACKAGE_WORK;
  private readonly owner: PackageOwner;
  /** Tells of the open question to a user who is somewhere else. */
  private hint?: GuideNews;

  public constructor(owner: PackageOwner) {
    this.owner = owner;
  }

  private change(changes: Partial<PackageState>): void {
    if ("question" in changes && this.hint) {
      this.owner.withdraw(this.hint);
      this.hint = undefined;
    }
    this.state = { ...this.state, ...changes };
    this.owner.changed();
  }

  /** One thing at a time, from the first click to the answer. */
  private get isBusy(): boolean {
    const { isReading, isWorking, question } = this.state;
    return isReading || isWorking || question !== undefined;
  }

  /** Reads the file once, and asks what is in it. */
  public async add(files: File[]): Promise<void> {
    const [file] = files;
    const hass = this.owner.hass();
    if (!file || !hass || this.isBusy) return;
    const wrong = this.wrongChoice(files);
    if (wrong) {
      this.change({ result: wrong });
      return;
    }
    this.change({ isReading: true, result: undefined });
    let data: string;
    try {
      data = await fileAsBase64(file);
    } catch {
      const { notAdded, unreadable } = strings.settings.widgets.packages;
      this.finish(wrongFile(notAdded, file.name, [unreadable]));
      return;
    }
    try {
      const review = await api.reviewWidgetPackage(hass, data);
      this.ask({ kind: "install", data, review, isAgain: false });
    } catch (error) {
      this.finish(notReviewed(file.name, error));
    }
  }

  private wrongChoice(files: File[]): PackageResult | undefined {
    const [{ name, size }] = files;
    const text = strings.settings.widgets.packages;
    if (files.length > 1) return wrongFile(() => text.onlyOne, name);
    if (!name.toLowerCase().endsWith(PACKAGE_ACCEPT)) {
      return wrongFile(text.notZip, name);
    }
    if (size <= MAX_UPLOAD_BYTES) return undefined;
    return wrongFile(text.notAdded, name, [text.errors.package_too_large]);
  }

  public askToRemove({ folder, name }: PackageReference): void {
    if (this.isBusy) return;
    this.change({ result: undefined });
    this.ask({ kind: "remove", folder, name });
  }

  /** Does what the open question is about. */
  public async confirm(): Promise<void> {
    const { question, isWorking } = this.state;
    const hass = this.owner.hass();
    if (!question || !hass || isWorking) return;
    this.change({ isWorking: true });
    const before = this.owner.lists();
    try {
      if (isAboutUpload(question)) await this.install(hass, question, before);
      else await this.remove(hass, question, before);
    } catch (error) {
      await this.afterRefusal(hass, question, error);
    }
  }

  private async install(
    hass: HomeAssistant,
    { kind, data, review }: InstallQuestion,
    before: PackageLists
  ): Promise<void> {
    const after = await this.owner.load(() =>
      api.installWidgetPackage(hass, {
        data,
        digest: review.digest,
        replaces: review.replaces?.fingerprint ?? null,
        accept_broken: kind === "breaks",
      })
    );
    this.finish(installedResult(review, before, after));
  }

  private async remove(
    hass: HomeAssistant,
    { kind, folder, name }: RemoveQuestion,
    before: PackageLists
  ): Promise<void> {
    const after = await this.owner.load(() =>
      api.removeWidgetPackage(hass, folder, kind === "in-use")
    );
    this.finish(removedResult({ folder, name }, before, after));
  }

  /** Some refusals are another question, and the others are the end. */
  private async afterRefusal(
    hass: HomeAssistant,
    question: PackageQuestion,
    error: unknown
  ): Promise<void> {
    const code = codeFrom(error);
    if (isAboutUpload(question)) {
      const { data, review } = question;
      if (code === "dashboards_would_break") {
        const losses = lossesIn(error, "dashboards");
        this.ask({ kind: "breaks", data, review, losses });
        return;
      }
      if (code === "changed_installed") {
        await this.reviewAgain(hass, question);
        return;
      }
    } else if (code === "package_in_use") {
      const { folder, name } = question;
      const losses = lossesIn(error, "usedBy");
      const successor = successorIn(error);
      this.ask({ kind: "in-use", folder, name, losses, successor });
      return;
    }
    this.finish(notDone(actionOf(question), nameIn(question), error));
  }

  private async reviewAgain(
    hass: HomeAssistant,
    { data, review: old }: InstallQuestion
  ): Promise<void> {
    try {
      const review = await api.reviewWidgetPackage(hass, data);
      this.ask({ kind: "install", data, review, isAgain: true });
    } catch (error) {
      this.finish(notReviewed(old.name, error));
    }
  }

  /** Closes the dialog. Work that has begun goes on. */
  public close(): void {
    if (this.state.isWorking) this.change({ isClosed: true });
    else this.change({ question: undefined });
  }

  public forgetResult(): void {
    if (this.state.result) this.change({ result: undefined });
  }

  private ask(question: PackageQuestion): void {
    this.change({ ...NO_PACKAGE_WORK, question });
    if (this.owner.isLooking()) return;
    const { waitsForAnswer } = strings.settings.widgets.packages;
    this.hint = { type: "info", text: waitsForAnswer(nameIn(question)) };
    this.owner.tell(this.hint);
  }

  private finish(result: PackageResult): void {
    const isSeen = this.owner.isLooking();
    this.change({
      ...NO_PACKAGE_WORK,
      question: undefined,
      result: isSeen ? result : undefined,
    });
    if (!isSeen) {
      this.owner.tell({ type: result.type, text: plainText(result) });
    }
  }
}
