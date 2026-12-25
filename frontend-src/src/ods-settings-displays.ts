import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { DisplayWatch } from "./display-watch";
import type { OdsEvent } from "./events";
import type { GuideNews } from "./guide-session";
import { INTEGRATIONS_PAGE } from "./integrations-page";
import "./ods-display-card";
import { ScheduleChanges } from "./schedule-changes";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type { Dashboard, HomeAssistant, ScheduledDisplay } from "./types";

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
  /** Says in the page what became of a change after the tab was left. */
  @property({ attribute: false }) public tell?: (news: GuideNews) => void;

  private readonly watch = new DisplayWatch(this);
  private readonly changes = new ScheduleChanges(() => this.requestUpdate());

  protected willUpdate(): void {
    this.changes.noteDisplays(this.watch.news?.displays ?? []);
  }

  private async onChange(
    display: ScheduledDisplay,
    event: OdsEvent<"schedule-change">
  ): Promise<void> {
    const { hass, changes } = this;
    if (!hass) return;
    const failure = await changes.send(hass, display, event.detail.changes);
    if (!failure || this.isConnected) return;
    const text = strings.displays.about(display.name, failure);
    this.tell?.({ type: "warning", text });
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
          .dashboards=${this.dashboards}
          .failure=${this.changes.failureOf(display.deviceId)}
          @schedule-change=${(event: OdsEvent<"schedule-change">) =>
            this.onChange(display, event)}
        ></ods-display-card>
      </li>
    `;
  }

  /** The displays themselves are fine, so this stands beside them. */
  private renderPausesLost(): TemplateResult | typeof nothing {
    if (!this.watch.news?.pausesError) return nothing;
    return html`
      <ha-alert alert-type="error">
        ${strings.displays.pausesUnreadable}
      </ha-alert>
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
      ${this.renderRefused()} ${this.renderPausesLost()}
      ${this.renderDisplays()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-settings-displays": OdsSettingsDisplays;
  }
}
