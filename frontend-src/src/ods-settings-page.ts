import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { focusOnce } from "./dom";
import { emit } from "./events";
import { strings } from "./strings";
import { baseStyles, settingsStyles } from "./studio-styles";

/**
 * The frame of a page inside the settings of a display: the way back, the title, what is
 * edited there and one button that saves. Whoever shows it decides what these two do.
 */
@customElement("ods-settings-page")
export class OdsSettingsPage extends LitElement {
  static styles = [
    baseStyles,
    settingsStyles,
    css`
      :host {
        display: grid;
        justify-items: start;
        gap: 14px;
        min-width: 0;
      }
      .back {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        max-width: 100%;
        min-height: 34px;
        padding: 0 8px 0 0;
        overflow-wrap: anywhere;
        font-size: 13px;
        text-align: start;
      }
      section {
        display: grid;
        gap: 14px;
        width: 100%;
        min-width: 0;
        max-width: 720px;
        padding: 16px;
        border: 1px solid var(--studio-border);
        border-radius: 13px;
        background: var(--studio-surface);
      }
      h2 {
        margin: 0;
        overflow-wrap: anywhere;
        font-size: 17px;
        outline: 0;
      }
      .actions {
        display: flex;
        justify-content: end;
      }
    `,
  ];

  /** Where the way back goes. */
  @property() public back = "";
  @property() public heading = "";
  @property({ type: Boolean }) public canSave = false;
  @property({ type: Boolean }) public isSaving = false;

  @query("h2") private titleElement?: HTMLElement;
  @query(".back") private wayBack?: HTMLElement;

  /** The title takes it, so that a screen reader says what is open now. */
  public focus(): void {
    this.wayBack?.scrollIntoView({ block: "nearest" });
    if (this.titleElement) focusOnce(this.titleElement);
  }

  private leave(): void {
    emit(this, "page-leave");
  }

  private save(): void {
    if (this.canSave && !this.isSaving) emit(this, "page-save");
  }

  protected render(): TemplateResult {
    const { save, saving } = strings.common;
    return html`
      <button type="button" class="text-button back" @click=${this.leave}>
        <ha-icon icon="mdi:chevron-left"></ha-icon>
        ${this.back}
      </button>
      <section aria-labelledby="title">
        <h2 id="title">${this.heading}</h2>
        <slot></slot>
        <div class="actions">
          <ha-button
            appearance="filled"
            aria-busy=${this.isSaving ? "true" : "false"}
            .disabled=${!this.canSave}
            @click=${this.save}
          >
            ${this.isSaving ? saving : save}
          </ha-button>
        </div>
      </section>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-settings-page": OdsSettingsPage;
  }
}
