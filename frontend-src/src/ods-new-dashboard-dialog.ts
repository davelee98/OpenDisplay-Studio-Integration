import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import {
  advancedFields,
  dashboardFormData,
  dashboardFormLabel,
  dashboardIsValid,
  displayIsValid,
  nameFields,
  type DashboardFormData,
} from "./dashboards";
import { emit, type OdsEvent } from "./events";
import type { ChoiceTile } from "./ods-choice-tiles";
import { isMadeFor } from "./starters";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type {
  Dashboard,
  DashboardMode,
  DisplayDevice,
  HomeAssistant,
  Starter,
  StudioFormSchema,
} from "./types";
import "./ods-choice-tiles";
import "./ods-display-picker";
import "./ods-layout-picker";
import "./ods-starter-picker";

const modeTiles = (): (ChoiceTile & { value: DashboardMode })[] => {
  const text = strings.basic;
  return [
    {
      value: "basic",
      icon: "mdi:view-grid-plus",
      title: text.basic,
      hint: text.basicHint,
    },
    {
      value: "advanced",
      icon: "mdi:vector-arrange-below",
      title: text.advanced,
      hint: text.advancedHint,
    },
  ];
};

/** The "New dashboard" dialog: shows the draft, reports edits and the create/cancel intent. */
@customElement("ods-new-dashboard-dialog")
export class OdsNewDashboardDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: contents;
      }
      .new-dashboard-content {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
        padding: 18px 22px 22px;
      }
      .form-label {
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 700;
      }
      .new-dashboard-content ha-form {
        display: block;
      }
      .name-hint {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public dashboard!: Dashboard;
  @property({ attribute: false }) public devices: DisplayDevice[] = [];
  /** What the dashboard begins with; without one it is empty. */
  @property({ attribute: false }) public starter?: Starter;
  @property({ type: Boolean }) public saving = false;

  private formChanged(
    event: CustomEvent<{ value: Partial<DashboardFormData> }>
  ): void {
    emit(this, "new-dashboard-change", { value: event.detail.value });
  }

  private modeChosen(event: OdsEvent<"tile-choose">): void {
    const tile = modeTiles().find(({ value }) => value === event.detail.value);
    if (tile) emit(this, "new-dashboard-mode", { mode: tile.value });
  }

  private close(): void {
    emit(this, "new-dashboard-close");
  }

  private create(): void {
    emit(this, "dashboard-create");
  }

  /** Whether there is enough to go on; a starter brings a name with it. */
  private get isReady(): boolean {
    const { dashboard, starter } = this;
    return starter
      ? displayIsValid(dashboard.display) && isMadeFor(starter, dashboard)
      : dashboardIsValid(dashboard);
  }

  /** The editor is chosen here and never changed: a dashboard keeps the one it started in. */
  private renderModes(): TemplateResult {
    const text = strings.basic;
    return html`
      <span class="form-label">${text.modeTitle}</span>
      <ods-choice-tiles
        .tiles=${modeTiles()}
        .value=${this.dashboard.mode}
        .label=${text.modeTitle}
        @tile-choose=${this.modeChosen}
      ></ods-choice-tiles>
    `;
  }

  private renderForm(schema: StudioFormSchema[]): TemplateResult {
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${dashboardFormData(this.dashboard)}
        .schema=${schema}
        .computeLabel=${dashboardFormLabel}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
  }

  /** The display, with the name of the dashboard beside the list it is picked from. */
  private renderPickerAndName(): TemplateResult {
    return html`
      <ods-display-picker
        .hass=${this.hass}
        .display=${this.dashboard.display}
        .devices=${this.devices}
      >
        <ha-form
          slot="beside"
          autofocus
          .hass=${this.hass}
          .data=${dashboardFormData(this.dashboard)}
          .schema=${nameFields()}
          .computeLabel=${dashboardFormLabel}
          @value-changed=${this.formChanged}
        ></ha-form>
      </ods-display-picker>
    `;
  }

  private renderStarters(): TemplateResult {
    return html`
      <span class="form-label">${strings.starters.title}</span>
      <ods-starter-picker
        .hass=${this.hass}
        .display=${this.dashboard.display}
        .language=${this.dashboard.language}
        .starter=${this.starter}
      ></ods-starter-picker>
    `;
  }

  /** A starter has an editor and a layout, so only an empty dashboard is asked for them. */
  private renderRest(): TemplateResult | typeof nothing {
    const { starter, dashboard } = this;
    if (!starter) {
      return html`
        ${this.renderModes()} ${this.renderLayouts()} ${this.renderAdvanced()}
      `;
    }
    if (dashboard.name.trim()) return nothing;
    return html`
      <p class="name-hint">${strings.starters.nameHint(starter.name)}</p>
    `;
  }

  /** The first layout of a basic dashboard; an advanced one has no grid. */
  private renderLayouts(): TemplateResult | typeof nothing {
    const { layout, display } = this.dashboard;
    if (!layout) return nothing;
    return html`
      <span class="form-label">${strings.basic.stepLayout}</span>
      <ods-layout-picker
        .space=${display}
        .layout=${layout}
      ></ods-layout-picker>
    `;
  }

  /** Padding and snapping belong to the editor that places elements by hand. */
  private renderAdvanced(): TemplateResult | typeof nothing {
    if (this.dashboard.mode === "basic") return nothing;
    return this.renderForm(advancedFields());
  }

  protected render(): TemplateResult {
    return html`
      <ha-dialog
        .open=${true}
        width="medium"
        style="--ha-dialog-width-md: 720px"
        header-title=${strings.newDashboard.title}
        header-subtitle=${strings.newDashboard.subtitle}
        @closed=${this.close}
      >
        <div class="new-dashboard-content">
          <span class="form-label">${strings.newDashboard.startFrom}</span>
          ${this.renderPickerAndName()} ${this.renderStarters()}
          ${this.renderRest()}
          <slot></slot>
        </div>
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
            .disabled=${this.saving || !this.isReady}
            @click=${this.create}
          >
            ${this.saving ? strings.newDashboard.creating : strings.newDashboard.create}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-new-dashboard-dialog": OdsNewDashboardDialog;
  }
}
