import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { emit } from "./events";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { BrokenDashboard } from "./types";

/** What is wrong with a broken dashboard, how it comes back, and a copy or its deletion. */
@customElement("ods-broken-dialog")
export class OdsBrokenDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: contents;
      }
      .content {
        display: grid;
        gap: var(--ha-space-3, 12px);
        padding: 8px 22px 22px;
        font-size: 13px;
        line-height: 1.5;
      }
      .content p {
        margin: 0;
      }
      .reason {
        display: block;
        margin-top: var(--ha-space-1, 4px);
        padding: var(--ha-space-2, 8px);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        user-select: text;
      }
    `,
  ];

  @property({ attribute: false }) public dashboard!: BrokenDashboard;
  @property({ type: Boolean }) public saving = false;
  /** Why the last action failed, if it did. */
  @property() public error = "";

  private close(): void {
    emit(this, "broken-dashboard-close");
  }

  private exportRecord(): void {
    emit(this, "broken-dashboard-export", { dashboard: this.dashboard });
  }

  private showVersions(): void {
    emit(this, "broken-dashboard-versions", { dashboard: this.dashboard });
  }

  private requestDelete(): void {
    emit(this, "broken-dashboard-delete", { dashboard: this.dashboard });
  }

  protected render(): TemplateResult {
    const text = strings.gallery.broken;
    return html`
      <ha-dialog
        .open=${true}
        width="small"
        header-title=${text.title}
        header-subtitle=${this.dashboard.name}
        @closed=${this.close}
      >
        <div class="content">
          ${
            this.error
              ? html`
                  <ha-alert alert-type="error">${this.error}</ha-alert>
                `
              : nothing
          }
          <p>${text.kept}</p>
          <p>
            ${text.reason}
            <code class="reason">${this.dashboard.error}</code>
          </p>
          <p>${text.recover}</p>
          <p>
            ${text.versions}
            <ha-button
              appearance="plain"
              size="small"
              .disabled=${this.saving}
              @click=${this.showVersions}
            >
              ${strings.gallery.menu.versions}
            </ha-button>
          </p>
          <p>${text.copy}</p>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            variant="danger"
            appearance="plain"
            .disabled=${this.saving}
            @click=${this.requestDelete}
          >
            ${strings.gallery.deleteAction}
          </ha-button>
          <ha-button
            slot="primaryAction"
            appearance="filled"
            @click=${this.exportRecord}
          >
            ${text.export}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-broken-dialog": OdsBrokenDialog;
  }
}
