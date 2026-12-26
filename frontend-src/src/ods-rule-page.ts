import {
  css,
  html,
  LitElement,
  noChange,
  nothing,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import {
  hasOtherTimes,
  isSameRule,
  isUsable,
  ruleSentence,
} from "./display-rules";
import { NO_SAVE, type DisplaySave } from "./display-saves";
import { focusWhenDrawn, inputValue, nameFrom } from "./dom";
import { emit } from "./events";
import { choicesHelp } from "./display-schedules";
import { clockOf, serverClockOf, type Clock } from "./moment-text";
import {
  editedRule,
  isAboutDashboard,
  isEdited,
  rebased,
  replacesChange,
  ruleChoices,
  shownBy,
  withEdit,
  type RuleDraft,
} from "./rule-draft";
import { strings } from "./strings";
import { baseStyles, fieldStyles, settingsStyles } from "./studio-styles";
import type {
  Dashboard,
  DisplayRule,
  HomeAssistant,
  ScheduledDisplay,
  StoredRule,
} from "./types";
import "./ods-settings-page";

/** Stands for the usual dashboard, which has no ID. A dashboard always has one. */
const USUAL = "";

/** The page where one rule of a display is edited. */
@customElement("ods-rule-page")
export class OdsRulePage extends LitElement {
  static styles = [
    baseStyles,
    fieldStyles,
    settingsStyles,
    css`
      :host {
        display: block;
        min-width: 0;
      }
      p {
        margin: 0;
        overflow-wrap: anywhere;
      }
      .field {
        display: grid;
        gap: 4px;
        min-width: 0;
      }
      .field-label {
        margin: 0;
      }
      .box {
        height: 34px;
      }
      .sentence {
        font-size: 12px;
        line-height: 1.45;
      }
      ha-alert {
        display: block;
      }
    `,
  ];

  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public display!: ScheduledDisplay;
  @property({ attribute: false }) public dashboards: Dashboard[] = [];
  /** The page is of one rule and never gets another one. */
  @property({ attribute: false }) public ruleId!: string;
  @property({ attribute: false }) public save: DisplaySave = NO_SAVE;

  @state() private draft: RuleDraft = {};
  /** What was given away to be stored last. */
  @state() private sent?: DisplayRule;

  /** The rule as it was told last. It stays here once it is deleted. */
  private told!: Extract<StoredRule, DisplayRule>;
  private isDeleted = false;
  /** An input method is not done with the name, so nothing may write into the field. */
  private isComposing = false;
  /** What was last told about unsaved input. */
  private wasUnsaved = false;

  @query("ods-settings-page")
  private page!: HTMLElementTagNameMap["ods-settings-page"];

  public focus(): void {
    void focusWhenDrawn(this.page);
  }

  protected willUpdate(): void {
    const told = this.display.rules.find(({ id }) => id === this.ruleId);
    this.isDeleted = told === undefined;
    if (told && isUsable(told)) this.told = told;
    if (this.isStored && !this.isDone) {
      this.draft = rebased(this.draft, this.told);
      this.sent = undefined;
    }
  }

  protected updated(): void {
    const isUnsaved = isEdited(this.told, this.draft);
    if (isUnsaved !== this.wasUnsaved) {
      this.wasUnsaved = isUnsaved;
      emit(this, "unsaved-input", { part: "rule", isUnsaved });
    }
    if (this.isDone) emit(this, "rule-stored");
  }

  /** A save without an answer worked after all if the display has the rule as it was sent. */
  private get isStored(): boolean {
    if (!this.sent || this.save.isSaving || this.isDeleted) return false;
    return isSameRule(this.told, this.sent);
  }

  /** Whether the user wants nothing else than what was stored. */
  private get isDone(): boolean {
    const isAsStored = !isEdited(this.told, this.draft);
    return this.isStored && isAsStored && !this.isComposing;
  }

  /** Another change of the rule, such as with its switch, can still be on its way. */
  private get isSaving(): boolean {
    return this.sent !== undefined && this.save.isSaving;
  }

  private get edited(): DisplayRule {
    return editedRule(this.told, this.draft);
  }

  private get canSave(): boolean {
    const isComplete = this.edited.name !== "";
    return isComplete && !this.isDeleted && isEdited(this.told, this.draft);
  }

  private onDashboard(event: Event): void {
    const value = inputValue(event);
    this.change("show", { dashboardId: value === USUAL ? null : value });
  }

  private onName(event: Event): void {
    const name = nameFrom(event);
    if (name !== undefined) this.change("name", name);
  }

  private onCompositionStart(): void {
    this.isComposing = true;
  }

  private onCompositionEnd(event: Event): void {
    this.isComposing = false;
    this.onName(event);
  }

  private change<Key extends keyof RuleDraft>(
    key: Key,
    value: DisplayRule[Key]
  ): void {
    const { draft, told, sent } = this;
    this.draft = withEdit(draft, told, key, value, sent !== undefined);
  }

  private onNameKey(event: KeyboardEvent): void {
    if (event.key === "Enter" && !event.isComposing) this.store();
  }

  private store(): void {
    if (!this.canSave || this.isSaving) return;
    this.sent = this.edited;
    emit(this, "rule-change", { change: { type: "store", rule: this.sent } });
  }

  /** Why the dashboard that is chosen now was refused. */
  private get dashboardFailure(): string {
    const { sent, save } = this;
    if (!sent || !isAboutDashboard(save.code)) return "";
    return shownBy(sent) === shownBy(this.edited) ? save.failure : "";
  }

  private get otherFailure(): string {
    const { sent, save } = this;
    if (!sent || !save.failure || isAboutDashboard(save.code)) return "";
    const isUnanswered = save.code === undefined;
    return isUnanswered ? strings.displays.rules.page.noAnswer : save.failure;
  }

  private renderAlert(
    type: "error" | "warning",
    text: string,
    id = ""
  ): TemplateResult | typeof nothing {
    if (!text) return nothing;
    return html`
      <ha-alert id=${id || nothing} alert-type=${type}>${text}</ha-alert>
    `;
  }

  private renderHelp(text: string): TemplateResult | typeof nothing {
    if (!text) return nothing;
    return html`
      <p class="field-help">${text}</p>
    `;
  }

  private renderSelect(chosen: string | null): TemplateResult {
    const { told, draft, display, dashboards } = this;
    const isRefused = this.dashboardFailure !== "";
    return html`
      <div class="box ${this.isSaving ? "disabled" : ""}">
        <select
          id="show"
          aria-invalid=${isRefused ? "true" : "false"}
          aria-describedby=${isRefused ? "show-refused" : nothing}
          .disabled=${this.isSaving}
          @change=${this.onDashboard}
        >
          ${ruleChoices(told, draft, display, dashboards).map(
            ({ value, label }) => html`
              <option
                value=${value ?? USUAL}
                .selected=${live(value === chosen)}
              >
                ${label}
              </option>
            `
          )}
        </select>
      </div>
    `;
  }

  private renderTimesHelp(clock: Clock): TemplateResult | typeof nothing {
    const shown = { ...this.display, running: null, rules: [this.edited] };
    const isOther = hasOtherTimes(shown, clock, clockOf(this.hass));
    return this.renderHelp(isOther ? strings.displays.rules.serverTimes : "");
  }

  /** What the rule does with the display. A step in a list stays as it is. */
  private renderShow(): TemplateResult {
    const { display, dashboards, edited, told } = this;
    const chosen = shownBy(edited);
    const isStoredShow = chosen === shownBy(told);
    const problem = isStoredShow ? told.problem : undefined;
    const clock = serverClockOf(this.hass);
    const sentence = ruleSentence(
      { ...edited, problem },
      display,
      dashboards,
      clock
    );
    if (chosen === undefined) {
      return html`
        <p class="sentence">${sentence}</p>
      `;
    }
    return html`
      <div class="field">
        <label class="field-label" for="show">
          ${strings.displays.rules.page.shows}
        </label>
        ${this.renderSelect(chosen)}
        ${this.renderAlert("error", this.dashboardFailure, "show-refused")}
        ${this.renderHelp(choicesHelp(display, dashboards))}
        <p class="sentence">${sentence}</p>
        ${this.renderTimesHelp(clock)}
      </div>
    `;
  }

  private renderName(): TemplateResult {
    const { page } = strings.displays.rules;
    const name = this.draft.name?.value ?? this.told.name;
    const isMissing = name.trim() === "";
    return html`
      <div class="field">
        <label class="field-label" for="name">${page.name}</label>
        <div class="box ${this.isSaving ? "disabled" : ""}">
          <input
            id="name"
            autocomplete="off"
            aria-invalid=${isMissing ? "true" : "false"}
            aria-describedby=${isMissing ? "name-missing" : nothing}
            .value=${this.isComposing ? noChange : live(name)}
            .readOnly=${this.isSaving}
            @input=${this.onName}
            @compositionstart=${this.onCompositionStart}
            @compositionend=${this.onCompositionEnd}
            @keydown=${this.onNameKey}
          />
        </div>
        ${this.renderAlert(
          "error",
          isMissing ? page.nameMissing : "",
          "name-missing"
        )}
      </div>
    `;
  }

  /** What happened to the rule somewhere else while it is edited here. */
  private renderNews(): TemplateResult | typeof nothing {
    const { changed, deleted } = strings.displays.rules.page;
    if (this.isDeleted) return this.renderAlert("warning", deleted);
    const isReplacing = replacesChange(this.told, this.draft);
    return this.renderAlert("warning", isReplacing ? changed : "");
  }

  protected render(): TemplateResult {
    const { page } = strings.displays.rules;
    return html`
      <ods-settings-page
        .back=${page.back(this.display.name)}
        .heading=${page.title}
        .canSave=${this.canSave}
        .isSaving=${this.isSaving}
        @page-save=${this.store}
      >
        ${this.renderNews()} ${this.renderShow()} ${this.renderName()}
        <p class="field-help">${page.stays}</p>
        ${this.renderAlert("error", this.otherFailure)}
      </ods-settings-page>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-rule-page": OdsRulePage;
  }
}
