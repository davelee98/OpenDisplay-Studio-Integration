import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property } from "lit/decorators.js";
import {
  advancedFields,
  advancedIsWrong,
  dashboardFormData,
  dashboardFormLabel,
  dashboardIsValid,
  displayIsValid,
  hasSameCanvas,
  nameFields,
  nameProblem,
  paddingProblem,
  type DashboardFormData,
} from "./dashboards";
import { emit, type OdsEvent } from "./events";
import type { ChoiceTile } from "./ods-choice-tiles";
import { isMadeFor, nameWith } from "./starters";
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
      /* As high as its label, so that the button takes no room from the rest. */
      .start {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 14px;
      }
      .new-dashboard-content ha-form {
        display: block;
      }
      .hint {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public dashboard!: Dashboard;
  /** The stored dashboards, whose names are taken. */
  @property({ attribute: false }) public dashboards: Dashboard[] = [];
  @property({ attribute: false }) public devices: DisplayDevice[] = [];
  /** What the dashboard begins with; without one it is empty. */
  @property({ attribute: false }) public starter?: Starter;
  @property({ type: Boolean }) public saving = false;

  /**
   * Whether padding and snapping are open because one of them is or was wrong. They stay while
   * it is corrected, so that the field keeps the focus, until the display has another size.
   */
  private showsAdvanced = false;

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("dashboard")) return;
    const { display } = this.dashboard;
    const before = changed.get("dashboard")?.display;
    const isResized = !before || !hasSameCanvas(before, display);
    if (isResized) this.showsAdvanced = false;
    if (advancedIsWrong(display)) this.showsAdvanced = true;
  }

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

  private openGuide(): void {
    emit(this, "guide-open");
  }

  private create(): void {
    emit(this, "dashboard-create");
  }

  /** Whether there is enough to go on; a starter brings a name with it. */
  private get isReady(): boolean {
    const { dashboard, starter } = this;
    if (nameProblem(dashboard.name)) return false;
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
          .schema=${nameFields(!this.starter)}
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
  private renderRest(): TemplateResult {
    return html`
      ${
        this.starter
          ? nothing
          : html`
              ${this.renderModes()} ${this.renderLayouts()}
            `
      }
      ${this.renderAdvanced()} ${this.renderNameHint()}
    `;
  }

  private renderNameHint(): TemplateResult | typeof nothing {
    const { starter, dashboard } = this;
    if (!starter || dashboard.name.trim()) return nothing;
    return html`
      <p class="hint">
        ${strings.starters.nameHint(nameWith(starter, dashboard, this.dashboards))}
      </p>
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

  /**
   * Padding and snapping belong to the editor that places elements by hand. Once one of them
   * was wrong they are always shown, because nothing can be made until it is right.
   */
  private renderAdvanced(): TemplateResult | typeof nothing {
    const { showsAdvanced } = this;
    const { display, mode } = this.dashboard;
    const isOffered = !this.starter && mode === "advanced";
    if (!isOffered && !showsAdvanced) return nothing;
    const problem = advancedIsWrong(display) ? paddingProblem(display) : "";
    return html`
      ${this.renderForm(advancedFields(showsAdvanced))}
      ${this.renderProblem(problem)}
    `;
  }

  private renderProblem(problem: string): TemplateResult | typeof nothing {
    if (!problem) return nothing;
    return html`
      <ha-alert alert-type="error">${problem}</ha-alert>
    `;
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
          <div class="start">
            <span class="form-label">${strings.newDashboard.startFrom}</span>
            <ha-button
              appearance="plain"
              size="small"
              .disabled=${this.saving}
              @click=${this.openGuide}
            >
              ${strings.guide.guideMe}
            </ha-button>
          </div>
          ${this.renderPickerAndName()}
          ${this.renderProblem(nameProblem(this.dashboard.name))}
          ${this.renderStarters()} ${this.renderRest()}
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
