import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { ColorToMap } from "./dashboard-file";
import { emit, type OdsEvent } from "./events";
import { sourceColorHex, sourceColorLabel } from "./palettes";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type { Display, HomeAssistant, PrimitiveField } from "./types";
import "./ods-value-field";

/**
 * The colors that a display lacks, each with a picker for the color of the display it becomes.
 * It reports a pick with `color-mapping-change`; the owner keeps the mapping.
 */
@customElement("ods-color-mapping")
export class OdsColorMapping extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        gap: 12px;
      }
      .mapping {
        display: grid;
        gap: 8px;
      }
      .mapping-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 20px minmax(0, 1.4fr);
        align-items: center;
        gap: 8px;
      }
      .source {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        overflow-wrap: anywhere;
        font-size: 12px;
      }
      .swatch {
        flex: none;
        width: 18px;
        height: 18px;
        border: 1px solid var(--studio-border);
        border-radius: 5px;
      }
      .arrow {
        color: var(--studio-muted);
        text-align: center;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public colors: ColorToMap[] = [];
  /** The color chosen for each of them. */
  @property({ attribute: false }) public mapping: Record<string, string> = {};
  /** The palette the colors come from, which names its grays. */
  @property({ attribute: false }) public sourcePalette?: string | null;
  /** The display that gets the elements. */
  @property({ attribute: false }) public display?: Display;
  /** Why the user is asked. */
  @property() public heading = "";
  @property() public help = "";

  private onTargetChange(event: OdsEvent<"primitive-field-change">): void {
    event.stopPropagation();
    const { key, value } = event.detail;
    if (typeof value !== "string") return;
    emit(this, "color-mapping-change", { source: key, color: value });
  }

  private sourceLabel({ source }: ColorToMap): string {
    return sourceColorLabel(source, this.sourcePalette);
  }

  private targetField(row: ColorToMap): PrimitiveField {
    return {
      key: row.source,
      label: strings.colors.replacementFor(this.sourceLabel(row)),
      shape: "color",
      section: "appearance",
      default: row.suggestion,
    };
  }

  private renderRow(row: ColorToMap): TemplateResult {
    const swatch = sourceColorHex(row.source) ?? "transparent";
    return html`
      <div class="mapping-row" data-source-color=${row.source}>
        <span class="source">
          <span class="swatch" style=${`background: ${swatch}`}></span>
          ${this.sourceLabel(row)}
        </span>
        <span class="arrow" aria-hidden="true">→</span>
        <ods-value-field
          .hass=${this.hass}
          .field=${this.targetField(row)}
          .value=${this.mapping[row.source] ?? row.suggestion}
          .palette=${this.display?.palette}
          .display=${this.display}
          @primitive-field-change=${this.onTargetChange}
        ></ods-value-field>
      </div>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <ha-alert alert-type="warning">
        <strong>${this.heading}</strong>
        <br />
        ${this.help}
      </ha-alert>
      <div class="mapping">
        ${this.colors.map((row) => this.renderRow(row))}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-color-mapping": OdsColorMapping;
  }
}
