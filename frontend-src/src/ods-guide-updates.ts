import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { isKeptWith, replacedDashboard } from "./display-schedules";
import { DisplayWatch } from "./display-watch";
import { emit } from "./events";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type { HomeAssistant } from "./types";

/** Says in the guide what its confirmation turns on for the display, and what that replaces. */
@customElement("ods-guide-updates")
export class OdsGuideUpdates extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        gap: 8px;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      p.replaces {
        color: var(--studio-text);
      }
      p:empty {
        position: absolute;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property() public deviceId = "";
  @property() public deviceName = "";
  /** The dashboard of the guide, once it is stored. */
  @property() public dashboardId = "";
  /** Whether the backend said so when it was stored. The news know more. */
  @property({ type: Boolean }) public isKept = false;
  /** Why the display is not kept up to date with it. */
  @property() public failure = "";

  private readonly watch = new DisplayWatch(this);

  private renderAlert(text: string): TemplateResult {
    return html`
      <ha-alert alert-type="warning">${text}</ha-alert>
    `;
  }

  protected updated(): void {
    if (this.failure && this.isKeptNow) emit(this, "guide-kept");
  }

  /** What counts is what the backend tells, whoever changed it. */
  private get isKeptNow(): boolean {
    const display = this.watch.find(this.deviceId);
    return display ? isKeptWith(display, this.dashboardId) : this.isKept;
  }

  /** Before the end of a pause no update is promised. */
  private get isPaused(): boolean {
    return Boolean(this.watch.find(this.deviceId)?.pause);
  }

  /** One that is deleted needs no words, and before the answer nobody knows. */
  private renderReplaced(): TemplateResult | typeof nothing {
    const { replaces, mayReplace } = strings.displays.guide;
    const display = this.watch.find(this.deviceId);
    const name = display && replacedDashboard(display, this.dashboardId);
    if (display && !name) return nothing;
    return html`
      <p class="replaces">
        ${name ? replaces(this.deviceName, name) : mayReplace(this.deviceName)}
      </p>
    `;
  }

  private renderPlan(): TemplateResult | typeof nothing {
    const { guide, pause, unreadable } = strings.displays;
    if (this.watch.news?.error) return this.renderAlert(unreadable);
    // Somebody chose another one since.
    if (this.isKept) return nothing;
    const { willKeep } = this.isPaused ? pause : guide;
    const plan = this.failure
      ? this.renderAlert(guide.notKept(this.deviceName, this.failure))
      : html`
          <p>${willKeep(this.deviceName)}</p>
        `;
    return html`
      ${plan} ${this.renderReplaced()}
    `;
  }

  protected render(): TemplateResult {
    const { isKeptNow } = this;
    const { guide, pause } = strings.displays;
    const { kept } = this.isPaused ? pause : guide;
    return html`
      <p
        role="status"
        .textContent=${isKeptNow ? kept(this.deviceName) : ""}
      ></p>
      ${isKeptNow ? nothing : this.renderPlan()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-guide-updates": OdsGuideUpdates;
  }
}
