import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { pauseChoices, pausedText } from "./display-pause";
import type { DisplaySave } from "./display-saves";
import { emit } from "./events";
import { clockOf } from "./moment-text";
import { REOPEN_GUARD_MS } from "./ods-popover";
import { strings } from "./strings";
import {
  baseStyles,
  popoverEntryStyles,
  settingsStyles,
} from "./studio-styles";
import type { HomeAssistant, PauseChange, ScheduledDisplay } from "./types";

interface PauseButton {
  label: string;
  /** What it does, for those who only hear the button. The name of the display follows. */
  spoken?: string;
  icon: string;
  press: (event: Event) => void;
  opensMenu?: boolean;
}

const POPOVER_WIDTH = 270;

/** Pauses a display for a while, or says until when it is paused, and changes or ends that. */
@customElement("ods-display-pause")
export class OdsDisplayPause extends LitElement {
  static styles = [
    baseStyles,
    popoverEntryStyles,
    settingsStyles,
    css`
      :host {
        display: grid;
        gap: 8px;
        min-width: 0;
      }
      p {
        margin: 0;
      }
      .state {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px 8px;
      }
      .state.paused {
        padding: 8px 8px 8px 12px;
        border-radius: 10px;
        background: var(--studio-accent-soft);
      }
      .state p {
        flex: 1 1 140px;
        min-width: 0;
        overflow-wrap: anywhere;
        font-size: 13px;
        font-weight: 700;
      }
      .state p:empty {
        position: absolute;
      }
      .change {
        min-height: 34px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 12px;
        border: 1px solid var(--studio-border);
        border-radius: 999px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 12px;
        font-weight: 600;
      }
      .change:hover {
        border-color: var(--studio-accent);
      }
      .change[aria-disabled="true"] {
        opacity: 0.5;
        cursor: default;
      }
      .change ha-icon {
        --mdc-icon-size: 16px;
        width: 16px;
        height: 16px;
      }
      .effect {
        margin-top: 8px;
        color: var(--studio-muted);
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
  @property({ attribute: false }) public save!: DisplaySave;
  /** Whether a picture waits for the display or is being sent, which a pause does not stop. */
  @property({ type: Boolean }) public isPictureOnItsWay = false;

  /** Where the button is on screen while the lengths are shown. */
  @state() private anchor?: DOMRect;
  @query(".change") private button?: HTMLElement;
  @query(".popover-entry") private firstLength?: HTMLElement;

  private closedAt = 0;
  /** What had the focus before the display was paused or resumed. */
  private lastFocus?: Element | null;

  protected willUpdate(changed: PropertyValues<this>): void {
    this.lastFocus = undefined;
    const before = changed.get("display");
    if (!before || Boolean(before.pause) === Boolean(this.display.pause)) {
      return;
    }
    this.lastFocus = this.shadowRoot?.activeElement;
    // It was paused somewhere else while the user chose for how long.
    this.anchor = undefined;
  }

  /** The control that had the focus is gone with the old state. */
  protected updated(): void {
    if (this.lastFocus && !this.lastFocus.isConnected) this.button?.focus();
  }

  private async open(event: Event): Promise<void> {
    const isJustClosed = Date.now() - this.closedAt < REOPEN_GUARD_MS;
    if (this.save.isSaving || isJustClosed) return;
    const button = event.currentTarget as HTMLElement;
    this.anchor = button.getBoundingClientRect();
    await this.updateComplete;
    this.firstLength?.focus();
  }

  private close(): void {
    this.closedAt = Date.now();
    this.anchor = undefined;
  }

  private change(change: PauseChange): void {
    this.anchor = undefined;
    if (!this.save.isSaving) emit(this, "pause-change", { change });
  }

  private pauseFor(minutes: number | null): void {
    const replaces = this.display.pause;
    this.change({ type: "pause", minutes, replaces });
  }

  private resume(): void {
    this.change({ type: "resume" });
  }

  private renderLengths(): TemplateResult | typeof nothing {
    if (!this.anchor) return nothing;
    const text = strings.displays.pause;
    const isPaused = this.display.pause !== null;
    const help = isPaused
      ? text.fromNow
      : `${text.effect} ${text.mayArrive} ${text.limits}`;
    return html`
      <ods-popover
        .heading=${isPaused ? text.changePause : text.open}
        .anchor=${this.anchor}
        .width=${POPOVER_WIDTH}
        @popover-close=${this.close}
      >
        ${pauseChoices(this.hass.language).map(
          ({ value: minutes, label }) => html`
            <button
              type="button"
              class="popover-entry"
              @click=${() => this.pauseFor(minutes)}
            >
              ${label}
            </button>
          `
        )}
        <p class="effect">${help}</p>
      </ods-popover>
    `;
  }

  private renderButton({
    label,
    spoken = label,
    icon,
    press,
    opensMenu = false,
  }: PauseButton): TemplateResult {
    // With `disabled` it would lose the focus. A press while something is stored does nothing.
    return html`
      <button
        type="button"
        class="change"
        aria-label=${`${spoken}: ${this.display.name}`}
        aria-haspopup=${opensMenu ? "dialog" : nothing}
        aria-disabled=${this.save.isSaving ? "true" : "false"}
        @click=${press}
      >
        <ha-icon icon=${icon}></ha-icon>
        ${label}
      </button>
    `;
  }

  private renderButtons(): TemplateResult {
    const text = strings.displays.pause;
    if (!this.display.pause) {
      return this.renderButton({
        label: text.open,
        icon: "mdi:pause",
        press: this.open,
        opensMenu: true,
      });
    }
    return html`
      ${this.renderButton({
        label: text.resume,
        icon: "mdi:play",
        press: this.resume,
      })}
      ${this.renderButton({
        label: text.change,
        spoken: text.changePause,
        icon: "mdi:timer-edit-outline",
        press: this.open,
        opensMenu: true,
      })}
    `;
  }

  /** What a pause means, while there is one. */
  private renderEffect(): TemplateResult | typeof nothing {
    if (!this.display.pause) return nothing;
    const { effect, mayArrive } = strings.displays.pause;
    const text = this.isPictureOnItsWay ? `${effect} ${mayArrive}` : effect;
    return html`
      <p class="field-help">${text}</p>
    `;
  }

  private renderFailure(): TemplateResult | typeof nothing {
    const { failure } = this.save;
    if (!failure) return nothing;
    return html`
      <ha-alert alert-type="error">${failure}</ha-alert>
    `;
  }

  protected render(): TemplateResult {
    const isPaused = this.display.pause !== null;
    const text = pausedText(this.display, clockOf(this.hass));
    return html`
      <div class=${classMap({ state: true, paused: isPaused })}>
        <p role="status" .textContent=${text}></p>
        ${this.renderButtons()}
      </div>
      ${this.renderEffect()} ${this.renderFailure()} ${this.renderLengths()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-display-pause": OdsDisplayPause;
  }
}
