import {
  css,
  html,
  LitElement,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { emit, type OdsEvent } from "./events";
import {
  childFields,
  customRules,
  type LayoutRules,
  type RuleField,
} from "./layout-controls";
import { isChildRule } from "./misplaced-rules";
import { LIMIT_KEYS, type SizeContext, type SizeKey } from "./size-rules";
import { strings } from "./strings";
import { baseStyles, settingsStyles } from "./studio-styles";
import { isAutomatic } from "./tree";
import type { StudioItem } from "./types";
import "./ods-property-field";
import "./ods-size-field";
import "./ods-value-field";
import "./ods-yaml-rules";

/**
 * What an element asks of the automatic container around it: its size, the columns and rows
 * it covers, and whether it takes what the others leave. The container decides the place,
 * which is only shown. It reports every edit with `layout-rule-change`.
 */
@customElement("ods-child-rules")
export class OdsChildRules extends LitElement {
  static styles = [
    baseStyles,
    settingsStyles,
    css`
      :host {
        display: block;
      }
      .field-help {
        margin: 4px 0 0;
      }
      .value-fields {
        gap: 6px 8px;
      }
    `,
  ];

  @property({ attribute: false }) public item!: StudioItem;
  @property({ attribute: false }) public context!: SizeContext;

  @state() private limitsOpen = false;
  /** The button that was pressed goes away, so this field gets its focus. */
  private focusNext?: "ods-value-field" | "ods-size-field";

  private get rules(): LayoutRules {
    return this.item.layoutRules ?? {};
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("item")) return;
    const hasLimits = LIMIT_KEYS.some((key) => this.rules[key] !== undefined);
    // It stays open while one of its fields is emptied.
    if (changed.get("item")?.id !== this.item.id) this.limitsOpen = hasLimits;
    else this.limitsOpen ||= hasLimits;
  }

  protected updated(changed: PropertyValues<this>): void {
    if (!changed.has("item") || !this.focusNext) return;
    const next = this.renderRoot.querySelector(this.focusNext);
    this.focusNext = undefined;
    void next?.focusControl();
  }

  private onTakenOut(event: OdsEvent<"layout-rule-change">): void {
    if (event.detail.key === "grow") {
      this.focusNext = "ods-value-field";
    } else if (!isAutomatic(this.item)) {
      this.focusNext = "ods-size-field";
    }
    // A container with a layout of its own gets the focus there (`ods-inspector.ts`).
  }

  private onLimitsToggle(event: Event): void {
    if (event.currentTarget instanceof HTMLDetailsElement) {
      this.limitsOpen = event.currentTarget.open;
    }
  }

  private onFieldChange(event: OdsEvent<"primitive-field-change">): void {
    event.stopPropagation();
    const { value } = event.detail;
    const key = childFields(this.context.layout, this.item).find(
      (field) => field.key === event.detail.key
    )?.key;
    // The switch says yes or no, and its rule is a share of the space.
    const rule = typeof value === "boolean" ? Number(value) : value;
    if (key) emit(this, "layout-rule-change", { key, value: rule });
  }

  private renderPlace(label: string, axis: "x" | "y"): TemplateResult {
    const place = this.context.frame?.[axis];
    return html`
      <ods-property-field
        .label=${label}
        .fieldKey=${axis}
        unit="px"
        placeholder="—"
        .value=${place === undefined ? null : Math.round(place)}
        .fixed=${true}
      ></ods-property-field>
    `;
  }

  private renderSize(key: SizeKey, label: string): TemplateResult {
    return html`
      <ods-size-field
        class="value-field wide"
        .key=${key}
        .label=${label}
        .value=${this.rules[key]}
        .context=${this.context}
        .disabled=${this.item.locked}
      ></ods-size-field>
    `;
  }

  private renderField(field: RuleField): TemplateResult {
    return html`
      <div class="value-field wide">
        <ods-value-field
          .field=${field}
          .value=${this.rules[field.key] ?? field.default}
          .disabled=${this.item.locked}
          @primitive-field-change=${this.onFieldChange}
        ></ods-value-field>
      </div>
    `;
  }

  private renderLimits(): TemplateResult {
    const text = strings.layoutRules;
    return html`
      <details
        class="disclosure"
        .open=${this.limitsOpen}
        @toggle=${this.onLimitsToggle}
      >
        <summary>${text.limits}</summary>
        <div class="value-fields">
          ${this.renderSize("min_w", text.minWidth)}
          ${this.renderSize("max_w", text.maxWidth)}
          ${this.renderSize("min_h", text.minHeight)}
          ${this.renderSize("max_h", text.maxHeight)}
        </div>
      </details>
    `;
  }

  protected render(): TemplateResult {
    const labels = strings.fields;
    const fields = childFields(this.context.layout, this.item);
    const { layout } = this.context;
    const fromYaml = customRules(this.item, layout).filter(({ key }) =>
      isChildRule(key)
    );
    return html`
      <div class="value-fields">
        ${this.renderPlace(labels.x, "x")} ${this.renderPlace(labels.y, "y")}
      </div>
      <p class="field-help">${strings.layoutRules.placedByContainer}</p>
      <div class="value-fields">
        ${this.renderSize("w", labels.width)}
        ${this.renderSize("h", labels.height)}
        ${fields.map((field) => this.renderField(field))}
      </div>
      ${this.renderLimits()}
      <ods-yaml-rules
        .rules=${fromYaml}
        .disabled=${this.item.locked}
        @layout-rule-change=${this.onTakenOut}
      ></ods-yaml-rules>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-child-rules": OdsChildRules;
  }
}
