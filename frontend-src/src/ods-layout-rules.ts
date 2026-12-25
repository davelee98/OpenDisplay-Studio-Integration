import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { emit, type OdsEvent } from "./events";
import {
  arrangementFields,
  customRules,
  gapFields,
  layoutChoiceOf,
  layoutField,
  LAYOUT_CHOICES,
  spacingFields,
  type CustomRule,
  type LayoutRules,
  type RuleField,
} from "./layout-controls";
import type { LayoutRuleValues } from "./layout-schema";
import { isChildRule } from "./misplaced-rules";
import { strings } from "./strings";
import { baseStyles, settingsStyles } from "./studio-styles";
import type { ContainerItem } from "./types";
import "./ods-value-field";
import "./ods-yaml-rules";

type RuleKey = keyof LayoutRuleValues;

/**
 * How a container arranges its elements. A setting from YAML that a control cannot show is
 * named as custom, and only the button beside it gives it up. It reports every edit with
 * `layout-rule-change` or `layout-choose`; its owner changes the container.
 */
@customElement("ods-layout-rules")
export class OdsLayoutRules extends LitElement {
  static styles = [
    baseStyles,
    settingsStyles,
    css`
      :host {
        display: block;
        margin-top: 10px;
      }
      .field-help {
        margin: 4px 0 0;
      }
      .value-field .text-button {
        margin-top: 4px;
      }
    `,
  ];

  @property({ attribute: false }) public item!: ContainerItem;

  @state() private gapsOpen = false;

  /** What gets the focus once the button that was pressed is gone. */
  private focusNext?: string;

  private get rules(): LayoutRules {
    return this.item.layoutRules ?? {};
  }

  private get hasOwnGaps(): boolean {
    return (
      this.rules.row_gap !== undefined || this.rules.column_gap !== undefined
    );
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    const before = changed.get("item");
    if (!changed.has("item")) return;
    // It stays open while one of its fields is emptied.
    if (before?.id !== this.item.id) this.gapsOpen = this.hasOwnGaps;
    else this.gapsOpen ||= this.hasOwnGaps;
  }

  protected updated(changed: PropertyValues<this>): void {
    if (!changed.has("item") || !this.focusNext) return;
    const key = this.focusNext;
    this.focusNext = undefined;
    const fields = this.renderRoot.querySelectorAll("ods-value-field");
    const field = [...fields].find((candidate) => candidate.field.key === key);
    void field?.focusControl();
  }

  private change(key: RuleKey, value: unknown): void {
    emit(this, "layout-rule-change", { key, value });
  }

  private replace(key: RuleKey, value: number): void {
    this.focusNext = key;
    this.change(key, value);
  }

  /** Puts the focus in the choice of the layout, once the container has changed. */
  public focusLayout(): void {
    this.focusNext = layoutField().key;
  }

  private onChoice(event: OdsEvent<"primitive-field-change">): void {
    event.stopPropagation();
    const choice = LAYOUT_CHOICES.find((one) => one === event.detail.value);
    if (choice) emit(this, "layout-choose", { choice });
  }

  private onGapsToggle(event: Event): void {
    if (event.currentTarget instanceof HTMLDetailsElement) {
      this.gapsOpen = event.currentTarget.open;
    }
  }

  private renderChoice(): TemplateResult {
    const choice = layoutChoiceOf(this.rules);
    return html`
      <div class="value-field wide">
        <ods-value-field
          .field=${layoutField()}
          .value=${choice}
          .disabled=${this.item.locked}
          @primitive-field-change=${this.onChoice}
        ></ods-value-field>
        <p class="field-help">${strings.layoutRules.help[choice]}</p>
      </div>
    `;
  }

  private renderField(field: RuleField): TemplateResult {
    const custom = customRules(this.item).find(({ key }) => key === field.key);
    if (custom) return this.renderCustom(field, custom);
    // Gap and padding share a line. The other numbers have names that need all of it.
    const wide = field.key !== "gap" && field.key !== "padding";
    return html`
      <div class="value-field ${wide ? "wide" : ""}">
        <ods-value-field
          .field=${field}
          .value=${this.rules[field.key] ?? field.default}
          .disabled=${this.item.locked}
          @primitive-field-change=${(
            event: OdsEvent<"primitive-field-change">
          ) => {
            event.stopPropagation();
            this.change(field.key, event.detail.value);
          }}
        ></ods-value-field>
      </div>
    `;
  }

  private replaceLabel(key: RuleKey, replacement: number): string {
    return key === "columns"
      ? strings.layoutRules.replaceColumns(replacement)
      : strings.layoutRules.replacePadding(replacement);
  }

  /** The value from YAML, and what the control can hold instead. */
  private renderCustom(
    { key, label }: RuleField,
    { text, replacement = 0 }: CustomRule
  ): TemplateResult {
    return html`
      <div class="value-field wide">
        <ods-value-field
          .field=${{ key, label, shape: "string", section: "layout" }}
          .value=${strings.layoutRules.custom(text)}
          .disabled=${true}
        ></ods-value-field>
        <button
          type="button"
          class="text-button"
          .disabled=${this.item.locked}
          @click=${() => this.replace(key, replacement)}
        >
          ${this.replaceLabel(key, replacement)}
        </button>
      </div>
    `;
  }

  private renderGaps(): TemplateResult {
    const { row_gap, column_gap } = this.rules;
    const unused = row_gap !== undefined && column_gap !== undefined;
    return html`
      <details
        class="disclosure"
        .open=${this.gapsOpen}
        @toggle=${this.onGapsToggle}
      >
        <summary>${strings.layoutRules.gaps}</summary>
        <div class="value-fields">
          ${gapFields(this.rules).map((field) => this.renderField(field))}
        </div>
        ${
          unused
            ? html`
                <p class="field-help">${strings.layoutRules.gapUnused}</p>
              `
            : nothing
        }
      </details>
    `;
  }

  protected render(): TemplateResult {
    const arrangement = arrangementFields(layoutChoiceOf(this.rules));
    // What a nested container asks of the one around it is not about its own elements.
    const fromYaml = customRules(this.item).filter(
      ({ key, replacement }) => replacement === undefined && !isChildRule(key)
    );
    return html`
      <div class="value-fields">
        ${this.renderChoice()}
        ${spacingFields().map((field) => this.renderField(field))}
      </div>
      ${this.renderGaps()}
      <div class="value-fields">
        ${arrangement.map((field) => this.renderField(field))}
      </div>
      <ods-yaml-rules
        .rules=${fromYaml}
        .disabled=${this.item.locked}
        @layout-rule-change=${this.focusLayout}
      ></ods-yaml-rules>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-layout-rules": OdsLayoutRules;
  }
}
