import {
  css,
  html,
  LitElement,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { inputValue } from "./dom";
import { emit, type OdsEvent } from "./events";
import type { LayoutRuleValues } from "./layout-schema";
import type { OdsPropertyField } from "./ods-property-field";
import {
  isLimit,
  largestAmount,
  shownSize,
  SIZE_UNITS,
  sizeAmountOf,
  sizeRule,
  sizeUnitOf,
  withUnit,
  type SizeContext,
  type SizeKey,
  type SizeUnit,
} from "./size-rules";
import { strings } from "./strings";
import { baseStyles, fieldStyles } from "./studio-styles";
import "./ods-property-field";

/**
 * A size, or a limit of one, that an element asks of its automatic container: a number, its
 * unit and a button back to automatic. It reports an edit with `layout-rule-change`.
 */
@customElement("ods-size-field")
export class OdsSizeField extends LitElement {
  static styles = [
    baseStyles,
    fieldStyles,
    css`
      :host {
        display: flex;
        gap: 6px;
        min-width: 0;
      }
      ods-property-field {
        flex: 1;
      }
      .reset {
        display: grid;
        flex: none;
        place-items: center;
        width: 28px;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-muted);
        --mdc-icon-size: 16px;
      }
      button.reset:hover:not(:disabled) {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
    `,
  ];

  @property() public label = "";
  @property({ attribute: false }) public key!: SizeKey;
  @property({ attribute: false }) public value?: LayoutRuleValues[SizeKey];
  @property({ attribute: false }) public context!: SizeContext;
  @property({ type: Boolean }) public disabled = false;

  @query("ods-property-field") private number?: OdsPropertyField;
  /** The button that was pressed goes away, so the number gets its focus. */
  private focusNumber = false;

  protected updated(changed: PropertyValues<this>): void {
    if (!changed.has("value") || !this.focusNumber) return;
    this.focusNumber = false;
    void this.focusControl();
  }

  /** Puts the focus in the number, once it is drawn. */
  public async focusControl(): Promise<void> {
    await this.updateComplete;
    await this.number?.focusControl();
  }

  private get unit(): SizeUnit {
    return sizeUnitOf(this.value);
  }

  private change(value: LayoutRuleValues[SizeKey] | null): void {
    emit(this, "layout-rule-change", { key: this.key, value });
  }

  private onNumberChange(event: OdsEvent<"field-change">): void {
    event.stopPropagation();
    const text = event.detail.value.trim();
    this.change(
      text === ""
        ? null
        : sizeRule(this.key, this.unit, Number(text), this.context)
    );
  }

  private onUnitChange(event: Event): void {
    const unit = SIZE_UNITS.find((known) => known === inputValue(event));
    if (unit) this.change(withUnit(this.key, unit, this.value, this.context));
  }

  private reset(): void {
    this.focusNumber = true;
    this.change(null);
  }

  private unitLabel(unit: SizeUnit): string {
    if (unit !== "auto") return unit;
    const { auto, noLimit } = strings.layoutRules;
    return isLimit(this.key) ? noLimit : auto;
  }

  private renderUnit(): TemplateResult {
    return html`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <select
          aria-label=${strings.layoutRules.unitOf(this.label)}
          .disabled=${this.disabled}
          @change=${this.onUnitChange}
        >
          ${SIZE_UNITS.map(
            (unit) => html`
              <option value=${unit} .selected=${unit === this.unit}>
                ${this.unitLabel(unit)}
              </option>
            `
          )}
        </select>
      </div>
    `;
  }

  /** Its place stays free without a size, so that the units stand below each other. */
  private renderReset(): TemplateResult {
    if (this.unit === "auto") {
      return html`
        <span class="reset"></span>
      `;
    }
    const { removeLimit, resetSize } = strings.layoutRules;
    const label = (isLimit(this.key) ? removeLimit : resetSize)(this.label);
    return html`
      <button
        type="button"
        class="reset"
        title=${label}
        aria-label=${label}
        .disabled=${this.disabled}
        @click=${this.reset}
      >
        <ha-icon icon="mdi:restore"></ha-icon>
      </button>
    `;
  }

  protected render(): TemplateResult {
    const isAutomatic = this.unit === "auto" && !isLimit(this.key);
    const size = isAutomatic ? shownSize(this.key, this.context) : undefined;
    return html`
      <ods-property-field
        .label=${this.label}
        .fieldKey=${this.key}
        .value=${sizeAmountOf(this.value)}
        .placeholder=${size === undefined ? "" : String(size)}
        .min=${0}
        .max=${largestAmount(this.key, this.unit, this.context)}
        .decimal=${true}
        .disabled=${this.disabled}
        @field-change=${this.onNumberChange}
      ></ods-property-field>
      ${this.renderUnit()} ${this.renderReset()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-size-field": OdsSizeField;
  }
}
