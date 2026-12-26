import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import {
  dashboardChoices,
  durationText,
  isHardOnBattery,
  longestChoices,
  nextUpdateText,
  scheduleOf,
  shortestChoices,
  type Choice,
} from "./display-schedules";
import { focusOnce, inputValue } from "./dom";
import { emit, type OdsEvent } from "./events";
import type { GuideNews } from "./guide-session";
import type { DisplaySave } from "./display-saves";
import { isOnItsWay } from "./last-sends";
import { LiveWatch } from "./live-watch";
import { clockOf, momentText } from "./moment-text";
import type { RuleSave } from "./rule-saves";
import { strings } from "./strings";
import * as api from "./studio-api";
import { baseStyles, fieldStyles, settingsStyles } from "./studio-styles";
import type {
  Dashboard,
  HomeAssistant,
  PrimitiveField,
  ScheduledDisplay,
  SendsNews,
} from "./types";
import "./ods-display-margins";
import "./ods-display-pause";
import "./ods-display-rules";
import "./ods-last-sends";
import "./ods-quiet-hours";
import "./ods-value-field";

/** Stands for "not chosen", which a list cannot show. It is never stored. */
const DEFAULT = "default";

/** Everything about one display: what it shows, what waits, what was sent and its settings. */
@customElement("ods-display-details")
export class OdsDisplayDetails extends LitElement {
  static styles = [
    baseStyles,
    fieldStyles,
    settingsStyles,
    css`
      :host {
        display: grid;
        align-content: start;
        gap: 14px;
        min-width: 0;
        max-width: 720px;
        padding: 16px;
        border: 1px solid var(--studio-border);
        border-radius: 13px;
        background: var(--studio-surface);
      }
      /* While one of its rules is edited. */
      :host([hidden]) {
        display: none;
      }
      h2,
      p,
      dl,
      dd {
        margin: 0;
      }
      h2 {
        overflow-wrap: anywhere;
        font-size: 17px;
        outline: 0;
      }
      header p {
        margin-top: 3px;
        color: var(--studio-muted);
        font-size: 12px;
      }
      header .battery-low {
        display: flex;
        align-items: center;
        gap: 4px;
        color: var(--studio-text);
        font-weight: 700;
      }
      .battery-low ha-icon {
        --mdc-icon-size: 16px;
        width: 16px;
        height: 16px;
        color: var(--warning-color);
      }
      dl {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
        gap: 8px 16px;
        font-size: 12px;
        line-height: 1.45;
      }
      dt {
        color: var(--studio-muted);
        font-size: 11px;
      }
      dd {
        overflow-wrap: anywhere;
      }
      .more {
        display: grid;
        gap: 10px;
        margin-top: 10px;
      }
      /* Two beside each other only where the longest choice can be read. */
      .value-fields {
        grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr));
        margin: 0;
      }
      .only {
        display: inline-block;
        margin-inline-end: 4px;
        padding: 1px 7px;
        border-radius: 999px;
        background: var(--studio-accent-soft);
        color: var(--studio-text);
        font-weight: 700;
      }
      ha-alert {
        display: block;
      }
    `,
  ];

  @property({ attribute: false }) public hass!: HomeAssistant;
  /** They are of one display and never get another one. */
  @property({ attribute: false }) public display!: ScheduledDisplay;
  @property({ attribute: false }) public dashboards: Dashboard[] = [];
  /** Why the last change was not stored. */
  @property() public failure = "";
  @property({ attribute: false }) public marginSave!: DisplaySave;
  /** Why the last choice about the mark of a low battery was not stored. */
  @property() public markFailure = "";
  /** There is none if Studio cannot read the pauses. */
  @property({ attribute: false }) public pauseSave?: DisplaySave;

  @property({ attribute: false }) public ruleSave!: RuleSave;

  /** Says in the page why a picture was not sent after its dialog was closed. */
  @property({ attribute: false }) public tell?: (news: GuideNews) => void;

  private readonly sends = new LiveWatch<SendsNews>(this, (connection, tell) =>
    api.subscribeSends(connection, this.display.deviceId, tell)
  );

  @query("h2") private heading?: HTMLElement;
  @query("ods-display-rules")
  private rules!: HTMLElementTagNameMap["ods-display-rules"];

  /** The name of the display takes it, so that a screen reader says what is open now. */
  public focus(): void {
    if (this.heading) focusOnce(this.heading);
  }

  /** Puts the focus back where a rule was opened, or on the title if that is gone. */
  public async focusRule(ruleId: string): Promise<void> {
    await this.updateComplete;
    if (!(await this.rules.focusEdit(ruleId))) this.focus();
  }

  private onDashboard(event: Event): void {
    const dashboardId = inputValue(event);
    emit(this, "schedule-change", { changes: { dashboardId } });
    // It shows the stored one again if the new one is refused.
    this.requestUpdate();
  }

  private onAutomatic(event: OdsEvent<"primitive-field-change">): void {
    event.stopPropagation();
    const automatic = Boolean(event.detail.value);
    emit(this, "schedule-change", { changes: { automatic } });
  }

  private onInterval(
    key: "minimumMinutes" | "longestMinutes",
    event: OdsEvent<"primitive-field-change">
  ): void {
    event.stopPropagation();
    const { value } = event.detail;
    const minutes = value === DEFAULT ? null : Number(value);
    emit(this, "schedule-change", { changes: { [key]: minutes } });
  }

  private onBatteryMark(event: OdsEvent<"primitive-field-change">): void {
    event.stopPropagation();
    const shown = Boolean(event.detail.value);
    emit(this, "battery-mark-change", { shown });
  }

  private onQuietHours(event: OdsEvent<"quiet-hours-change">): void {
    event.stopPropagation();
    const quietHours = event.detail.hours;
    emit(this, "schedule-change", { changes: { quietHours } });
  }

  private renderHeader(): TemplateResult {
    const { name, isLoaded, width, height, power } = this.display;
    const facts =
      isLoaded && width !== null && height !== null
        ? [strings.common.sizeInPixels(width, height)]
        : [strings.displays.unreachable];
    return html`
      <header>
        <h2>${name}</h2>
        <p>${[...facts, strings.displays.power[power]].join(" · ")}</p>
        ${this.renderLowBattery()}
      </header>
    `;
  }

  private renderLowBattery(): TemplateResult | typeof nothing {
    const { battery } = this.display;
    if (!battery?.isLow) return nothing;
    return html`
      <p class="battery-low">
        <ha-icon icon="mdi:battery-alert-variant-outline"></ha-icon>
        ${strings.displays.battery.low(battery.level)}
      </p>
    `;
  }

  private renderPause(): TemplateResult | typeof nothing {
    if (!this.pauseSave) return nothing;
    return html`
      <ods-display-pause
        .hass=${this.hass}
        .display=${this.display}
        .save=${this.pauseSave}
        .isPictureOnItsWay=${this.sends.news?.sends.some(isOnItsWay) ?? false}
      ></ods-display-pause>
    `;
  }

  private renderRules(): TemplateResult {
    return html`
      <ods-display-rules
        .hass=${this.hass}
        .display=${this.display}
        .dashboards=${this.dashboards}
        .save=${this.ruleSave}
        @rules-gone=${this.focus}
      ></ods-display-rules>
    `;
  }

  private renderAlerts(): TemplateResult {
    const { display, failure } = this;
    return html`
      ${
        failure
          ? html`
              <ha-alert alert-type="error">${failure}</ha-alert>
            `
          : nothing
      }
      ${
        display.error
          ? html`
              <ha-alert alert-type="warning">
                ${strings.displays.damaged}
              </ha-alert>
            `
          : nothing
      }
      ${
        display.marginsError
          ? html`
              <ha-alert alert-type="warning">
                ${strings.displays.pictureSettingsDamaged(display)}
              </ha-alert>
            `
          : nothing
      }
    `;
  }

  private renderDashboard(): TemplateResult {
    const text = strings.displays;
    const choices = dashboardChoices(this.display, this.dashboards);
    if (choices.length === 0) {
      return html`
        <p class="field-help">
          ${this.display.width === null ? text.sizeUnknown : text.noneFits}
        </p>
      `;
    }
    const chosen = scheduleOf(this.display).dashboardId ?? "";
    const isChosen = (value: string) => live(value === chosen);
    return html`
      <label>
        <span class="field-label">${text.dashboard}</span>
        <span class="box">
          <select @change=${this.onDashboard}>
            ${
              chosen
                ? nothing
                : html`
                    <option value="" disabled .selected=${isChosen("")}>
                      ${text.choose}
                    </option>
                  `
            }
            ${choices.map(
              ({ value, label }) => html`
                <option value=${value} .selected=${isChosen(value)}>
                  ${label}
                </option>
              `
            )}
          </select>
        </span>
      </label>
    `;
  }

  private renderAutomatic(): TemplateResult {
    const { automatic, dashboardId } = scheduleOf(this.display);
    const field: PrimitiveField = {
      key: "automatic",
      label: strings.displays.automatic,
      shape: "boolean",
      section: "layout",
    };
    return html`
      <ods-value-field
        .field=${field}
        .value=${automatic}
        .disabled=${dashboardId === null}
        @primitive-field-change=${this.onAutomatic}
      ></ods-value-field>
    `;
  }

  private renderTimes(): TemplateResult {
    const text = strings.displays;
    const clock = clockOf(this.hass);
    const last = momentText(this.display.lastDeliveredAt, clock);
    const next = nextUpdateText(this.display, this.dashboards, clock);
    return html`
      <dl>
        <div class="last">
          <dt>${text.lastUpdate}</dt>
          <dd>${last || text.never}</dd>
        </div>
        ${
          next
            ? html`
                <div class="next">
                  <dt>${text.next}</dt>
                  <dd>${next}</dd>
                </div>
              `
            : nothing
        }
      </dl>
    `;
  }

  private renderInterval(
    key: "minimumMinutes" | "longestMinutes",
    label: string,
    choices: Array<Choice<number | null>>
  ): TemplateResult {
    const labels = choices.map(
      (choice) => [String(choice.value ?? DEFAULT), choice.label] as const
    );
    const field: PrimitiveField = {
      key,
      label,
      shape: "enum",
      section: "layout",
      options: labels.map(([value]) => value),
      optionLabels: Object.fromEntries(labels),
    };
    return html`
      <ods-value-field
        class="value-field"
        .field=${field}
        .value=${String(scheduleOf(this.display)[key] ?? DEFAULT)}
        @primitive-field-change=${(event: OdsEvent<"primitive-field-change">) =>
          this.onInterval(key, event)}
      ></ods-value-field>
    `;
  }

  private renderBatteryWarning(): TemplateResult | typeof nothing {
    if (!isHardOnBattery(this.display)) return nothing;
    const { power, limits } = this.display;
    const { batteryWarning, maybeBatteryWarning } = strings.displays;
    const textFor = power === "battery" ? batteryWarning : maybeBatteryWarning;
    return html`
      <ha-alert alert-type="warning">
        ${textFor(durationText(limits.batteryMinutes, this.hass.language))}
      </ha-alert>
    `;
  }

  private renderIntervals(): TemplateResult {
    const { display } = this;
    const { language } = this.hass;
    const text = strings.displays;
    return html`
      <div class="value-fields">
        ${this.renderInterval(
          "minimumMinutes",
          text.shortest,
          shortestChoices(display, language)
        )}
        ${this.renderInterval(
          "longestMinutes",
          text.longest,
          longestChoices(display, language)
        )}
      </div>
      ${this.renderBatteryWarning()}
      <p class="field-help">${text.intervalHelp}</p>
    `;
  }

  private renderBatteryMark(): TemplateResult | typeof nothing {
    const { battery } = this.display;
    if (!battery) return nothing;
    const { markLabel, markHelp } = strings.displays.battery;
    const field: PrimitiveField = {
      key: "batteryMark",
      label: markLabel,
      shape: "boolean",
      section: "layout",
    };
    return html`
      <div class="battery-mark">
        <ods-value-field
          .field=${field}
          .value=${battery.isMarkShown}
          @primitive-field-change=${this.onBatteryMark}
        ></ods-value-field>
        <p class="field-help">${markHelp}</p>
        ${
          this.markFailure
            ? html`
                <ha-alert alert-type="error">${this.markFailure}</ha-alert>
              `
            : nothing
        }
      </div>
    `;
  }

  private renderMore(): TemplateResult {
    const text = strings.displays;
    return html`
      <details class="disclosure">
        <summary>${text.more}</summary>
        <div class="more">
          ${this.renderIntervals()}
          <ods-quiet-hours
            .hours=${scheduleOf(this.display).quietHours}
            @quiet-hours-change=${this.onQuietHours}
          ></ods-quiet-hours>
          <p class="field-help">
            <span class="only">${text.studioOnly}</span>
            ${text.studioOnlyHelp}
          </p>
          ${this.renderBatteryMark()}
          <ods-display-margins
            .display=${this.display}
            .dashboards=${this.dashboards}
            .save=${this.marginSave}
          ></ods-display-margins>
        </div>
      </details>
    `;
  }

  private renderLastSends(): TemplateResult {
    return html`
      <ods-last-sends
        .hass=${this.hass}
        .display=${this.display}
        .news=${this.sends.news}
        .isRefused=${this.sends.isRefused}
        .tell=${this.tell}
      ></ods-last-sends>
    `;
  }

  protected render(): TemplateResult {
    return html`
      ${this.renderHeader()} ${this.renderAlerts()} ${this.renderDashboard()}
      ${this.renderAutomatic()} ${this.renderTimes()} ${this.renderRules()}
      ${this.renderPause()} ${this.renderLastSends()} ${this.renderMore()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-display-details": OdsDisplayDetails;
  }
}
