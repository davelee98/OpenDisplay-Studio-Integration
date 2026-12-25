import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import type { Size } from "./display-shape";
import { emit } from "./events";
import {
  canChooseSources,
  canRedraw,
  guideButtons,
  isConfirming,
  STEP_COUNT,
  stepNumber,
  type Guide,
  type GuideAction,
  type GuideButton,
} from "./guide";
import { INTEGRATIONS_PAGE } from "./integrations-page";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type {
  BrokenDashboard,
  Dashboard,
  DisplayDevice,
  HomeAssistant,
} from "./types";
import "./ods-display-picker";
import "./ods-display-preview";
import "./ods-guide-updates";
import "./ods-import-entities";
import "./ods-starter-picker";

/** The field the display is drawn in, about as high as it is beside the text. */
const PICTURE_BOX: Size = { width: 380, height: 260 };

/**
 * The guided start: pick a display, pick a starter and its sources, send it. It puts the
 * pickers of the other dialogs in order and decides nothing itself. It reports what the user
 * presses with `guide-action`, and the pickers report their choices as everywhere.
 */
@customElement("ods-guide-dialog")
export class OdsGuideDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      .scrim {
        padding: clamp(8px, 3vw, 20px);
      }
      /* Only the content scrolls, so that the buttons stay in view. */
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(720px, 100%);
        max-height: 100%;
        overflow: hidden;
      }
      .dialog > header {
        gap: 12px;
      }
      .dialog h2:focus {
        outline: none;
      }
      .dialog h2 .eyebrow {
        margin-bottom: 4px;
      }
      .body {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        /* Without this the drawing of the display shrinks where the height is small. */
        grid-auto-rows: max-content;
        align-content: start;
        gap: 14px;
        overflow: auto;
        padding: 4px 20px 18px;
        font-size: 13px;
        line-height: 1.5;
      }
      p {
        margin: 0;
        overflow-wrap: anywhere;
      }
      .hint,
      .status {
        color: var(--studio-muted);
      }
      .status:not(:empty) {
        padding: 10px 20px;
        border-top: 1px solid var(--studio-border);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 16px;
        margin-top: 8px;
      }
      a {
        color: var(--studio-accent);
        font-weight: 500;
      }
      .sending {
        display: grid;
        grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
        gap: 18px;
      }
      .picture {
        display: grid;
        align-content: start;
        gap: 10px;
      }
      .picture ods-display-preview {
        padding: 10px;
        border: 1px solid var(--studio-border);
        border-radius: 11px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .facts {
        display: grid;
        align-content: start;
        justify-items: start;
        gap: 12px;
      }
      .facts strong {
        font-size: 16px;
        overflow-wrap: anywhere;
      }
      ha-button .label {
        display: block;
        max-width: min(320px, 70vw);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      @media (max-width: 600px) {
        .sending {
          grid-template-columns: minmax(0, 1fr);
        }
        .body {
          padding-inline: 14px;
        }
        .dialog > header {
          padding-inline: 14px;
        }
        .dialog footer {
          padding: 10px 14px;
        }
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public guide!: Guide;
  @property({ attribute: false }) public devices: DisplayDevice[] = [];
  /** The names of the displays that are set up and cannot be reached. */
  @property({ attribute: false }) public unavailable: string[] = [];
  @property({ attribute: false }) public dashboards: Dashboard[] = [];
  @property({ attribute: false }) public broken: BrokenDashboard[] = [];

  protected readonly modal = new ModalDialog(this, () => this.close(), {
    staysOnClickBeside: true,
  });

  /** What is to be read from its start; the button that led there is gone or disabled. */
  private shownPart = "";

  protected updated(): void {
    const { step, stored, displayRound } = this.guide;
    const part = [
      step,
      isConfirming(this.guide),
      stored?.id,
      step === "display" && [displayRound, this.missesDisplays],
    ].join();
    if (part === this.shownPart) return;
    this.shownPart = part;
    this.focusHeading();
  }

  private focusHeading(): void {
    this.renderRoot.querySelector("h2")?.focus();
  }

  private close(): void {
    emit(this, "guide-close");
  }

  private press(event: MouseEvent, action: GuideAction): void {
    // The second click of two on Next or Skip is not meant for the button in its place.
    const isConfirmation = action === "send" || action === "keep";
    if (isConfirmation && event.detail > 1) return;
    emit(this, "guide-action", { action });
    // That button goes away while the picture is drawn.
    if (action === "redraw") this.focusHeading();
  }

  private get heading(): string {
    const text = strings.guide;
    const { step, draft, stored, result, isSendUnsure } = this.guide;
    if (step === "display") return text.pickDisplay;
    if (step === "starter") return text.pickContent;
    if (step === "sources") return strings.starters.chooseSources;
    if (isSendUnsure) return text.maybeSent;
    if (result) return text.saved;
    if (stored && !isConfirming(this.guide)) return text.notSent;
    return draft.display.deviceId ? text.send : text.keep;
  }

  /** The device of the new dashboard, if it is made for one. */
  private get deviceName(): string {
    const { deviceId } = this.guide.draft.display;
    return this.devices.find(({ id }) => id === deviceId)?.name ?? "";
  }

  private get displayName(): string {
    const { width, height } = this.guide.draft.display;
    const size = strings.common.sizeInPixels(width, height);
    return this.deviceName ? `${this.deviceName}, ${size}` : size;
  }

  /** What the guide does now, for as long as it takes. */
  private get status(): string {
    const text = strings.guide;
    const { work, found } = this.guide;
    if (work === "looking") return text.looking;
    if (work === "drawing") return text.drawing;
    if (work === "storing") return text.storing;
    if (work === "sending") return text.sending(this.deviceName);
    if (!found) return "";
    return found.length > 0 ? text.found(found.join(", ")) : text.nothingNew;
  }

  private get missesDisplays(): boolean {
    return this.devices.length === 0 || this.unavailable.length > 0;
  }

  /** No display, or one out of reach. Sleep is not the only reason for that. */
  private renderMissingDisplays(): TemplateResult | typeof nothing {
    const { unavailable, devices } = this;
    if (!this.missesDisplays) return nothing;
    const text = strings.guide;
    const reason =
      unavailable.length > 0
        ? text.unavailable(unavailable.join(", "))
        : text.noDisplay;
    return html`
      <ha-alert alert-type="info">
        <p>${reason}</p>
        <div class="actions">
          <a href=${INTEGRATIONS_PAGE}>${text.openIntegrations}</a>
          ${this.renderAction({ action: "look-again" })}
        </div>
      </ha-alert>
      ${
        devices.length === 0
          ? html`
              <p class="hint">${text.sizeHint}</p>
            `
          : nothing
      }
    `;
  }

  private renderDisplay(): TemplateResult {
    const { draft, displayRound } = this.guide;
    const picker = html`
      <ods-display-picker
        .hass=${this.hass}
        .display=${draft.display}
        .devices=${this.devices}
      ></ods-display-picker>
    `;
    // The picker decides at first which list it shows.
    return html`
      ${this.renderMissingDisplays()} ${keyed(displayRound, picker)}
    `;
  }

  private renderStarters(): TemplateResult {
    const { draft, starter } = this.guide;
    const text = strings.guide;
    return html`
      <p>${text.contentFor(this.displayName)}</p>
      <p class="hint">${text.contentHint}</p>
      <ods-starter-picker
        without-empty
        .hass=${this.hass}
        .display=${draft.display}
        .language=${draft.language}
        .starter=${starter}
      ></ods-starter-picker>
    `;
  }

  private renderSources(): TemplateResult {
    const { questions, choices, work } = this.guide;
    return html`
      <ods-import-entities
        .hass=${this.hass}
        .questions=${questions?.entities}
        .missingWidgets=${questions?.report.missingWidgets ?? []}
        .entities=${choices.entities}
        .slots=${choices.slots}
        .busy=${work === "reading"}
      ></ods-import-entities>
    `;
  }

  private renderPicture(): TemplateResult {
    const { draft, picture } = this.guide;
    const { width, height, rotation, background } = draft.display;
    return html`
      <div class="picture">
        <ods-display-preview
          .width=${width}
          .height=${height}
          .rotation=${rotation}
          .background=${background}
          .box=${PICTURE_BOX}
          .picture=${picture?.imageUrl ?? ""}
        ></ods-display-preview>
        ${canRedraw(this.guide) ? this.renderAction({ action: "redraw" }) : nothing}
      </div>
    `;
  }

  /** The widgets that ask for a source, until the answer to the send names them. */
  private renderPrompts(): TemplateResult | typeof nothing {
    const { picture, result, isSendUnsure } = this.guide;
    const names = picture?.sourcePrompts ?? [];
    const isAnswered = result !== undefined && !isSendUnsure;
    if (names.length === 0 || isAnswered) return nothing;
    const text = strings.guide;
    return html`
      <p>${text.withoutSource(names.join(", "))}</p>
      ${canChooseSources(this.guide) ? this.renderAction({ action: "choose-sources" }) : nothing}
    `;
  }

  private renderResult(): TemplateResult | typeof nothing {
    const { result } = this.guide;
    if (!result) return nothing;
    return html`
      <ha-alert alert-type=${result.type}>${result.text}</ha-alert>
    `;
  }

  private renderDestination(): TemplateResult | typeof nothing {
    const { draft, result } = this.guide;
    const text = strings.guide;
    if (result) return nothing;
    return html`
      <p>
        ${draft.display.deviceId ? text.goesTo(this.deviceName) : text.noDestination}
      </p>
    `;
  }

  /** The one place that says when the display gets another picture. */
  private renderRefreshing(): TemplateResult | typeof nothing {
    const { draft, stored, isKept, keepError } = this.guide;
    if (!draft.display.deviceId) return nothing;
    return html`
      <ods-guide-updates
        .hass=${this.hass}
        .deviceId=${draft.display.deviceId}
        .deviceName=${this.deviceName}
        .stored=${{ dashboards: this.dashboards, broken: this.broken }}
        .dashboardId=${stored?.id ?? ""}
        .isKept=${Boolean(isKept)}
        .failure=${keepError ?? ""}
      ></ods-guide-updates>
    `;
  }

  private renderSend(): TemplateResult {
    const { prepared } = this.guide;
    return html`
      ${this.renderResult()}
      <div class="sending">
        ${this.renderPicture()}
        <div class="facts">
          <strong>${prepared?.name}</strong>
          ${this.renderDestination()} ${this.renderPrompts()}
          ${this.renderRefreshing()}
        </div>
      </div>
    `;
  }

  private renderStep(): TemplateResult {
    switch (this.guide.step) {
      case "display":
        return this.renderDisplay();
      case "starter":
        return this.renderStarters();
      case "sources":
        return this.renderSources();
      case "send":
        return this.renderSend();
    }
  }

  private renderError(): TemplateResult | typeof nothing {
    const { error } = this.guide;
    if (!error) return nothing;
    return html`
      <ha-alert alert-type="error">${error}</ha-alert>
    `;
  }

  private labelOf(action: GuideAction): string {
    const { back, next, skip } = strings.importDialog.entities;
    const text = strings.guide.actions;
    const labels: Record<GuideAction, string> = {
      "without-display": text.withoutDisplay,
      back,
      next,
      empty: text.empty,
      "skip-sources": skip,
      keep: text.keep,
      send: text.send(this.deviceName),
      "try-again": text.tryAgain,
      open: text.open,
      done: text.done,
      "look-again": strings.guide.lookAgain,
      "choose-sources": text.chooseSources,
      redraw: text.tryAgain,
    };
    return labels[action];
  }

  private renderAction({
    action,
    isMain = false,
    isDisabled = false,
  }: GuideButton): TemplateResult {
    return html`
      <ha-button
        appearance=${isMain ? "filled" : "plain"}
        .disabled=${isDisabled}
        @click=${(event: MouseEvent) => this.press(event, action)}
      >
        <span class="label">${this.labelOf(action)}</span>
      </ha-button>
    `;
  }

  protected render(): TemplateResult {
    const { guide } = this;
    return html`
      <dialog class="scrim" tabindex="-1" aria-labelledby="guide-title">
        <section class="dialog">
          <header>
            <h2 id="guide-title" tabindex="-1">
              <span class="eyebrow">
                ${strings.guide.step(stepNumber(guide), STEP_COUNT)}
              </span>
              ${this.heading}
            </h2>
            <button
              class="icon-button"
              aria-label=${strings.common.close}
              title=${strings.common.close}
              @click=${this.close}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <div class="body">${this.renderError()} ${this.renderStep()}</div>
          <p class="status" role="status" .textContent=${this.status}></p>
          <footer>
            ${guideButtons(guide).map((button) => this.renderAction(button))}
          </footer>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-guide-dialog": OdsGuideDialog;
  }
}
