import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { DisplayWatch } from "./display-watch";
import type { OdsEvent } from "./events";
import { INTEGRATIONS_PAGE } from "./integrations-page";
import "./ods-display-card";
import { ScheduleChanges } from "./schedule-changes";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type {
  BrokenDashboard,
  Dashboard,
  HomeAssistant,
  ScheduledDisplay,
} from "./types";

/** Every display with the dashboard that Studio keeps up to date on it. */
@customElement("ods-settings-displays")
export class OdsSettingsDisplays extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        gap: 14px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
        align-items: start;
        gap: 14px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 13px;
      }
      ha-alert p {
        margin-bottom: 8px;
        color: inherit;
      }
      a {
        color: var(--studio-accent);
        font-weight: 500;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public dashboards: Dashboard[] = [];
  @property({ attribute: false }) public broken: BrokenDashboard[] = [];

  private readonly watch = new DisplayWatch(this);
  private readonly changes = new ScheduleChanges(() => this.requestUpdate());

  private onChange(
    display: ScheduledDisplay,
    event: OdsEvent<"schedule-change">
  ): void {
    if (this.hass) {
      void this.changes.send(this.hass, display, event.detail.changes);
    }
  }

  private renderRefused(): TemplateResult | typeof nothing {
    if (!this.watch.isRefused) return nothing;
    return html`
      <ha-alert alert-type="warning">${strings.displays.loadFailed}</ha-alert>
    `;
  }

  private renderNone(): TemplateResult {
    return html`
      <ha-alert alert-type="info">
        <p>${strings.displays.none}</p>
        <a href=${INTEGRATIONS_PAGE}>${strings.displays.openIntegrations}</a>
      </ha-alert>
    `;
  }

  private renderCard(display: ScheduledDisplay): TemplateResult {
    return html`
      <li>
        <ods-display-card
          data-display=${display.deviceId}
          .hass=${this.hass}
          .display=${this.changes.applyTo(display)}
          .stored=${{ dashboards: this.dashboards, broken: this.broken }}
          .failure=${this.changes.failureOf(display.deviceId)}
          @schedule-change=${(event: OdsEvent<"schedule-change">) =>
            this.onChange(display, event)}
        ></ods-display-card>
      </li>
    `;
  }

  private renderDisplays(): TemplateResult {
    const { news, isRefused } = this.watch;
    if (!news) {
      return html`
        <p role="status">${isRefused ? nothing : strings.displays.loading}</p>
      `;
    }
    if (news.error) {
      return html`
        <ha-alert alert-type="error">${strings.displays.unreadable}</ha-alert>
      `;
    }
    if (news.displays.length === 0) return this.renderNone();
    return html`
      <ul class="grid">
        ${repeat(
          news.displays,
          ({ deviceId }) => deviceId,
          (display) => this.renderCard(display)
        )}
      </ul>
    `;
  }

  protected render(): TemplateResult {
    return html`
      ${this.renderRefused()} ${this.renderDisplays()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-settings-displays": OdsSettingsDisplays;
  }
}
