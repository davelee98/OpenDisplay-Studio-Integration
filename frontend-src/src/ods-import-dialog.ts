import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { suggestedMapping, type ColorToMap } from "./dashboard-file";
import {
  hasEntityChoices,
  hasEntityQuestions,
  questionsWithout,
  withEntityChosen,
  withSlotChosen,
  type EntityChoices,
} from "./entity-questions";
import { emit, type OdsEvent } from "./events";
import {
  hasGroupReport,
  hasSomethingToTell,
  importNotes,
  scaleNotes,
} from "./import-notes";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type {
  Dashboard,
  DashboardMode,
  EntityQuestions,
  GroupPlan,
  HomeAssistant,
  ImportReport,
} from "./types";
import "./ods-color-mapping";
import "./ods-import-addresses";
import "./ods-import-entities";
import "./ods-note";

/** First what the user has to know, then the entities. */
type Step = "report" | "entities";

/**
 * The dialog that confirms an import: of a new dashboard, or of a dashboard or a group into the
 * open one. It says what is replaced and what the user has to know first. When the file uses
 * colors the dashboard's palette does not have, it lists each of them with a picker for the color
 * of the palette it becomes. Each web address the file would load can be left out. After that
 * comes a second step with the entities of the file, when it has any. A starter has only that
 * step. The dialog changes nothing in the file: it reports the choices with `import-confirm`, and
 * the backend applies them.
 */
@customElement("ods-import-dialog")
export class OdsImportDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      .dialog {
        width: min(480px, 100%);
      }
      .dialog h2:focus {
        outline: none;
      }
      .body {
        display: grid;
        gap: 12px;
        padding: 4px 20px 16px;
        font-size: 13px;
        line-height: 1.5;
      }
      .also-template {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .also-template input {
        margin: 0;
      }
      .body p {
        margin: 0;
        color: var(--studio-muted);
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  /** What the user has to know before the import. */
  @property({ attribute: false }) public report?: ImportReport;
  /** What to ask about the entities of the file. */
  @property({ attribute: false }) public entities?: EntityQuestions;
  /** The colors of the file the palette lacks. */
  @property({ attribute: false }) public colors: ColorToMap[] = [];
  /** The palette the file was made for. */
  @property({ attribute: false }) public sourcePalette?: string | null;
  /** The editor of the open dashboard when the import replaces what is in it. */
  @property({ attribute: false }) public replaces?: DashboardMode;
  @property({ type: Boolean }) public busy = false;
  /** It asks about the edited YAML of the open dashboard, not about a file. */
  @property({ type: Boolean }) public reviewsYaml = false;
  /** It asks for the sources of a new dashboard that begins with a starter. */
  @property({ type: Boolean }) public forStarter = false;
  /** The group that it asks about, when one is added to the open dashboard. */
  @property({ attribute: false }) public group?: GroupPlan;
  /** The group is a template, not a file. */
  @property({ type: Boolean }) public isTemplate = false;
  /** The group of the file can be saved as a template at the same time. */
  @property({ type: Boolean }) public offersTemplate = false;
  /** Elements were made smaller or moved nearer so that they fit this display. */
  @property({ type: Boolean }) public adjusted = false;
  /** The display of the open dashboard; a new one brings its own and maps no colors. */
  @property({ attribute: false }) public display?: Dashboard["display"];

  /** The color of the palette chosen for each color of the file. */
  @state() private mapping: Record<string, string> = {};

  /** The ids of the web addresses the user does not want. */
  @state() private leftOut: ReadonlySet<string> = new Set();

  /** The user's own for the entities of the file, and for its slots. */
  @state() private chosen: EntityChoices = { entities: {}, slots: {} };
  @state() private step: Step = "report";
  @state() private alsoTemplate = false;
  /** What there is to ask about the elements that are not left out. */
  @state() private questions?: EntityQuestions;

  protected willUpdate(changed: Map<string, unknown>): void {
    if (changed.has("report")) this.leftOut = new Set();
    if (changed.has("colors")) this.mapping = suggestedMapping(this.colors);
    if (changed.has("entities")) {
      this.chosen = { entities: {}, slots: {} };
      this.step = this.hasReport ? "report" : "entities";
    }
    if (changed.has("entities") || changed.has("leftOut")) {
      this.questions = this.remainingQuestions();
    }
  }

  protected updated(changed: Map<string, unknown>): void {
    // The button that had the focus is gone, so the next thing to read gets it.
    if (changed.get("step") !== undefined) {
      this.renderRoot.querySelector("h2")?.focus();
    }
  }

  /** Whether the first step has something in it; one that replaces a dashboard always asks. */
  private get hasReport(): boolean {
    if (this.group) return hasGroupReport(this.group);
    return (
      this.display !== undefined ||
      (this.report !== undefined && hasSomethingToTell(this.report))
    );
  }

  private remainingQuestions(): EntityQuestions | undefined {
    return this.entities && questionsWithout(this.entities, this.leftOut);
  }

  private get asksForEntities(): boolean {
    return this.questions !== undefined && hasEntityQuestions(this.questions);
  }

  /** Whether the second step has something to choose; it can also only tell something. */
  private get offersEntities(): boolean {
    return this.questions !== undefined && hasEntityChoices(this.questions);
  }

  protected readonly modal = new ModalDialog(this, () => this.cancel());

  private cancel(): void {
    emit(this, "import-cancel");
  }

  private showStep(step: Step): void {
    this.step = step;
  }

  /** Imports with the entities the user chose, for the questions that are still asked. */
  private confirm(): void {
    const asked = new Set(this.questions?.entities.map(({ id }) => id));
    const entities = Object.fromEntries(
      Object.entries(this.chosen.entities).filter(([id]) => asked.has(id))
    );
    this.confirmWith({ ...this.chosen, entities });
  }

  /** Imports with the entities of the file. */
  private skip(): void {
    this.confirmWith({ entities: {}, slots: {} });
  }

  private confirmWith(chosen: EntityChoices): void {
    const leaveOut = [...this.leftOut];
    emit(this, "import-confirm", {
      choices: { colorMap: this.mapping, leaveOut, ...chosen },
      alsoTemplate: this.offersTemplate && this.alsoTemplate,
    });
  }

  private onChooseEntity(event: OdsEvent<"import-entity-choose">): void {
    event.stopPropagation();
    this.chosen = withEntityChosen(this.chosen, event.detail);
  }

  private onChooseForSlot(event: OdsEvent<"import-slot-choose">): void {
    event.stopPropagation();
    this.chosen = withSlotChosen(this.chosen, event.detail);
  }

  private onLeaveOut(event: OdsEvent<"import-leave-out">): void {
    event.stopPropagation();
    const { ids, leaveOut } = event.detail;
    const leftOut = new Set(this.leftOut);
    for (const id of ids) {
      if (leaveOut) leftOut.add(id);
      else leftOut.delete(id);
    }
    this.leftOut = leftOut;
  }

  private onColorPick(event: OdsEvent<"color-mapping-change">): void {
    event.stopPropagation();
    const { source, color } = event.detail;
    this.mapping = { ...this.mapping, [source]: color };
  }

  private renderMapping(): TemplateResult | typeof nothing {
    if (this.colors.length === 0) return nothing;
    return html`
      <ods-color-mapping
        .hass=${this.hass}
        .colors=${this.colors}
        .mapping=${this.mapping}
        .sourcePalette=${this.sourcePalette}
        .display=${this.display}
        .heading=${strings.importDialog.colorsTitle}
        .help=${strings.importDialog.colorsHelp}
        @color-mapping-change=${this.onColorPick}
      ></ods-color-mapping>
    `;
  }

  private renderReplaceNotice(): TemplateResult | typeof nothing {
    if (!this.replaces) return nothing;
    const text = strings.importDialog;
    return html`
      <p>${this.replaces === "basic" ? text.replacesBasic : text.replaces}</p>
    `;
  }

  private renderNotes(): TemplateResult[] {
    if (!this.report) return [];
    const notes = [
      ...importNotes(this.report),
      ...(this.group ? scaleNotes(this.group) : []),
    ];
    return notes.map(
      (note) => html`
        <ods-note .note=${note}></ods-note>
      `
    );
  }

  private renderAddresses(): TemplateResult | typeof nothing {
    const addresses = this.report?.webAddresses ?? [];
    if (addresses.length === 0) return nothing;
    return html`
      <ods-import-addresses
        .addresses=${addresses}
        .leftOut=${this.leftOut}
        @import-leave-out=${this.onLeaveOut}
      ></ods-import-addresses>
    `;
  }

  private renderAdjusted(): TemplateResult | typeof nothing {
    if (!this.adjusted) return nothing;
    const { adjusted } = this.group ? strings.groupFile : strings.importDialog;
    return html`
      <ha-alert alert-type="info">${adjusted}</ha-alert>
    `;
  }

  private renderReport(): TemplateResult {
    return html`
      ${this.renderReplaceNotice()} ${this.renderNotes()}
      ${this.renderAdjusted()} ${this.renderMapping()} ${this.renderAddresses()}
    `;
  }

  private renderEntities(): TemplateResult {
    return html`
      <ods-import-entities
        .hass=${this.hass}
        .questions=${this.questions}
        .missingWidgets=${this.report?.missingWidgets ?? []}
        .entities=${this.chosen.entities}
        .slots=${this.chosen.slots}
        .busy=${this.busy}
        @import-entity-choose=${this.onChooseEntity}
        @import-slot-choose=${this.onChooseForSlot}
      ></ods-import-entities>
    `;
  }

  private onAlsoTemplate(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    this.alsoTemplate = event.target.checked;
  }

  /** Whether the group is inserted from this step. */
  private get isLastStep(): boolean {
    return this.step === "entities" || !this.asksForEntities;
  }

  private renderTemplateChoice(): TemplateResult | typeof nothing {
    if (!this.offersTemplate || !this.isLastStep) return nothing;
    return html`
      <label class="also-template">
        <input
          type="checkbox"
          .checked=${this.alsoTemplate}
          @change=${this.onAlsoTemplate}
        />
        <span>${strings.templates.alsoSave}</span>
      </label>
    `;
  }

  private renderButton(
    label: string,
    appearance: "plain" | "filled",
    onClick: () => void
  ): TemplateResult {
    return html`
      <ha-button
        appearance=${appearance}
        .disabled=${this.busy}
        @click=${onClick}
      >
        ${label}
      </ha-button>
    `;
  }

  /** The buttons after `Cancel`. */
  private renderActions(): TemplateResult {
    const text = strings.importDialog;
    if (!this.isLastStep) {
      return this.renderButton(text.entities.next, "filled", () =>
        this.showStep("entities")
      );
    }
    const confirm = this.renderButton(this.confirmLabel, "filled", () =>
      this.confirm()
    );
    if (this.step === "report") return confirm;
    return html`
      ${
        this.hasReport
          ? this.renderButton(text.entities.back, "plain", () =>
              this.showStep("report")
            )
          : nothing
      }
      ${
        this.offersEntities
          ? this.renderButton(text.entities.skip, "plain", () => this.skip())
          : nothing
      }
      ${confirm}
    `;
  }

  private get confirmLabel(): string {
    if (this.reviewsYaml) return strings.common.apply;
    if (this.forStarter) return strings.newDashboard.create;
    if (this.group) return strings.groupFile.confirm;
    return strings.importDialog.confirm;
  }

  /** What the dialog is part of. */
  private get eyebrow(): string {
    if (this.reviewsYaml) return strings.yaml.title;
    if (this.forStarter) return strings.newDashboard.title;
    if (this.isTemplate) return strings.templates.title;
    if (this.group) return strings.groupFile.eyebrow;
    return strings.importDialog.eyebrow;
  }

  private get heading(): string {
    const { heading, entities } = strings.importDialog;
    if (this.reviewsYaml) return strings.yaml.reviewTitle;
    if (this.forStarter) return strings.starters.chooseSources;
    if (this.step === "report") {
      return this.group ? strings.groupFile.heading : heading;
    }
    return this.offersEntities ? entities.heading : entities.nothingToChoose;
  }

  protected render(): TemplateResult {
    return html`
      <dialog class="scrim" tabindex="-1" aria-labelledby="import-title">
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${this.eyebrow}</span>
              <h2 id="import-title" tabindex="-1">${this.heading}</h2>
            </div>
            <button
              class="icon-button"
              aria-label=${strings.common.close}
              @click=${this.cancel}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <div class="body">
            ${this.step === "report" ? this.renderReport() : this.renderEntities()}
            ${this.renderTemplateChoice()}
          </div>
          <slot></slot>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${strings.common.cancel}
            </ha-button>
            ${this.renderActions()}
          </footer>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-import-dialog": OdsImportDialog;
  }
}
