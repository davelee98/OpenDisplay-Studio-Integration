import {
  css,
  html,
  LitElement,
  nothing,
  svg,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { DeliveryMessage } from "./delivery-status";
import { DeliveryWatch } from "./delivery-watch";
import { afterSendText } from "./display-pause";
import { emit } from "./events";
import { sendRow } from "./last-sends";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import { clockOf, momentText } from "./moment-text";
import {
  loadProblem,
  nextDashboard,
  resendProblem,
  uprightPlacement,
  type PictureProblem,
} from "./sent-picture";
import { strings } from "./strings";
import * as api from "./studio-api";
import { baseStyles, chromeStyles } from "./studio-styles";
import type {
  HomeAssistant,
  LastSend,
  ScheduledDisplay,
  SentPicture,
} from "./types";

/** A picture that is loaded, and the size it has. */
interface LoadedPicture extends SentPicture {
  width: number;
  height: number;
}

const measured = async (sent: SentPicture): Promise<LoadedPicture> => {
  const image = new Image();
  image.src = sent.picture;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  return { ...sent, width, height };
};

/**
 * Shows the picture of one of the last sends to a display, and sends exactly that one again.
 * It stays open then, to say what became of it. The owner only hears that it was closed.
 */
@customElement("ods-sent-picture")
export class OdsSentPicture extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      /* The button and what became of the picture stay in view on a phone. */
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(620px, 100%);
        overflow: hidden;
      }
      .dialog h2 {
        overflow-wrap: anywhere;
      }
      .dialog header {
        align-items: start;
        gap: 10px;
      }
      header p {
        margin: 4px 0 0;
        color: var(--studio-muted);
        font-size: 13px;
      }
      .icon-button {
        flex: none;
      }
      .body {
        flex: 0 1 auto;
        min-height: 0;
        overflow: auto;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
        padding: 6px 20px 16px;
        font-size: 13px;
        line-height: 1.5;
        overflow-wrap: anywhere;
      }
      .body p {
        margin: 0;
      }
      .note {
        color: var(--studio-muted);
        font-size: 12px;
      }
      svg {
        display: block;
        justify-self: center;
        /* As high as fits, and no wider than its shape allows then. */
        max-width: min(100%, min(46vh, 420px) * var(--shape));
        height: auto;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
      }
      header,
      .outcome,
      footer {
        flex: none;
      }
      .outcome ha-alert {
        display: block;
        margin: 0 20px 14px;
        font-size: 13px;
        overflow-wrap: anywhere;
      }
      .place {
        display: grid;
        place-items: center;
        min-height: 160px;
        color: var(--studio-muted);
      }
      @media (max-width: 600px) {
        .scrim {
          padding: 10px;
        }
      }
      @media (max-height: 520px) {
        .dialog {
          display: block;
          overflow: auto;
        }
      }
    `,
  ];

  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public display!: ScheduledDisplay;
  /** The entry as it is now, or as it was last if it left the list. */
  @property({ attribute: false }) public send!: LastSend;

  @state() private shown?: LoadedPicture;
  @state() private isLoading = false;
  @state() private isSending = false;
  /** The picture was sent from here, and was not left out for a newer one. */
  @state() private hasSent = false;
  @state() private problem?: PictureProblem;

  protected readonly modal = new ModalDialog(this, () => this.close());
  /** What became of the picture that was sent from here. */
  private readonly delivery = new DeliveryWatch(() => this.requestUpdate());

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.delivery.pause();
  }

  protected firstUpdated(): void {
    void this.load();
  }

  protected updated(changed: PropertyValues<this>): void {
    if (!this.isConnected) return;
    const { deviceId } = this.display;
    // The picture counts as one of no dashboard, as in the backend.
    this.delivery.follow(this.hass, { id: "", display: { deviceId } });
    if (changed.size > 0 && !this.shadowRoot?.activeElement) this.modal.focus();
  }

  private close(): void {
    emit(this, "sent-picture-close");
  }

  private async load(): Promise<void> {
    const { hass, display, send } = this;
    this.isLoading = true;
    this.hasSent = false;
    this.problem = undefined;
    this.shown = undefined;
    try {
      const sent = await api.sentPicture(hass, display.deviceId, send.id);
      this.shown = await measured(sent);
    } catch (error) {
      this.problem = loadProblem(error);
    }
    this.isLoading = false;
  }

  private async resend(): Promise<void> {
    const { hass, display, send, shown } = this;
    if (!shown || this.isSending || !display.isLoaded) return;
    this.isSending = true;
    this.hasSent = false;
    this.problem = undefined;
    const pending = this.delivery.beginSend();
    try {
      const answer = await api.resendPicture(
        hass,
        display.deviceId,
        send.id,
        shown.digest
      );
      pending.answer({ ...answer, sourcePrompts: [] }, true);
      this.hasSent = true;
    } catch (error) {
      this.problem = resendProblem(error);
    }
    this.isSending = false;
  }

  /** What became of the picture that was sent from here, and what follows it. */
  private get outcome(): DeliveryMessage | undefined {
    if (!this.hasSent) return undefined;
    const message = this.delivery.message(this.hass);
    if (!message) return undefined;
    const { isSentThere } = this.delivery;
    const following = afterSendText(this.display, "", isSentThere);
    const text = following ? `${message.text}. ${following}` : message.text;
    return { ...message, text };
  }

  private renderHeader(): TemplateResult {
    const clock = clockOf(this.hass);
    const { dashboard } = sendRow(this.send, this.hass.states, clock);
    const { of } = strings.displays.sentPicture;
    const time = momentText(this.shown?.at ?? this.send.at, clock);
    return html`
      <header>
        <div>
          <h2 id="sent-picture-title">${dashboard}</h2>
          <p>${of(time, this.display.name)}</p>
        </div>
        <button
          class="icon-button"
          aria-label=${strings.common.close}
          @click=${this.close}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </header>
    `;
  }

  private renderPicture(): TemplateResult | typeof nothing {
    const { shown } = this;
    if (!shown) {
      return this.isLoading
        ? html`
            <p class="place">${strings.displays.sentPicture.loading}</p>
          `
        : nothing;
    }
    const { width, height, transform } = uprightPlacement(
      shown,
      shown.rotation
    );
    return html`
      <svg
        role="img"
        aria-label=${strings.displays.sentPicture.picture}
        style=${`--shape: ${width / height}`}
        viewBox=${`0 0 ${width} ${height}`}
        width=${width}
      >
        ${svg`<image
          href=${shown.picture}
          width=${shown.width}
          height=${shown.height}
          transform=${transform}
        ></image>`}
      </svg>
    `;
  }

  /** What became of it then. */
  private renderFate(): TemplateResult {
    const { sentence, note } = sendRow(
      this.send,
      this.hass.states,
      clockOf(this.hass)
    );
    return html`
      <div>
        <p>${sentence}</p>
        ${
          note
            ? html`
                <p class="note">${note}</p>
              `
            : nothing
        }
      </div>
    `;
  }

  /** What the button does, or why it does nothing. */
  private renderPlan(): TemplateResult | typeof nothing {
    const { shown, display, problem } = this;
    if (!shown || (problem && problem.next !== "again")) return nothing;
    const { exact, returns, unreachable } = strings.displays.sentPicture;
    if (!display.isLoaded) {
      return html`
        <p class="note">${unreachable}</p>
      `;
    }
    const time = momentText(shown.at, clockOf(this.hass));
    const next = this.hasSent ? undefined : nextDashboard(display);
    const texts = [exact(display.name, time), ...(next ? [returns(next)] : [])];
    return html`
      <p class="note">${texts.join(" ")}</p>
    `;
  }

  private renderOutcome(): TemplateResult {
    const { problem, outcome } = this;
    const said = problem ? { type: "warning", text: problem.text } : outcome;
    return html`
      <div class="outcome" role="status">
        ${
          said
            ? html`
                <ha-alert alert-type=${said.type}>${said.text}</ha-alert>
              `
            : nothing
        }
      </div>
    `;
  }

  /** One button for all that can be done, so the focus stays where it is. */
  private renderAction(): TemplateResult | typeof nothing {
    const { problem, shown, isSending } = this;
    const { showNewer, tryAgain, resend } = strings.displays.sentPicture;
    if (problem?.next === "none") return nothing;
    const doesLoad = !shown || problem?.next === "newer";
    const label = problem?.next === "newer" ? showNewer : tryAgain;
    if (doesLoad && !problem) return nothing;
    const send = isSending ? strings.header.sendingToDevice : resend;
    return html`
      <ha-button
        appearance="filled"
        aria-busy=${isSending ? "true" : "false"}
        .disabled=${!doesLoad && !this.display.isLoaded}
        @click=${doesLoad ? this.load : this.resend}
      >
        ${doesLoad ? label : send}
      </ha-button>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <dialog class="scrim" tabindex="-1" aria-labelledby="sent-picture-title">
        <section class="dialog">
          ${this.renderHeader()}
          <div class="body">
            ${this.renderPicture()} ${this.renderFate()} ${this.renderPlan()}
          </div>
          ${this.renderOutcome()}
          <footer>
            <ha-button appearance="plain" @click=${this.close}>
              ${strings.common.close}
            </ha-button>
            ${this.renderAction()}
          </footer>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-sent-picture": OdsSentPicture;
  }
}
