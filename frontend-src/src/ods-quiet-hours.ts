import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import { inputValue } from "./dom";
import { emit, type OdsEvent } from "./events";
import { strings } from "./strings";
import { baseStyles, fieldStyles, settingsStyles } from "./studio-styles";
import type { PrimitiveField, QuietHours } from "./types";
import "./ods-value-field";

/** What a user finds who turns the quiet hours on. */
const FIRST_HOURS: QuietHours = { from: "22:00", to: "06:00" };

/** The time of each day in which a display is not updated by itself, off at first. */
@customElement("ods-quiet-hours")
export class OdsQuietHours extends LitElement {
  static styles = [
    baseStyles,
    fieldStyles,
    settingsStyles,
    css`
      :host {
        display: grid;
        gap: 6px;
      }
      .value-fields {
        margin: 0;
      }
      p {
        margin: 0;
      }
    `,
  ];

  /** Each news of the backend has new objects. The same times must not end what is typed. */
  @property({
    attribute: false,
    hasChanged: (one?: QuietHours | null, other?: QuietHours | null) =>
      one?.from !== other?.from || one?.to !== other?.to,
  })
  public hours: QuietHours | null = null;

  /** The user chose two equal times, which is no time at all. Nothing was reported. */
  @state() private isSame = false;
  /** A field was changed. To leave one that was not says nothing about the refused time. */
  private isTyped = false;

  /** The refused time was for hours that are not there any more. */
  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("hours") && this.isSame) this.setSame(false);
  }

  private get field(): PrimitiveField {
    return {
      key: "quietHours",
      label: strings.displays.quietHours,
      shape: "boolean",
      section: "layout",
    };
  }

  private setSame(isSame: boolean): void {
    this.isSame = isSame;
    emit(this, "unsaved-input", { part: "quietHours", isUnsaved: isSame });
  }

  private onSwitch(event: OdsEvent<"primitive-field-change">): void {
    event.stopPropagation();
    this.setSame(false);
    const hours = event.detail.value ? FIRST_HOURS : null;
    emit(this, "quiet-hours-change", { hours });
  }

  /** Not at every key: while an hour is typed, the browser already has a time. */
  private onTime(end: keyof QuietHours, event: Event): void {
    const { hours, isTyped } = this;
    this.isTyped = false;
    if (!hours || !isTyped) return;
    const time = inputValue(event);
    if (time === hours[end]) {
      this.setSame(false);
      return;
    }
    const next = { ...hours, [end]: time };
    this.setSame(next.from === next.to);
    if (time !== "" && !this.isSame) {
      emit(this, "quiet-hours-change", { hours: next });
    }
    // An empty or refused time goes back to the one that applies.
    this.requestUpdate();
  }

  private onInput(): void {
    this.isTyped = true;
  }

  private onKeyDown(end: keyof QuietHours, event: KeyboardEvent): void {
    if (event.key === "Enter") this.onTime(end, event);
  }

  private renderTime(
    end: keyof QuietHours,
    label: string,
    time: string
  ): TemplateResult {
    return html`
      <label class="box">
        <span class="inner-label">${label}</span>
        <input
          type="time"
          .value=${live(time)}
          @input=${this.onInput}
          @blur=${(event: Event) => this.onTime(end, event)}
          @keydown=${(event: KeyboardEvent) => this.onKeyDown(end, event)}
        />
      </label>
    `;
  }

  private renderTimes(): TemplateResult | typeof nothing {
    const { hours } = this;
    if (!hours) return nothing;
    const text = strings.displays;
    return html`
      <div
        class="value-fields"
        role="group"
        aria-label=${strings.displays.quietHours}
      >
        ${this.renderTime("from", text.quietFrom, hours.from)}
        ${this.renderTime("to", text.quietTo, hours.to)}
      </div>
      ${
        this.isSame
          ? html`
              <ha-alert alert-type="error">${text.quietSame}</ha-alert>
            `
          : nothing
      }
    `;
  }

  protected render(): TemplateResult {
    return html`
      <ods-value-field
        .field=${this.field}
        .value=${this.hours !== null}
        @primitive-field-change=${this.onSwitch}
      ></ods-value-field>
      ${this.renderTimes()}
      <p class="field-help">${strings.displays.quietHelp}</p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-quiet-hours": OdsQuietHours;
  }
}
