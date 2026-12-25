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
 * After a send from the editor: offers to keep the display up to date with the dashboard, and
 * says so if it is kept up to date with another one, which then comes back.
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
  /** Says in the page what became of a change after this offer is gone. */
  @property({ attribute: false }) public tell?: (news: GuideNews) => void;
  /** Whether it was sent as it is stored, as Ready, and was not changed since. */
  @property({ type: Boolean }) public canKeep = false;

  @state() private isSaving = false;
  @state() private isAccepted = false;
  @state() private failure = "";

  @query(".hint-text") private text?: HTMLElement;

  private readonly watch = new DisplayWatch(this);

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("sent")) return;
    this.isSaving = false;
    this.isAccepted = false;
    this.failure = "";
  }

  private close(): void {
    emit(this, "update-offer-close");
  }

  private async keep(): Promise<void> {
    const { hass, sent } = this;
    const { deviceId } = sent.display;
    const name = this.watch.find(deviceId)?.name ?? "";
    if (!hass || !deviceId || this.isSaving) return;
    this.isSaving = true;
    this.isAccepted = true;
    this.failure = "";
    let failure = "";
    try {
      const changes = { dashboardId: sent.id, automatic: true };
      await api.setDisplaySchedule(hass, deviceId, changes);
    } catch (error) {
      failure = scheduleFailure(error);
    }
    // The editor was left, or another picture was sent meanwhile.
    if (sent !== this.sent || !this.isConnected) {
      const text = strings.displays.about(name, failure);
      if (failure) this.tell?.({ type: "warning", text });
      return;
    }
    this.isSaving = false;
    this.failure = failure;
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

  private renderButton(display: ScheduledDisplay): TemplateResult {
    return html`
      <div class="actions">
        <ha-button
          appearance="filled"
          aria-busy=${this.isSaving ? "true" : "false"}
          @click=${this.keep}
        >
          <span class="label">
            ${strings.displays.offer.keep(display.name)}
          </span>
        </ha-button>
      </div>
    `;
  }

  private renderOffer(
    display: ScheduledDisplay
  ): TemplateResult | typeof nothing {
    const text = strings.displays.offer;
    const { sent, failure } = this;
    const returning = returningDashboard(display, sent.id);
    const replaced = replacedDashboard(display, sent.id);
    if (!returning && !this.canKeep) return nothing;
    const lead = returning ? text.returns(display.name, returning) : text.ask;
    return this.renderHint(
      "info",
      html`
        ${
          failure
            ? html`
                <p role="alert">${failure}</p>
              `
            : nothing
        }
        <p>${lead}</p>
        ${
          replaced && !returning
            ? html`
                <p>${text.replaces(display.name, replaced)}</p>
              `
            : nothing
        }
      `,
      this.canKeep ? this.renderButton(display) : nothing
    );
  }

  protected render(): TemplateResult | typeof nothing {
    const display = this.watch.find(this.sent.display.deviceId);
    if (!display || this.watch.news?.error) return nothing;
    const isKept = isKeptWith(display, this.sent.id);
    const isDone = isKept && this.isAccepted && !this.isSaving;
    if (isDone) {
      return this.renderHint(
        "success",
        strings.displays.offer.kept(display.name)
      );
    }
    return isKept && !this.isSaving ? nothing : this.renderOffer(display);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-update-offer": OdsUpdateOffer;
  }
}
