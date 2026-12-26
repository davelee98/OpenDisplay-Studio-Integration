import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import { filterCatalog, groupByCategory, primitiveSections } from "./catalog";
import { commandById, commandView, type CommandId } from "./commands";
import { inputValue } from "./dom";
import { emit } from "./events";
import { findTemplates, templateName } from "./group-templates";
import { belongsToUser } from "./installed-packages";
import { strings } from "./strings";
import { isFinger, trackPointerGesture } from "./pointer-gesture";
import { baseStyles, chromeStyles } from "./studio-styles";
import type {
  GroupTemplate,
  PrimitiveDefinition,
  WidgetDefinition,
  WidgetLoadError,
} from "./types";

type EntryKind = "widget" | "primitive" | "container" | "template";

interface CatalogEntry {
  id: string;
  name: string;
  description: string;
  icon: string;
  /** What its tooltip says, when the description is not enough. */
  hint?: string;
  /** An installed package, not one that ships with the integration. */
  user?: boolean;
}
/** A primitive of the library, which sorts them into sections by category. */
interface PrimitiveEntry extends CatalogEntry {
  category: string;
}
interface DragGhost {
  value: string;
  icon: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const DRAG_THRESHOLD = 4;

const INSERT_GROUP: CommandId = "insert-group";

/** The one container the library offers; groups are made from a selection. */
const containerEntry = (): CatalogEntry => ({
  id: "container",
  name: strings.library.container,
  description: strings.library.containerHint,
  icon: "mdi:select-all",
});

/** The element catalog: search, click to add, drag onto the canvas. Collapses to a rail. */
@customElement("ods-library")
export class OdsLibrary extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: contents;
      }
      .panel {
        position: relative;
        min-width: 0;
        min-height: 0;
        background: var(--studio-surface);
      }
      .toolbox {
        border-right: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .panel-title {
        min-height: 58px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 11px 12px;
      }
      .panel-title h2 {
        margin: 1px 0 0;
        font-size: 15px;
      }
      .search {
        margin: 0 10px 10px 9px;
        min-height: 30px;
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .search ha-icon {
        width: 17px;
      }
      .search input {
        width: 100%;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 13px;
      }
      .catalog-scroll {
        flex: 1;
        min-height: 0;
        overflow: auto;
        padding: 0 9px 16px;
      }
      .catalog-section {
        margin-top: 8px;
      }
      .catalog-section > header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 7px 2px;
        color: var(--studio-muted);
        font: 700 10px var(--code-font-family, monospace);
        letter-spacing: 0.11em;
        text-transform: uppercase;
      }
      .section-toggle {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 7px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        letter-spacing: inherit;
        text-transform: inherit;
        cursor: pointer;
      }
      /* The arrow that says a section opens and closes, as in the properties. */
      .section-toggle::before {
        content: "";
        flex: none;
        border: 4px solid transparent;
        border-left: 5px solid currentColor;
        border-right: 0;
        transition: transform 0.12s;
      }
      .section-toggle[aria-expanded="true"]::before {
        transform: rotate(90deg);
      }
      .catalog-category {
        margin: 10px 0 6px;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .user-badge {
        justify-self: start;
        padding: 1px 6px;
        border: 1px solid var(--studio-border);
        border-radius: 999px;
        color: var(--studio-muted);
        font-size: 9px;
      }
      .widget-errors {
        margin: 6px 0;
        padding: 6px 8px;
        border: 1px solid var(--warning-color, #ffa600);
        border-radius: 7px;
        font-size: 11px;
      }
      .widget-errors summary {
        cursor: pointer;
      }
      .widget-errors ul {
        margin: 6px 0 0;
        padding-left: 16px;
      }
      .catalog-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .catalog-item {
        min-height: 34px;
        display: grid;
        grid-template-columns: 16px minmax(0, 1fr);
        gap: 8px;
        align-items: center;
        padding: 0 10px;
        text-align: start;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        cursor: grab;
        /* A finger scrolls the list, and a tap adds the element. */
        touch-action: pan-y;
        user-select: none;
      }
      .catalog-item:hover {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        transform: translateY(-1px);
      }
      .catalog-item:active {
        cursor: grabbing;
      }
      .catalog-item ha-icon {
        width: 16px;
        height: 16px;
        color: var(--studio-accent);
        --mdc-icon-size: 16px;
      }
      .catalog-item strong {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 12px;
        line-height: 1.2;
      }
      .catalog-item small {
        display: none;
      }
      .insert-file {
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 32px;
        margin-top: 6px;
        padding: 0 8px;
        border: 0;
        background: none;
        color: var(--studio-accent);
        font-size: 12px;
        text-align: start;
      }
      .insert-file:hover {
        text-decoration: underline;
      }
      .template-list {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 6px;
      }
      .template {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 2px;
      }
      /* There is room for the size, which tells templates with like names apart. */
      .template .catalog-item {
        grid-template-columns: 16px minmax(0, 1fr) auto;
      }
      .template .catalog-item small {
        display: block;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .template .catalog-item.broken {
        cursor: pointer;
      }
      .template .catalog-item.broken ha-icon {
        color: var(--warning-color, #ffa600);
      }
      .empty-result {
        grid-column: 1 / -1;
        margin: 10px 2px;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .panel-rail {
        border-right: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        gap: 12px;
        padding: 10px 6px;
      }
      .rail-label {
        writing-mode: vertical-rl;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .catalog-drag-ghost {
        position: fixed;
        z-index: 1200;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: 16px minmax(0, 1fr) 14px;
        align-items: center;
        gap: 5px;
        min-height: 34px;
        padding: 0 7px;
        border: 1px solid var(--studio-accent);
        border-radius: 8px;
        color: var(--primary-text-color, #182026);
        background: var(--studio-surface);
        box-shadow: 0 7px 18px rgba(0, 0, 0, 0.22);
        font-size: 11px;
        font-weight: 700;
        pointer-events: none;
      }
      .catalog-drag-ghost ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
      .catalog-drag-ghost .drag-type-icon,
      .catalog-drag-ghost .drag-add-icon {
        color: var(--studio-accent);
      }
      /* The sheet has a title and a button to close it, and is as wide as Studio. */
      :host([in-sheet]) .toolbox {
        padding-top: 10px;
        border-right: 0;
      }
      :host([in-sheet]) .catalog-grid {
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      }
    `,
  ];

  @property({ attribute: false }) public widgets: WidgetDefinition[] = [];
  @property({ attribute: false }) public widgetErrors: WidgetLoadError[] = [];
  @property({ attribute: false }) public primitives: PrimitiveDefinition[] = [];
  @query("input[type=search]") private searchField?: HTMLInputElement;

  /** The groups that the user saved. */
  @property({ attribute: false }) public templates: GroupTemplate[] = [];
  /** The file with the templates could not be read. */
  @property({ type: Boolean }) public templatesUnreadable = false;
  @property({ type: Boolean }) public collapsed = false;
  /** In a narrow Studio the library is in the sheet over the bar with the tabs. */
  @property({ type: Boolean, attribute: "in-sheet", reflect: true })
  public inSheet = false;
  /** The basic editor offers widgets only: no containers and no primitives. */
  @property({ type: Boolean }) public widgetsOnly = false;

  @state() private searchText = "";
  /** The sections the viewer folded; a search opens them all. */
  @state() private foldedSections = new Set<string>();
  @state() private ghost?: DragGhost;
  private suppressClick = false;
  private stopGesture?: () => void;

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stopGesture?.();
  }

  /** Ends a drag of a tile without adding it. */
  public cancelDrag(): void {
    this.stopGesture?.();
    if (!this.ghost) return;
    this.endDrag();
    window.addEventListener("pointerup", () => this.ignoreClick(), {
      once: true,
    });
  }

  /** The panel host: the ghost is `position: fixed` in it, so it measures from there. */
  private panelOrigin(): DOMRect {
    const root = this.getRootNode();
    return (
      root instanceof ShadowRoot ? root.host : this
    ).getBoundingClientRect();
  }

  private startDrag(
    event: PointerEvent,
    value: string,
    entry: CatalogEntry
  ): void {
    if (event.button !== 0 || isFinger(event)) return;
    event.preventDefault();
    const source = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const grabX = event.clientX - source.left;
    const grabY = event.clientY - source.top;
    const stopWatching = this.watchEscape();
    const stopTracking = trackPointerGesture({
      origin: event,
      threshold: DRAG_THRESHOLD,
      onMove: (move) => {
        move.preventDefault();
        const origin = this.panelOrigin();
        this.ghost = {
          value,
          icon: entry.icon,
          name: entry.name,
          x: move.clientX - origin.left - grabX,
          y: move.clientY - origin.top - grabY,
          width: source.width,
          height: source.height,
        };
        const { clientX, clientY } = move;
        emit(this, "catalog-drag", { active: true, value, clientX, clientY });
      },
      onEnd: (end, activated) => {
        stopWatching();
        this.ghost = undefined;
        if (!activated) return;
        emit(this, "catalog-drag", { active: false });
        this.ignoreClick();
        emit(this, "catalog-drop", {
          value,
          clientX: end.clientX,
          clientY: end.clientY,
        });
      },
      onCancel: () => {
        stopWatching();
        this.endDrag();
      },
    });
    this.stopGesture = () => {
      stopWatching();
      stopTracking();
    };
  }

  private endDrag(): void {
    this.ghost = undefined;
    emit(this, "catalog-drag", { active: false });
  }

  /** The click that follows when the pointer is let go does not add an element. */
  private ignoreClick(): void {
    this.suppressClick = true;
    window.setTimeout(() => {
      this.suppressClick = false;
    }, 0);
  }

  /** Escape ends a drag, as it does on the canvas. */
  private watchEscape(): () => void {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || !this.ghost) return;
      event.preventDefault();
      event.stopPropagation();
      this.cancelDrag();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }

  private toggleSection(id: string): void {
    const folded = new Set(this.foldedSections);
    if (folded.has(id)) folded.delete(id);
    else folded.add(id);
    this.foldedSections = folded;
  }

  private isOpen(id: string): boolean {
    return this.searchText !== "" || !this.foldedSections.has(id);
  }

  private sectionName(id: string): string {
    const names: Record<string, string> = strings.library.sections;
    return names[id] ?? id;
  }

  /** A section: a header that folds it, the count of what it holds, and its body. */
  private renderSection(
    id: string,
    name: string,
    count: number,
    body: TemplateResult,
    extra: TemplateResult | typeof nothing = nothing
  ): TemplateResult {
    const open = this.isOpen(id);
    return html`
      <section class="catalog-section" data-section=${id}>
        <header>
          <button
            type="button"
            class="section-toggle"
            aria-expanded=${open ? "true" : "false"}
            aria-label=${
              open
                ? strings.library.collapseSection(name)
                : strings.library.expandSection(name)
            }
            @click=${() => this.toggleSection(id)}
          >
            <span>${name}</span>
          </button>
          <span class="count">${count}</span>
          ${extra}
        </header>
        ${open ? body : nothing}
      </section>
    `;
  }

  private onSearchInput(event: Event): void {
    this.searchText = inputValue(event);
  }

  private addFromClick(value: string): void {
    if (!this.suppressClick) {
      emit(this, "catalog-add", { value });
    }
  }

  private renderEntry(entry: CatalogEntry, kind: EntryKind): TemplateResult {
    const value = `${kind}:${entry.id}`;
    return html`
      <button
        class="catalog-item"
        title=${entry.hint ?? strings.library.entryHint(entry.description)}
        @click=${() => this.addFromClick(value)}
        @pointerdown=${(event: PointerEvent) =>
          this.startDrag(event, value, entry)}
      >
        <ha-icon .icon=${entry.icon}></ha-icon>
        <strong>${entry.name}</strong>
        ${
          entry.user
            ? html`
                <span class="user-badge">${strings.library.userWidget}</span>
              `
            : nothing
        }
        <small>${entry.description}</small>
      </button>
    `;
  }

  private renderEntries(
    entries: CatalogEntry[],
    kind: EntryKind
  ): TemplateResult {
    return html`
      ${entries.map((entry) => this.renderEntry(entry, kind))}
    `;
  }

  private reloadWidgets(): void {
    emit(this, "widgets-reload");
  }

  private renderWidgetErrors(): TemplateResult | typeof nothing {
    if (this.widgetErrors.length === 0) return nothing;
    return html`
      <details class="widget-errors">
        <summary>
          <ha-icon icon="mdi:alert-outline"></ha-icon>
          ${strings.library.widgetErrors(this.widgetErrors.length)}
        </summary>
        <ul>
          ${this.widgetErrors.map(
            (error) => html`
              <li>
                <strong>${error.folder}</strong>
                ${error.message}
              </li>
            `
          )}
        </ul>
      </details>
    `;
  }

  private renderWidgetEntries(widgets: WidgetDefinition[]): TemplateResult {
    if (widgets.length === 0) {
      return html`
        <p class="empty-result">${strings.library.noWidgets}</p>
      `;
    }
    return html`
      ${groupByCategory(widgets).map(
        ([category, members]) => html`
          <h4 class="catalog-category">${category}</h4>
          <div class="catalog-grid">
            ${members.map((widget) =>
              this.renderEntry(
                { ...widget, user: belongsToUser(widget) },
                "widget"
              )
            )}
          </div>
        `
      )}
    `;
  }

  private renderGhost(): TemplateResult | typeof nothing {
    const ghost = this.ghost;
    if (!ghost) {
      return nothing;
    }
    const style = styleMap({
      left: `${ghost.x}px`,
      top: `${ghost.y}px`,
      width: `${ghost.width}px`,
      height: `${ghost.height}px`,
    });
    return html`
      <div
        class="catalog-drag-ghost"
        data-catalog-value=${ghost.value}
        style=${style}
      >
        <ha-icon class="drag-type-icon" .icon=${ghost.icon}></ha-icon>
        <span>${ghost.name}</span>
        <ha-icon class="drag-add-icon" icon="mdi:plus"></ha-icon>
      </div>
    `;
  }

  private insertFile(): void {
    emit(this, "command", { id: INSERT_GROUP });
  }

  private renderInsertFile(): TemplateResult {
    const { label, icon } = commandView(commandById(INSERT_GROUP), {
      canUndo: false,
      canRedo: false,
    });
    return html`
      <button
        class="insert-file"
        title=${strings.library.insertFileHint}
        @click=${this.insertFile}
      >
        <ha-icon .icon=${icon}></ha-icon>
        ${label}
      </button>
    `;
  }

  private renderContainerSection(containers: CatalogEntry[]): TemplateResult {
    return this.renderSection(
      "containers",
      strings.library.containers,
      containers.length,
      html`
        <div class="catalog-grid">
          ${this.renderEntries(containers, "container")}
        </div>
        ${this.renderInsertFile()}
      `
    );
  }

  /**
   * Puts the focus on the first of these templates that is shown, or else on the search, for
   * when the one that had it is gone.
   */
  public async focusTemplate(templates: GroupTemplate[]): Promise<void> {
    await this.updateComplete;
    const shown = [
      ...this.renderRoot.querySelectorAll<HTMLElement>(".template"),
    ];
    const next = templates
      .map(({ id }) => shown.find((one) => one.dataset.templateId === id))
      .find((one) => one !== undefined);
    const place = next?.querySelector<HTMLElement>(".icon-button");
    (place ?? this.searchField)?.focus();
  }

  private openTemplateMenu(event: Event, { id }: GroupTemplate): void {
    const button = event.currentTarget as HTMLElement;
    const { left, bottom } = button.getBoundingClientRect();
    emit(this, "template-menu", {
      templateId: id,
      clientX: left,
      clientY: bottom,
    });
  }

  /** A template that cannot be used. A press on it tells why. */
  private renderBrokenTemplate(template: GroupTemplate): TemplateResult {
    const text = strings.templates;
    return html`
      <button
        class="catalog-item broken"
        title=${text.brokenHint(templateName(template))}
        @click=${() =>
          emit(this, "template-explain", { templateId: template.id })}
      >
        <ha-icon icon="mdi:alert-outline"></ha-icon>
        <strong>${templateName(template)}</strong>
        <small>${text.brokenTile}</small>
      </button>
    `;
  }

  private renderTemplate(template: GroupTemplate): TemplateResult {
    const { id, width = 0, height = 0, error } = template;
    const name = templateName(template);
    const entry: CatalogEntry = {
      id,
      name,
      icon: "mdi:bookmark-outline",
      description: strings.common.sizeInPixels(width, height),
      hint: strings.templates.hint(
        name,
        strings.common.sizeInPixels(width, height)
      ),
    };
    return html`
      <div class="template" data-template-id=${id}>
        ${
          error === undefined
            ? this.renderEntry(entry, "template")
            : this.renderBrokenTemplate(template)
        }
        <button
          class="icon-button"
          title=${strings.templates.actionsFor(name)}
          aria-label=${strings.templates.actionsFor(name)}
          aria-haspopup="menu"
          @click=${(event: Event) => this.openTemplateMenu(event, template)}
        >
          <ha-icon icon="mdi:dots-vertical"></ha-icon>
        </button>
      </div>
    `;
  }

  private renderTemplateBody(templates: GroupTemplate[]): TemplateResult {
    if (templates.length === 0) {
      const text = strings.templates;
      return html`
        <p class="empty-result">
          ${this.templatesUnreadable ? text.unreadable : text.empty}
        </p>
      `;
    }
    return html`
      <div class="template-list">
        ${repeat(
          templates,
          ({ id }) => id,
          (template) => this.renderTemplate(template)
        )}
      </div>
    `;
  }

  private renderTemplateSection(): TemplateResult | typeof nothing {
    const found = findTemplates(this.templates, this.searchText);
    if (this.searchText !== "" && found.length === 0) return nothing;
    return this.renderSection(
      "templates",
      strings.templates.title,
      found.length,
      this.renderTemplateBody(found)
    );
  }

  private renderPrimitiveSection(
    id: string,
    entries: PrimitiveEntry[]
  ): TemplateResult {
    return this.renderSection(
      id,
      this.sectionName(id),
      entries.length,
      html`
        <div class="catalog-grid">
          ${this.renderEntries(entries, "primitive")}
        </div>
      `
    );
  }

  private renderWidgetSection(widgets: WidgetDefinition[]): TemplateResult {
    const reload = html`
      <button
        class="icon-button"
        title=${strings.library.reloadWidgets}
        aria-label=${strings.library.reloadWidgets}
        @click=${this.reloadWidgets}
      >
        <ha-icon icon="mdi:refresh"></ha-icon>
      </button>
    `;
    return this.renderSection(
      "widgets",
      strings.library.widgets,
      widgets.length,
      html`
        ${this.renderWidgetErrors()} ${this.renderWidgetEntries(widgets)}
      `,
      reload
    );
  }

  /** The sections of the library; while searching, those with nothing found are left out. */
  private renderSections(
    containers: CatalogEntry[],
    primitives: PrimitiveEntry[],
    widgets: WidgetDefinition[]
  ): TemplateResult {
    if (this.widgetsOnly) {
      return this.renderWidgetSection(widgets);
    }
    const searching = this.searchText !== "";
    if (
      searching &&
      !containers.length &&
      !primitives.length &&
      !widgets.length &&
      !findTemplates(this.templates, this.searchText).length
    ) {
      return html`
        <p class="empty-result">${strings.library.noMatches}</p>
      `;
    }
    return html`
      ${searching && containers.length === 0 ? nothing : this.renderContainerSection(containers)}
      ${this.renderTemplateSection()}
      ${primitiveSections(primitives).map((section) =>
        this.renderPrimitiveSection(section.id, section.entries)
      )}
      ${searching && widgets.length === 0 ? nothing : this.renderWidgetSection(widgets)}
    `;
  }

  private get heading(): string {
    return this.widgetsOnly
      ? strings.basic.widgetsHeading
      : strings.library.heading;
  }

  private renderTitle(): TemplateResult | typeof nothing {
    if (this.inSheet) return nothing;
    return html`
      <div class="panel-title">
        <div>
          <span class="eyebrow">${strings.library.title}</span>
          <h2>${this.heading}</h2>
        </div>
        <button
          class="icon-button"
          title=${strings.library.collapse}
          aria-label=${strings.library.collapse}
          @click=${() => emit(this, "library-collapse", { collapsed: true })}
        >
          <ha-icon icon="mdi:chevron-left"></ha-icon>
        </button>
      </div>
    `;
  }

  protected render(): TemplateResult {
    if (this.collapsed) {
      return html`
        <aside class="panel panel-rail">
          <button
            class="icon-button"
            title=${strings.library.expand}
            aria-label=${strings.library.expand}
            @click=${() => emit(this, "library-collapse", { collapsed: false })}
          >
            <ha-icon icon="mdi:chevron-right"></ha-icon>
          </button>
          <span class="rail-label">${strings.library.title}</span>
        </aside>
      `;
    }
    const widgets = filterCatalog(this.widgets, this.searchText);
    const containers = filterCatalog([containerEntry()], this.searchText);
    const primitives = filterCatalog(this.primitives, this.searchText).map(
      (definition): PrimitiveEntry => ({ ...definition, id: definition.type })
    );
    return html`
      ${this.renderGhost()}
      <aside class="panel toolbox">
        ${this.renderTitle()}
        <label class="search">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <input
            type="search"
            aria-label=${strings.library.search}
            placeholder=${strings.library.searchPlaceholder}
            .value=${this.searchText}
            @input=${this.onSearchInput}
          />
        </label>
        <div class="catalog-scroll">
          ${this.renderSections(containers, primitives, widgets)}
        </div>
      </aside>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-library": OdsLibrary;
  }
}
