import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { commandById, commandView, type CommandContext } from "./commands";
import { emit } from "./events";
import type { SplitChoice, SplitRefusal } from "./split-room";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type { CutDirection } from "./types";

const DIRECTIONS: CutDirection[] = ["columns", "rows"];

/** The two buttons that split the selected region, and why one of them is off. */
@customElement("ods-split-tools")
export class OdsSplitTools extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: block;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .title {
        color: var(--studio-text);
      }
      .buttons,
      .reasons p {
        margin-top: var(--ha-space-2, 8px);
      }
      .buttons {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ha-space-2, 8px);
      }
      button {
        display: grid;
        justify-items: center;
        align-content: start;
        gap: var(--ha-space-1, 4px);
        padding: var(--ha-space-2, 8px) var(--ha-space-1, 4px);
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 12px;
        line-height: 1.3;
        overflow-wrap: anywhere;
        cursor: pointer;
      }
      button:hover {
        border-color: var(--studio-accent);
      }
      button[aria-disabled="true"] {
        border-color: var(--studio-border);
        opacity: 0.5;
        cursor: default;
      }
    `,
  ];

  /** The selected region. Without one there is nothing to split. */
  @property({ attribute: false }) public choice?: SplitChoice;

  private get context(): CommandContext {
    return {
      canUndo: false,
      canRedo: false,
      basic: true,
      splitting: this.choice,
    };
  }

  /** A key that is held down presses once, or it would split the parts again and again. */
  private onKeyDown(event: KeyboardEvent): void {
    if (event.repeat && event.key === "Enter") event.preventDefault();
  }

  /** It keeps the focus while it is off, so that the keyboard does not lose its place. */
  private renderButton(direction: CutDirection): TemplateResult {
    const id = `split-${direction}` as const;
    const { label, icon, enabled } = commandView(commandById(id), this.context);
    return html`
      <button
        type="button"
        aria-disabled=${enabled ? "false" : "true"}
        aria-describedby="why-${direction}"
        @keydown=${this.onKeyDown}
        @click=${() => emit(this, "command", { id })}
      >
        <ha-icon .icon=${icon}></ha-icon>
        <span>${label}</span>
      </button>
    `;
  }

  private reasonText(
    { letter }: SplitChoice,
    refusal: SplitRefusal,
    direction: CutDirection
  ): string {
    const { tooNarrow, tooLow, gridTooLarge, tooManySplits } = strings.split;
    if (refusal.reason === "grid") return gridTooLarge;
    if (refusal.reason === "many") return tooManySplits;
    const { pixels, needed } = refusal;
    return direction === "columns"
      ? tooNarrow(letter, pixels, needed)
      : tooLow(letter, pixels, needed);
  }

  /**
   * One text for both buttons where the reason is the same. The box around the reasons is
   * always there, because screen readers only tell what changes in it.
   */
  private renderReasons(
    choice: SplitChoice
  ): Array<TemplateResult | typeof nothing> {
    const texts = DIRECTIONS.map((direction) => {
      const refusal = choice.refusals[direction];
      return refusal ? this.reasonText(choice, refusal, direction) : "";
    });
    return texts.map((text, index) => {
      if (!text) return nothing;
      const isRepeated = texts.indexOf(text) < index;
      return html`
        <p id="why-${DIRECTIONS[index]}" ?hidden=${isRepeated}>${text}</p>
      `;
    });
  }

  protected render(): TemplateResult {
    const { choice } = this;
    return html`
      <p id="title" class="title">
        ${choice ? strings.split.title(choice.letter) : strings.split.selectFirst}
      </p>
      <div class="buttons" role="group" aria-labelledby="title">
        ${DIRECTIONS.map((direction) => this.renderButton(direction))}
      </div>
      <div class="reasons" role="status">
        ${choice ? this.renderReasons(choice) : nothing}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-split-tools": OdsSplitTools;
  }
}
