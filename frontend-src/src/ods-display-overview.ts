import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { pausedText } from "./display-pause";
import { usualLabel } from "./display-schedules";
import { emit } from "./events";
import { clockOf, momentText } from "./moment-text";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type { Dashboard, HomeAssistant, ScheduledDisplay } from "./types";

/** One display in the list of all of them. A press opens everything about it. */
@customElement("ods-display-overview")
export class OdsDisplayOverview extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: block;
        min-width: 0;
      }
      button {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 12px 14px 12px 16px;
        border: 1px solid var(--studio-border);
        border-radius: 13px;
        background: var(--studio-surface);
        color: var(--studio-text);
        text-align: start;
      }
      button:hover {
        border-color: var(--studio-accent);
      }
      button:focus-visible {
        outline: 2px solid var(--studio-accent);
        outline-offset: 2px;
      }
      .text {
        flex: 1;
        display: grid;
        gap: 4px;
        min-width: 0;
        overflow-wrap: anywhere;
        font-size: 12px;
        line-height: 1.45;
      }
      .name {
        font-size: 14px;
        font-weight: 700;
      }
      .shown {
        color: var(--studio-muted);
      }
      .states {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 14px;
      }
      .state {
        display: flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
        font-weight: 600;
      }
      .state ha-icon {
        --mdc-icon-size: 16px;
        width: 16px;
        height: 16px;
        color: var(--studio-muted);
      }
      .state.warning ha-icon {
        color: var(--warning-color);
      }
      .open {
        color: var(--studio-muted);
      }
    `,
  ];

  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public display!: ScheduledDisplay;
  @property({ attribute: false }) public dashboards: Dashboard[] = [];

  @query("button") private button?: HTMLElement;

  public focus(options?: FocusOptions): void {
    this.button?.focus(options);
  }

  private open(): void {
    emit(this, "display-open", { deviceId: this.display.deviceId });
  }

  private renderState(
    text: string,
    icon: string,
    isWarning = false
  ): TemplateResult | typeof nothing {
    if (!text) return nothing;
    return html`
      <span class="state ${isWarning ? "warning" : ""}">
        <ha-icon icon=${icon}></ha-icon>
        ${text}
      </span>
    `;
  }

  private renderStates(): TemplateResult {
    const { display } = this;
    const { battery, isLoaded, error, marginsError } = display;
    const text = strings.displays;
    const isDamaged = Boolean(error ?? marginsError);
    const unreachable = isLoaded ? "" : text.unreachable;
    const lowBattery = battery?.isLow ? text.battery.low(battery.level) : "";
    return html`
      <span class="states">
        ${this.renderState(
          isDamaged ? text.damagedInList : "",
          "mdi:alert-outline",
          true
        )}
        ${this.renderState(
          pausedText(display, clockOf(this.hass)),
          "mdi:pause"
        )}
        ${this.renderState(
          lowBattery,
          "mdi:battery-alert-variant-outline",
          true
        )}
        ${this.renderState(unreachable, "mdi:lan-disconnect")}
      </span>
    `;
  }

  protected render(): TemplateResult {
    const { display, dashboards } = this;
    const last = momentText(display.lastDeliveredAt, clockOf(this.hass));
    const shown = [
      usualLabel(display, dashboards),
      ...(last ? [`${strings.displays.lastUpdate}: ${last}`] : []),
    ];
    return html`
      <button type="button" @click=${this.open}>
        <span class="text">
          <span class="name">${display.name}</span>
          <span class="shown">${shown.join(" · ")}</span>
          ${this.renderStates()}
        </span>
        <ha-icon class="open" icon="mdi:chevron-right"></ha-icon>
      </button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-display-overview": OdsDisplayOverview;
  }
}
