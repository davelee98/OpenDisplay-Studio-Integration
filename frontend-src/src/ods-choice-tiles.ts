import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { moveFocus } from "./arrow-focus";
import { emit } from "./events";
import { baseStyles, chromeStyles } from "./studio-styles";
import "./ods-example-badge";

export interface ChoiceTile {
  value: string;
  icon: string;
  title: string;
  hint: string;
  /** The address of a picture with example data, for tiles with pictures. */
  picture?: string;
  /** A word that sets it apart from others, for tiles with pictures. */
  tag?: string;
}

/**
 * A few choices as tiles beside each other, of which one is chosen, also with arrow keys.
 * With `pictures` there can be many: each has a picture, or its icon in the place of one.
 */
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
      .tiles.pictures {
        grid-auto-flow: row;
        grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      }
      .pictures .tile {
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        align-items: start;
      }
      .pictures .tile small {
        font-size: 11px;
        line-height: 1.4;
        white-space: normal;
      }
      .pictures .tile .picture {
        position: relative;
        aspect-ratio: 5 / 3;
        place-items: center;
        overflow: hidden;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .picture img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
      .tile .tags {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 500;
      }
      .tags ods-example-badge {
        position: static;
        transform: none;
        color: var(--text-primary-color, #fff);
      }
      @media (max-width: 600px) {
        .tiles {
          grid-auto-flow: row;
        }
        .tiles.pictures {
          grid-template-columns: minmax(0, 1fr);
        }
        .pictures .tile {
          grid-template-columns: 120px minmax(0, 1fr);
        }
      }
    `,
  ];

  @property({ attribute: false }) public tiles: ChoiceTile[] = [];
  @property() public value = "";
  /** What is chosen here, for a screen reader. */
  @property() public label = "";

  @property({ type: Boolean }) public pictures = false;

  /** The one tile Tab stops at. */
  private get tabStop(): string {
    const chosen = this.tiles.find(({ value }) => value === this.value);
    return (chosen ?? this.tiles[0])?.value ?? "";
  }

  private choose(value: string): void {
    emit(this, "tile-choose", { value });
  }

  /** As in any radio group, the tile that gets the focus is chosen. */
  private onKeyDown(event: KeyboardEvent): void {
    const { currentTarget: list } = event;
    if (!(list instanceof Element)) return;
    const value = moveFocus(event, list)?.dataset.value;
    if (value !== undefined && value !== this.value) this.choose(value);
  }

  private renderPicture({ icon, picture }: ChoiceTile): TemplateResult {
    if (!picture) {
      return html`
        <span class="picture"><ha-icon icon=${icon}></ha-icon></span>
      `;
    }
    return html`
      <span class="picture">
        <img src=${picture} alt="" />
      </span>
    `;
  }

  /** Beside its picture and not on it, where the badge would hide what it is about. */
  private renderTags({ tag, picture }: ChoiceTile): TemplateResult {
    return html`
      <span class="tags">
        ${tag}
        ${
          picture
            ? html`
                <ods-example-badge></ods-example-badge>
              `
            : nothing
        }
      </span>
    `;
  }

  /** The words about a picture, which a screen reader reads after the name of the tile. */
  private renderCaption(tile: ChoiceTile, index: number): TemplateResult {
    const { title, tag, hint } = tile;
    return html`
      <span>
        <strong id=${`title-${index}`}>${title}</strong>
        <span id=${`about-${index}`}>
          ${tag ? this.renderTags(tile) : nothing}
          <small>${hint}</small>
        </span>
      </span>
    `;
  }

  private renderContent(tile: ChoiceTile, index: number): TemplateResult {
    if (this.pictures) {
      return html`
        ${this.renderPicture(tile)} ${this.renderCaption(tile, index)}
      `;
    }
    return html`
      <ha-icon icon=${tile.icon}></ha-icon>
      <span>
        <strong>${tile.title}</strong>
        <small>${tile.hint}</small>
      </span>
    `;
  }

  private renderTile(tile: ChoiceTile, index: number): TemplateResult {
    const { value } = tile;
    const isSelected = this.value === value;
    const idOf = (part: string): string | undefined =>
      this.pictures ? `${part}-${index}` : undefined;
    return html`
      <button
        class=${isSelected ? "tile selected" : "tile"}
        type="button"
        role="radio"
        data-value=${value}
        aria-checked=${isSelected ? "true" : "false"}
        aria-labelledby=${ifDefined(idOf("title"))}
        aria-describedby=${ifDefined(idOf("about"))}
        tabindex=${value === this.tabStop ? "0" : "-1"}
        @click=${() => this.choose(value)}
      >
        ${this.renderContent(tile, index)}
      </button>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <div
        class=${this.pictures ? "tiles pictures" : "tiles"}
        role="radiogroup"
        aria-label=${this.label}
        @keydown=${this.onKeyDown}
      >
        ${this.tiles.map((tile, index) => this.renderTile(tile, index))}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-choice-tiles": OdsChoiceTiles;
  }
}
