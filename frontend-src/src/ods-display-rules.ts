import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { repeat } from "lit/directives/repeat.js";
import {
  canShowUsual,
  hasOtherTimes,
  isRunning,
  isUsable,
  nextMoment,
  problemText,
  ruleName,
  ruleSentence,
  runningText,
  storableRule,
  usualHelp,
} from "./display-rules";
import { focusOnce } from "./dom";
import { emit, type OdsEvent } from "./events";
import { clockOf, serverClockOf, type Clock } from "./moment-text";
import type { RuleSave } from "./rule-saves";
import { strings } from "./strings";
import { baseStyles, settingsStyles, stateStyles } from "./studio-styles";
import type {
  Dashboard,
  DisplayRule,
  HomeAssistant,
  PrimitiveField,
  ScheduledDisplay,
  StoredRule,
} from "./types";
import "./ods-confirm-dialog";
import "./ods-value-field";

/** It looks at the clock again at least this often. A much longer timer would run at once. */
const LONGEST_WAIT_MS = 24 * 60 * 60 * 1000;

/** The rules of a display, what is wrong with them, and what the running one shows. */
@customElement("ods-display-rules")
export class OdsDisplayRules extends LitElement {
  static styles = [
    baseStyles,
    settingsStyles,
    stateStyles,
    css`
      :host {
        min-width: 0;
      }
      section {
        display: grid;
        gap: 8px;
        min-width: 0;
      }
      h3,
      p {
        margin: 0;
      }
      h3 {
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 400;
        outline: 0;
      }
      ul {
        display: grid;
        gap: 8px;
        min-width: 0;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: grid;
        gap: 4px;
        min-width: 0;
        overflow-wrap: anywhere;
        font-size: 12px;
        line-height: 1.45;
      }
      li + li {
        padding-top: 8px;
        border-top: 1px solid var(--studio-border);
      }
      .name {
        font-size: 11px;
        font-weight: 500;
      }
      .what {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 10px;
      }
      .actions {
        display: flex;
        flex: none;
        gap: 14px;
      }
      .what p {
        flex: 1;
        min-width: 0;
      }
      .now {
        font-weight: 700;
      }
      .text-button {
        flex: none;
        padding: 6px 0;
        cursor: pointer;
      }
      .text-button[aria-disabled="true"] {
        opacity: 0.5;
        cursor: default;
      }
      ha-alert {
        display: block;
      }
    `,
  ];

  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public display!: ScheduledDisplay;
  @property({ attribute: false }) public dashboards: Dashboard[] = [];
  @property({ attribute: false }) public save!: RuleSave;

  /** The rule that is deleted if the user agrees. */
  @state() private askedId = "";
  @query("h3") private heading?: HTMLElement;

  private timer?: ReturnType<typeof setTimeout>;
  /** What had the focus before the rules became others. */
  private lastFocus?: Element | null;

  public connectedCallback(): void {
    super.connectedCallback();
    // Home Assistant can put the panel back later. The timer starts again with the update.
    this.requestUpdate();
  }

  public disconnectedCallback(): void {
    clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  /** Puts the focus where a rule is edited. Says whether the rule is still there. */
  public async focusEdit(ruleId: string): Promise<boolean> {
    await this.updateComplete;
    const buttons =
      this.renderRoot.querySelectorAll<HTMLElement>("[data-edit]");
    const button = [...buttons].find(({ dataset }) => dataset.edit === ruleId);
    button?.focus();
    return button !== undefined;
  }

  protected willUpdate(): void {
    this.lastFocus = this.shadowRoot?.activeElement;
    const isThere = this.display.rules.some(({ id }) => id === this.askedId);
    if (!isThere) this.askedId = "";
  }

  protected updated(): void {
    this.watchClock();
    this.keepFocus();
  }

  /** A time that is over goes away, also if the news about it do not come. */
  private watchClock(): void {
    clearTimeout(this.timer);
    if (!this.isConnected) return;
    const wait = nextMoment(this.display, new Date());
    if (wait === undefined) return;
    this.timer = setTimeout(
      () => this.requestUpdate(),
      Math.min(wait, LONGEST_WAIT_MS)
    );
  }

  /** The control that had the focus can be gone together with its rule. */
  private keepFocus(): void {
    const isGone = this.lastFocus && !this.lastFocus.isConnected;
    if (!isGone || this.shadowRoot?.activeElement) return;
    if (this.heading) focusOnce(this.heading);
    else emit(this, "rules-gone");
  }

  private onTurn(
    rule: DisplayRule,
    event: OdsEvent<"primitive-field-change">
  ): void {
    event.stopPropagation();
    const enabled = Boolean(event.detail.value);
    const stored = storableRule({ ...rule, enabled });
    emit(this, "rule-change", { change: { type: "store", rule: stored } });
  }

  private edit(rule: StoredRule): void {
    if (this.save.isDeleting(rule.id)) return;
    emit(this, "rule-edit", { ruleId: rule.id });
  }

  private ask(rule: StoredRule): void {
    if (!this.save.isDeleting(rule.id)) this.askedId = rule.id;
  }

  private cancelDelete(): void {
    this.askedId = "";
  }

  private confirmDelete(rule: StoredRule): void {
    this.askedId = "";
    const name = ruleName(rule);
    const { id } = rule;
    emit(this, "rule-change", { change: { type: "delete", id, name } });
  }

  private end(): void {
    if (this.save.isEnding) return;
    emit(this, "rule-change", { change: { type: "end" } });
  }

  private renderEnd(): TemplateResult | typeof nothing {
    if (!canShowUsual(this.display)) return nothing;
    // With `disabled` it would lose the focus.
    return html`
      <button
        type="button"
        class="change"
        aria-disabled=${this.save.isEnding ? "true" : "false"}
        @click=${this.end}
      >
        <ha-icon icon="mdi:undo-variant"></ha-icon>
        ${strings.displays.rules.showUsual}
      </button>
    `;
  }

  private renderHelp(text: string): TemplateResult | typeof nothing {
    if (!text) return nothing;
    return html`
      <p class="field-help">${text}</p>
    `;
  }

  private renderPauseHelp(): TemplateResult | typeof nothing {
    const { running, pause } = this.display;
    if (!running || !pause) return nothing;
    return this.renderHelp(strings.displays.rules.inPause);
  }

  private renderTimesHelp(clock: Clock): TemplateResult | typeof nothing {
    const isOther = hasOtherTimes(this.display, clock, clockOf(this.hass));
    return this.renderHelp(isOther ? strings.displays.rules.serverTimes : "");
  }

  private renderRunning(clock: Clock): TemplateResult {
    const text = runningText(this.display, this.dashboards, clock);
    return html`
      <div class=${classMap({ state: true, marked: text !== "" })}>
        <p role="status" .textContent=${text}></p>
        ${this.renderEnd()}
      </div>
      ${this.renderHelp(usualHelp(this.display))} ${this.renderPauseHelp()}
    `;
  }

  private renderSwitch(rule: StoredRule): TemplateResult | typeof nothing {
    if (!isUsable(rule)) return nothing;
    const field: PrimitiveField = {
      key: "enabled",
      label: ruleName(rule),
      shape: "boolean",
      section: "layout",
    };
    return html`
      <ods-value-field
        .field=${field}
        .value=${rule.enabled}
        .disabled=${this.save.isDeleting(rule.id)}
        @primitive-field-change=${(event: OdsEvent<"primitive-field-change">) =>
          this.onTurn(rule, event)}
      ></ods-value-field>
    `;
  }

  /** What a rule does. Of a damaged one only the name is known. */
  private renderSentence(rule: StoredRule, clock: Clock): TemplateResult {
    if (!isUsable(rule)) {
      return html`
        <p class="name">${ruleName(rule)}</p>
      `;
    }
    const { display, dashboards } = this;
    const sentence = ruleSentence(rule, display, dashboards, clock);
    const now = isRunning(display, rule.id, clock)
      ? html`
          <span class="now">· ${strings.displays.rules.runsNow}</span>
        `
      : nothing;
    return html`
      <p>${sentence} ${now}</p>
    `;
  }

  private renderProblem(
    rule: StoredRule,
    clock: Clock
  ): TemplateResult | typeof nothing {
    const problem = problemText(rule, clock);
    if (!problem) return nothing;
    return html`
      <ha-alert alert-type="warning">${problem}</ha-alert>
    `;
  }

  private renderEdit(rule: StoredRule): TemplateResult | typeof nothing {
    if (!isUsable(rule)) return nothing;
    const { edit } = strings.displays.rules;
    return html`
      <button
        type="button"
        class="text-button"
        data-edit=${rule.id}
        aria-label=${`${edit}: ${ruleName(rule)}`}
        aria-disabled=${this.save.isDeleting(rule.id) ? "true" : "false"}
        @click=${() => this.edit(rule)}
      >
        ${edit}
      </button>
    `;
  }

  private renderRemove(rule: StoredRule): TemplateResult {
    const { remove } = strings.displays.rules;
    return html`
      <button
        type="button"
        class="text-button"
        aria-label=${`${remove}: ${ruleName(rule)}`}
        aria-haspopup="dialog"
        aria-disabled=${this.save.isDeleting(rule.id) ? "true" : "false"}
        @click=${() => this.ask(rule)}
      >
        ${remove}
      </button>
    `;
  }

  private renderRule(rule: StoredRule, clock: Clock): TemplateResult {
    return html`
      <li>
        ${this.renderSwitch(rule)}
        <div class="what">
          ${this.renderSentence(rule, clock)}
          <div class="actions">
            ${this.renderEdit(rule)} ${this.renderRemove(rule)}
          </div>
        </div>
        ${this.renderProblem(rule, clock)}
      </li>
    `;
  }

  private renderFailure(failure: string): TemplateResult {
    return html`
      <ha-alert alert-type="error">${failure}</ha-alert>
    `;
  }

  private renderQuestion(): TemplateResult | typeof nothing {
    const rule = this.display.rules.find(({ id }) => id === this.askedId);
    if (!rule) return nothing;
    const text = strings.displays.rules;
    return html`
      <ods-confirm-dialog
        eyebrow=${this.display.name}
        heading=${text.removeTitle}
        body=${text.removeBody(ruleName(rule))}
        confirmLabel=${text.removeConfirm}
        @confirm-accept=${() => this.confirmDelete(rule)}
        @confirm-cancel=${this.cancelDelete}
      ></ods-confirm-dialog>
    `;
  }

  protected render(): TemplateResult | typeof nothing {
    const { rules, running } = this.display;
    const { failures } = this.save;
    if (rules.length === 0 && !running && failures.length === 0) return nothing;
    const clock = serverClockOf(this.hass);
    return html`
      <section aria-labelledby="rules-title">
        <h3 id="rules-title">${strings.displays.rules.title}</h3>
        ${this.renderRunning(clock)}
        ${failures.map((failure) => this.renderFailure(failure))}
        <ul>
          ${repeat(
            rules,
            ({ id }) => id,
            (rule) => this.renderRule(rule, clock)
          )}
        </ul>
        ${this.renderTimesHelp(clock)}
      </section>
      ${this.renderQuestion()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-display-rules": OdsDisplayRules;
  }
}
