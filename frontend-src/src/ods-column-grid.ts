import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import type { ColumnLines } from "./snapping";

/**
 * The columns and rows of a dashboard, faintly over its picture. A band is a column or a row,
 * and a field is where two of them cross. The guides are pink and dashed; this has the
 * primary color, as the dots have that it replaces.
 */
@customElement("ods-column-grid")
export class OdsColumnGrid extends LitElement {
  static styles = css`
    :host {
      position: absolute;
      z-index: 2;
      inset: 0;
      pointer-events: none;
    }
    div {
      --band-line: color-mix(in srgb, var(--overlay) 32%, transparent);
      /* As the frames have: it stands out from the primary color, if the picture does not. */
      --against-line: color-mix(
        in srgb,
        var(--overlay-against) 16%,
        transparent
      );
      position: absolute;
      background: color-mix(in srgb, var(--overlay) 5%, transparent);
    }
    .column {
      top: 0;
      bottom: 0;
      box-shadow:
        inset var(--line) 0 var(--band-line),
        inset calc(-1 * var(--line)) 0 var(--band-line),
        inset calc(2 * var(--line)) 0 var(--against-line),
        inset calc(-2 * var(--line)) 0 var(--against-line);
    }
    .row {
      left: 0;
      right: 0;
      box-shadow:
        inset 0 var(--line) var(--band-line),
        inset 0 calc(-1 * var(--line)) var(--band-line),
        inset 0 calc(2 * var(--line)) var(--against-line),
        inset 0 calc(-2 * var(--line)) var(--against-line);
    }
  `;

  /** In pixels of the display, which are those of the canvas before it is zoomed. */
  @property({ attribute: false }) public lines!: ColumnLines;

  protected render(): TemplateResult {
    const { x, y } = this.lines;
    return html`
      ${x.starts.map((start, index) => {
        const style = {
          left: `${start}px`,
          width: `${x.ends[index] - start}px`,
        };
        return html`
          <div class="column" style=${styleMap(style)}></div>
        `;
      })}
      ${y.starts.map((start, index) => {
        const style = {
          top: `${start}px`,
          height: `${y.ends[index] - start}px`,
        };
        return html`
          <div class="row" style=${styleMap(style)}></div>
        `;
      })}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-column-grid": OdsColumnGrid;
  }
}
