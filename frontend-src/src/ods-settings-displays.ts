import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import { repeat } from "lit/directives/repeat.js";
import { BatteryMarkSaves } from "./battery-mark-saves";
import { DisplayWatch } from "./display-watch";
import { focusedElement, focusOnce } from "./dom";
import type { OdsEvent } from "./events";
import { hasNoFocus } from "./floating-part";
import type { GuideNews } from "./guide-session";
import { INTEGRATIONS_PAGE } from "./integrations-page";
import { MarginSaves } from "./margin-saves";
import "./ods-display-details";
import "./ods-display-overview";
import "./ods-rule-page";
import { PauseSaves } from "./pause-saves";
import { RuleSaves } from "./rule-saves";
import { ScheduleChanges } from "./schedule-changes";
import { strings } from "./strings";
import { baseStyles, settingsStyles } from "./studio-styles";
import type {
  Dashboard,
  DisplaysNews,
  HomeAssistant,
  ScheduledDisplay,
} from "./types";

/** A list of all displays, and everything about the one that is open. */
@customElement("ods-settings-displays")
export class OdsSettingsDisplays extends LitElement {
  static styles = [
    baseStyles,
    settingsStyles,
    css`
      :host {
        display: grid;
        gap: 14px;
      }
      .list {
        display: grid;
        gap: 10px;
        max-width: 720px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .notice:focus {
        outline: 0;
      }
      .back {
        display: inline-flex;
        align-items: center;
        justify-self: start;
        gap: 4px;
        min-height: 34px;
        padding: 0 8px 0 0;
        font-size: 13px;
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
  /** The display that is open at first, if any. A later change of it does nothing. */
  @property({ attribute: false }) public firstDeviceId = "";
  /** Says in the page what became of a change after the tab was left. */
  @property({ attribute: false }) public tell?: (news: GuideNews) => void;

  /** Something that a display changes about its pictures is another now, so they are old. */
  @property({ attribute: false }) public picturesOutdated?: (
    deviceId: string
  ) => void;

  /** The display whose details are open instead of the list. */
  @state() private openedId = "";
  /** What happened to the display that was open, if it went away by itself. */
  @state() private notice = "";
  @query("ods-display-details")
  private details?: HTMLElementTagNameMap["ods-display-details"];

  /** The rule whose page is open in place of the details. */
  @state() private openedRule?: { id: string; hasSent?: boolean };
  @query("ods-rule-page")
  private rulePage?: HTMLElementTagNameMap["ods-rule-page"];
  /** The rule whose page was just left. Its button gets the focus. */
  private leftRuleId = "";

  /** With a single display its details are all there is, until another one was there. */
  private hasList = false;
  private openedName = "";
  /** The display that was open last. Its row gets the focus. */
  private lastId = "";
  /** The parts of the open details with input that would be lost. */
  private readonly unsaved = new Set<string>();
  /** The user went to the other level, so the focus has to follow. */
  private hasMoved = false;
  private hadFocus = false;
  private notedNews?: DisplaysNews;

  private readonly watch = new DisplayWatch(this);
  private readonly changes = new ScheduleChanges(() => this.requestUpdate());
  private readonly marginSaves = new MarginSaves(() => this.requestUpdate());
  private readonly markSaves = new BatteryMarkSaves(() => this.requestUpdate());
  private readonly pauseSaves = new PauseSaves(() => this.requestUpdate());
  private readonly ruleSaves = new RuleSaves(() => this.requestUpdate());

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("keydown", this.onKeyDown);
  }

  disconnectedCallback(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    super.disconnectedCallback();
  }

  protected willUpdate(): void {
    this.noteNews();
    if (!this.hasUpdated && this.firstDeviceId) this.enter(this.firstDeviceId);
    if (this.watch.news) this.chooseLevel(this.watch.news);
    this.hadFocus = Boolean(this.shadowRoot?.activeElement);
  }

  /** Each news once. Old ones say nothing about a command that failed after them. */
  private noteNews(): void {
    const { news } = this.watch;
    if (!news || news === this.notedNews) return;
    this.notedNews = news;
    const { displays } = news;
    this.changes.noteDisplays(displays);
    this.marginSaves.noteDisplays(displays);
    this.markSaves.noteDisplays(displays);
    this.pauseSaves.noteDisplays(displays);
    this.ruleSaves.noteDisplays(displays);
  }

  protected updated(): void {
    if (this.leftRuleId && this.details) {
      void this.details.focusRule(this.leftRuleId);
      this.leftRuleId = "";
      return;
    }
    const isLost = this.hadFocus && !this.shadowRoot?.activeElement;
    if (!this.hasMoved && !isLost) return;
    const target = this.focusTarget();
    // The displays may not be there yet.
    if (!target) return;
    this.hasMoved = false;
    void this.moveFocus(target);
  }

  /** Opens the only display, and leaves one that is gone. */
  private chooseLevel({ displays, error }: DisplaysNews): void {
    const opened = displays.find(({ deviceId }) => deviceId === this.openedId);
    if (opened) this.openedName = opened.name;
    if (error) {
      this.openedRule = undefined;
      this.noteLoss();
      return;
    }
    this.hasList ||= displays.length > 1;
    if (this.openedId && !opened) this.leaveGone();
    const [first] = displays;
    if (first && !this.hasList && !this.openedId) {
      this.openedId = first.deviceId;
      this.openedName = first.name;
    }
  }

  /** The details are gone while the file cannot be read, and their input with them. */
  private noteLoss(): void {
    if (this.unsaved.size === 0) return;
    this.unsaved.clear();
    this.notice = strings.displays.lost(this.openedName);
  }

  private leaveGone(): void {
    const { gone, goneUnsaved } = strings.displays;
    const text = this.unsaved.size > 0 ? goneUnsaved : gone;
    this.notice = this.openedName && text(this.openedName);
    this.openedId = "";
    this.openedName = "";
    this.openedRule = undefined;
    this.unsaved.clear();
  }

  private enter(deviceId: string): void {
    this.notice = "";
    this.openedId = deviceId;
    this.lastId = deviceId;
    this.hasMoved = true;
  }

  private onOpen(event: OdsEvent<"display-open">): void {
    this.enter(event.detail.deviceId);
  }

  private onUnsaved(event: OdsEvent<"unsaved-input">): void {
    const { part, isUnsaved } = event.detail;
    if (isUnsaved) this.unsaved.add(part);
    else this.unsaved.delete(part);
  }

  /** Whether the user can go somewhere else, or wants to although something is not saved. */
  public mayLeave(): boolean {
    return this.mayLose([...this.unsaved]);
  }

  /** Asks if there are parts whose input is not stored. */
  private mayLose(parts: string[]): boolean {
    if (parts.length === 0) return true;
    const isOnItsWay = parts.every((part) => part === "rule" && this.isSaving);
    const { leave, leaveSaving } = strings.displays;
    return window.confirm(isOnItsWay ? leaveSaving : leave(this.openedName));
  }

  /** Whether the rule on the open page is on its way. */
  private get isSaving(): boolean {
    const { openedRule, openedId, ruleSaves } = this;
    if (!openedRule?.hasSent) return false;
    return ruleSaves.ofRule(openedId, openedRule.id).isSaving;
  }

  private onEditRule(event: OdsEvent<"rule-edit">): void {
    this.notice = "";
    this.openedRule = { id: event.detail.ruleId };
    this.hasMoved = true;
  }

  /** The details behind the page keep what was typed there. */
  private leaveRule(): void {
    const isUnsaved = this.unsaved.has("rule");
    if (this.mayLose(isUnsaved ? ["rule"] : [])) this.closeRule();
  }

  private closeRule(): void {
    if (!this.openedRule) return;
    const { id, hasSent } = this.openedRule;
    // The page can close by itself while the user is somewhere else.
    const isHere = this.shadowRoot?.activeElement || hasNoFocus();
    if (isHere) this.leftRuleId = id;
    this.openedRule = undefined;
    this.unsaved.delete("rule");
    // Nobody saw the others, and the user gave up only this one.
    if (hasSent) this.ruleSaves.forgetFailure(this.openedId, id);
  }

  private goBack(): void {
    if (!this.mayLeave()) return;
    // They are about pixels that the user gave up, or rules that may be gone.
    this.marginSaves.forgetFailure(this.openedId);
    this.ruleSaves.forgetFailure(this.openedId);
    this.unsaved.clear();
    this.notice = "";
    this.openedId = "";
    this.hasMoved = true;
  }

  /** What is open inside keeps its Escape to itself. */
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const isHere = event.composedPath().includes(this) || hasNoFocus();
    const isUnused =
      !event.defaultPrevented && !event.repeat && !event.isComposing;
    if (event.key !== "Escape" || !isHere || !isUnused) return;
    const hasLevelAbove = this.openedRule !== undefined || this.hasList;
    if (!this.openedId || !hasLevelAbove) return;
    // A field stores what was typed once it loses the focus.
    const focused = focusedElement();
    focused?.blur();
    if (this.openedRule) {
      this.leaveRule();
      if (this.openedRule) focused?.focus();
      return;
    }
    this.goBack();
    if (this.openedId) focused?.focus();
  };

  /** The details, what happened to them, or the row that was open. */
  private focusTarget(): LitElement | HTMLElement | undefined {
    if (this.rulePage) return this.rulePage;
    if (this.details) return this.details;
    const root = this.shadowRoot;
    const notice = root?.querySelector<HTMLElement>(".notice");
    if (notice) return notice;
    const rows = [...(root?.querySelectorAll("ods-display-overview") ?? [])];
    const last = rows.find(({ display }) => display.deviceId === this.lastId);
    return last ?? rows[0];
  }

  private async moveFocus(target: LitElement | HTMLElement): Promise<void> {
    if (!(target instanceof LitElement)) {
      focusOnce(target);
      return;
    }
    await target.updateComplete;
    // The way back is above the title.
    const start = this.shadowRoot?.querySelector(".back") ?? target;
    start.scrollIntoView({ block: "nearest" });
    target.focus();
  }

  private async onChange(
    display: ScheduledDisplay,
    event: OdsEvent<"schedule-change">
  ): Promise<void> {
    const { hass, changes } = this;
    if (!hass) return;
    const failure = await changes.send(hass, display, event.detail.changes);
    this.tellIfLeft(display, failure, changes);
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
    this.tellIfLeft(display, failure, marginSaves);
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
    this.tellIfLeft(display, failure, markSaves);
  }

  private async onPauseChange(
    display: ScheduledDisplay,
    event: OdsEvent<"pause-change">
  ): Promise<void> {
    const { hass, pauseSaves } = this;
    if (!hass) return;
    const { change } = event.detail;
    const failure = await pauseSaves.send(hass, display.deviceId, change);
    this.tellIfLeft(display, failure, pauseSaves);
  }

  /** From the list of the rules, or from the page of one. */
  private async onRuleChange(
    display: ScheduledDisplay,
    event: OdsEvent<"rule-change">
  ): Promise<void> {
    const { hass, ruleSaves, openedRule } = this;
    if (!hass) return;
    // A new change in the list takes the place of what is said there.
    if (openedRule) openedRule.hasSent = true;
    else ruleSaves.forgetFailure(display.deviceId);
    const { change } = event.detail;
    const failure = await ruleSaves.send(hass, display.deviceId, change);
    // Meanwhile the user can have left the page, or opened it again.
    const isSamePage =
      openedRule !== undefined && openedRule === this.openedRule;
    if (!failure && isSamePage) this.closeRule();
    this.tellIfLeft(display, failure, ruleSaves);
  }

  /** The details say it as long as they are there. What the page told is not said there again. */
  private tellIfLeft(
    display: ScheduledDisplay,
    failure: string,
    saves: { forgetFailure: (deviceId: string) => void }
  ): void {
    const isOpen = this.isConnected && this.openedId === display.deviceId;
    if (!failure || isOpen) return;
    const text = strings.displays.about(display.name, failure);
    this.tell?.({ type: "warning", text });
    saves.forgetFailure(display.deviceId);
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

  /** A display with the changes that are on their way. */
  private asShown(display: ScheduledDisplay): ScheduledDisplay {
    const changed = this.markSaves.applyTo(this.changes.applyTo(display));
    return this.ruleSaves.applyTo(changed);
  }

  private renderNotice(): TemplateResult | typeof nothing {
    if (!this.notice) return nothing;
    return html`
      <ha-alert class="notice" alert-type="warning">${this.notice}</ha-alert>
    `;
  }

  private renderBack(): TemplateResult {
    return html`
      <button type="button" class="text-button back" @click=${this.goBack}>
        <ha-icon icon="mdi:chevron-left"></ha-icon>
        ${strings.displays.back}
      </button>
    `;
  }

  private renderRow(display: ScheduledDisplay): TemplateResult {
    return html`
      <li>
        <ods-display-overview
          .hass=${this.hass}
          .display=${this.asShown(display)}
          .dashboards=${this.dashboards}
          @display-open=${this.onOpen}
        ></ods-display-overview>
      </li>
    `;
  }

  private renderDetails(display: ScheduledDisplay): TemplateResult {
    const arePausesLost = Boolean(this.watch.news?.pausesError);
    const pauseSave = this.pauseSaves.of(display.deviceId);
    const details = html`
      <ods-display-details
        ?hidden=${this.openedRule !== undefined}
        data-display=${display.deviceId}
        .hass=${this.hass}
        .display=${this.asShown(display)}
        .dashboards=${this.dashboards}
        .tell=${this.tell}
        .failure=${this.changes.failureOf(display.deviceId)}
        .marginSave=${this.marginSaves.of(display.deviceId)}
        .markFailure=${this.markSaves.of(display.deviceId).failure}
        .pauseSave=${arePausesLost ? undefined : pauseSave}
        .ruleSave=${this.ruleSaves.of(display.deviceId)}
        @unsaved-input=${this.onUnsaved}
        @rule-change=${(event: OdsEvent<"rule-change">) =>
          this.onRuleChange(display, event)}
        @rule-edit=${this.onEditRule}
        @pause-change=${(event: OdsEvent<"pause-change">) =>
          this.onPauseChange(display, event)}
        @battery-mark-change=${(event: OdsEvent<"battery-mark-change">) =>
          this.onBatteryMarkChange(display, event)}
        @margins-save=${(event: OdsEvent<"margins-save">) =>
          this.onMarginsSave(display, event)}
        @schedule-change=${(event: OdsEvent<"schedule-change">) =>
          this.onChange(display, event)}
      ></ods-display-details>
    `;
    return html`
      ${this.hasList && !this.openedRule ? this.renderBack() : nothing}
      ${keyed(display.deviceId, details)} ${this.renderRulePage(display)}
    `;
  }

  private renderRulePage(
    display: ScheduledDisplay
  ): TemplateResult | typeof nothing {
    if (!this.openedRule) return nothing;
    const { id } = this.openedRule;
    return html`
      <ods-rule-page
        .hass=${this.hass}
        .display=${this.asShown(display)}
        .dashboards=${this.dashboards}
        .ruleId=${id}
        .save=${this.ruleSaves.ofRule(display.deviceId, id)}
        @unsaved-input=${this.onUnsaved}
        @rule-change=${(event: OdsEvent<"rule-change">) =>
          this.onRuleChange(display, event)}
        @rule-stored=${this.closeRule}
        @page-leave=${this.leaveRule}
      ></ods-rule-page>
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
    const opened = news.displays.find(
      ({ deviceId }) => deviceId === this.openedId
    );
    if (opened) return this.renderDetails(opened);
    return html`
      <ul class="list">
        ${repeat(
          news.displays,
          ({ deviceId }) => deviceId,
          (display) => this.renderRow(display)
        )}
      </ul>
    `;
  }

  protected render(): TemplateResult {
    return html`
      ${this.renderRefused()} ${this.renderPausesLost()} ${this.renderNotice()}
      ${this.renderDisplays()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-settings-displays": OdsSettingsDisplays;
  }
}
