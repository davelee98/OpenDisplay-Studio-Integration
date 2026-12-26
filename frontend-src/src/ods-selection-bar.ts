import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { commandById, commandView, type CommandContext } from "./commands";
import { isMacPlatform } from "./dom";
import { emit, type PanelTabId } from "./events";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";

/**
 * What can be done with the selection in a narrow Studio while no panel is open. An empty
 * region of a basic dashboard counts as selected too; it has nothing to delete.
 */
@customElement("ods-selection-bar")
export class OdsSelectionBar extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: block;
      }
      .bar {
        height: 40px;
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 1px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--studio-surface);
        box-shadow: 0 8px 24px rgba(28, 38, 48, 0.14);
      }
      strong {
        min-width: 0;
        flex: 1 1 auto;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        padding-inline-end: 8px;
        font-size: 12px;
      }
      button {
        flex: none;
        height: 36px;
        min-width: 36px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 0 10px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-text);
        font-size: 12px;
        font-weight: 600;
      }
      button:hover:not(:disabled) {
        background: var(--studio-accent-soft);
      }
      button:disabled {
        cursor: default;
        opacity: 0.4;
      }
      .deselect {
        padding: 0;
        color: var(--studio-muted);
      }
      .edit {
        color: var(--studio-accent);
      }
    `,
  ];

  @property() public label = "";
  @property({ attribute: false }) public context!: CommandContext;
  /** The panel in which the selection is edited. */
  @property({ attribute: false }) public panel: PanelTabId = "properties";
  /** Whether only a region is selected, with nothing in it. */
  @property({ type: Boolean }) public isEmptyRegion = false;

  private deselect(): void {
    // The command is about elements, and there is none.
    if (this.isEmptyRegion) emit(this, "region-select", { regionId: "" });
    else emit(this, "command", { id: "deselect" });
  }

  private edit(): void {
    emit(this, "panel-open", { panel: this.panel });
  }

  private delete(): void {
    emit(this, "command", { id: "delete-item" });
  }

  private renderDeselect(): TemplateResult {
    const { label, title } = commandView(
      commandById("deselect"),
      this.context,
      isMacPlatform()
    );
    return html`
      <button
        class="deselect"
        aria-label=${label}
        title=${title}
        @click=${this.deselect}
      >
        <ha-icon icon="mdi:close"></ha-icon>
      </button>
    `;
  }

  private renderDelete(): TemplateResult | typeof nothing {
    if (this.isEmptyRegion) return nothing;
    const { label, title, enabled } = commandView(
      commandById("delete-item"),
      this.context,
      isMacPlatform()
    );
    return html`
      <button title=${title} ?disabled=${!enabled} @click=${this.delete}>
        ${label}
      </button>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <div class="bar" role="toolbar" aria-label=${this.label}>
        ${this.renderDeselect()}
        <strong title=${this.label}>${this.label}</strong>
        <button class="edit" @click=${this.edit}>${strings.panels.edit}</button>
        ${this.renderDelete()}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-selection-bar": OdsSelectionBar;
  }
}
