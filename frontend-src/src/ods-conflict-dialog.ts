import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { dashboardTime } from "./dashboards";
import { emit, type ConflictChoice } from "./events";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import type { SaveConflict } from "./save-conflict";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";

interface Choice {
  id: ConflictChoice;
  icon: string;
  label: string;
  help: string;
}

const OPEN = (): Choice => ({
  id: "open",
  icon: "mdi:folder-open-outline",
  label: strings.conflict.open,
  help: strings.conflict.openHelp,
});
const COPY = (help: string): Choice => ({
  id: "copy",
  icon: "mdi:content-copy",
  label: strings.conflict.copy,
  help,
});
const OVERWRITE = (): Choice => ({
  id: "overwrite",
  icon: "mdi:content-save-alert-outline",
  label: strings.conflict.overwrite,
  help: strings.conflict.overwriteHelp,
});

/**
 * Asks what to do with a dashboard that could not be saved, because the stored one was saved
 * or deleted somewhere else after it was opened. It reports the choice with
 * `conflict-choose`; `conflict-cancel` goes back to the unsaved changes.
 */
@customElement("ods-conflict-dialog")
export class OdsConflictDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      .dialog {
        width: min(480px, 100%);
      }
      .body {
        display: grid;
        gap: 12px;
        padding: 4px 20px 16px;
        font-size: 13px;
        line-height: 1.5;
      }
      .body p {
        margin: 0;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .choice {
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr);
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 12px;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .choice:hover,
      .choice:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .choice.overwrite strong,
      .choice.overwrite ha-icon {
        color: var(--error-color, #db4437);
      }
      .choice[aria-disabled="true"] {
        opacity: 0.55;
        cursor: default;
      }
      .choice strong,
      .choice span {
        display: block;
      }
      .choice span span {
        color: var(--studio-muted);
        font-size: 12px;
      }
    `,
  ];

  @property({ attribute: false }) public conflict?: SaveConflict;
  @property() public language = "en";
  /** Why the last choice did not work. */
  @property() public error = "";
  @property({ type: Boolean }) public busy = false;

  protected readonly modal = new ModalDialog(this, () => this.cancel());

  /** Another kind of conflict has other choices, and the one with the focus may be gone. */
  protected updated(changed: PropertyValues<this>): void {
    const before = changed.get("conflict");
    if (before && before.kind !== this.conflict?.kind) this.modal.focus();
  }

  /** What was chosen is already being done. */
  private cancel(): void {
    if (!this.busy) emit(this, "conflict-cancel");
  }

  private choose(choice: ConflictChoice): void {
    if (!this.busy) emit(this, "conflict-choose", { choice });
  }

  private get choices(): Choice[] {
    if (this.conflict?.kind === "deleted") {
      return [COPY(strings.conflict.copyDeletedHelp)];
    }
    const others = [COPY(strings.conflict.copyHelp), OVERWRITE()];
    return this.conflict?.kind === "newer" ? [OPEN(), ...others] : others;
  }

  private get explanation(): string {
    const { conflict } = this;
    if (!conflict || conflict.kind === "deleted") {
      return strings.conflict.deletedBody;
    }
    const time = dashboardTime(conflict.dashboard, this.language);
    return conflict.kind === "newer"
      ? strings.conflict.newerBody(time)
      : strings.conflict.brokenBody(time, conflict.dashboard.error);
  }

  /** The buttons are never `disabled`, so that the focus stays in the dialog. */
  private renderChoice(choice: Choice): TemplateResult {
    return html`
      <button
        type="button"
        class=${classMap({ choice: true, overwrite: choice.id === "overwrite" })}
        aria-disabled=${this.busy}
        @click=${() => this.choose(choice.id)}
      >
        <ha-icon icon=${choice.icon}></ha-icon>
        <span>
          <strong>${choice.label}</strong>
          <span>${choice.help}</span>
        </span>
      </button>
    `;
  }

  private renderError(): TemplateResult | typeof nothing {
    if (!this.error) return nothing;
    return html`
      <ha-alert alert-type="error" role="alert">${this.error}</ha-alert>
    `;
  }

  protected render(): TemplateResult {
    const title =
      this.conflict?.kind === "deleted"
        ? strings.conflict.deletedTitle
        : strings.conflict.newerTitle;
    return html`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="conflict-title"
        aria-describedby="conflict-body"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${strings.conflict.eyebrow}</span>
              <h2 id="conflict-title">${title}</h2>
            </div>
          </header>
          <div class="body">
            <p id="conflict-body">${this.explanation}</p>
            ${this.renderError()}
            ${this.choices.map((choice) => this.renderChoice(choice))}
          </div>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${strings.conflict.keepEditing}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-conflict-dialog": OdsConflictDialog;
  }
}
