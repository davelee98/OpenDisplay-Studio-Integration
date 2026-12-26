import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import type { DashboardFileFormat } from "./dashboard-file";
import { emit } from "./events";
import { strings } from "./strings";
import { baseStyles, chromeStyles, popoverEntryStyles } from "./studio-styles";
import { REOPEN_GUARD_MS } from "./ods-popover";

/** The formats to choose from, with the icon of each. */
const FORMATS: Array<{ format: DashboardFileFormat; icon: string }> = [
  { format: "json", icon: "mdi:code-json" },
  { format: "yaml", icon: "mdi:format-list-bulleted-type" },
];

const POPOVER_WIDTH = 190;

/** The Export button of the editor; it asks in which format the file is written. */
@customElement("ods-export-button")
export class OdsExportButton extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    popoverEntryStyles,
    css`
      :host {
        display: inline-flex;
      }
    `,
  ];

  /** Where the button is on screen while the formats are shown. */
  @state() private anchor?: DOMRect;
  @query(".popover-entry") private firstFormat?: HTMLElement;

  private closedAt = 0;

  private async open(): Promise<void> {
    if (Date.now() - this.closedAt < REOPEN_GUARD_MS) return;
    this.anchor = this.getBoundingClientRect();
    await this.updateComplete;
    this.firstFormat?.focus();
  }

  private close(): void {
    this.closedAt = Date.now();
    this.anchor = undefined;
  }

  private choose(format: DashboardFileFormat): void {
    this.anchor = undefined;
    emit(this, "dashboard-export", { format });
  }

  private renderFormats(): TemplateResult | typeof nothing {
    if (!this.anchor) return nothing;
    return html`
      <ods-popover
        .heading=${strings.header.exportAs}
        .anchor=${this.anchor}
        .width=${POPOVER_WIDTH}
        @popover-close=${this.close}
      >
        ${FORMATS.map(
          ({ format, icon }) => html`
            <button
              type="button"
              class="popover-entry"
              @click=${() => this.choose(format)}
            >
              <ha-icon icon=${icon}></ha-icon>
              ${strings.header.formats[format]}
            </button>
          `
        )}
      </ods-popover>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <button
        class="icon-button"
        title=${strings.header.exportTitle}
        aria-label=${strings.header.exportDashboard}
        aria-haspopup="dialog"
        @click=${this.open}
      >
        <ha-icon icon="mdi:download"></ha-icon>
      </button>
      ${this.renderFormats()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-export-button": OdsExportButton;
  }
}
