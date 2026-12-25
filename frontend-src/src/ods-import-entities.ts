import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { offeredEntities, userNames } from "./entity-questions";
import { emit } from "./events";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type {
  EntityQuestion,
  EntityQuestions,
  HaFormSchema,
  HomeAssistant,
  SlotQuestion,
  TemplateNote,
} from "./types";
import { visibleNames, visibleText } from "./visible-text";

const FIELD = "entity";

interface FormEvent {
  detail: { value: Record<string, unknown> };
}

/**
 * The entities of a dashboard file, each once with a picker for the user's own, and the slots
 * the file leaves open. It reports every choice with `import-entity-choose` and
 * `import-slot-choose`. The ids and templates come from someone else, so they are only text.
 */
@customElement("ods-import-entities")
export class OdsImportEntities extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        gap: 12px;
      }
      ul {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li > div {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 10px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
      }
      h3,
      p {
        margin: 0;
      }
      h3 {
        font-size: 14px;
      }
      p {
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .name {
        color: var(--studio-text);
        font-weight: 600;
      }
      .important {
        color: var(--studio-text);
        font-weight: 500;
      }
      code {
        display: block;
        max-height: 96px;
        overflow: auto;
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
        direction: ltr;
        unicode-bidi: isolate;
        user-select: text;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public questions?: EntityQuestions;
  /** The types of the widgets that are not installed, whose entities nobody knows. */
  @property({ attribute: false }) public missingWidgets: string[] = [];
  /** The user's entity for each entity of the file that is replaced. */
  @property({ attribute: false }) public entities: Record<string, string> = {};
  /** The user's entities for each slot. */
  @property({ attribute: false }) public slots: Record<string, string[]> = {};

  /** The choices are on their way, so none can change. */
  @property({ type: Boolean }) public busy = false;

  /** One schema for the same choice, so that the pickers do not start again. */
  private schemas = new Map<string, HaFormSchema[]>();

  protected willUpdate(changed: Map<string, unknown>): void {
    if (changed.has("questions")) this.schemas = new Map();
  }

  /**
   * Home Assistant's own picker, limited to the entities that fit. With a list it cannot
   * offer to create a new entity, which would open a dialog behind this one.
   */
  private schemaFor(
    questions: EntityQuestions,
    fits: number[],
    without: string[] = []
  ): HaFormSchema[] {
    const key = JSON.stringify([fits, without]);
    const known = this.schemas.get(key);
    if (known) return known;
    const offered = offeredEntities(questions, fits);
    const entity = {
      ...(offered && { include_entities: offered }),
      ...(without.length > 0 && { exclude_entities: without }),
    };
    const schema = [
      {
        name: FIELD,
        label: strings.importDialog.entities.yours,
        selector: { entity },
      },
    ];
    this.schemas.set(key, schema);
    return schema;
  }

  private renderPicker(
    schema: HaFormSchema[],
    value: string | undefined,
    onChange: (chosen: string | undefined) => void
  ): TemplateResult {
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${value === undefined ? {} : { [FIELD]: value }}
        .schema=${schema}
        .computeLabel=${(entry: { label: string }) => entry.label}
        .disabled=${this.busy}
        @value-changed=${(event: Event & FormEvent) => {
          event.stopPropagation();
          const chosen = event.detail.value[FIELD];
          onChange(typeof chosen === "string" && chosen ? chosen : undefined);
        }}
      ></ha-form>
    `;
  }

  /** The picker, or why there is none. */
  private renderChoice(
    { fits, unknownFilter }: EntityQuestion | SlotQuestion,
    render: (questions: EntityQuestions) => TemplateResult | TemplateResult[]
  ): TemplateResult | TemplateResult[] {
    const { questions } = this;
    const text = strings.importDialog.entities;
    if (!questions || unknownFilter) {
      return html`
        <p class="important">${text.unknownFilter}</p>
      `;
    }
    if (offeredEntities(questions, fits)?.length !== 0) {
      return render(questions);
    }
    return html`
      <p class="important">${text.nothingFits}</p>
    `;
  }

  private renderUsers(names: string[]): TemplateResult {
    return html`
      <p>${strings.importDialog.entities.usedBy(visibleNames(names))}</p>
    `;
  }

  private renderEntity(entry: EntityQuestion, index: number): TemplateResult {
    const text = strings.importDialog.entities;
    const friendly = this.hass?.states?.[entry.id]?.attributes?.friendly_name;
    const name = typeof friendly === "string" ? friendly : entry.id;
    return html`
      <li>
        <div role="group" aria-labelledby=${`entity-${index}`}>
          <code id=${`entity-${index}`}>${visibleText(entry.id).text}</code>
          <p class=${entry.exists ? "" : "important"}>
            ${entry.exists ? text.exists(visibleText(name).text) : text.missing}
          </p>
          ${this.renderUsers(userNames(entry.usedBy))}
          ${this.renderChoice(entry, (questions) =>
            this.renderPicker(
              this.schemaFor(questions, entry.fits),
              this.entities[entry.id],
              (chosen) =>
                emit(this, "import-entity-choose", { id: entry.id, chosen })
            )
          )}
        </div>
      </li>
    `;
  }

  private changeSlot(
    slot: SlotQuestion,
    index: number,
    entity: string | undefined
  ): void {
    const before = this.slots[slot.id] ?? [];
    const after = [...before.slice(0, index), ...before.slice(index + 1)];
    const chosen = entity
      ? [...before.slice(0, index), entity, ...before.slice(index + 1)]
      : after;
    emit(this, "import-slot-choose", { id: slot.id, chosen });
  }

  /** A picker for each entity of a slot, and an empty one while there is room. */
  private renderSlotPickers(
    slot: SlotQuestion,
    questions: EntityQuestions
  ): TemplateResult[] {
    const chosen = this.slots[slot.id] ?? [];
    const fields: Array<string | undefined> =
      chosen.length < slot.max ? [...chosen, undefined] : chosen;
    return fields.map((value, index) =>
      this.renderPicker(
        this.schemaFor(
          questions,
          slot.fits,
          chosen.filter((other) => other !== value)
        ),
        value,
        (entity) => this.changeSlot(slot, index, entity)
      )
    );
  }

  private renderSlot(slot: SlotQuestion, index: number): TemplateResult {
    const text = strings.importDialog.entities;
    return html`
      <li>
        <div role="group" aria-labelledby=${`slot-${index}`}>
          <span id=${`slot-${index}`} class="name">
            ${visibleText(slot.label).text}
          </span>
          ${this.renderUsers(slot.usedBy)}
          ${
            slot.max > 1
              ? html`
                  <p>${text.upTo(slot.max)}</p>
                `
              : nothing
          }
          ${this.renderChoice(slot, (questions) =>
            this.renderSlotPickers(slot, questions)
          )}
        </div>
      </li>
    `;
  }

  private renderTemplate(note: TemplateNote): TemplateResult {
    const text = strings.importDialog.entities;
    return html`
      <li>
        <div>
          <code tabindex="0">${visibleText(note.template).text}</code>
          ${
            note.unclear
              ? html`
                  <p class="important">${text.unclear}</p>
                `
              : nothing
          }
          ${
            note.entities.length > 0
              ? html`
                  <p>${text.inTemplate(visibleNames(note.entities))}</p>
                `
              : nothing
          }
          ${this.renderUsers(userNames(note.usedBy))}
        </div>
      </li>
    `;
  }

  private renderTemplates(
    templates: TemplateNote[]
  ): TemplateResult | typeof nothing {
    if (templates.length === 0) return nothing;
    const text = strings.importDialog.entities;
    return html`
      <h3>${text.templatesTitle}</h3>
      <p>${text.templatesHelp}</p>
      <ul>
        ${templates.map((note) => this.renderTemplate(note))}
      </ul>
    `;
  }

  /** Widgets the user has to look at, and why. */
  private renderWidgets(
    names: string[],
    explain: (names: string) => string
  ): TemplateResult | typeof nothing {
    if (names.length === 0) return nothing;
    return html`
      <ha-alert alert-type="info">${explain(visibleNames(names))}</ha-alert>
    `;
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.questions) return nothing;
    const { entities, slots, templates, unclearWidgets, tooMany } =
      this.questions;
    const text = strings.importDialog.entities;
    return html`
      ${
        tooMany
          ? html`
              <ha-alert alert-type="warning">${text.tooMany}</ha-alert>
            `
          : nothing
      }
      ${
        entities.length > 0
          ? html`
              <p>${text.help}</p>
            `
          : nothing
      }
      ${
        slots.length > 0
          ? html`
              <p>${text.slotsHelp}</p>
              <ul>
                ${slots.map((slot, index) => this.renderSlot(slot, index))}
              </ul>
            `
          : nothing
      }
      <ul>
        ${entities.map((entry, index) => this.renderEntity(entry, index))}
      </ul>
      ${this.renderTemplates(templates)}
      ${this.renderWidgets(unclearWidgets, text.unclearWidgets)}
      ${this.renderWidgets(this.missingWidgets, text.notInstalled)}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-import-entities": OdsImportEntities;
  }
}
