import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { emit } from "./events";
import { ModalDialog, modalStyles } from "./modal-dialog";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";

/** A modal asking the user to confirm an action; clicking outside it cancels. */
@customElement("ods-confirm-dialog")
export class OdsConfirmDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    css`
      :host {
        display: contents;
      }
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(430px, 100%);
        max-height: calc(100vh - 40px);
        overflow: hidden;
        border-radius: 14px;
        background: var(--studio-surface);
        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
      }
      .dialog > header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 18px 20px 12px;
      }
      .dialog h2 {
        margin: 3px 0 0;
        font-size: 21px;
      }
      /* Only the text scrolls, so the title and the buttons are always there. */
      .content {
        min-height: 0;
        overflow: auto;
      }
      .content > p {
        margin: 0;
        padding: 4px 20px 18px;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .names {
        display: grid;
        gap: 6px;
        margin: 0;
        padding: 0 20px 18px 38px;
        font-size: 13px;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
      .dialog footer {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding: 14px 20px;
        border-top: 1px solid var(--studio-border);
      }
    `,
  ];

  @property() public eyebrow = "";
  @property() public heading = "";
  @property() public body = "";
  @property() public confirmLabel = "";
  /** What the action is about, one line each. */
  @property({ attribute: false }) public names: string[] = [];

  protected readonly modal = new ModalDialog(this, () => this.cancel());

  private cancel(): void {
    emit(this, "confirm-cancel");
  }

  private accept(): void {
    emit(this, "confirm-accept");
  }

  private renderNames(): TemplateResult | typeof nothing {
    if (this.names.length === 0) return nothing;
    return html`
      <ul class="names">
        ${this.names.map(
          (name) => html`
            <li>${name}</li>
          `
        )}
      </ul>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-content"
      >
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
          <div id="confirm-content" class="content">
            <p>${this.body}</p>
            ${this.renderNames()}
          </div>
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
