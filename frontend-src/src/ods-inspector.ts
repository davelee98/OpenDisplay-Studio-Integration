import {
  columnLines,
  defaultColumnGrid,
  GRID_KEYS,
  GRID_LIMITS,
  sizeText,
  withGridNumber,
  type GridKey,
} from "./column-grid";
import { fieldEdit, type DesignPolicy } from "./design-policy";
import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import { focusPanelOf, isInside } from "./dom";
import { emit, type OdsEvent } from "./events";
import {
  canFill,
  FULL_SIDES,
  isFull,
  isFullSize,
  type FullSide,
} from "./display-fill";
import { strings } from "./strings";
import {
  hasCornerFields,
  layoutFields,
  primitiveFields,
  type LayoutField,
} from "./item-fields";
import { isYamlOnly, layoutChoiceOf } from "./layout-controls";
import { VISIBLE_KEY } from "./expressions";
import type { FocusSource } from "./focus-source";
import { itemIcon } from "./item-labels";
import { changedFields, defaultValues } from "./section-defaults";
import { itemLocks } from "./locks";
import { backgroundFields, backgroundFormData } from "./container-fields";
import { selectionBox } from "./selection-gesture";
import { sizeContext } from "./size-rules";
import { findItem, locate } from "./tree";
import { clamp } from "./math";
import { trackPointerGesture } from "./pointer-gesture";
import { baseStyles, chromeStyles, settingsStyles } from "./studio-styles";
import type {
  ColumnGrid,
  ComposePreviewResponse,
  Dashboard,
  HaFormSchema,
  HomeAssistant,
  ContainerItem,
  PrimitiveDefinition,
  PrimitiveField,
  RenderWarning,
  PrimitiveItem,
  StudioItem,
  WidgetDefinition,
  WidgetFieldDefinition,
  WidgetItem,
  WidgetOptionSection,
  WidgetPick,
  WidgetSourceDefinition,
} from "./types";
import {
  formSelector,
  shownOptions,
  idsFromPicks,
  pickContext,
  picksFromIds,
  withPickFields,
  widgetFieldAsPrimitive,
} from "./widget-fields";
import { warningText } from "./warning-text";
import "./ods-expression-field";
import "./ods-anchor-picker";
import "./ods-child-rules";
import "./ods-layout-rules";
import "./ods-property-field";
import "./ods-value-field";
import type { OdsLayoutRules } from "./ods-layout-rules";
import type { OdsStructure } from "./ods-structure";
import "./ods-structure";
import { WhenShown } from "./when-shown";

/** The sheet of a narrow Studio shows the tree or the properties; the wide editor has both. */
export type InspectorPart = "all" | "elements" | "properties";

const MIN_WIDTH = 340;
const MAX_WIDTH = 560;
/** The dashboard's background, edited like any other color of a primitive. */
const backgroundField = (): PrimitiveField => ({
  key: "background",
  label: strings.fields.background,
  shape: "color",
  section: "appearance",
});

/** What elements snap to: pixels, unless the dashboard has a column grid. */
const snapToField = (): PrimitiveField => ({
  key: "snapTo",
  label: strings.columnGrid.snapTo,
  shape: "enum",
  section: "appearance",
  options: ["pixels", "columns"],
  optionLabels: {
    pixels: strings.columnGrid.toPixels,
    columns: strings.columnGrid.toColumns,
  },
});

/** Beside the size of its frame, the size of a picture needs a name of its own. */
const namedInFrame = (field: LayoutField): LayoutField => {
  const { pictureWidth, pictureHeight } = strings.fields;
  if (field.key === "xsize") return { ...field, label: pictureWidth };
  if (field.key === "ysize") return { ...field, label: pictureHeight };
  return field;
};

/** The axis of the fields that a full side of a container decides. */
const AXIS_OF: Partial<Record<string, "x" | "y">> = {
  x: "x",
  width: "x",
  y: "y",
  height: "y",
};

const DISPLAY_KEYS = ["padding", "snapSize"] as const;
type DisplayKey = (typeof DISPLAY_KEYS)[number];

const isDisplayKey = (key: string): key is DisplayKey =>
  DISPLAY_KEYS.some((known) => known === key);

const formFieldLabel = (entry: HaFormSchema): string => entry.label;

/** The right panel: the layer list and the properties of the selected item, or of the dashboard. */
@customElement("ods-inspector")
export class OdsInspector extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    settingsStyles,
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
      .inspector {
        min-width: 0;
        border-left: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        overflow-anchor: none;
      }
      .panel-rail {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        gap: 12px;
        padding: 10px 6px;
      }
      .right-rail {
        border-left: 1px solid var(--studio-border);
      }
      .rail-label {
        writing-mode: vertical-rl;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .rail-warning {
        color: var(--warning-color, #ffa600);
      }
      .panel-resizer {
        position: absolute;
        left: -4px;
        top: 0;
        bottom: 0;
        width: 8px;
        cursor: ew-resize;
        z-index: 6;
      }
      .panel-resizer:hover {
        background: color-mix(in srgb, var(--studio-accent) 30%, transparent);
      }
      .battery-note {
        margin: 0;
        padding: 10px 14px;
      }
      .properties {
        min-height: 0;
        flex: 1 1 auto;
        overflow: auto;
        overflow-anchor: none;
        overscroll-behavior: contain;
      }
      .inspector-title {
        min-height: 46px;
        display: grid;
        grid-template-columns: 30px minmax(0, 1fr) auto;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        border-bottom: 1px solid var(--studio-border);
      }
      .inspector-title > ha-icon {
        color: var(--studio-accent);
      }
      .inspector-title h2 {
        margin: 0;
        font-size: 15px;
      }
      .inspector-title p {
        margin: 3px 0 0;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .inspector-section {
        border-bottom: 1px solid var(--studio-border);
      }
      .inspector-section > summary {
        display: flex;
        align-items: center;
        height: 38px;
        padding: 0 14px;
        cursor: pointer;
        gap: 7px;
        list-style: none;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.045em;
        text-transform: uppercase;
      }
      .inspector-section > summary::-webkit-details-marker {
        display: none;
      }
      /* The arrow that says a section opens and closes: right when closed, down when open. */
      .inspector-section > summary::before {
        content: "";
        flex: none;
        border: 4px solid transparent;
        border-left: 5px solid currentColor;
        border-right: 0;
        transition: transform 0.12s;
      }
      .inspector-section[open] > summary::before {
        transform: rotate(90deg);
      }
      .section-body {
        padding: 0 14px 12px;
      }
      .example-hint {
        margin: 0;
        padding: 10px 14px;
        border-bottom: 1px solid var(--studio-border);
        color: var(--studio-muted);
        font-size: 11px;
        line-height: 1.45;
      }
      .changed-dot {
        flex: none;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--studio-accent);
      }
      .reset-link {
        margin-inline-start: auto;
        padding: 2px 4px;
        border: 0;
        background: transparent;
        color: var(--studio-accent);
        font-size: 10px;
        font-weight: 500;
        letter-spacing: 0;
        text-transform: none;
        cursor: pointer;
      }
      .reset-link:hover {
        text-decoration: underline;
      }
      .field-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      /* A line each, as the sizes above: some names leave no room for a number in half of one. */
      ods-child-rules + .field-grid {
        grid-template-columns: minmax(0, 1fr);
        margin-top: 10px;
      }
      .disclosure > ods-anchor-picker {
        margin-top: 6px;
      }
      .stack-field {
        display: grid;
        gap: 5px;
        min-width: 0;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .stack-field select {
        width: 100%;
        min-width: 0;
        height: 36px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-text);
      }
      .section-body > ods-property-field,
      .section-body > ods-expression-field,
      .section-body > .text-button {
        margin-top: 10px;
      }
      .field-grid + .field-grid,
      .section-body > .field-grid + ods-value-field,
      .section-body > ods-value-field + .field-grid,
      .field-grid + .stack-field,
      .stack-field + .field-grid {
        margin-top: 10px;
      }
      .metrics {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 5px 12px;
        font: 10px var(--code-font-family, monospace);
      }
      .metrics strong {
        text-align: right;
      }
      .locked-notice {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin: 8px 12px;
        padding: 7px 9px;
        border: 1px solid
          color-mix(
            in srgb,
            var(--warning-color, #ffa600) 45%,
            var(--studio-border)
          );
        border-radius: 7px;
        background: color-mix(
          in srgb,
          var(--warning-color, #ffa600) 10%,
          var(--studio-surface)
        );
        font-size: 11px;
      }
      .locked-notice span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .locked-notice ha-icon {
        width: 15px;
        height: 15px;
        --mdc-icon-size: 15px;
      }
      .locked-notice button {
        min-height: 26px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        color: var(--primary-text-color);
        background: var(--studio-surface);
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      :host([shows="elements"]) .properties,
      :host([shows="properties"]) ods-structure {
        display: none;
      }
      :host(:not([shows="all"])) .inspector {
        border-left: 0;
      }
    `,
  ];

  @property({ attribute: false }) public policy!: DesignPolicy;
  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public dashboard!: Dashboard;
  @property({ attribute: false }) public widgets: WidgetDefinition[] = [];
  /** What describes the settings of the selected widget; there may be nothing that does. */
  @property({ attribute: false })
  public widgetDefinition?: WidgetDefinition;
  @property({ attribute: false }) public primitives: PrimitiveDefinition[] = [];
  @property({ attribute: false }) public preview?: ComposePreviewResponse;
  /** The name of the display that the picture was drawn for, if it is known. */
  @property() public displayName = "";
  @property() public selectedItemId = "";
  @property({ attribute: false }) public selectedItemIds: string[] = [];
  @property() public enteredGroupId = "";
  @property({ attribute: false }) public focusSource!: FocusSource;
  @property() public renameRequestId = "";
  @property({ type: Boolean }) public collapsed = false;
  @property({ type: Number }) public width = 350;
  /** What is not shown stays as it is, so that it comes back with its search and its rows. */
  @property({ reflect: true }) public shows: InspectorPart = "all";

  /** A box or line shows its four stored corners instead of left, top and size. */
  @state() private showCorners = false;

  @query(".properties") private propertiesPanel?: HTMLElement;
  @query("ods-layout-rules") private layoutRules?: OdsLayoutRules;
  @query("ods-structure") private structure?: OdsStructure;
  private stopGesture?: () => void;

  /** The properties of another element begin at the top, also if they were hidden meanwhile. */
  private readonly startAtTop = new WhenShown(
    this,
    () => this.propertiesPanel,
    () => {
      if (this.propertiesPanel) this.propertiesPanel.scrollTop = 0;
    }
  );

  /** Ends a drag in the layers without moving anything. */
  public cancelDrag(): void {
    this.structure?.cancelDrag();
  }

  /** Whether an element is in the tree, and not in the properties. */
  public isInTree(element: Element): boolean {
    return this.structure ? isInside(this.structure, element) : false;
  }

  /** Puts the focus on the tree or the properties; on the rail if the panel is folded. */
  public focusPart(part: "elements" | "properties"): void {
    const panel = part === "elements" ? this.structure : this.propertiesPanel;
    focusPanelOf(panel ?? this);
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("selectedItemId")) this.showCorners = false;
  }
  protected updated(changed: PropertyValues<this>): void {
    if (changed.has("selectedItemId")) this.startAtTop.ask();
  }
  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stopGesture?.();
  }

  private startResize(event: PointerEvent): void {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = this.width;
    this.stopGesture = trackPointerGesture({
      origin: event,
      onMove: (move) => {
        const width = startWidth + startX - move.clientX;
        emit(this, "inspector-resize", {
          width: clamp(width, MIN_WIDTH, MAX_WIDTH),
        });
      },
    });
  }

  private expand(): void {
    emit(this, "inspector-collapse", { collapsed: false });
  }

  // --- reading what the user typed -------------------------------------------

  private numberFrom(
    event: OdsEvent<"field-change">,
    decimal = false
  ): number | undefined {
    const typed = Number(event.detail.value);
    const value = decimal ? typed : Math.round(typed);
    return Number.isFinite(value) ? value : undefined;
  }

  private onItemFieldChange(
    event: OdsEvent<"field-change">,
    field: LayoutField
  ): void {
    event.stopPropagation();
    const value = this.numberFrom(event, field.decimal);
    if (value === undefined) return;
    if (field.stored && field.key.includes("_")) {
      emit(this, "primitive-change", { value: { [field.key]: value } });
    } else {
      emit(this, "item-number-change", { key: field.key, value });
    }
  }

  private onDisplayFieldChange(event: OdsEvent<"field-change">): void {
    event.stopPropagation();
    const { key } = event.detail;
    const value = this.numberFrom(event);
    if (value !== undefined && isDisplayKey(key)) {
      emit(this, "display-number-change", { key, value });
    }
  }

  private onPicksChange(
    event: OdsEvent<"widget-options-change">,
    source: WidgetSourceDefinition,
    item: WidgetItem
  ): void {
    const previous = item.widget.sources[source.key] ?? [];
    const chosen = event.detail.value[source.key];
    emit(this, "widget-picks-change", {
      sourceKey: source.key,
      picks: picksFromIds(source, previous, chosen),
    });
  }

  private reloadWidgets(): void {
    emit(this, "widgets-reload");
  }

  private unlock(item: StudioItem): void {
    emit(this, "command", { id: "toggle-locked", itemId: item.id });
  }

  // --- shared pieces ---------------------------------------------------------

  private renderHeader(
    title: string,
    subtitle: string,
    icon: string
  ): TemplateResult {
    return html`
      <div class="inspector-title">
        <ha-icon .icon=${icon}></ha-icon>
        <div>
          <h2>${title}</h2>
          <p>${subtitle}</p>
        </div>
      </div>
    `;
  }

  /** Whether a warning is about a selected item; those are shown above its settings. */
  private isSelected(warning: RenderWarning): boolean {
    return "itemId" in warning && this.selectedItemIds.includes(warning.itemId);
  }

  private renderWarnings(warnings: RenderWarning[]): TemplateResult[] {
    return warnings.map(
      (warning) => html`
        <ha-alert class="warning" alert-type="warning">
          ${warningText(warning)}
        </ha-alert>
      `
    );
  }

  private renderSelectionWarnings(): TemplateResult[] {
    const warnings = this.preview?.warnings ?? [];
    return this.renderWarnings(warnings.filter((w) => this.isSelected(w)));
  }

  /** The mark is in the picture and nowhere in the dashboard, so nothing can select it. */
  private renderBatteryNote({
    batteryMark,
  }: ComposePreviewResponse): TemplateResult | typeof nothing {
    if (!batteryMark) return nothing;
    return html`
      <p class="field-help battery-note">
        ${strings.inspector.batteryMark(this.displayName)}
      </p>
    `;
  }

  private renderMetrics(): TemplateResult | typeof nothing {
    const preview = this.preview;
    if (!preview) {
      return nothing;
    }
    const { timings } = preview;
    const labels = strings.inspector.metrics;
    const rows: Array<[string, number]> = [
      [labels.queue, timings.queue],
      [labels.data, timings.data],
      [labels.compile, timings.compile],
      [labels.render, timings.render],
      [labels.encode, timings.encode],
      [labels.total, timings.pipeline],
    ];
    return html`
      ${this.renderWarnings(preview.warnings.filter((w) => !this.isSelected(w)))}
      ${this.renderBatteryNote(preview)}
      <details class="inspector-section telemetry">
        <summary>${strings.inspector.diagnostics}</summary>
        <div class="section-body metrics">
          ${rows.map(
            ([label, value]) => html`
              <span>${label}</span>
              <strong>${strings.common.milliseconds(value)}</strong>
            `
          )}
        </div>
      </details>
    `;
  }

  // --- the dashboard's own settings ------------------------------------------

  private renderDisplayField(
    label: string,
    key: DisplayKey,
    min: number,
    max: number
  ): TemplateResult {
    return html`
      <ods-property-field
        .label=${label}
        .fieldKey=${key}
        .value=${this.dashboard.display[key]}
        .min=${min}
        .max=${max}
        @field-change=${this.onDisplayFieldChange}
      ></ods-property-field>
    `;
  }

  private onDashboardBackgroundChange(
    event: OdsEvent<"primitive-field-change">
  ): void {
    event.stopPropagation();
    const color = event.detail.value;
    if (typeof color === "string") {
      emit(this, "display-background-change", { color });
    }
  }

  private renderDashboardBackground(): TemplateResult {
    return html`
      <ods-value-field
        .field=${backgroundField()}
        .value=${this.dashboard.display.background}
        .palette=${this.dashboard.display.palette}
        .display=${this.dashboard.display}
        @primitive-field-change=${this.onDashboardBackgroundChange}
      ></ods-value-field>
    `;
  }

  private onSnapToChange(event: OdsEvent<"primitive-field-change">): void {
    event.stopPropagation();
    const { display } = this.dashboard;
    const hasColumns = event.detail.value === "columns";
    if (hasColumns === (display.columnGrid !== undefined)) return;
    const grid = hasColumns ? defaultColumnGrid(display) : undefined;
    emit(this, "column-grid-change", { grid });
  }

  private onGridNumberChange(
    event: OdsEvent<"field-change">,
    grid: ColumnGrid,
    key: GridKey
  ): void {
    event.stopPropagation();
    const value = this.numberFrom(event);
    if (value === undefined) return;
    emit(this, "column-grid-change", {
      grid: withGridNumber(grid, key, value),
    });
  }

  private renderGridNumber(grid: ColumnGrid, key: GridKey): TemplateResult {
    const [min, max] = GRID_LIMITS[key];
    return html`
      <ods-property-field
        .label=${strings.columnGrid[key]}
        .fieldKey=${key}
        .value=${grid[key]}
        .min=${min}
        .max=${max}
        @field-change=${(event: OdsEvent<"field-change">) =>
          this.onGridNumberChange(event, grid, key)}
      ></ods-property-field>
    `;
  }

  /** The columns to snap to, with how large a field of the grid is. */
  private renderColumnGrid(grid: ColumnGrid): TemplateResult {
    const text = strings.columnGrid;
    const lines = columnLines(this.dashboard.display);
    return html`
      <div class="field-grid">
        ${GRID_KEYS.map((key) => this.renderGridNumber(grid, key))}
      </div>
      ${
        lines
          ? html`
              <p class="field-help grid-size">
                ${text.size(sizeText(lines.x), sizeText(lines.y))}
              </p>
            `
          : html`
              <ha-alert alert-type="warning">${text.noRoom}</ha-alert>
            `
      }
      <p class="field-help">${text.help}</p>
    `;
  }

  private renderSnapSize(): TemplateResult {
    return html`
      <div class="field-grid">
        ${this.renderDisplayField(strings.fields.snapSize, "snapSize", 1, 256)}
      </div>
      <p class="field-help">${strings.inspector.workingAreaHelp}</p>
    `;
  }

  /** Padding and snapping, for a dashboard whose elements are placed by hand. */
  private renderWorkingArea(): TemplateResult {
    const { columnGrid } = this.dashboard.display;
    return html`
      <div class="field-grid">
        ${this.renderDisplayField(strings.fields.padding, "padding", 0, 1024)}
      </div>
      <ods-value-field
        .field=${snapToField()}
        .value=${columnGrid ? "columns" : "pixels"}
        @primitive-field-change=${this.onSnapToChange}
      ></ods-value-field>
      ${columnGrid ? this.renderColumnGrid(columnGrid) : this.renderSnapSize()}
    `;
  }

  private renderDashboardInspector(): TemplateResult {
    return html`
      ${this.renderHeader(
        strings.inspector.dashboard,
        strings.inspector.dashboardHint,
        "mdi:monitor"
      )}
      <details class="inspector-section" open>
        <summary>${strings.inspector.appearance}</summary>
        <div class="section-body">
          ${this.renderDashboardBackground()}
          ${this.isBasic ? nothing : this.renderWorkingArea()}
        </div>
      </details>
      ${this.renderMetrics()}
    `;
  }

  // --- the selected item's settings ------------------------------------------

  private renderLayoutField(
    field: LayoutField,
    item: StudioItem
  ): TemplateResult {
    const editable = this.policy.allows(fieldEdit(field.key), [item.id]);
    const axis = AXIS_OF[field.key];
    const control = html`
      <ods-property-field
        .label=${field.label}
        .fieldKey=${field.key}
        .unit=${field.unit}
        .value=${field.value}
        .min=${field.min}
        .max=${field.max}
        .decimal=${field.decimal}
        .disabled=${item.locked || !editable}
        .fixed=${axis !== undefined && isFull(item, axis)}
        @field-change=${(event: OdsEvent<"field-change">) =>
          this.onItemFieldChange(event, field)}
      ></ods-property-field>
    `;
    return field.stored
      ? this.renderExpressible(item, field.key, field.label, control)
      : control;
  }

  /** A field's control with the `{}` toggle that swaps it for an expression. */
  private renderExpressible(
    item: StudioItem,
    key: string,
    label: string,
    control: TemplateResult
  ): TemplateResult {
    return html`
      <ods-expression-field
        .label=${label}
        .fieldKey=${key}
        .expression=${item.expressions?.[key]}
        .disabled=${item.locked}
      >
        ${control}
      </ods-expression-field>
    `;
  }

  private renderVisibility(item: StudioItem): TemplateResult {
    return this.renderExpressible(
      item,
      VISIBLE_KEY,
      strings.expression.visibleLabel,
      html`
        <span class="field-help">${strings.expression.alwaysVisible}</span>
      `
    );
  }

  private renderCornerToggle(
    item: StudioItem
  ): TemplateResult | typeof nothing {
    if (!hasCornerFields(item, this.primitives)) return nothing;
    return html`
      <button
        type="button"
        class="text-button"
        @click=${() => (this.showCorners = !this.showCorners)}
      >
        ${
          this.showCorners
            ? strings.expression.derivedFields
            : strings.expression.cornerFields
        }
      </button>
    `;
  }

  private renderLockedNotice(
    item: StudioItem
  ): TemplateResult | typeof nothing {
    if (!item.locked) {
      return nothing;
    }
    return html`
      <div class="locked-notice">
        <span>
          <ha-icon icon="mdi:lock"></ha-icon>
          ${strings.inspector.locked}
        </span>
        <button
          type="button"
          aria-label=${strings.inspector.unlockElement}
          @click=${() => this.unlock(item)}
        >
          ${strings.inspector.unlock}
        </button>
      </div>
    `;
  }

  private onFullSideChoice(
    event: OdsEvent<"primitive-field-change">,
    side: FullSide
  ): void {
    event.stopPropagation();
    emit(this, "full-side-change", {
      side,
      isFull: event.detail.value === true,
    });
  }

  private renderFullSide(
    item: ContainerItem,
    side: FullSide,
    label: string
  ): TemplateResult {
    const field: PrimitiveField = {
      key: side,
      label,
      shape: "boolean",
      section: "layout",
    };
    return html`
      <div class="value-field wide">
        <ods-value-field
          .field=${field}
          .value=${item[side] === true}
          .disabled=${item.locked}
          @primitive-field-change=${(
            event: OdsEvent<"primitive-field-change">
          ) => this.onFullSideChoice(event, side)}
        ></ods-value-field>
      </div>
    `;
  }

  /** Lets a container directly on the display be as wide or as high as that. */
  private renderFullSides(
    item: StudioItem,
    parent: ContainerItem | undefined
  ): TemplateResult | typeof nothing {
    if (!canFill(item, parent)) return nothing;
    const text = strings.inspector;
    return html`
      <div class="value-fields">
        ${this.renderFullSide(item, FULL_SIDES.x, text.fullWidth)}
        ${this.renderFullSide(item, FULL_SIDES.y, text.fullHeight)}
      </div>
      <p class="field-help">${text.fullSideHelp}</p>
    `;
  }

  private onAlignChoice(event: OdsEvent<"anchor-change">): void {
    event.stopPropagation();
    emit(this, "align-in-parent", { place: event.detail.anchor });
  }

  /** The 3 x 3 grid that puts the element at a place of its parent, closed until asked for. */
  private renderAlignInParent(item: StudioItem): TemplateResult {
    const locks = itemLocks(item, this.primitives);
    const blocked =
      item.locked || locks.position.length > 0 || isFullSize(item);
    return html`
      <details class="disclosure">
        <summary>${strings.inspector.alignInParent}</summary>
        <ods-anchor-picker
          .disabled=${blocked}
          @anchor-change=${this.onAlignChoice}
        ></ods-anchor-picker>
      </details>
    `;
  }

  /** Why an element, or a selection, cannot be moved: an automatic layout decides. */
  private renderLayoutNotice(text: string, ids: string[]): TemplateResult {
    return html`
      <div class="locked-notice">${text}</div>
      ${this.renderUnplacedNotice(ids)}
    `;
  }

  private renderUnplacedNotice(ids: string[]): TemplateResult | typeof nothing {
    if (!ids.some(this.policy.withoutFrame)) return nothing;
    return html`
      <div class="locked-notice">${strings.inspector.unplaced}</div>
    `;
  }

  /** How a container arranges its elements, if it does. A group scales them instead. */
  private renderLayoutRules(item: StudioItem): TemplateResult | typeof nothing {
    if (item.kind !== "container" || !this.policy.allows("rules", [item.id])) {
      return nothing;
    }
    return html`
      <ods-layout-rules
        .item=${item}
        .primitives=${this.primitives}
      ></ods-layout-rules>
    `;
  }

  /** A rule that is taken out leaves no field, so the layout of the container is next. */
  private onChildRuleChange(event: OdsEvent<"layout-rule-change">): void {
    if (isYamlOnly(event.detail.key)) this.layoutRules?.focusLayout();
  }

  /** The size an element asks of its automatic container, and its other layout fields. */
  private renderArranged(
    item: StudioItem,
    parent: ContainerItem
  ): TemplateResult {
    const isEditable = ({ key }: { key: string }): boolean =>
      this.policy.allows(fieldEdit(key), [item.id]);
    const { grid, extra } = layoutFields(item, this.dashboard, this.primitives);
    const numbers = [...grid, ...extra].filter(isEditable).map(namedInFrame);
    const context = sizeContext(
      item,
      parent,
      layoutChoiceOf(parent.layoutRules ?? {}),
      this.dashboard.display,
      this.preview?.itemBounds
    );
    // A hidden element has no frame before the next picture is there.
    if (this.policy.withoutFrame(item.id)) context.frame = undefined;
    return html`
      ${this.renderUnplacedNotice([item.id])}
      <ods-child-rules
        .item=${item}
        .context=${context}
        @layout-rule-change=${this.onChildRuleChange}
      ></ods-child-rules>
      ${
        numbers.length > 0
          ? html`
              <div class="field-grid">
                ${numbers.map((field) => this.renderLayoutField(field, item))}
              </div>
            `
          : nothing
      }
      ${item.kind === "primitive" ? this.renderValueFields(item, "layout", isEditable) : nothing}
    `;
  }

  /** The place and size an element has itself, unless an automatic layout gives it both. */
  private renderPlacement(item: StudioItem): TemplateResult {
    const parent = locate(this.dashboard.items, item.id)?.parent;
    if (parent && this.policy.allows("request", [item.id])) {
      return this.renderArranged(item, parent);
    }
    if (!this.policy.allows("place", [item.id])) {
      return this.renderLayoutNotice(strings.inspector.automaticLayout, [
        item.id,
      ]);
    }
    const { grid, extra } = layoutFields(
      item,
      this.dashboard,
      this.primitives,
      this.showCorners
    );
    return html`
      ${this.renderUnplacedNotice([item.id])}
      <div class="field-grid">
        ${grid.map((field) => this.renderLayoutField(field, item))}
      </div>
      ${
        this.policy.allows("size", [item.id])
          ? nothing
          : html`
              <p class="field-help">${strings.inspector.automaticInGroup}</p>
            `
      }
      ${this.renderFullSides(item, parent)}
      ${extra.map((field) => this.renderLayoutField(field, item))}
      ${item.kind === "primitive" ? this.renderValueFields(item, "layout") : nothing}
      ${this.renderCornerToggle(item)}
      ${
        this.policy.allows("align", [item.id])
          ? this.renderAlignInParent(item)
          : nothing
      }
    `;
  }

  private renderLayoutSection(item: StudioItem): TemplateResult {
    return html`
      <details class="inspector-section" open>
        <summary>${strings.inspector.layout}</summary>
        <div class="section-body">
          ${this.renderPlacement(item)} ${this.renderLayoutRules(item)}
          ${this.renderVisibility(item)}
        </div>
      </details>
    `;
  }

  private formSchema(
    field: WidgetFieldDefinition,
    required = false
  ): HaFormSchema {
    return {
      name: field.key,
      label: field.label,
      required,
      selector: formSelector(field.selector, this.dashboard.display.palette),
    };
  }

  /** One widget field: our own control where there is one, else Home Assistant's form. */
  private renderWidgetField(
    field: WidgetFieldDefinition,
    value: unknown,
    change: (key: string, value: unknown) => void,
    pick?: WidgetPick
  ): TemplateResult {
    const spec = widgetFieldAsPrimitive(field);
    if (!spec) return this.renderFormField(field, value, change, pick);
    const wide = spec.shape === "number" ? "value-field" : "value-field wide";
    return html`
      <div class=${wide}>
        <ods-value-field
          .hass=${this.hass}
          .field=${spec}
          .value=${value}
          .palette=${this.dashboard.display.palette}
          .display=${this.dashboard.display}
          @primitive-field-change=${(
            event: OdsEvent<"primitive-field-change">
          ) => this.onWidgetFieldChange(event, change)}
        ></ods-value-field>
      </div>
    `;
  }

  private onWidgetFieldChange(
    event: OdsEvent<"primitive-field-change">,
    change: (key: string, value: unknown) => void
  ): void {
    event.stopPropagation();
    change(event.detail.key, event.detail.value);
  }

  /**
   * A field that needs one of Home Assistant's pickers keeps its own form. The lists of
   * attributes and states are told of which entity they are.
   */
  private renderFormField(
    field: WidgetFieldDefinition,
    value: unknown,
    change: (key: string, value: unknown) => void,
    pick?: WidgetPick
  ): TemplateResult {
    const context = pickContext(field, pick);
    const schema = { ...this.formSchema(field), context };
    const known = context ? pick : undefined;
    // A list that is given another entity drops a value that this one lacks. With a new
    // list for each entity, selecting another widget changes nothing.
    return html`
      <div class="value-field wide">
        ${keyed(
          known?.id,
          html`
            <ha-form
              .hass=${this.hass}
              .data=${{ ...known, [field.key]: value }}
              .schema=${[schema]}
              .computeLabel=${formFieldLabel}
              @value-changed=${(event: OdsEvent<"widget-options-change">) =>
                // An emptied list has no value, which would change nothing.
                change(field.key, event.detail.value[field.key] ?? "")}
            ></ha-form>
          `
        )}
      </div>
    `;
  }

  private setWidgetOption(key: string, value: unknown): void {
    emit(this, "widget-options-change", { value: { [key]: value } });
  }

  private setPickField(
    item: WidgetItem,
    source: WidgetSourceDefinition,
    pickId: string,
    key: string,
    value: unknown
  ): void {
    const picks = item.widget.sources[source.key] ?? [];
    emit(this, "widget-picks-change", {
      sourceKey: source.key,
      picks: withPickFields(picks, pickId, { [key]: value }, source),
    });
  }

  private renderPickFields(
    item: WidgetItem,
    source: WidgetSourceDefinition,
    pick: WidgetPick,
    index: number
  ): TemplateResult {
    // The first pick shows that the source has more entities to choose than the picker.
    const open =
      index === 0 && source.perSource.some((field) => field.data !== undefined);
    const label =
      typeof pick.label === "string" && pick.label ? pick.label : pick.id;
    return html`
      <details class="pick-fields" data-pick=${pick.id} ?open=${open}>
        <summary>${label}</summary>
        <div class="value-fields">
          ${source.perSource.map((field) =>
            this.renderWidgetField(
              field,
              pick[field.key],
              (key, value) =>
                this.setPickField(item, source, pick.id, key, value),
              pick
            )
          )}
        </div>
      </details>
    `;
  }

  private renderSource(
    item: WidgetItem,
    source: WidgetSourceDefinition
  ): TemplateResult {
    const picks = item.widget.sources[source.key] ?? [];
    return html`
      <div class="widget-source" data-source=${source.key}>
        <ha-form
          .hass=${this.hass}
          .data=${{ [source.key]: idsFromPicks(source, picks) }}
          .schema=${[this.formSchema(source, source.required)]}
          .computeLabel=${formFieldLabel}
          @value-changed=${(event: OdsEvent<"widget-options-change">) =>
            this.onPicksChange(event, source, item)}
        ></ha-form>
        ${
          source.perSource.length > 0
            ? picks.map((pick, index) =>
                this.renderPickFields(item, source, pick, index)
              )
            : nothing
        }
      </div>
    `;
  }

  private renderSources(
    item: WidgetItem,
    definition: WidgetDefinition
  ): TemplateResult | typeof nothing {
    if (definition.sources.length === 0) return nothing;
    return html`
      ${
        this.preview?.exampleItems.includes(item.id)
          ? html`
              <p class="example-hint">${strings.inspector.exampleHint}</p>
            `
          : nothing
      }
      <details class="inspector-section" open>
        <summary>${strings.inspector.dataSources}</summary>
        <div class="section-body">
          ${definition.sources.map((source) => this.renderSource(item, source))}
        </div>
      </details>
    `;
  }

  /**
   * The header of a section that can be reset: a dot while something differs from the
   * defaults, and the `reset` link that puts it all back in one undo step.
   */
  private renderResettableSummary(
    label: string,
    changed: boolean,
    reset: () => void
  ): TemplateResult {
    const onReset = (event: Event): void => {
      // The link sits in the summary: it must not also open or close the section.
      event.preventDefault();
      event.stopPropagation();
      reset();
    };
    return html`
      <summary>
        ${label}
        ${
          changed
            ? html`
                <span
                  class="changed-dot"
                  title=${strings.inspector.changed}
                ></span>
                <button
                  type="button"
                  class="reset-link"
                  title=${strings.inspector.resetTitle(label)}
                  @click=${onReset}
                >
                  ${strings.inspector.reset}
                </button>
              `
            : nothing
        }
      </summary>
    `;
  }

  /**
   * The options that show now. The dot speaks only of them, but a reset puts back the hidden
   * ones as well, because they belong to the section. A hidden option leaves its place empty:
   * the others must stay the same elements, with their focus and what is typed in them.
   */
  private renderOptionSection(
    { widget: { options } }: WidgetItem,
    section: WidgetOptionSection,
    {
      shown,
      open,
      pick,
    }: { shown: Set<string>; open: boolean; pick?: WidgetPick }
  ): TemplateResult | typeof nothing {
    const isShown = ({ key }: WidgetFieldDefinition): boolean => shown.has(key);
    if (!section.fields.some(isShown)) return nothing;
    const changed = changedFields(
      section.fields.filter((field) => field.default !== undefined),
      options
    );
    const reset = (): void =>
      emit(this, "widget-options-change", { value: defaultValues(changed) });
    return html`
      <details class="inspector-section" ?open=${open}>
        ${this.renderResettableSummary(section.section, changed.some(isShown), reset)}
        <div class="section-body">
          <div class="value-fields">
            ${section.fields.map((field) =>
              isShown(field)
                ? this.renderWidgetField(
                    field,
                    options[field.key],
                    (key, value) => this.setWidgetOption(key, value),
                    pick
                  )
                : nothing
            )}
          </div>
        </div>
      </details>
    `;
  }

  /** Nothing tells what the settings of the widget mean, so none can be edited. */
  private renderUnknownSettings({ widget }: WidgetItem): TemplateResult {
    const isInstalled = this.widgets.some(({ id }) => id === widget.type);
    const reason = isInstalled
      ? strings.inspector.widgetNotConverted(widget.type)
      : strings.inspector.widgetMissing(widget.type);
    return html`
      <details class="inspector-section" open>
        <summary>${strings.inspector.widgetSettings}</summary>
        <div class="section-body">
          <ha-alert alert-type="warning">${reason}</ha-alert>
          <button
            type="button"
            class="text-button"
            @click=${this.reloadWidgets}
          >
            ${strings.library.reloadWidgets}
          </button>
        </div>
      </details>
    `;
  }

  private renderWidgetSettings(item: WidgetItem): TemplateResult {
    const { widgetDefinition: definition } = this;
    if (!definition) return this.renderUnknownSettings(item);
    const { options } = definition;
    const { timeFormat } = this.dashboard;
    const shown = shownOptions(options, item.widget.options, timeFormat);
    // An option that lists states means those of what the widget is about.
    const pick = item.widget.sources[definition.sources[0]?.key ?? ""]?.[0];
    return html`
      ${this.renderSources(item, definition)}
      ${options.map((section, index) =>
        this.renderOptionSection(item, section, {
          shown,
          open: index === 0,
          pick,
        })
      )}
    `;
  }

  /** Half a row for a short value, a whole row for anything longer. */
  private fieldSpan(field: PrimitiveField): string {
    return field.shape === "number" ? "" : "wide";
  }

  private renderValueField(
    item: PrimitiveItem,
    field: PrimitiveField
  ): TemplateResult {
    const values: Record<string, unknown> = { ...item.primitive };
    const control = html`
      <ods-value-field
        .hass=${this.hass}
        .field=${field}
        .value=${values[field.key]}
        .palette=${this.dashboard.display.palette}
        .display=${this.dashboard.display}
        .disabled=${item.locked}
      ></ods-value-field>
    `;
    return html`
      <div class=${`value-field ${this.fieldSpan(field)}`}>
        ${this.renderExpressible(item, field.key, field.label, control)}
      </div>
    `;
  }

  private renderValueFields(
    item: PrimitiveItem,
    section: PrimitiveField["section"],
    isShown: (field: PrimitiveField) => boolean = (field) => !field.advanced
  ): TemplateResult {
    const fields = primitiveFields(item, this.primitives, section).filter(
      isShown
    );
    return html`
      <div class="value-fields">
        ${fields.map((field) => this.renderValueField(item, field))}
      </div>
    `;
  }

  /** The rarely needed fields, closed until asked for or until one has been changed. */
  private renderAdvancedFields(
    item: PrimitiveItem
  ): TemplateResult | typeof nothing {
    const advanced = primitiveFields(
      item,
      this.primitives,
      "appearance"
    ).filter((field) => field.advanced);
    if (advanced.length === 0) return nothing;
    const changed = changedFields(
      advanced,
      { ...item.primitive },
      item.expressions,
      item.bindings
    );
    return html`
      <details class="disclosure" ?open=${changed.length > 0}>
        <summary>${strings.inspector.advanced}</summary>
        ${this.renderValueFields(item, "appearance", ({ advanced }) => Boolean(advanced))}
      </details>
    `;
  }

  private renderAppearance(item: PrimitiveItem): TemplateResult {
    const resettable = primitiveFields(
      item,
      this.primitives,
      "appearance"
    ).filter((field) => !field.required || field.default !== undefined);
    const changed = changedFields(
      resettable,
      { ...item.primitive },
      item.expressions,
      item.bindings
    );
    const reset = (): void =>
      emit(this, "primitive-fields-reset", { values: defaultValues(changed) });
    return html`
      <details class="inspector-section" open>
        ${this.renderResettableSummary(
          strings.inspector.appearance,
          changed.length > 0,
          reset
        )}
        <div class="section-body">
          ${this.renderValueFields(item, "appearance")}
          ${this.renderAdvancedFields(item)}
        </div>
      </details>
    `;
  }

  private onBackgroundFieldChange(
    item: ContainerItem,
    event: OdsEvent<"primitive-field-change">
  ): void {
    event.stopPropagation();
    const { key, value } = event.detail;
    emit(this, "container-background-change", {
      value: { ...backgroundFormData(item), [key]: value },
    });
  }

  private renderBackgroundField(
    item: ContainerItem,
    field: PrimitiveField
  ): TemplateResult {
    const values = backgroundFormData(item);
    return html`
      <div
        class=${field.shape === "number" ? "value-field" : "value-field wide"}
      >
        <ods-value-field
          .hass=${this.hass}
          .field=${field}
          .value=${values[field.key]}
          .palette=${this.dashboard.display.palette}
          .display=${this.dashboard.display}
          .disabled=${item.locked}
          @primitive-field-change=${(
            event: OdsEvent<"primitive-field-change">
          ) => this.onBackgroundFieldChange(item, event)}
        ></ods-value-field>
      </div>
    `;
  }

  /** The background of a plain container; a group has none. */
  private renderContainerBackground(
    item: ContainerItem
  ): TemplateResult | typeof nothing {
    if (item.grouped) return nothing;
    return html`
      <details class="inspector-section" open>
        <summary>${strings.inspector.background}</summary>
        <div class="section-body">
          <div class="value-fields">
            ${backgroundFields().map((field) =>
              this.renderBackgroundField(item, field)
            )}
          </div>
        </div>
      </details>
    `;
  }

  /** The layout comes first for every element. A region of Basic sets it for its widget. */
  private renderItemSections(item: StudioItem): TemplateResult {
    if (item.kind === "widget") {
      return html`
        ${this.isBasic ? nothing : this.renderLayoutSection(item)}
        ${this.renderWidgetSettings(item)}
      `;
    }
    if (item.kind === "container") {
      return html`
        ${this.renderLayoutSection(item)}
        ${this.renderContainerBackground(item)}
      `;
    }
    return html`
      ${this.renderLayoutSection(item)} ${this.renderAppearance(item)}
    `;
  }

  private kindOf(item: StudioItem): string {
    if (item.kind === "widget") return strings.inspector.kindWidget;
    if (item.kind === "container") {
      return item.grouped
        ? strings.inspector.kindGroup
        : strings.inspector.kindContainer;
    }
    return strings.inspector.kindPrimitive;
  }

  private renderGroupedChip(item: StudioItem): TemplateResult | typeof nothing {
    if (item.kind !== "container" || !item.grouped) return nothing;
    return html`
      <div class="locked-notice grouped-chip">
        <span>
          <ha-icon icon="mdi:group"></ha-icon>
          ${strings.inspector.groupedChip}
        </span>
      </div>
    `;
  }

  private renderItemInspector(item: StudioItem): TemplateResult {
    return html`
      ${this.renderHeader(
        item.name,
        strings.inspector.subtitle(this.kindOf(item), item.locked),
        itemIcon(item, this.widgets, this.primitives)
      )}
      ${this.renderSelectionWarnings()} ${this.renderGroupedChip(item)}
      ${this.renderLockedNotice(item)} ${this.renderItemSections(item)}
      ${this.renderMetrics()}
    `;
  }

  /** Several elements selected: what they add up to, and what can be done to all of them. */
  private renderMultiInspector(): TemplateResult {
    const count = this.selectedItemIds.length;
    const box = selectionBox(
      this.dashboard,
      this.selectedItemIds,
      (item) => this.preview?.itemBounds[item.id]
    );
    return html`
      ${this.renderHeader(
        strings.inspector.selectedElements(count),
        strings.inspector.selectionHint,
        "mdi:select-multiple"
      )}
      ${this.renderSelectionWarnings()}
      ${
        this.selectedItemIds.every(this.policy.isAbsolute)
          ? nothing
          : this.renderLayoutNotice(
              strings.inspector.automaticSelection,
              this.selectedItemIds
            )
      }
      ${
        box
          ? html`
              <details class="inspector-section" open>
                <summary>${strings.inspector.boundingBox}</summary>
                <div class="section-body">
                  <div class="field-grid">
                    ${this.renderBoxValue(strings.fields.x, box.x)}
                    ${this.renderBoxValue(strings.fields.y, box.y)}
                    ${this.renderBoxValue(strings.fields.width, box.width)}
                    ${this.renderBoxValue(strings.fields.height, box.height)}
                  </div>
                </div>
              </details>
            `
          : nothing
      }
    `;
  }

  private renderBoxValue(label: string, value: number): TemplateResult {
    return html`
      <ods-property-field
        .label=${label}
        .fieldKey=${label}
        .value=${Math.round(value)}
        .disabled=${true}
      ></ods-property-field>
    `;
  }

  // --- the panel -------------------------------------------------------------

  /** Says on the closed panel that there is something to read in it. */
  private renderRailWarning(): TemplateResult | typeof nothing {
    const count = this.preview?.warnings.length ?? 0;
    if (count === 0) return nothing;
    const label = strings.warnings.count(count);
    return html`
      <span class="rail-warning" role="img" title=${label} aria-label=${label}>
        <ha-icon icon="mdi:alert-outline"></ha-icon>
      </span>
    `;
  }

  private renderRail(): TemplateResult {
    return html`
      <aside class="panel panel-rail right-rail">
        <button
          class="icon-button"
          title=${strings.inspector.expand}
          aria-label=${strings.inspector.expand}
          @click=${this.expand}
        >
          <ha-icon icon="mdi:chevron-left"></ha-icon>
        </button>
        ${this.renderRailWarning()}
        <span class="rail-label">${strings.inspector.rail}</span>
      </aside>
    `;
  }

  private renderProperties(item: StudioItem | undefined): TemplateResult {
    if (this.selectedItemIds.length > 1) return this.renderMultiInspector();
    if (item) return this.renderItemInspector(item);
    return this.renderDashboardInspector();
  }

  /** A basic dashboard has no tree: its widgets are told apart by their regions. */
  private get isBasic(): boolean {
    return this.dashboard.mode === "basic";
  }

  private renderStructure(): TemplateResult | typeof nothing {
    if (this.isBasic) return nothing;
    return html`
      <ods-structure
        .items=${this.dashboard.items}
        .policy=${this.policy}
        .widgets=${this.widgets}
        .primitives=${this.primitives}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selectedItemIds}
        .enteredGroupId=${this.enteredGroupId}
        .focusSource=${this.focusSource}
        .renameRequestId=${this.renameRequestId}
        .inSheet=${this.shows !== "all"}
      ></ods-structure>
    `;
  }

  /** The sheet is as wide as Studio, so there is nothing to change. */
  private renderResizer(): TemplateResult | typeof nothing {
    if (this.shows !== "all") return nothing;
    return html`
      <div
        class="panel-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label=${strings.inspector.resize}
        @pointerdown=${this.startResize}
      ></div>
    `;
  }

  protected render(): TemplateResult {
    if (this.collapsed) {
      return this.renderRail();
    }
    const item = findItem(this.dashboard.items, this.selectedItemId);
    return html`
      <aside class="panel inspector">
        ${this.renderResizer()} ${this.renderStructure()}
        <section class="properties">${this.renderProperties(item)}</section>
      </aside>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-inspector": OdsInspector;
  }
}
