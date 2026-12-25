import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import { emit } from "./events";
import { strings } from "./strings";
import { baseStyles, chromeStyles, codePanelStyles } from "./studio-styles";
import type { YamlProblem } from "./yaml-draft";

/**
 * The whole dashboard as text to edit. It only reports what the user does: `ods-app` keeps
 * the draft, so it can ask about it before another view opens.
 */
@customElement("ods-yaml-view")
export class OdsYamlView extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    codePanelStyles,
    css`
      :host {
        display: contents;
      }
      .actions {
        display: flex;
        flex: none;
        justify-content: flex-end;
        gap: 8px;
      }
    `,
  ];

  @property() public text = "";
  /** The text has changes that the dashboard does not have. */
  @property({ type: Boolean }) public pending = false;
  @property({ type: Boolean }) public busy = false;
  @property({ attribute: false }) public problem?: YamlProblem;

  @query("textarea") private editor?: HTMLTextAreaElement;

  protected updated(changed: Map<string, unknown>): void {
    if (changed.has("problem") && this.problem) this.showProblem(this.problem);
  }

  /** Selects the line of a problem, because the text has no line numbers. */
  private showProblem({ line }: YamlProblem): void {
    const { editor } = this;
    if (!editor) return;
    editor.focus();
    if (line === undefined) return;
    const lines = editor.value.split("\n");
    const start = lines.slice(0, line - 1).join("\n").length;
    const from = line > 1 ? start + 1 : 0;
    editor.setSelectionRange(from, from + (lines[line - 1]?.length ?? 0));
    const lineHeight = editor.scrollHeight / lines.length;
    editor.scrollTop = lineHeight * line - editor.clientHeight / 2;
    editor.scrollLeft = 0;
  }

  private onInput(event: Event): void {
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    emit(this, "yaml-change", { text: event.target.value });
  }

  private apply(): void {
    emit(this, "yaml-apply");
  }

  private cancel(): void {
    emit(this, "yaml-cancel");
  }

  private renderProblem(): TemplateResult | typeof nothing {
    if (!this.problem) return nothing;
    return html`
      <ha-alert id="yaml-problem" alert-type="error">
        ${this.problem.message}
      </ha-alert>
    `;
  }

  private renderActions(): TemplateResult {
    return html`
      <div class="actions">
        <ha-button appearance="plain" @click=${this.cancel}>
          ${strings.common.cancel}
        </ha-button>
        <ha-button
          appearance="filled"
          .disabled=${!this.pending || this.busy}
          @click=${this.apply}
        >
          ${this.busy ? strings.common.applying : strings.common.apply}
        </ha-button>
      </div>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <main class="code-workspace">
        <section class="code-panel" aria-labelledby="yaml-title">
          <header>
            <div>
              <span class="eyebrow">${strings.yaml.eyebrow}</span>
              <h1 id="yaml-title">${strings.yaml.title}</h1>
              <p>${strings.yaml.description}</p>
            </div>
            ${this.renderActions()}
          </header>
          ${this.renderProblem()}
          <textarea
            aria-label=${strings.yaml.text}
            aria-invalid=${this.problem !== undefined}
            aria-describedby=${this.problem ? "yaml-problem" : nothing}
            spellcheck="false"
            autocapitalize="off"
            dir="ltr"
            ?readonly=${this.busy}
            .value=${live(this.text)}
            @input=${this.onInput}
          ></textarea>
          <output class="code-status" aria-live="polite">
            ${this.pending ? strings.yaml.pending : nothing}
          </output>
        </section>
      </main>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-yaml-view": OdsYamlView;
  }
}
