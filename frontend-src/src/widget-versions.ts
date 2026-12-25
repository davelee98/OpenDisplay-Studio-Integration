/**
 * What the open editor does with its widgets after the packages were loaded again. The
 * backend converts them, with the same code that checks a dashboard. This module only finds
 * the widgets to ask about and puts the answers where they belong.
 */

import { sortedJson } from "./sorted-json";
import { allItems, isContainer } from "./tree";
import type {
  MigratedWidget,
  StudioItem,
  WidgetConfig,
  WidgetDefinition,
  WidgetItem,
} from "./types";

/** As many as the backend takes at once, which is as many as a dashboard can have. */
export const MAX_WIDGETS_PER_REQUEST = 256;

/** A dashboard, a step of its history or the clipboard. */
interface Place {
  items: StudioItem[];
}

type Migrate = (widgets: WidgetConfig[]) => Promise<MigratedWidget[]>;

const keyOf = (widget: WidgetConfig): string => sortedJson(widget) ?? "";

const versionKey = (type: string, version: string): string =>
  `${type}@${version}`;

const inParts = <T>(entries: T[], size: number): T[][] =>
  entries.length === 0
    ? []
    : [entries.slice(0, size), ...inParts(entries.slice(size), size)];

/**
 * The versions of the widgets that this panel has seen, and the answers of the backend for
 * the one that is installed now.
 *
 * An answer belongs to the content of a widget and not to a place. So it never reaches a
 * widget that was edited meanwhile, and it is right wherever the same content turns up.
 */
export class WidgetVersions {
  public catalog: WidgetDefinition[] = [];
  /** Every definition seen, because an item keeps its old form until it is converted. */
  private readonly seen = new Map<string, WidgetDefinition>();
  /** By content: the answer, or `undefined` while there is none. */
  private answers = new Map<string, MigratedWidget | undefined>();

  /** The packages were loaded; the same version may convert in another way now. */
  useCatalog(catalog: WidgetDefinition[]): void {
    this.catalog = catalog;
    // An answer that is still on its way goes into the old map, where nobody finds it.
    this.answers = new Map();
    for (const definition of catalog) {
      this.seen.set(versionKey(definition.id, definition.version), definition);
    }
  }

  /**
   * The definition of the version whose form a widget has. Until it is converted, its
   * options have the names of that version, and an edit with those of another one would mix
   * the two. There is none for a widget that is not installed, or when the panel never saw
   * its version.
   */
  definitionOf({ type, version }: WidgetConfig): WidgetDefinition | undefined {
    const installed = this.catalog.find(({ id }) => id === type);
    return installed && this.seen.get(versionKey(type, version));
  }

  /** The different widgets of another version than the installed one, without an answer. */
  outdated(places: readonly Place[]): WidgetConfig[] {
    const found = new Map<string, WidgetConfig>();
    for (const { items } of places) {
      for (const item of allItems(items)) {
        if (item.kind !== "widget" || !this.isOutdated(item.widget)) continue;
        const key = keyOf(item.widget);
        if (!this.answerFor(key)) found.set(key, item.widget);
      }
    }
    return [...found.values()];
  }

  /** Those of them that the backend was not asked about since the last reload. */
  unasked(places: readonly Place[]): WidgetConfig[] {
    return this.outdated(places).filter(
      (widget) => !this.answers.has(keyOf(widget))
    );
  }

  /**
   * Asks the backend, and says whether every part was answered. The answers that arrive are
   * used in any case. A failed part is not repeated until its widgets are edited.
   */
  async ask(widgets: WidgetConfig[], migrate: Migrate): Promise<boolean> {
    const { answers } = this;
    for (const widget of widgets) answers.set(keyOf(widget), undefined);
    const parts = inParts(widgets, MAX_WIDGETS_PER_REQUEST);
    const results = await Promise.allSettled(
      parts.map(async (part) => {
        const converted = await migrate(part);
        part.forEach((widget, index) =>
          answers.set(keyOf(widget), converted[index])
        );
      })
    );
    return results.every(({ status }) => status === "fulfilled");
  }

  /** The same place with every answer put in, or the very same object without one. */
  convert<T extends Place>(place: T): T {
    const items = this.convertItems(place.items);
    return items === place.items ? place : { ...place, items };
  }

  /** Why a widget of a place could not be converted. */
  failure(place: Place): string | undefined {
    return this.outdated([place])
      .map((widget) => this.answers.get(keyOf(widget))?.error)
      .find((error) => error !== undefined);
  }

  /** What is not installed has no other version to get. */
  private isOutdated({ type, version }: WidgetConfig): boolean {
    const installed = this.catalog.find(({ id }) => id === type);
    return installed !== undefined && installed.version !== version;
  }

  /**
   * The converted widget. It has another version than the catalog when the packages were
   * loaded once more, and then the panel does not know its options yet.
   */
  private answerFor(key: string): WidgetConfig | undefined {
    const answer = this.answers.get(key);
    if (!answer || answer.error !== undefined) return undefined;
    return this.isOutdated(answer.widget) ? undefined : answer.widget;
  }

  private convertItems(items: StudioItem[]): StudioItem[] {
    const converted = items.map((item) => this.convertItem(item));
    return converted.some((item, index) => item !== items[index])
      ? converted
      : items;
  }

  private convertItem(item: StudioItem): StudioItem {
    if (isContainer(item)) {
      const children = this.convertItems(item.children);
      return children === item.children ? item : { ...item, children };
    }
    return item.kind === "widget" ? this.convertWidget(item) : item;
  }

  /** Each item gets a copy, or an edit of one would change another with the same content. */
  private convertWidget(item: WidgetItem): WidgetItem {
    if (!this.isOutdated(item.widget)) return item;
    const widget = this.answerFor(keyOf(item.widget));
    return widget ? { ...item, widget: structuredClone(widget) } : item;
  }
}
