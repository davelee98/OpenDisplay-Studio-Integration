import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { nameOf, scheduleOf, type StoredDashboards } from "./display-schedules";
import { DisplayWatch } from "./display-watch";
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
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property() public deviceId = "";
  @property() public deviceName = "";
  @property({ attribute: false }) public stored!: StoredDashboards;
  /** The dashboard of the guide, once it is stored. */
  @property() public dashboardId = "";
  @property({ type: Boolean }) public isKept = false;
  /** Why the display is not kept up to date with it. */
  @property() public failure = "";

  private readonly watch = new DisplayWatch(this);

  private renderAlert(text: string): TemplateResult {
    return html`
      <ha-alert alert-type="warning">${text}</ha-alert>
    `;
  }

  /** One that is deleted needs no words, and before the answer nobody knows. */
  private get replacesText(): string {
    const { replaces, mayReplace } = strings.displays.guide;
    const display = this.watch.find(this.deviceId);
    if (!display) return mayReplace(this.deviceName);
    const { dashboardId } = scheduleOf(display);
    if (dashboardId === this.dashboardId) return "";
    const name = nameOf(this.stored, dashboardId);
    return name ? replaces(this.deviceName, name) : "";
  }

  private renderPlan(): TemplateResult {
    const { replacesText } = this;
    return html`
      <p>${strings.displays.guide.willKeep(this.deviceName)}</p>
      ${
        replacesText
          ? html`
              <p class="replaces">${replacesText}</p>
            `
          : nothing
      }
    `;
  }

  protected render(): TemplateResult {
    const text = strings.displays;
    if (this.watch.news?.error) return this.renderAlert(text.unreadable);
    if (this.failure) {
      return this.renderAlert(
        text.guide.notKept(this.deviceName, this.failure)
      );
    }
    if (!this.isKept) return this.renderPlan();
    return html`
      <p>${text.guide.kept(this.deviceName)}</p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-guide-updates": OdsGuideUpdates;
  }
}
