import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { emit } from "./events";
import { baseStyles } from "./studio-styles";

/**
 * A bar to drop files on, with a button to pick them instead. What is in its slot stands
 * beside the button.
 */
@customElement("ods-file-drop")
export class OdsFileDrop extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: block;
        margin-bottom: 18px;
      }
      .drop {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px 14px;
        padding: 14px 16px;
        border: 1px dashed var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
      }
      .drop.over {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .hint {
        flex: 1 1 160px;
        color: var(--studio-muted);
        font-size: 12px;
      }
      .hint strong {
        display: block;
        color: var(--studio-text);
        font-size: 13px;
      }
    `,
  ];

  @property() public hint = "";
  @property() public limit = "";
  @property() public label = "";
  /** What the button says while the last files are worked on. It takes no others then. */
  @property() public busyLabel = "";
  @property() public accept = "";
  @property({ type: Boolean }) public multiple = false;

  @state() private dragging = false;

  @query("input") private input?: HTMLInputElement;

  private pick(files: FileList | null | undefined): void {
    if (!files?.length || this.busyLabel) return;
    emit(this, "files-pick", { files: [...files] });
  }

  private onFilesChosen(): void {
    const { input } = this;
    this.pick(input?.files);
    // The same file can be chosen again.
    if (input) input.value = "";
  }

  private chooseFiles(): void {
    if (!this.busyLabel) this.input?.click();
  }

  private onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging = true;
  }

  private onDragLeave(): void {
    this.dragging = false;
  }

  private onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging = false;
    this.pick(event.dataTransfer?.files);
  }

  protected render(): TemplateResult {
    return html`
      <div
        class="drop ${this.dragging ? "over" : ""}"
        @dragover=${this.onDragOver}
        @dragleave=${this.onDragLeave}
        @drop=${this.onDrop}
      >
        <ha-icon icon="mdi:file-upload-outline"></ha-icon>
        <span class="hint">
          <strong>${this.hint}</strong>
          ${this.limit}
        </span>
        <ha-button appearance="filled" @click=${this.chooseFiles}>
          ${this.busyLabel || this.label}
        </ha-button>
        <slot></slot>
        <input
          type="file"
          accept=${this.accept}
          ?multiple=${this.multiple}
          hidden
          aria-label=${this.label}
          @change=${this.onFilesChosen}
        />
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-file-drop": OdsFileDrop;
  }
}
