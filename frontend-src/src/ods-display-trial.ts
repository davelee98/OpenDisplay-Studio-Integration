import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { DrawnDashboard } from "./display-review";
import {
  loadPicture,
  sizeProblem,
  tryOn,
  type TrialPicture,
  type TriedPicture,
} from "./display-trial";
import { messageFrom } from "./error-message";
import { emit, type OdsEvent } from "./events";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import { PREVIEW_DELAY_MS } from "./preview-refresh";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { Dashboard, Display, DisplayDevice, HomeAssistant } from "./types";
import "./ods-display-picker";
import "./ods-note";

/**
 * Shows the dashboard it was opened with on any display the user chooses. The choice stays in
 * the dialog: nothing is applied, saved or sent, and the owner only hears that it was closed.
 */
@customElement("ods-display-trial")
export class OdsDisplayTrial extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      .dialog {
        width: min(860px, 100%);
      }
      .body {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 14px;
        padding: 0 20px 16px;
      }
      .body p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .notes {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
        overflow-wrap: anywhere;
      }
      /* They are still about the display before. */
      .notes[aria-busy="true"] {
        opacity: 0.4;
      }
      @media (max-width: 600px) {
        .scrim {
          padding: 10px;
        }
      }
    `,
  ];

  @property({ attribute: false }) public hass!: HomeAssistant;
  /** The dashboard as it was when the dialog was opened. */
  @property({ attribute: false }) public dashboard!: Dashboard;
  @property({ attribute: false }) public devices: DisplayDevice[] = [];
  /** Draws the dashboard as it is, to find what another display cuts. */
  @property({ attribute: false }) public draw!: (
    dashboard: Dashboard
  ) => Promise<DrawnDashboard | undefined>;

  @state() private display!: Display;
  @state() private tried?: TriedPicture;
  @state() private isDrawing = true;
  @state() private problem = "";
  private timer?: number;
  /** Counts the choices, because only the picture of the last one is shown. */
  private round = 0;

  protected readonly modal = new ModalDialog(this, () => this.close());

  connectedCallback(): void {
    super.connectedCallback();
    // Home Assistant puts the panel back after a while; what was drawn then was given up.
    if (this.hasUpdated && this.isDrawing) this.drawIn(0);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.giveUp();
  }

  protected willUpdate(): void {
    if (this.hasUpdated) return;
    this.display = this.dashboard.display;
    this.drawIn(0);
  }

  private close(): void {
    emit(this, "display-trial-close");
  }

  private displayChanged(event: OdsEvent<"display-change">): void {
    event.stopPropagation();
    this.display = event.detail.display;
    this.drawIn(PREVIEW_DELAY_MS);
  }

  /** Whatever is being drawn is not wanted any more. */
  private giveUp(): void {
    this.round += 1;
    window.clearTimeout(this.timer);
  }

  private drawIn(delay: number): void {
    this.giveUp();
    this.problem = sizeProblem(this.display);
    this.isDrawing = !this.problem;
    if (this.problem) this.tried = undefined;
    else this.timer = window.setTimeout(() => void this.drawTried(), delay);
  }

  private async drawTried(): Promise<void> {
    const { hass, dashboard, display, draw, round } = this;
    const isWanted = (): boolean => round === this.round;
    try {
      const tried = await tryOn(
        hass,
        { dashboard, display },
        { draw, isWanted }
      );
      if (!tried) return;
      await loadPicture(tried.imageUrl);
      if (!isWanted()) return;
      this.tried = tried;
    } catch (error) {
      if (!isWanted()) return;
      this.tried = undefined;
      this.problem = messageFrom(error, strings.app.previewFailed);
    }
    this.isDrawing = false;
  }

  private get trialPicture(): TrialPicture {
    const { tried, isDrawing, problem } = this;
    return { picture: tried?.imageUrl ?? "", isDrawing, problem };
  }

  private renderPrompts(names: string[]): TemplateResult | typeof nothing {
    if (names.length === 0) return nothing;
    return html`
      <ha-alert alert-type="info">
        ${strings.guide.withoutSource(names.join(", "))}
      </ha-alert>
    `;
  }

  private renderNotes(): TemplateResult | typeof nothing {
    const { tried } = this;
    if (!tried || tried.notes.length + tried.sourcePrompts.length === 0) {
      return nothing;
    }
    return html`
      <div class="notes" aria-busy=${this.isDrawing}>
        ${tried.notes.map(
          (note) => html`
            <ods-note .note=${note}></ods-note>
          `
        )}
        ${this.renderPrompts(tried.sourcePrompts)}
      </div>
    `;
  }

  private renderBody(): TemplateResult {
    const text = strings.displayTrial;
    return html`
      <div class="body">
        <p>${text.hint} ${text.keep}</p>
        <ods-display-picker
          .hass=${this.hass}
          .display=${this.display}
          .devices=${this.devices}
          .now=${this.dashboard.display}
          .trial=${this.trialPicture}
          @display-change=${this.displayChanged}
        ></ods-display-picker>
        ${this.renderNotes()}
      </div>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <dialog class="scrim" tabindex="-1" aria-labelledby="trial-title">
        <section class="dialog">
          <header>
            <h2 id="trial-title">${strings.displayTrial.title}</h2>
            <button
              class="icon-button"
              aria-label=${strings.common.close}
              @click=${this.close}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          ${this.renderBody()}
          <footer>
            <ha-button appearance="filled" @click=${this.close}>
              ${strings.common.close}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-display-trial": OdsDisplayTrial;
  }
}
