import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { BatteryMarkSaves } from "./battery-mark-saves";
import { DisplayWatch } from "./display-watch";
import type { OdsEvent } from "./events";
import type { GuideNews } from "./guide-session";
import { INTEGRATIONS_PAGE } from "./integrations-page";
import { MarginSaves } from "./margin-saves";
import "./ods-display-card";
import { PauseSaves } from "./pause-saves";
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

  /** Something that a display changes about its pictures is another now, so they are old. */
  @property({ attribute: false }) public picturesOutdated?: (
    deviceId: string
  ) => void;

  private readonly watch = new DisplayWatch(this);
  private readonly changes = new ScheduleChanges(() => this.requestUpdate());
  private readonly marginSaves = new MarginSaves(() => this.requestUpdate());
  private readonly markSaves = new BatteryMarkSaves(() => this.requestUpdate());
  private readonly pauseSaves = new PauseSaves(() => this.requestUpdate());

  protected willUpdate(): void {
    const displays = this.watch.news?.displays ?? [];
    this.changes.noteDisplays(displays);
    this.marginSaves.noteDisplays(displays);
    this.markSaves.noteDisplays(displays);
    this.pauseSaves.noteDisplays(displays);
  }

  private async onChange(
    display: ScheduledDisplay,
    event: OdsEvent<"schedule-change">
  ): Promise<void> {
    const { hass, changes } = this;
    if (!hass) return;
    const failure = await changes.send(hass, display, event.detail.changes);
    this.tellIfLeft(display, failure);
  }

  private async onMarginsSave(
    display: ScheduledDisplay,
    event: OdsEvent<"margins-save">
  ): Promise<void> {
    const { hass, marginSaves } = this;
    if (!hass) return;
    const { deviceId } = display;
    const { margins } = event.detail;
    const failure = await marginSaves.send(hass, deviceId, margins);
    // Without an answer they may be stored, so the pictures may be old as well.
    this.picturesOutdated?.(deviceId);
    this.tellIfLeft(display, failure);
  }

  private async onBatteryMarkChange(
    display: ScheduledDisplay,
    event: OdsEvent<"battery-mark-change">
  ): Promise<void> {
    const { hass, markSaves } = this;
    if (!hass) return;
    const { deviceId } = display;
    const failure = await markSaves.send(hass, deviceId, event.detail.shown);
    this.picturesOutdated?.(deviceId);
    this.tellIfLeft(display, failure);
  }

  private async onPauseChange(
    display: ScheduledDisplay,
    event: OdsEvent<"pause-change">
  ): Promise<void> {
    const { hass, pauseSaves } = this;
    if (!hass) return;
    const { change } = event.detail;
    const failure = await pauseSaves.send(hass, display.deviceId, change);
    this.tellIfLeft(display, failure);
  }

  /** The card says it as long as it is there. */
  private tellIfLeft(display: ScheduledDisplay, failure: string): void {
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
    const arePausesLost = Boolean(this.watch.news?.pausesError);
    const pauseSave = this.pauseSaves.of(display.deviceId);
    return html`
      <li>
        <ods-display-card
          data-display=${display.deviceId}
          .hass=${this.hass}
          .display=${this.markSaves.applyTo(this.changes.applyTo(display))}
          .dashboards=${this.dashboards}
          .tell=${this.tell}
          .failure=${this.changes.failureOf(display.deviceId)}
          .marginSave=${this.marginSaves.of(display.deviceId)}
          .markFailure=${this.markSaves.of(display.deviceId).failure}
          .pauseSave=${arePausesLost ? undefined : pauseSave}
          @pause-change=${(event: OdsEvent<"pause-change">) =>
            this.onPauseChange(display, event)}
          @battery-mark-change=${(event: OdsEvent<"battery-mark-change">) =>
            this.onBatteryMarkChange(display, event)}
          @margins-save=${(event: OdsEvent<"margins-save">) =>
            this.onMarginsSave(display, event)}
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
