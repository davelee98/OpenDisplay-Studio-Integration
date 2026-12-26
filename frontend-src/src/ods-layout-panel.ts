import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { emit, type OdsEvent } from "./events";
import { clamp } from "./math";
import { regionIdsOf } from "./region-splits";
import type { SplitChoice } from "./split-room";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { Dashboard, GridLayout, LayoutLimits } from "./types";
import "./ods-layout-picker";
import "./ods-property-field";
import "./ods-split-tools";

type GridKey = "columns" | "rows" | "gap";

const isGridKey = (key: string): key is GridKey =>
  key === "columns" || key === "rows" || key === "gap";

const PADDING_KEY = "padding";
const MAX_PADDING = 1024;

/**
 * The left panel of the Layout tab: the ready-made layouts, how many columns and rows the
 * grid has, the gap between its cells, and the padding around the grid.
 */
@customElement("ods-layout-panel")
export class OdsLayoutPanel extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: contents;
      }
      .toolbox {
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: auto;
        border-inline-end: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .panel-title {
        min-height: 58px;
        display: flex;
        align-items: center;
        padding: 11px 12px;
      }
      .panel-title h2 {
        margin: 1px 0 0;
        font-size: 15px;
      }
      .section {
        display: grid;
        gap: var(--ha-space-2, 8px);
        padding: var(--ha-space-1, 4px) var(--ha-space-3, 12px)
          var(--ha-space-4, 16px);
      }
      .section h3 {
        margin: 0;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ha-space-2, 8px);
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .count {
        color: var(--studio-text);
        font-weight: 600;
      }
      /* The title of the sheet says the same. */
      :host([in-sheet]) .toolbox {
        padding-top: 10px;
        border: 0;
      }
    `,
  ];

  @property({ attribute: false }) public layout!: GridLayout;
  @property({ attribute: false }) public limits!: LayoutLimits;
  /** The display: its size, and its padding, the space kept free around the grid. */
  @property({ attribute: false }) public display!: Dashboard["display"];

  /** The selected region, and the directions in which it can be split. */
  @property({ attribute: false }) public splitting?: SplitChoice;

  /** Whether the canvas shows the regions. It has none while the layout has no room. */
  @property({ type: Boolean }) public showsRegions = false;

  /** In a narrow Studio the panel is in the sheet over the bar with the tabs. */
  @property({ type: Boolean, attribute: "in-sheet", reflect: true })
  public inSheet = false;

  private withinLimits(key: GridKey, value: number): number {
    const { minLines, maxLines, maxGap } = this.limits;
    const [low, high] = key === "gap" ? [0, maxGap] : [minLines, maxLines];
    return clamp(Math.round(value), low, high);
  }

  private onFieldChange(event: OdsEvent<"field-change">): void {
    event.stopPropagation();
    const { key, value } = event.detail;
    const number = Number(value);
    if (value === "" || !Number.isFinite(number)) return;
    if (isGridKey(key)) {
      emit(this, "grid-change", { [key]: this.withinLimits(key, number) });
    }
    if (key === PADDING_KEY) {
      emit(this, "display-number-change", { key: PADDING_KEY, value: number });
    }
  }

  private renderField(
    key: GridKey | typeof PADDING_KEY,
    value: number,
    label: string,
    min: number,
    max: number
  ): TemplateResult {
    return html`
      <ods-property-field
        .label=${label}
        .fieldKey=${key}
        .value=${value}
        .min=${min}
        .max=${max}
        @field-change=${this.onFieldChange}
      ></ods-property-field>
    `;
  }

  private renderReadyMade(): TemplateResult {
    return html`
      <div class="section">
        <h3>${strings.basic.readyMadeHeading}</h3>
        <ods-layout-picker
          .space=${this.display}
          .layout=${this.layout}
        ></ods-layout-picker>
      </div>
    `;
  }

  private renderGrid(): TemplateResult {
    const { minLines, maxLines, maxGap } = this.limits;
    const { padding } = this.display;
    return html`
      <div class="section">
        <h3>${strings.basic.gridHeading}</h3>
        <div class="fields">
          ${this.renderField("columns", this.layout.columns, strings.basic.columns, minLines, maxLines)}
          ${this.renderField("rows", this.layout.rows, strings.basic.rows, minLines, maxLines)}
          ${this.renderField("gap", this.layout.gap, strings.basic.gap, 0, maxGap)}
          ${this.renderField(PADDING_KEY, padding, strings.fields.padding, 0, MAX_PADDING)}
        </div>
      </div>
    `;
  }

  private renderRegions(): TemplateResult {
    return html`
      <div class="section">
        <h3>${strings.basic.regionsHeading}</h3>
        <span class="count" role="status">
          ${strings.basic.regionCount(regionIdsOf(this.layout).length)}
        </span>
        ${
          this.showsRegions
            ? html`
                <ods-split-tools .choice=${this.splitting}></ods-split-tools>
              `
            : nothing
        }
        <p>${strings.basic.regionsHint}</p>
      </div>
    `;
  }

  private renderTitle(): TemplateResult | typeof nothing {
    if (this.inSheet) return nothing;
    return html`
      <div class="panel-title">
        <div>
          <span class="eyebrow">${strings.basic.layoutTitle}</span>
          <h2>${strings.basic.layoutHeading}</h2>
        </div>
      </div>
    `;
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.layout || !this.limits) return nothing;
    return html`
      <aside class="toolbox">
        ${this.renderTitle()} ${this.renderReadyMade()} ${this.renderGrid()}
        ${this.renderRegions()}
      </aside>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-layout-panel": OdsLayoutPanel;
  }
}
