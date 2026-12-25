import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { baseStyles, chromeStyles, codePanelStyles } from "./studio-styles";
import { strings } from "./strings";
import { warningText } from "./warning-text";
import type { ComposePreviewResponse } from "./types";

type CopyState = "idle" | "copied" | "failed";

const COPY_ICONS: Record<CopyState, string> = {
  idle: "mdi:content-copy",
  copied: "mdi:check",
  failed: "mdi:alert-circle-outline",
};
const COPY_FEEDBACK_MS = 2200;

/** Read-only generated ODL YAML with a copy button. */
@customElement("ods-code-view")
export class OdsCodeView extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    codePanelStyles,
    css`
      :host {
        display: contents;
      }
    `,
  ];

  /** The dashboard has a layout that moves its elements by itself. */
  @property({ type: Boolean }) public automatic = false;
  @property({ attribute: false }) public preview?: ComposePreviewResponse;
  @state() private copyState: CopyState = "idle";
  private copyTimer?: number;

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("preview")) this.copyState = "idle";
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.copyTimer) window.clearTimeout(this.copyTimer);
  }

  private async copy(): Promise<void> {
    if (!this.preview?.yaml) return;
    if (this.copyTimer) window.clearTimeout(this.copyTimer);
    try {
      await navigator.clipboard.writeText(this.preview.yaml);
      this.copyState = "copied";
    } catch {
      this.copyState = "failed";
    }
    this.copyTimer = window.setTimeout(() => {
      this.copyState = "idle";
    }, COPY_FEEDBACK_MS);
  }

  /** Copied ODL has fixed places, which is easy to miss when the layout is automatic. */
  private renderAutomaticNotice(): TemplateResult | typeof nothing {
    if (!this.automatic) return nothing;
    return html`
      <ha-alert alert-type="info">${strings.code.automaticLayout}</ha-alert>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <main class="code-workspace">
        <section class="code-panel" aria-labelledby="generated-code-title">
          <header>
            <div>
              <span class="eyebrow">${strings.code.eyebrow}</span>
              <h1 id="generated-code-title">${strings.code.title}</h1>
              <p>${strings.code.description}</p>
            </div>
            <ha-button
              appearance="plain"
              aria-label=${strings.code.copyLabel}
              .disabled=${!this.preview?.yaml}
              @click=${this.copy}
            >
              <ha-icon
                slot="start"
                .icon=${COPY_ICONS[this.copyState]}
              ></ha-icon>
              ${strings.code.copy[this.copyState]}
            </ha-button>
          </header>
          ${this.renderAutomaticNotice()}
          ${
            this.preview?.warnings.map(
              (warning) => html`
                <ha-alert alert-type="warning">
                  ${warningText(warning)}
                </ha-alert>
              `
            ) ?? nothing
          }
          <textarea
            aria-label=${strings.code.yaml}
            readonly
            spellcheck="false"
            dir="ltr"
            .value=${this.preview?.yaml ?? ""}
          ></textarea>
          <output class="code-status" aria-live="polite">
            ${strings.code.status[this.copyState]}
          </output>
        </section>
      </main>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-code-view": OdsCodeView;
  }
}
