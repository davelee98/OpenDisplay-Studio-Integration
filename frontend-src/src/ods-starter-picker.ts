import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { advancedIsWrong } from "./dashboards";
import { emit, type OdsEvent } from "./events";
import type { ChoiceTile } from "./ods-choice-tiles";
import { pickFrom, StarterOffers, starterRequest } from "./starters";
import { strings } from "./strings";
import { listStarters } from "./studio-api";
import { baseStyles } from "./studio-styles";
import type {
  Dashboard,
  HomeAssistant,
  Starter,
  StarterRequest,
} from "./types";
import "./ods-choice-tiles";

/** The value of the tile for an empty dashboard; every starter has an id. */
const EMPTY = "";

const starterTile = (starter: Starter): ChoiceTile => {
  const text = strings.basic;
  return {
    value: starter.id,
    icon: starter.icon,
    title: starter.name,
    hint: starter.description,
    tag: starter.mode === "basic" ? text.basic : text.advanced,
    picture: starter.picture ?? undefined,
  };
};

const emptyTile = (): ChoiceTile => ({
  value: EMPTY,
  icon: "mdi:selection",
  title: strings.starters.empty,
  hint: strings.starters.emptyHint,
});

/**
 * The starters that fit a display, and an empty dashboard before them. It asks for them
 * again when the display changes, and reports with `starter-pick` what is picked now: also
 * the new file of the same starter, and what it falls back to while that one does not fit.
 */
@customElement("ods-starter-picker")
export class OdsStarterPicker extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        gap: var(--ha-space-2, 8px);
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public display!: Dashboard["display"];
  /** The language of the dashboard, which the starters are in too. */
  @property() public language = "en";
  /** The one that is picked; without one it is an empty dashboard. */
  @property({ attribute: false }) public starter?: Starter;
  /** Offers no empty dashboard, so that the first starter is picked by itself. */
  @property({ type: Boolean, attribute: "without-empty" })
  public withoutEmpty = false;

  /** The name of the starter that was picked and does not fit the display any more. */
  @state() private gone = "";
  /** The starter that the user picked, also while it is not offered: it can come back. */
  private wanted?: Starter;
  private readonly offers = new StarterOffers(
    (request) => this.ask(request),
    () => this.takeOffers()
  );

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.offers.leave();
  }

  protected updated(changed: PropertyValues<this>): void {
    const isNew = changed.has("display") || changed.has("language");
    if (!isNew || !this.hass) return;
    if (advancedIsWrong(this.display)) this.offers.clear();
    else this.offers.update(starterRequest(this));
  }

  private ask(request: StarterRequest): Promise<Starter[]> {
    return this.hass ? listStarters(this.hass, request) : Promise.resolve([]);
  }

  private takeOffers(): void {
    const { starters = [] } = this.offers;
    const wanted = this.wanted ?? this.starter;
    const starter = pickFrom(starters, wanted, this.withoutEmpty);
    this.gone = wanted && starter?.id !== wanted.id ? wanted.name : "";
    this.requestUpdate();
    if (starter !== this.starter) emit(this, "starter-pick", { starter });
  }

  private onChoose(event: OdsEvent<"tile-choose">): void {
    event.stopPropagation();
    const { value } = event.detail;
    this.gone = "";
    const starter = this.offers.starters?.find(({ id }) => id === value);
    this.wanted = starter;
    emit(this, "starter-pick", { starter });
  }

  /** Why there is less to pick than the user expects. */
  private get notice(): string {
    const text = strings.starters;
    if (this.offers.failed) return text.failed;
    if (this.withoutEmpty && !this.offers.starters) return text.loading;
    const nothingFits = this.offers.starters?.length === 0;
    if (this.gone) {
      return nothingFits
        ? `${text.gone(this.gone)} ${text.nothingFits}`
        : text.gone(this.gone);
    }
    return nothingFits ? text.nothingFits : "";
  }

  protected render(): TemplateResult {
    const { starters = [] } = this.offers;
    const tiles = [
      ...(this.withoutEmpty ? [] : [emptyTile()]),
      ...starters.map(starterTile),
    ];
    return html`
      <ods-choice-tiles
        pictures
        .tiles=${tiles}
        .value=${this.starter?.id ?? EMPTY}
        .label=${strings.starters.title}
        @tile-choose=${this.onChoose}
      ></ods-choice-tiles>
      <div aria-live="polite">
        ${
          this.notice
            ? html`
                <p>${this.notice}</p>
              `
            : nothing
        }
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-starter-picker": OdsStarterPicker;
  }
}
