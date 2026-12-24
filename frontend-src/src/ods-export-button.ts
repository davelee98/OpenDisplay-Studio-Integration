import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, query, state } from "lit/decorators.js";
import type { DashboardFileFormat } from "./dashboard-file";
import { emit } from "./events";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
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
    css`
      :host {
        display: inline-flex;
      }
      .format {
        width: 100%;
        min-height: 40px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 8px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-text);
        font-size: 13px;
        text-align: start;
      }
      .format:hover,
      .format:focus-visible {
        background: var(--studio-accent-soft);
        outline: 0;
      }
      .format ha-icon {
        --mdc-icon-size: 18px;
        color: var(--studio-muted);
      }
    `,
  ];

  /** Where the button is on screen while the formats are shown. */
  @state() private anchor?: DOMRect;
  @query(".format") private firstFormat?: HTMLElement;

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

  /** While the list is open, keys such as Space and Delete are not for the dashboard. */
  private keepKey(event: KeyboardEvent): void {
    event.stopPropagation();
  }

  private renderFormats(): TemplateResult | typeof nothing {
    if (!this.anchor) return nothing;
    return html`
      <ods-popover
        .heading=${strings.header.exportAs}
        .anchor=${this.anchor}
        .width=${POPOVER_WIDTH}
        @popover-close=${this.close}
        @keydown=${this.keepKey}
      >
        ${FORMATS.map(
          ({ format, icon }) => html`
            <button
              type="button"
              class="format"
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
      <ha-button
        appearance="plain"
        title=${strings.header.exportTitle}
        aria-haspopup="dialog"
        @click=${this.open}
      >
        <ha-icon slot="start" icon="mdi:download"></ha-icon>
        ${strings.header.exportDashboard}
      </ha-button>
      ${this.renderFormats()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-export-button": OdsExportButton;
  }
}
