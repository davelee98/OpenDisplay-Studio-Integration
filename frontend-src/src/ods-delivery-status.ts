import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { DeliveryMessage } from "./delivery-status";
import { emit } from "./events";
import { baseStyles, hintStyles } from "./studio-styles";

/** Says whether a sent picture arrived, waits for a sleeping display or was dropped. */
@customElement("ods-delivery-status")
export class OdsDeliveryStatus extends LitElement {
  static styles = [
    baseStyles,
    hintStyles,
    css`
      .place {
        display: flex;
        justify-content: center;
      }
      ha-alert {
        max-width: 560px;
        border-radius: 8px;
        background: var(--studio-surface);
        box-shadow: 0 8px 24px rgba(28, 38, 48, 0.14);
        pointer-events: auto;
      }
    `,
  ];

  @property({ attribute: false }) public message?: DeliveryMessage;

  private renderMessage(): TemplateResult | typeof nothing {
    if (!this.message) return nothing;
    return html`
      <ha-alert
        alert-type=${this.message.type}
        dismissable
        @alert-dismissed-clicked=${() => emit(this, "delivery-status-close")}
      >
        <div class="hint-text" role="group" tabindex="0">
          ${this.message.text}
        </div>
      </ha-alert>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <div class="place">${this.renderMessage()}</div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-delivery-status": OdsDeliveryStatus;
  }
}
