import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { dashboardDate } from "./dashboards";
import { emit } from "./events";
import { strings } from "./strings";
import {
  baseStyles,
  cardStyles,
  chromeStyles,
  tileStyles,
} from "./studio-styles";
import type { BrokenDashboard } from "./types";

/** A stored dashboard that cannot be used: it says why, and a click tells what to do. */
@customElement("ods-broken-card")
export class OdsBrokenCard extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    tileStyles,
    cardStyles,
    css`
      :host {
        display: contents;
      }
      .dashboard-card-preview {
        align-content: center;
        gap: var(--ha-space-2, 8px);
        padding: var(--ha-space-4, 16px);
        text-align: center;
      }
      .dashboard-card-preview ha-icon {
        width: 28px;
        height: 28px;
        color: var(--error-color, #db4437);
        --mdc-icon-size: 28px;
      }
      .hint {
        font-size: 12px;
        line-height: 1.4;
      }
      .reason {
        display: -webkit-box;
        overflow: hidden;
        color: var(--studio-muted);
        font-size: 11px;
        line-height: 1.4;
        overflow-wrap: anywhere;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
      }
    `,
  ];

  @property({ attribute: false }) public dashboard!: BrokenDashboard;
  @property() public language = "en";

  @query(".dashboard-card-open") private openButton?: HTMLButtonElement;

  /** Puts the focus on the button that says what is wrong. */
  public focus(options?: FocusOptions): void {
    this.openButton?.focus(options);
  }

  private open(): void {
    emit(this, "broken-dashboard-open", { dashboardId: this.dashboard.id });
  }

  protected render(): TemplateResult {
    const { id, name, error } = this.dashboard;
    const date = dashboardDate(this.dashboard, this.language);
    return html`
      <article class="dashboard-card" data-dashboard-id=${id}>
        <div class="dashboard-card-preview">
          <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
          <span class="hint">${strings.gallery.broken.hint}</span>
          <span class="reason">${error}</span>
        </div>
        <div class="dashboard-card-copy">
          <span class="dashboard-card-title">
            <strong>${name}</strong>
            <span class="status broken">${strings.gallery.broken.status}</span>
          </span>
          <small>${date ? strings.gallery.updated(date) : ""}</small>
        </div>
        <button
          class="dashboard-card-open"
          aria-label=${strings.gallery.broken.open(name)}
          @click=${this.open}
        ></button>
      </article>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-broken-card": OdsBrokenCard;
  }
}
