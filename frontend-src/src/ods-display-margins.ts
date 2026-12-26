import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import { canvasSize, turnedRotation } from "./dashboards";
import {
  hangingRotation,
  hasSameMargins,
  pixelsFrom,
  roomProblem,
  turnedMargins,
  type Edge,
} from "./display-margins";
import type { Size } from "./display-shape";
import { inputValue } from "./dom";
import { emit } from "./events";
import type { DisplaySave } from "./display-saves";
import { strings } from "./strings";
import { baseStyles, fieldStyles, settingsStyles } from "./studio-styles";
import type { Dashboard, Margins, Rotation, ScheduledDisplay } from "./types";
import "./ods-display-preview";

const DRAWING: Size = { width: 156, height: 108 };

/**
 * How many pixels the frame of a display hides at each edge. The fields are around a drawing of
 * the display as it hangs. What is stored are the edges of the display itself.
 */
@customElement("ods-display-margins")
export class OdsDisplayMargins extends LitElement {
  static styles = [
    baseStyles,
    fieldStyles,
    settingsStyles,
    css`
      :host {
        display: grid;
        gap: 8px;
      }
      p {
        margin: 0;
      }
      .title {
        margin: 0;
      }
      .edges {
        display: grid;
        grid-template-areas:
          ". top ."
          "left drawing right"
          "turn-left bottom turn-right";
        grid-template-columns: 58px minmax(0, 156px) 58px;
        align-items: end;
        justify-content: center;
        justify-items: center;
        gap: 6px;
        /* The edges of a display keep their sides in every language. */
        direction: ltr;
      }
      label {
        width: 58px;
        text-align: center;
      }
      .field-label {
        margin-bottom: 2px;
      }
      .box input {
        width: 100%;
        text-align: center;
        appearance: textfield;
        -moz-appearance: textfield;
      }
      .box input::-webkit-inner-spin-button,
      .box input::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
      }
      .left,
      .right {
        align-self: center;
      }
      .drawing {
        grid-area: drawing;
        width: 100%;
        height: 108px;
      }
      .turn {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        padding: 0;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        color: var(--studio-text);
      }
      .turn:hover,
      .turn:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        outline: 0;
      }
      .actions {
        display: flex;
        justify-content: end;
      }
    `,
  ];

  @property({ attribute: false }) public display!: ScheduledDisplay;
  @property({ attribute: false }) public dashboards: Dashboard[] = [];
  @property({ attribute: false }) public save!: DisplaySave;

  /** What was changed here and is not stored yet, at the edges of the display itself. */
  @state() private draft?: Margins;
  /** How the user turned the drawing. */
  @state() private turned?: Rotation;
  /** The field that has the focus, with its text, which may be no number yet. */
  @state() private typed?: { edge: Edge; text: string };

  /** What was given away to be stored last. */
  private sent?: Margins;
  /** What was last told about unsaved input. */
  private wasUnsaved = false;

  @query("input") private firstField?: HTMLElement;

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("display") && !changed.has("save")) return;
    if (!this.draft || !this.isStored(this.draft)) return;
    this.draft = undefined;
    void this.keepFocus();
  }

  /** What is being stored is not lost: a problem is then told in the page. */
  protected updated(): void {
    const isUnsaved = this.draft !== undefined && !this.isOnItsWay(this.draft);
    if (isUnsaved === this.wasUnsaved) return;
    this.wasUnsaved = isUnsaved;
    emit(this, "unsaved-input", { part: "margins", isUnsaved });
  }

  private isOnItsWay(margins: Margins): boolean {
    const { save, sent } = this;
    return save.isSaving && sent !== undefined && hasSameMargins(margins, sent);
  }

  /** Whether the display has these margins and keeps them, as no others are on their way. */
  private isStored(margins: Margins): boolean {
    const { save, sent, display } = this;
    const isReplaced =
      save.isSaving && sent !== undefined && !this.isOnItsWay(margins);
    return !isReplaced && hasSameMargins(margins, display.margins);
  }

  /** The button cannot be pressed any more once everything is stored. */
  private async keepFocus(): Promise<void> {
    const focused = this.shadowRoot?.activeElement;
    await this.updateComplete;
    if (focused?.localName === "ha-button") this.firstField?.focus();
  }

  private get rotation(): Rotation {
    return this.turned ?? hangingRotation(this.display, this.dashboards);
  }

  private get margins(): Margins {
    return this.draft ?? this.display.margins;
  }

  /** The size of a picture for the display, if Home Assistant has reached it. */
  private get size(): Size | undefined {
    const { isLoaded, width, height } = this.display;
    return isLoaded && width !== null && height !== null
      ? { width, height }
      : undefined;
  }

  private get problem(): string {
    const { size, rotation } = this;
    if (!size) return "";
    return roomProblem(
      turnedMargins(this.margins, rotation),
      canvasSize(size, rotation),
      this.display.limits.hiddenShare
    );
  }

  /** Stored margins that cannot be used can be saved again as they are shown. */
  private get isUnsaved(): boolean {
    return this.draft !== undefined || Boolean(this.display.marginsError);
  }

  private get canSave(): boolean {
    return Boolean(this.size) && !this.problem && this.isUnsaved;
  }

  private onInput(edge: Edge, event: Event): void {
    const text = inputValue(event);
    this.typed = { edge, text };
    const seen = turnedMargins(this.margins, this.rotation);
    const next = turnedMargins(
      { ...seen, [edge]: pixelsFrom(text) },
      -this.rotation
    );
    this.draft = this.isStored(next) ? undefined : next;
  }

  /** The field now shows the number that counts. */
  private onLeave(): void {
    this.typed = undefined;
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.key === "Enter") this.store();
  }

  private turn(direction: 1 | -1): void {
    this.turned = turnedRotation(this.rotation, direction);
  }

  private store(): void {
    if (!this.canSave || this.save.isSaving) return;
    this.sent = this.margins;
    emit(this, "margins-save", { margins: this.sent });
  }

  private renderField(edge: Edge, seen: Margins): TemplateResult {
    const { typed } = this;
    const value = typed?.edge === edge ? typed.text : String(seen[edge]);
    const isDisabled = !this.size;
    return html`
      <label class=${edge} style=${`grid-area: ${edge}`}>
        <span class="field-label">${strings.displays.margins[edge]}</span>
        <span class="box ${isDisabled ? "disabled" : ""}">
          <input
            type="number"
            min="0"
            step="1"
            inputmode="numeric"
            .value=${live(value)}
            ?disabled=${isDisabled}
            @input=${(event: Event) => this.onInput(edge, event)}
            @blur=${this.onLeave}
            @keydown=${this.onKeyDown}
          />
        </span>
      </label>
    `;
  }

  private renderTurn(direction: 1 | -1): TemplateResult {
    const { turnLeft, turnRight } = strings.newDashboard;
    const label = direction === 1 ? turnRight : turnLeft;
    const side = direction === 1 ? "right" : "left";
    return html`
      <button
        type="button"
        class="turn"
        style=${`grid-area: turn-${side}`}
        aria-label=${label}
        title=${label}
        @click=${() => this.turn(direction)}
      >
        <ha-icon icon=${`mdi:rotate-${side}`}></ha-icon>
      </button>
    `;
  }

  private renderDrawing(size: Size): TemplateResult {
    const canvas = canvasSize(size, this.rotation);
    return html`
      <ods-display-preview
        class="drawing"
        turns
        .width=${canvas.width}
        .height=${canvas.height}
        .rotation=${this.rotation}
        .covered=${this.margins}
        .box=${DRAWING}
      ></ods-display-preview>
    `;
  }

  private renderEdges(): TemplateResult {
    const { size } = this;
    const seen = turnedMargins(this.margins, this.rotation);
    return html`
      <div
        class="edges"
        role="group"
        aria-label=${strings.displays.margins.title}
      >
        ${this.renderField("top", seen)} ${this.renderField("left", seen)}
        ${size ? this.renderDrawing(size) : nothing}
        ${this.renderField("right", seen)}
        ${size ? this.renderTurn(-1) : nothing}
        ${this.renderField("bottom", seen)}
        ${size ? this.renderTurn(1) : nothing}
      </div>
    `;
  }

  private renderProblem(): TemplateResult | typeof nothing {
    const failure = this.isUnsaved ? this.save.failure : "";
    const text = this.problem || failure;
    if (!text) return nothing;
    return html`
      <ha-alert alert-type="error">${text}</ha-alert>
    `;
  }

  protected render(): TemplateResult {
    const text = strings.displays.margins;
    return html`
      <span class="field-label title">${text.title}</span>
      <p class="field-help">${this.size ? text.how : text.unreachable}</p>
      ${this.renderEdges()} ${this.renderProblem()}
      <p class="field-help">${text.effect}</p>
      <div class="actions">
        <ha-button
          appearance="filled"
          aria-busy=${this.save.isSaving ? "true" : "false"}
          .disabled=${!this.canSave}
          @click=${this.store}
        >
          ${this.save.isSaving ? strings.common.saving : strings.common.save}
        </ha-button>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-display-margins": OdsDisplayMargins;
  }
}
