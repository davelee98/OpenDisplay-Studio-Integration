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
import { emit, type OdsEvent } from "./events";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type {
  Dashboard,
  Display,
  DisplayDevice,
  HomeAssistant,
  StudioFormSchema,
} from "./types";
import "./ods-display-picker";

/**
 * The settings of the open dashboard. What the user changes stays in the dialog until Apply;
 * the owner then changes the dashboard and closes the dialog, or says why it cannot. Nothing
 * can be edited while it is `busy` with that, because the edit would not be part of it.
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
  @property({ attribute: false }) public languages: string[] = [];
  @property({ type: Boolean }) public busy = false;
  /** Why the last Apply failed. */
  @property() public error = "";

  @state() private draft!: DashboardSettings;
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
    if (this.hasUpdated || !changed.has("dashboard")) return;
    this.draft = settingsOf(this.dashboard);
    this.now = this.draft.display;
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
    emit(this, "dashboard-settings-apply", { settings: this.draft });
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

  protected render(): TemplateResult {
    const { display, language } = this.draft;
    const text = strings.dashboardSettings;
    return html`
      <ha-dialog
        .open=${true}
        width="medium"
        style="--ha-dialog-width-md: 720px"
        header-title=${text.title}
        header-subtitle=${text.subtitle}
        @closed=${this.close}
      >
        <div class="content" ?inert=${this.busy}>
          ${this.renderError(this.error)}
          ${this.renderForm(generalFields(this.languages, language), true)}
          <span class="form-label">${text.display}</span>
          <ods-display-picker
            .hass=${this.hass}
            .display=${display}
            .devices=${this.devices}
            .now=${this.now}
            @display-change=${this.displayChanged}
          ></ods-display-picker>
          ${this.renderForm(drawingFields(display))}
          ${this.renderError(this.paddingProblem)}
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
