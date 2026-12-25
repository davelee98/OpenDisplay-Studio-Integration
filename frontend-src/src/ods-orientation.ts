import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { CARD_NUMBERS, rotationForNumber, type CardNumber } from "./dashboards";
import type { Size } from "./display-shape";
import { codeFrom, messageFrom } from "./error-message";
import { emit } from "./events";
import { strings } from "./strings";
import * as api from "./studio-api";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { DisplayDevice, HomeAssistant } from "./types";

/** `answered` is `closed` with a word about the card, which is still on the display. */
type Step = "closed" | "offer" | "question" | "answered";

/** The longer side of the drawn card, and the least that keeps its four buttons apart. */
const CARD_SIDE = 220;
const SHORTEST_SIDE = 108;

const cardSize = ({ width, height }: Size): Size => {
  const scale = CARD_SIDE / Math.max(width, height);
  return {
    width: Math.max(SHORTEST_SIDE, width * scale),
    height: Math.max(SHORTEST_SIDE, height * scale),
  };
};

/**
 * Finds out which way up a display hangs. It sends a card with a number in each corner, asks
 * which one is at the top left, and reports the rotation with `rotation-found`. It needs only
 * the display and knows nothing of a dashboard. Nothing is sent before the user says so.
 */
@customElement("ods-orientation")
export class OdsOrientation extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: block;
      }
      p {
        margin: 0;
        font-size: 14px;
      }
      .start .hint:not(:empty) {
        margin-top: 10px;
      }
      .panel {
        display: grid;
        justify-items: start;
        gap: 10px;
        grid-template-columns: minmax(0, 1fr);
        padding: 14px;
        border: 1px solid var(--studio-border);
        border-radius: 11px;
        background: var(--studio-surface);
      }
      .panel:focus {
        outline: none;
      }
      .panel:focus-visible {
        border-color: var(--studio-accent);
      }
      .question {
        display: grid;
        gap: 10px;
      }
      .hint {
        color: var(--studio-muted);
        font-size: 12px;
      }
      ha-alert {
        width: 100%;
      }
      /* The card is a picture: its corners stay where they are in a right-to-left page. */
      .card {
        direction: ltr;
        display: grid;
        grid-template-columns: auto auto;
        place-content: space-between;
        padding: 6px;
        border: 2px solid var(--studio-text);
        border-radius: 6px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .card button {
        width: 44px;
        height: 44px;
        padding: 0;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 20px;
        font-weight: 700;
      }
      .card button:hover,
      .card button:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        outline: 0;
      }
      /* The numbers go clockwise, and so does the focus. */
      .card button:nth-child(3) {
        grid-area: 2 / 2;
      }
      .card button:nth-child(4) {
        grid-area: 2 / 1;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  /** The display that gets the card; without one Studio says that it is not available. */
  @property({ attribute: false }) public device?: DisplayDevice;

  @state() private step: Step = "closed";
  @state() private sending = false;
  @state() private error = "";
  /** The answer to a send counts only as long as nothing else happened. */
  private round = 0;
  /** What gets the focus once it is shown, after the button that had it is gone. */
  private focusNext = "";

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("device")) return;
    if (changed.get("device")?.id !== this.device?.id) this.go("closed");
  }

  protected updated(): void {
    if (!this.focusNext) return;
    this.renderRoot.querySelector<HTMLElement>(this.focusNext)?.focus();
    this.focusNext = "";
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.go("closed");
  }

  /** Shows another step and forgets a send that is on its way. */
  private go(step: Step): void {
    this.round += 1;
    this.step = step;
    this.sending = false;
    this.error = "";
  }

  private open(): void {
    this.go("offer");
    this.focusNext = ".panel";
  }

  private cancel(): void {
    this.go("closed");
    this.focusNext = ".start ha-button";
  }

  private answer(number: CardNumber): void {
    this.go("answered");
    this.focusNext = ".start ha-button";
    emit(this, "rotation-found", { rotation: rotationForNumber(number) });
  }

  private async send(): Promise<void> {
    if (!this.hass || !this.device || this.sending) return;
    this.round += 1;
    const { round } = this;
    this.sending = true;
    this.error = "";
    // The button is disabled now and would lose the focus to the page.
    this.focusNext = ".panel";
    try {
      await api.sendOrientationCard(this.hass, this.device.id);
      if (round === this.round) this.step = "question";
    } catch (error) {
      if (round === this.round) this.error = this.reasonFrom(error);
    } finally {
      if (round === this.round) this.sending = false;
    }
  }

  private reasonFrom(error: unknown): string {
    const text = strings.orientation;
    return codeFrom(error) === "no_device"
      ? text.notAvailable
      : messageFrom(error, text.failed);
  }

  private renderStart(): TemplateResult {
    const text = strings.orientation;
    return html`
      <div class="start">
        <ha-button appearance="plain" @click=${this.open}>
          ${text.start}
        </ha-button>
        <p
          class="hint"
          role="status"
          .textContent=${this.step === "answered" ? text.answered : ""}
        ></p>
      </div>
    `;
  }

  private renderOffer(device: DisplayDevice): TemplateResult {
    const text = strings.orientation;
    return html`
      <p>${text.offer(device.name)}</p>
      <p class="hint">${text.replaces}</p>
    `;
  }

  private renderQuestion(device: DisplayDevice): TemplateResult {
    const text = strings.orientation;
    const { width, height } = cardSize(device);
    return html`
      <p id="question"><strong>${text.question}</strong></p>
      <p class="hint">${text.asleep}</p>
      <div
        class="card"
        role="group"
        aria-labelledby="question"
        style=${`width:${width}px;height:${height}px`}
      >
        ${CARD_NUMBERS.map(
          (number) => html`
            <button type="button" @click=${() => this.answer(number)}>
              ${number}
            </button>
          `
        )}
      </div>
    `;
  }

  private renderError(): TemplateResult | typeof nothing {
    if (!this.error) return nothing;
    return html`
      <ha-alert alert-type="error" role="alert">${this.error}</ha-alert>
    `;
  }

  private get sendLabel(): string {
    const text = strings.orientation;
    if (this.sending) return text.sending;
    return this.step === "question" ? text.sendAgain : text.send;
  }

  private renderPanel(device: DisplayDevice): TemplateResult {
    const isAsking = this.step === "question";
    return html`
      <section
        class="panel"
        tabindex="-1"
        aria-label=${strings.orientation.title}
      >
        <div class="question" aria-live="polite">
          ${isAsking ? this.renderQuestion(device) : this.renderOffer(device)}
        </div>
        ${this.renderError()}
        <div class="actions">
          <ha-button
            appearance=${isAsking ? "plain" : "filled"}
            .disabled=${this.sending}
            @click=${this.send}
          >
            ${this.sendLabel}
          </ha-button>
          <ha-button appearance="plain" @click=${this.cancel}>
            ${strings.common.cancel}
          </ha-button>
        </div>
      </section>
    `;
  }

  protected render(): TemplateResult {
    const { device, step } = this;
    if (!device) {
      return html`
        <p class="hint">${strings.orientation.notAvailable}</p>
      `;
    }
    const isOpen = step === "offer" || step === "question";
    return isOpen ? this.renderPanel(device) : this.renderStart();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-orientation": OdsOrientation;
  }
}
