import { readGroup } from "./dev-dashboard-file";
import { refusal } from "./dev-refusal";
import { MAX_TEMPLATES } from "./group-templates";
import type {
  ContainerItem,
  GroupTemplate,
  GroupTemplatesNews,
  HomeAssistant,
} from "./types";

type Tell = (news: GroupTemplatesNews) => void;

interface StoredTemplate {
  id: string;
  name: string;
  file: unknown;
  error?: string;
}

/** The harness's group templates, which every listening panel hears of. */
export class MockTemplates {
  private readonly listeners = new Set<Tell>();
  private stored: StoredTemplate[] = [];
  private isUnreadable = false;
  private count = 0;

  public readonly subscribe: HomeAssistant["connection"]["subscribeMessage"] =
    async (callback) => {
      const tell = callback as Tell;
      this.listeners.add(tell);
      tell(this.news());
      return async () => {
        this.listeners.delete(tell);
      };
    };

  /** What is stored from now on, as another window has saved it. */
  public set(templates: StoredTemplate[]): void {
    this.stored = templates;
    this.tell();
  }

  /** The file with the templates cannot be read. */
  public lose(): void {
    this.isUnreadable = true;
    this.stored = [];
    this.tell();
  }

  public listening(): number {
    return this.listeners.size;
  }

  /** Carries out a command about templates; `undefined` for any other. */
  public answer(message: Record<string, unknown>): object | undefined {
    const { template_id, name, file } = message;
    const id = String(template_id);
    switch (message.type) {
      case "opendisplay_studio/save_group_template":
        return { template: this.save(String(name), file) };
      case "opendisplay_studio/get_group_template":
        return this.contentOf(this.find(id));
      case "opendisplay_studio/rename_group_template":
        return { template: this.rename(id, String(name)) };
      case "opendisplay_studio/delete_group_template":
        this.find(id);
        this.set(this.stored.filter((template) => template.id !== id));
        return {};
      default:
        return undefined;
    }
  }

  private save(name: string, file: unknown): GroupTemplate {
    if (this.isUnreadable) {
      throw refusal("templates_unreadable", "Not readable");
    }
    if (this.stored.length >= MAX_TEMPLATES) {
      throw refusal("too_many_templates", "Too many");
    }
    readGroup(file);
    this.checkName(name);
    this.count += 1;
    const template = { id: `template-${this.count}`, name, file };
    this.set([...this.stored, template]);
    return this.describe(template);
  }

  private rename(id: string, name: string): GroupTemplate {
    const renamed = { ...this.find(id), name };
    this.checkName(name, id);
    this.set(this.stored.map((one) => (one.id === id ? renamed : one)));
    return this.describe(renamed);
  }

  private find(id: string): StoredTemplate {
    const found = this.stored.find((template) => template.id === id);
    if (!found) throw refusal("not_found", id);
    return found;
  }

  private checkName(name: string, ownId?: string): void {
    const isTaken = this.stored.some(
      (one) => one.id !== ownId && one.name.toLowerCase() === name.toLowerCase()
    );
    if (isTaken) throw refusal("name_exists", "It exists");
  }

  private contentOf({ name, file, error }: StoredTemplate): object {
    if (error) return { record: { name, file } };
    const { group } = file as { group: ContainerItem };
    return { file: { ...(file as object), group: { ...group, name } } };
  }

  private describe({ id, name, file, error }: StoredTemplate): GroupTemplate {
    if (error) return { id, name, error };
    const { width, height } = readGroup(file).group;
    return { id, name, width, height };
  }

  private news(): GroupTemplatesNews {
    const templates = this.stored
      .map((template) => this.describe(template))
      .sort((left, right) => left.name.localeCompare(right.name));
    return this.isUnreadable
      ? { templates, error: "templates_unreadable" }
      : { templates };
  }

  private tell(): void {
    for (const listener of this.listeners) listener(this.news());
  }
}
