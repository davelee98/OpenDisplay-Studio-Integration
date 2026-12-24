import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { emit } from "./events";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";

/** A modal asking the user to confirm an action; clicking outside it cancels. */
@customElement("ods-confirm-dialog")
export class OdsConfirmDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      .dialog {
        width: min(430px, 100%);
      }
      .dialog > header {
        padding-bottom: 12px;
      }
      .dialog > p {
        margin: 0;
        padding: 4px 20px 18px;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
    `,
  ];

  @property() public eyebrow = "";
  @property() public heading = "";
  @property() public body = "";
  @property() public confirmLabel = "";

  protected readonly modal = new ModalDialog(this, () => this.cancel());

  private cancel(): void {
    emit(this, "confirm-cancel");
  }

  private accept(): void {
    emit(this, "confirm-accept");
  }

  protected render(): TemplateResult {
    return html`
      <dialog class="scrim" tabindex="-1" aria-labelledby="confirm-title">
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${this.eyebrow}</span>
              <h2 id="confirm-title">${this.heading}</h2>
            </div>
            <button
              class="icon-button"
              aria-label=${strings.common.close}
              @click=${this.cancel}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <p>${this.body}</p>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${strings.common.cancel}
            </ha-button>
            <ha-button
              variant="danger"
              appearance="filled"
              @click=${this.accept}
            >
              ${this.confirmLabel}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-confirm-dialog": OdsConfirmDialog;
  }
}
