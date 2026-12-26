import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { nameFrom } from "./dom";
import { emit } from "./events";
import { templateName } from "./group-templates";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { TemplateQuestion } from "./template-library";

interface Words {
  heading: string;
  body: string;
  confirm: string;
}

/** Asks for the name of a template, or whether one may be deleted. */
@customElement("ods-template-dialog")
export class OdsTemplateDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      .dialog {
        width: min(430px, 100%);
      }
      .dialog h2 {
        overflow-wrap: anywhere;
      }
      .content {
        display: grid;
        gap: 14px;
        padding: 4px 20px 18px;
        font-size: 13px;
        line-height: 1.5;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
      }
      label {
        display: grid;
        gap: 5px;
        font-weight: 600;
      }
      input {
        width: 100%;
        min-height: 38px;
        padding: 0 10px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-text);
        font-size: 14px;
      }
    `,
  ];

  @property({ attribute: false }) public question!: TemplateQuestion;
  @property() public error = "";
  @property({ type: Boolean }) public busy = false;

  @state() private name = "";

  @query("input") private field?: HTMLInputElement;

  protected readonly modal = new ModalDialog(this, () => this.close());

  protected willUpdate(changed: Map<string, unknown>): void {
    if (!changed.has("question")) return;
    const { question } = this;
    this.name =
      question.kind === "save" ? question.name : question.template.name;
  }

  protected firstUpdated(): void {
    this.field?.focus();
    this.field?.select();
  }

  private get words(): Words {
    const { question } = this;
    const text = strings.templates;
    if (question.kind === "save") return text.save;
    if (question.kind === "rename") return text.rename;
    const { heading, body, confirm } = text.delete;
    return { heading: heading(templateName(question.template)), body, confirm };
  }

  private get canConfirm(): boolean {
    return !this.busy && this.name.trim() !== "";
  }

  private close(): void {
    emit(this, "template-dialog-close");
  }

  private confirm(): void {
    if (!this.canConfirm && this.question.kind !== "delete") return;
    emit(this, "template-dialog-confirm", { name: this.name.trim() });
  }

  private onInput(event: Event): void {
    this.name = nameFrom(event) ?? this.name;
  }

  private onFieldKeyDown(event: KeyboardEvent): void {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    this.confirm();
  }

  private renderField(): TemplateResult | typeof nothing {
    if (this.question.kind === "delete") return nothing;
    return html`
      <label>
        ${strings.templates.name}
        <input
          .value=${this.name}
          ?disabled=${this.busy}
          @input=${this.onInput}
          @compositionend=${this.onInput}
          @keydown=${this.onFieldKeyDown}
        />
      </label>
    `;
  }

  private renderError(): TemplateResult | typeof nothing {
    if (!this.error) return nothing;
    return html`
      <ha-alert alert-type="error" role="alert">${this.error}</ha-alert>
    `;
  }

  protected render(): TemplateResult {
    const { heading, body, confirm } = this.words;
    const isDelete = this.question.kind === "delete";
    return html`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="template-title"
        aria-describedby="template-body"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${strings.templates.title}</span>
              <h2 id="template-title">${heading}</h2>
            </div>
            <button
              class="icon-button"
              title=${strings.common.close}
              aria-label=${strings.common.close}
              @click=${this.close}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <div class="content">
            ${this.renderField()}
            <p id="template-body">${body}</p>
            ${this.renderError()}
          </div>
          <footer>
            <ha-button
              appearance="plain"
              .disabled=${this.busy}
              @click=${this.close}
            >
              ${strings.common.cancel}
            </ha-button>
            <ha-button
              variant=${isDelete ? "danger" : "brand"}
              appearance="filled"
              .disabled=${isDelete ? this.busy : !this.canConfirm}
              @click=${this.confirm}
            >
              ${confirm}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-template-dialog": OdsTemplateDialog;
  }
}
