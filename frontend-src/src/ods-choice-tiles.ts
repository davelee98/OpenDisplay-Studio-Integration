import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { emit } from "./events";
import { baseStyles, chromeStyles } from "./studio-styles";

export interface ChoiceTile {
  value: string;
  icon: string;
  title: string;
  hint: string;
}

/** A few choices as tiles beside each other, of which one is chosen. */
@customElement("ods-choice-tiles")
export class OdsChoiceTiles extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: block;
      }
      .tiles {
        display: grid;
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
        gap: 9px;
      }
      .tile {
        min-width: 0;
        min-height: 52px;
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr);
        align-items: center;
        gap: 9px;
        padding: 8px 10px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        text-align: start;
        background: var(--studio-surface);
      }
      .tile.selected {
        border-color: var(--studio-accent);
        box-shadow: inset 0 0 0 1px var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .tile ha-icon {
        color: var(--studio-accent);
      }
      .tile span {
        min-width: 0;
        display: grid;
        gap: 3px;
      }
      .tile strong {
        font-size: 12px;
      }
      .tile small {
        overflow: hidden;
        color: var(--studio-muted);
        font-size: 10px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      @media (max-width: 600px) {
        .tiles {
          grid-auto-flow: row;
        }
      }
    `,
  ];

  @property({ attribute: false }) public tiles: ChoiceTile[] = [];
  @property() public value = "";
  /** What is chosen here, for a screen reader. */
  @property() public label = "";

  private renderTile({ value, icon, title, hint }: ChoiceTile): TemplateResult {
    const isSelected = this.value === value;
    return html`
      <button
        class=${isSelected ? "tile selected" : "tile"}
        type="button"
        role="radio"
        aria-checked=${isSelected ? "true" : "false"}
        @click=${() => emit(this, "tile-choose", { value })}
      >
        <ha-icon icon=${icon}></ha-icon>
        <span>
          <strong>${title}</strong>
          <small>${hint}</small>
        </span>
      </button>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <div class="tiles" role="radiogroup" aria-label=${this.label}>
        ${this.tiles.map((tile) => this.renderTile(tile))}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-choice-tiles": OdsChoiceTiles;
  }
}
