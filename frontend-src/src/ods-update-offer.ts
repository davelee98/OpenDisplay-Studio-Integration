import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import {
  isKeptWith,
  replacedDashboard,
  returningDashboard,
  scheduleFailure,
} from "./display-schedules";
import { DisplayWatch } from "./display-watch";
import { emit } from "./events";
import type { GuideNews } from "./guide-session";
import { strings } from "./strings";
import * as api from "./studio-api";
import { baseStyles, hintStyles } from "./studio-styles";
import type { Dashboard, HomeAssistant, ScheduledDisplay } from "./types";

/**
 * After a send from the editor: offers to keep the displays up to date with the dashboard, and
 * says which of them are kept up to date with another one, which then comes back. With several
 * displays, that is in the line of each as long as there are lines.
 */
@customElement("ods-update-offer")
export class OdsUpdateOffer extends LitElement {
  static styles = [
    baseStyles,
    hintStyles,
    css`
      :host {
        display: flex;
        justify-content: center;
      }
      .hint-text {
        max-height: 6em;
      }
      p {
        margin: 0;
      }
      .actions {
        display: flex;
        margin-top: 8px;
      }
      .label {
        display: block;
        white-space: normal;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  /** The dashboard as it was sent. */
  @property({ attribute: false }) public sent!: Dashboard;
  /** The displays that it was sent to. */
  @property({ attribute: false }) public deviceIds: string[] = [];
  /** Whether the page shows what became of the picture on each display. */
  @property({ type: Boolean }) public hasLines = false;
  /** Says in the page what became of a change after this offer is gone. */
  @property({ attribute: false }) public tell?: (news: GuideNews) => void;
  /** Whether it was sent as it is stored, as Ready, and was not changed since. */
  @property({ type: Boolean }) public canKeep = false;

  @state() private isSaving = false;
  @state() private isAccepted = false;
  /** Why it was not stored for some of the displays. */
  @state() private failures: string[] = [];

  @query(".hint-text") private text?: HTMLElement;

  private readonly watch = new DisplayWatch(this);

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("sent")) return;
    this.isSaving = false;
    this.isAccepted = false;
    this.failures = [];
  }

  /** Those that Home Assistant knows. */
  private get displays(): ScheduledDisplay[] {
    return this.deviceIds.flatMap((id) => this.watch.find(id) ?? []);
  }

  private close(): void {
    emit(this, "update-offer-close");
  }

  /** Why the display is not kept up to date, if that failed. */
  private async keepOne(
    hass: HomeAssistant,
    { deviceId, name }: ScheduledDisplay
  ): Promise<{ name: string; reason: string } | undefined> {
    try {
      const changes = { dashboardId: this.sent.id, automatic: true };
      await api.setDisplaySchedule(hass, deviceId, changes);
      return undefined;
    } catch (error) {
      return { name, reason: scheduleFailure(error) };
    }
  }

  private async keep(): Promise<void> {
    const { hass, sent } = this;
    const displays = this.displays.filter(
      (display) => !isKeptWith(display, sent.id)
    );
    if (!hass || displays.length === 0 || this.isSaving) return;
    this.isSaving = true;
    this.isAccepted = true;
    this.failures = [];
    const answers = await Promise.all(
      displays.map((display) => this.keepOne(hass, display))
    );
    const failed = answers.filter((answer) => answer !== undefined);
    const named = failed.map(({ name, reason }) =>
      strings.displays.about(name, reason)
    );
    // The editor was left, or another picture was sent meanwhile.
    if (sent !== this.sent || !this.isConnected) {
      for (const text of named) this.tell?.({ type: "warning", text });
      return;
    }
    this.isSaving = false;
    this.failures =
      displays.length > 1 ? named : failed.map(({ reason }) => reason);
    await this.keepFocus();
  }

  /** The button that had the focus is gone once the display is kept up to date. */
  private async keepFocus(): Promise<void> {
    const hadFocus = this.shadowRoot?.activeElement;
    await this.updateComplete;
    if (hadFocus && !hadFocus.isConnected) this.text?.focus();
  }

  private renderHint(
    type: "success" | "info",
    text: TemplateResult | string,
    actions: TemplateResult | typeof nothing = nothing
  ): TemplateResult {
    return html`
      <ha-alert
        class="hint"
        alert-type=${type}
        dismissable
        @alert-dismissed-clicked=${this.close}
      >
        <div class="hint-text" role="group" tabindex="0">${text}</div>
        ${actions}
      </ha-alert>
    `;
  }

  private renderButton(displays: ScheduledDisplay[]): TemplateResult {
    const { keep, keepSeveral } = strings.displays.offer;
    return html`
      <div class="actions">
        <ha-button
          appearance="filled"
          aria-busy=${this.isSaving ? "true" : "false"}
          @click=${this.keep}
        >
          <span class="label">
            ${displays.length > 1 ? keepSeveral : keep(displays[0].name)}
          </span>
        </ha-button>
      </div>
    `;
  }

  /** What the display is kept up to date with, or would be without the button. */
  private otherDashboard(display: ScheduledDisplay): string | undefined {
    const { returns, replaces } = strings.displays.offer;
    const returning = returningDashboard(display, this.sent.id);
    if (returning) {
      const isTold = this.deviceIds.length > 1 && this.hasLines;
      return isTold ? undefined : returns(display.name, returning);
    }
    const replaced = replacedDashboard(display, this.sent.id);
    return replaced && replaces(display.name, replaced);
  }

  private renderOffer(
    displays: ScheduledDisplay[]
  ): TemplateResult | typeof nothing {
    const isSingle = this.deviceIds.length === 1;
    const doesReturn =
      isSingle && returningDashboard(displays[0], this.sent.id) !== undefined;
    if (!doesReturn && !this.canKeep) return nothing;
    const texts = [
      ...(doesReturn ? [] : [strings.displays.offer.ask]),
      ...displays.flatMap((display) => this.otherDashboard(display) ?? []),
    ];
    return this.renderHint(
      "info",
      html`
        ${this.failures.map(
          (failure) => html`
            <p role="alert">${failure}</p>
          `
        )}
        ${texts.map(
          (text) => html`
            <p>${text}</p>
          `
        )}
      `,
      this.canKeep ? this.renderButton(displays) : nothing
    );
  }

  protected render(): TemplateResult | typeof nothing {
    const { displays } = this;
    if (displays.length === 0 || this.watch.news?.error) return nothing;
    // While it is being stored, the offer stays as it was.
    const open = this.isSaving
      ? displays
      : displays.filter((display) => !isKeptWith(display, this.sent.id));
    if (open.length > 0) return this.renderOffer(open);
    if (!this.isAccepted) return nothing;
    const names = displays.map(({ name }) => name).join(", ");
    return this.renderHint("success", strings.displays.offer.kept(names));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-update-offer": OdsUpdateOffer;
  }
}
