import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { emit } from "./events";
import type { CustomRule } from "./layout-controls";
import { strings } from "./strings";
import { baseStyles, settingsStyles } from "./studio-styles";

/**
 * The layout rules from YAML that no control is there for, each with a button that takes it
 * out. It reports that with `layout-rule-change`.
 */
@customElement("ods-yaml-rules")
export class OdsYamlRules extends LitElement {
  static styles = [
    baseStyles,
    settingsStyles,
    css`
      :host {
        display: block;
      }
      .yaml-rules {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 6px 8px;
        margin: 10px 0 0;
        font-size: 11px;
        overflow-wrap: anywhere;
      }
      h3 {
        grid-column: span 2;
        margin: 0;
        color: var(--studio-muted);
        font: inherit;
      }
    `,
  ];

  @property({ attribute: false }) public rules: CustomRule[] = [];
  @property({ type: Boolean }) public disabled = false;

  private takeOut(key: CustomRule["key"]): void {
    emit(this, "layout-rule-change", { key, value: null });
  }

  private renderRule({ key, text: value }: CustomRule): TemplateResult {
    const text = strings.layoutRules;
    return html`
      <span>${text.rules[key]} ${value}</span>
      <button
        type="button"
        class="text-button"
        aria-label=${text.removeRule(text.rules[key])}
        .disabled=${this.disabled}
        @click=${() => this.takeOut(key)}
      >
        ${text.remove}
      </button>
    `;
  }

  protected render(): TemplateResult | typeof nothing {
    if (this.rules.length === 0) return nothing;
    return html`
      <div class="yaml-rules">
        <h3>${strings.layoutRules.fromYaml}</h3>
        ${this.rules.map((rule) => this.renderRule(rule))}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-yaml-rules": OdsYamlRules;
  }
}
