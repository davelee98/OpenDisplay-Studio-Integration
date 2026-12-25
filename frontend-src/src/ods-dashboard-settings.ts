import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import {
  dashboardFormData,
  dashboardFormHelper,
  dashboardFormLabel,
  dashboardFromForm,
  dashboardIsValid,
  drawingFields,
  generalFields,
  largestPadding,
  leavesWorkingArea,
  settingsOf,
  type DashboardFormData,
  type DashboardSettings,
} from "./dashboards";
import {
  reviewNotes,
  startMapping,
  type DisplayReview,
} from "./display-review";
import { emit, type OdsEvent } from "./events";
import { sendingFields } from "./sending-settings";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type {
  Dashboard,
  Display,
  DisplayDevice,
  HomeAssistant,
  OfferedSettings,
  StudioFormSchema,
} from "./types";
import "./ods-color-mapping";
import "./ods-display-picker";
import "./ods-note";

type Step = "settings" | "review";

/**
 * The settings of the open dashboard. What the user changes stays in the dialog until Apply;
 * the owner then changes the dashboard and closes the dialog, or says why it cannot. When the
 * new display needs a decision, the owner gives a `review`, which is a second step. Nothing can
 * be edited while it is `busy` with that, because the edit would not be part of it.
 */
@customElement("ods-dashboard-settings")
export class OdsDashboardSettings extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: contents;
      }
      .content {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        padding: 18px 22px 22px;
      }
      .content:focus {
        outline: none;
      }
      .content[inert] {
        opacity: 0.6;
      }
      .form-label {
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 700;
      }
      ha-form {
        display: block;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public dashboard!: Dashboard;
  @property({ attribute: false }) public devices: DisplayDevice[] = [];
  /** What the installed OpenDisplay offers for sending; everything if it is not known. */
  @property({ attribute: false }) public uploadSettings?: OfferedSettings;
  @property({ attribute: false }) public languages: string[] = [];
  @property({ type: Boolean }) public busy = false;
  /** Why the last Apply failed. */
  @property() public error = "";

  /** What the user has to know or decide before the settings are applied. */
  @property({ attribute: false }) public review?: DisplayReview;

  @state() private draft!: DashboardSettings;
  @state() private step: Step = "settings";
  /** The colors the user picked, also while going back to the settings. */
  @state() private pickedColors: Record<string, string> = {};
  /** The display when the dialog was opened. */
  private now!: Display;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("keydown", this.onKeyDown);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.onKeyDown);
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("review")) this.step = this.review ? "review" : "settings";
    if (this.hasUpdated || !changed.has("dashboard")) return;
    this.draft = settingsOf(this.dashboard);
    this.now = this.draft.display;
  }

  protected updated(changed: Map<string, unknown>): void {
    // The button that had the focus acts on another step now, which is to be read first.
    if (changed.get("step") === undefined) return;
    this.renderRoot.querySelector<HTMLElement>(".content")?.focus();
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    this.close();
  };

  private close(): void {
    emit(this, "dashboard-settings-close");
  }

  private apply(): void {
    const agreed = this.step === "review" && this.review;
    emit(this, "dashboard-settings-apply", {
      settings: this.draft,
      ...(agreed && {
        agreed: { of: agreed.of, colorMap: this.colorMapFor(agreed) },
      }),
    });
  }

  private back(): void {
    this.step = "settings";
  }

  private colorMapFor({ colors }: DisplayReview): Record<string, string> {
    return startMapping(colors, this.pickedColors, this.draft.display.palette);
  }

  private onColorPick(event: OdsEvent<"color-mapping-change">): void {
    event.stopPropagation();
    const { source, color } = event.detail;
    this.pickedColors = { ...this.pickedColors, [source]: color };
  }

  private formChanged(
    event: CustomEvent<{ value: Partial<DashboardFormData> }>
  ): void {
    this.draft = dashboardFromForm(this.draft, event.detail.value);
  }

  private displayChanged(event: OdsEvent<"display-change">): void {
    this.draft = { ...this.draft, display: event.detail.display };
  }

  private renderForm(
    schema: StudioFormSchema[],
    autofocus = false
  ): TemplateResult {
    const { display, timeFormat } = this.draft;
    return html`
      <ha-form
        ?autofocus=${autofocus}
        .hass=${this.hass}
        .data=${dashboardFormData(this.draft)}
        .schema=${schema}
        .computeLabel=${dashboardFormLabel}
        .computeHelper=${dashboardFormHelper(display.rotation, timeFormat)}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
  }

  private renderError(message: string): TemplateResult | typeof nothing {
    if (!message) return nothing;
    return html`
      <ha-alert alert-type="error">${message}</ha-alert>
    `;
  }

  /** A smaller display can have no room for the padding of the one before it. */
  private get paddingProblem(): string {
    const { display } = this.draft;
    const largest = largestPadding(display);
    if (largest < 0 || leavesWorkingArea(display, display.padding)) return "";
    return strings.dashboardSettings.paddingTooLarge(largest);
  }

  private renderBack(): TemplateResult {
    return html`
      <ha-button
        slot="secondaryAction"
        appearance="plain"
        .disabled=${this.busy}
        @click=${this.back}
      >
        ${strings.displayReview.back}
      </ha-button>
    `;
  }

  private renderFooter(): TemplateResult {
    return html`
      <ha-dialog-footer slot="footer">
        <ha-button
          slot="secondaryAction"
          appearance="plain"
          @click=${this.close}
        >
          ${strings.common.cancel}
        </ha-button>
        ${this.step === "review" ? this.renderBack() : nothing}
        <ha-button
          slot="primaryAction"
          appearance="filled"
          .disabled=${this.busy || !dashboardIsValid(this.draft)}
          @click=${this.apply}
        >
          ${this.busy ? strings.common.applying : strings.common.apply}
        </ha-button>
      </ha-dialog-footer>
    `;
  }

  private renderColors(review: DisplayReview): TemplateResult | typeof nothing {
    if (review.colors.length === 0) return nothing;
    const { title, help } = strings.displayReview.colors;
    return html`
      <ods-color-mapping
        .hass=${this.hass}
        .colors=${review.colors}
        .mapping=${this.colorMapFor(review)}
        .sourcePalette=${review.of.display.palette}
        .display=${this.draft.display}
        .heading=${title}
        .help=${help}
        @color-mapping-change=${this.onColorPick}
      ></ods-color-mapping>
    `;
  }

  private renderReview(review: DisplayReview): TemplateResult {
    return html`
      ${this.renderColors(review)}
      ${reviewNotes(review).map(
        (note) => html`
          <ods-note .note=${note}></ods-note>
        `
      )}
    `;
  }

  private renderSettings(): TemplateResult {
    const { display, language } = this.draft;
    return html`
      ${this.renderForm(generalFields(this.languages, language), true)}
      <span class="form-label">${strings.dashboardSettings.display}</span>
      <ods-display-picker
        .hass=${this.hass}
        .display=${display}
        .devices=${this.devices}
        .now=${this.now}
        @display-change=${this.displayChanged}
      ></ods-display-picker>
      ${this.renderForm(drawingFields(display))}
      ${this.renderError(this.paddingProblem)}
      ${this.renderForm(sendingFields(display, this.uploadSettings))}
    `;
  }

  protected render(): TemplateResult {
    const review = this.step === "review" ? this.review : undefined;
    const text = review ? strings.displayReview : strings.dashboardSettings;
    return html`
      <ha-dialog
        .open=${true}
        width="medium"
        style="--ha-dialog-width-md: 720px"
        header-title=${text.title}
        header-subtitle=${text.subtitle}
        @closed=${this.close}
      >
        <div class="content" tabindex="-1" ?inert=${this.busy}>
          ${this.renderError(this.error)}
          ${review ? this.renderReview(review) : this.renderSettings()}
        </div>
        ${this.renderFooter()}
      </ha-dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-dashboard-settings": OdsDashboardSettings;
  }
}
