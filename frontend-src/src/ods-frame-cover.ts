import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import { strings } from "./strings";
import type { Margins } from "./types";

/** The way around a box whose sides are given as shares of the display. */
const corners = (
  left: number,
  top: number,
  right: number,
  bottom: number
): string[] =>
  [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
    [left, top],
  ].map(([x, y]) => `${x * 100}% ${y * 100}%`);

/**
 * What the frame of a display hides, over the canvas. It fills the box of the display, and
 * nothing in it can be pressed.
 */
@customElement("ods-frame-cover")
export class OdsFrameCover extends LitElement {
  static styles = css`
    :host {
      position: absolute;
      z-index: 1;
      outline: calc(1px * var(--ui, 1)) solid var(--studio-muted);
      pointer-events: none;
    }
    /* The gaps are clear: what hangs out of the dashboard shows through, as elsewhere. */
    .hidden {
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(
        -45deg,
        color-mix(in srgb, var(--studio-muted) 55%, var(--studio-surface)) 0
          calc(2px * var(--ui, 1)),
        transparent calc(2px * var(--ui, 1)) calc(6px * var(--ui, 1))
      );
    }
    .name {
      position: absolute;
      left: 0;
      bottom: calc(100% + 5px * var(--ui, 1));
      min-width: max-content;
      transform: scale(var(--ui, 1));
      transform-origin: left bottom;
      color: var(--studio-text);
      font-size: 11px;
    }
  `;

  /** The pixels of the display. */
  @property({ type: Number }) public width = 0;
  @property({ type: Number }) public height = 0;
  @property({ attribute: false }) public margins!: Margins;
  /** The name of the display, if it is known. */
  @property() public name = "";

  /** The whole display without what can be seen of it. */
  private get shape(): string {
    const { width, height } = this;
    const { top, right, bottom, left } = this.margins;
    const seen = corners(
      left / width,
      top / height,
      1 - right / width,
      1 - bottom / height
    );
    const points = [...corners(0, 0, 1, 1), ...seen];
    return `polygon(evenodd, ${points.join(", ")})`;
  }

  protected render(): TemplateResult {
    return html`
      <div class="hidden" style=${styleMap({ clipPath: this.shape })}></div>
      <span class="name">${strings.canvas.hiddenBy(this.name)}</span>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-frame-cover": OdsFrameCover;
  }
}
