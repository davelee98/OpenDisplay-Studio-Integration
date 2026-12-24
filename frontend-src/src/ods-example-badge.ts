import { LitElement, css, html } from "lit";
import { customElement } from "lit/decorators.js";
import { strings } from "./strings";

/** Keep the mark readable at every canvas zoom, without intercepting gestures. */
@customElement("ods-example-badge")
export class OdsExampleBadge extends LitElement {
  static styles = css`
    :host {
      position: absolute;
      bottom: 0;
      left: 0;
      z-index: 2;
      pointer-events: none;
      transform: scale(var(--ui, 1));
      transform-origin: left bottom;
      border-radius: 3px;
      padding: 2px 5px;
      font-size: 11px;
      line-height: 14px;
      font-weight: 500;
      background: var(--studio-accent);
      color: var(--text-primary-color);
      white-space: nowrap;
    }
  `;
  protected render() {
    return html`
      ${strings.inspector.exampleData}
    `;
  }
}
