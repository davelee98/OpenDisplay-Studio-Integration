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
  backgroundIn,
  dashboardAccent,
  dashboardFormLabel,
  displayFormData,
  displayFromForm,
  paletteFields,
  PRESET_PROFILES,
  sizeFields,
  turnedRotation,
  type DashboardSource,
  type DisplayFormData,
} from "./dashboards";
import {
  asCustom,
  displayFromDevice,
  displayFromProfile,
  keptDisplay,
  misfitDevice,
  offeredPalettes,
  presetProfile,
  profileName,
  sourceOf,
  withDeviceSize,
} from "./display-choice";
import { PALETTE_COLORS, PALETTE_LABELS } from "./display-profiles";
import type { Size } from "./display-shape";
import { displayName, type TrialPicture } from "./display-trial";
import { emit, type OdsEvent } from "./events";
import type { ChoiceTile } from "./ods-choice-tiles";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type {
  Display,
  DisplayDevice,
  HomeAssistant,
  StudioFormSchema,
} from "./types";
import "./ods-choice-tiles";
import "./ods-display-preview";
import "./ods-orientation";

type PickerChange = CustomEvent<{ value: Record<string, string> }>;

interface PickerOption {
  value: string;
  label: string;
}

/** The field the display is drawn in, a little roomier than the one on a card. */
const PREVIEW_BOX: Size = { width: 420, height: 150 };
/** The same while the display is tried. The arrows stay beside it, or on a phone above it. */
const TRIAL_BOX: Size = { width: 680, height: 380 };
const NARROW_TRIAL_BOX: Size = { width: 300, height: 220 };
const narrowWindow = window.matchMedia("(max-width: 600px)");

const sourceTiles = (): (ChoiceTile & { value: DashboardSource })[] => {
  const text = strings.newDashboard;
  return [
    {
      value: "device",
      icon: "mdi:devices",
      title: text.fromDevice,
      hint: text.fromDeviceHint,
    },
    {
      value: "preset",
      icon: "mdi:format-list-bulleted",
      title: text.preset,
      hint: text.presetHint,
    },
    {
      value: "custom",
      icon: "mdi:monitor",
      title: text.customSize,
      hint: text.customSizeHint,
    },
  ];
};

const deviceOptions = (devices: DisplayDevice[]): PickerOption[] =>
  devices.map((device) => ({
    value: device.id,
    label: `${device.name} · ${strings.common.size(device.width, device.height)}`,
  }));

const profileOptions = (): PickerOption[] =>
  PRESET_PROFILES.map((profile) => ({
    value: profile.id,
    label: profileName(profile),
  }));

/**
 * Chooses a display: a device, a predefined display or a size of one's own, with its colors
 * and the way it is turned. It knows nothing of a dashboard and reports every change with
 * `display-change`. A field of its owner can go beside the choice, in the slot `beside`.
 * With a `trial` it shows a picture on the display, and offers nothing that sends a card.
 */
@customElement("ods-display-picker")
export class OdsDisplayPicker extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      /* The parts of the picker are laid out as if they were those of its owner. */
      :host {
        display: contents;
      }
      ha-form {
        display: block;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
        gap: var(--ha-space-3, 12px);
        align-items: start;
      }
      .fields > *,
      ::slotted(*) {
        min-width: 0;
      }
      .swatch {
        width: 9px;
        height: 9px;
        border: 1px solid
          color-mix(in srgb, var(--studio-text) 25%, transparent);
        border-radius: 50%;
      }
      .preview {
        overflow: hidden;
        border: 1px solid var(--studio-border);
        border-radius: 11px;
        background: var(--studio-surface);
      }
      .preview-stage {
        position: relative;
        height: 190px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .preview-stage ods-display-preview {
        width: 100%;
        height: 100%;
      }
      .turn {
        position: absolute;
        top: 10px;
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
        color: var(--studio-text);
      }
      .turn:hover,
      .turn:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        outline: 0;
      }
      /* The arrows say which way the display turns, so they keep their sides in RTL. */
      .turn.left {
        left: 11px;
      }
      .turn.right {
        right: 11px;
      }
      .preview-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        height: 36px;
        padding: 0 12px;
        border-top: 1px solid var(--studio-border);
        color: var(--studio-muted);
        font-size: 11px;
      }
      .preview-meta .resolution {
        color: var(--studio-text);
        font-variant-numeric: tabular-nums;
      }
      .preview-meta .colors {
        display: inline-flex;
        align-items: center;
        gap: 7px;
      }
      .preview-meta .swatches {
        display: inline-flex;
        gap: 3px;
      }
      .trial .preview-stage {
        height: min(400px, 48vh);
      }
      .trial ods-display-preview {
        box-sizing: border-box;
        padding-block: 10px;
        transition: opacity 120ms;
      }
      .trial [aria-busy="true"] {
        opacity: 0.4;
      }
      /* What is dimmed would lie over them. */
      .trial .turn,
      .drawing {
        z-index: 1;
      }
      /* A name can be long, and nothing of what is tried may be hidden. */
      .trial .preview-meta {
        flex-wrap: wrap;
        height: auto;
        min-height: 36px;
        padding-block: 8px;
        overflow-wrap: anywhere;
      }
      .drawing {
        position: absolute;
        inset-inline: 0;
        bottom: 12px;
        width: fit-content;
        margin: 0 auto;
        padding: 4px 10px;
        border-radius: 999px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 11px;
      }
      /* It stays on the page, so that a screen reader tells of a text that appears in it. */
      .drawing:empty {
        padding: 0;
      }
      .problem {
        box-sizing: border-box;
        height: 100%;
        display: grid;
        place-content: center;
        margin: 0;
        padding: 60px 24px 24px;
        overflow: auto;
        text-align: center;
        overflow-wrap: anywhere;
      }
      @media (max-width: 600px) {
        .fields {
          grid-template-columns: 1fr;
        }
        .trial .preview-stage {
          height: 290px;
        }
        .trial ods-display-preview {
          padding-top: 60px;
        }
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public display!: Display;
  @property({ attribute: false }) public devices: DisplayDevice[] = [];
  /** The display of a dashboard that has one already; it can always be chosen again. */
  @property({ attribute: false }) public now?: Display;
  /** What the display shows, when it is only tried. */
  @property({ attribute: false }) public trial?: TrialPicture;

  /** Which list is shown; without devices it says more than the display does. */
  @state() private source: DashboardSource = "custom";
  /** The device chosen last, for when the user comes back to the devices. */
  private deviceId = "";
  /**
   * The background the user wants, also while the colors of the display lack it, and the
   * palette it was given with. With that one it always stays as it is.
   */
  private wanted: Pick<Display, "background" | "palette"> = {
    background: "",
    palette: "bw",
  };
  /** The background this picker reported last; with another one the user picked it. */
  private reportedBackground = "";

  connectedCallback(): void {
    super.connectedCallback();
    narrowWindow.addEventListener("change", this.windowResized);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    narrowWindow.removeEventListener("change", this.windowResized);
  }

  private readonly windowResized = (): void => this.requestUpdate();

  protected willUpdate(changed: PropertyValues<this>): void {
    if (!changed.has("display")) return;
    const { background, palette } = this.display;
    if (background !== this.reportedBackground) {
      this.wanted = { background, palette };
      this.reportedBackground = background;
    }
    if (this.hasUpdated) return;
    this.source = sourceOf(this.display);
    this.deviceId = this.display.deviceId ?? "";
  }

  /** Reports a display, with the wanted background as soon as it has that color again. */
  private change(display: Display): void {
    const { wanted } = this;
    const background =
      display.palette === wanted.palette
        ? wanted.background
        : backgroundIn(display.palette, wanted.background);
    this.reportedBackground = background;
    emit(this, "display-change", { display: { ...display, background } });
  }

  private changeFields(value: Partial<DisplayFormData>): void {
    this.change(displayFromForm(this.display, value));
  }

  private formChanged(
    event: CustomEvent<{ value: Partial<DisplayFormData> }>
  ): void {
    this.changeFields(event.detail.value);
  }

  /** Switching the source gives the display that the source starts with. */
  private sourceChosen(event: OdsEvent<"tile-choose">): void {
    const tile = sourceTiles().find(
      ({ value }) => value === event.detail.value
    );
    if (!tile || tile.value === this.source) return;
    this.source = tile.value;
    if (this.source === "device") {
      this.useDevice(this.deviceId || this.devices[0]?.id);
    } else if (this.source === "preset") {
      this.useProfile(this.display.profileId ?? "");
    } else {
      this.change(asCustom(this.display));
    }
  }

  private deviceChanged(event: PickerChange): void {
    this.useDevice(event.detail.value.deviceId);
  }

  private profileChanged(event: PickerChange): void {
    this.useProfile(event.detail.value.profileId ?? "");
  }

  private useDevice(deviceId?: string): void {
    const { now } = this;
    if (now?.deviceId && now.deviceId === deviceId) {
      this.deviceId = deviceId;
      this.change(keptDisplay(now, this.display));
      return;
    }
    const device = this.devices.find(({ id }) => id === deviceId);
    if (!device) return;
    this.deviceId = device.id;
    this.change(displayFromDevice(this.display, device));
  }

  private useProfile(profileId: string): void {
    const { now } = this;
    const profile = presetProfile(profileId) ?? PRESET_PROFILES[0];
    const isNow = now && sourceOf(now) === "preset";
    this.change(
      isNow && now.profileId === profile.id
        ? keptDisplay(now, this.display)
        : displayFromProfile(this.display, profile, now?.palette)
    );
  }

  private renderForm(schema: StudioFormSchema[]): TemplateResult {
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${displayFormData(this.display)}
        .schema=${schema}
        .computeLabel=${dashboardFormLabel}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
  }

  private renderList(
    name: string,
    label: string,
    options: PickerOption[],
    value: string,
    changed: (event: PickerChange) => void
  ): TemplateResult {
    return html`
      <ha-form
        .hass=${this.hass}
        .data=${{ [name]: value }}
        .schema=${[
          {
            name,
            label,
            selector: { select: { mode: "dropdown", options } },
          },
        ]}
        .computeLabel=${dashboardFormLabel}
        @value-changed=${changed}
      ></ha-form>
    `;
  }

  /** The devices that are there, and the one the dashboard is linked to if it is not. */
  private get deviceOptions(): PickerOption[] {
    const options = deviceOptions(this.devices);
    const linked = this.now?.deviceId;
    if (!linked || options.some(({ value }) => value === linked)) {
      return options;
    }
    const label = strings.displayPicker.missingDevice;
    return [{ value: linked, label }, ...options];
  }

  private renderDevices(): TemplateResult {
    const options = this.deviceOptions;
    if (options.length === 0) {
      return html`
        <ha-alert alert-type="info">${strings.newDashboard.noDevices}</ha-alert>
        <slot name="beside"></slot>
      `;
    }
    const list = this.renderList(
      "deviceId",
      strings.newDashboard.device,
      options,
      this.display.deviceId ?? "",
      this.deviceChanged
    );
    return html`
      <div class="fields">
        ${list}
        <slot name="beside"></slot>
      </div>
      ${this.renderMisfit()} ${this.renderPalettes()}
    `;
  }

  private renderProfiles(): TemplateResult {
    const list = this.renderList(
      "profileId",
      strings.newDashboard.display,
      profileOptions(),
      this.display.profileId ?? "",
      this.profileChanged
    );
    return html`
      <div class="fields">
        ${list}
        <slot name="beside"></slot>
      </div>
      ${this.renderPalettes()}
    `;
  }

  private renderCustom(): TemplateResult {
    return html`
      <div class="fields">
        <slot name="beside"></slot>
        ${this.renderPalettes()}
      </div>
      ${this.renderForm(sizeFields())}
    `;
  }

  /** The colors to pick from; a display with one palette has nothing to pick. */
  private renderPalettes(): TemplateResult | typeof nothing {
    const palettes = offeredPalettes(this.display, this.source, this.now);
    return palettes.length > 1
      ? this.renderForm(paletteFields(palettes))
      : nothing;
  }

  /** The dashboard keeps its size until the user takes over that of the device. */
  private renderMisfit(): TemplateResult | typeof nothing {
    const device = misfitDevice(this.display, this.devices);
    if (!device) return nothing;
    const resized = withDeviceSize(this.display, device);
    const text = strings.displayPicker;
    return html`
      <ha-alert alert-type="warning">
        ${text.otherSize(device.name)}
        <ha-button
          slot="action"
          appearance="plain"
          @click=${() => this.change(resized)}
        >
          ${text.useSize(resized.width, resized.height)}
        </ha-button>
      </ha-alert>
    `;
  }

  private renderChoice(): TemplateResult {
    if (this.source === "device") return this.renderDevices();
    if (this.source === "preset") return this.renderProfiles();
    return this.renderCustom();
  }

  private turn(direction: 1 | -1): void {
    const rotation = turnedRotation(this.display.rotation, direction);
    this.changeFields({ rotation: String(rotation) });
  }

  private rotationFound(event: OdsEvent<"rotation-found">): void {
    this.changeFields({ rotation: String(event.detail.rotation) });
  }

  private renderTurnButton(
    direction: 1 | -1,
    label: string,
    icon: string
  ): TemplateResult {
    return html`
      <button
        type="button"
        class="turn ${direction === 1 ? "right" : "left"}"
        aria-label=${label}
        title=${label}
        @click=${() => this.turn(direction)}
      >
        <ha-icon icon=${icon}></ha-icon>
      </button>
    `;
  }

  private renderPaletteSummary(): TemplateResult {
    const { palette } = this.display;
    return html`
      <span class="colors" title=${PALETTE_LABELS[palette]}>
        <span class="swatches">
          ${PALETTE_COLORS[palette].map(
            (color) => html`
              <i class="swatch" style=${`background:${color}`}></i>
            `
          )}
        </span>
        ${PALETTE_LABELS[palette]}
      </span>
    `;
  }

  private get previewBox(): Size {
    if (!this.trial) return PREVIEW_BOX;
    return narrowWindow.matches ? NARROW_TRIAL_BOX : TRIAL_BOX;
  }

  /** The display as it is chosen, or why it cannot be tried. */
  private renderDrawing(): TemplateResult {
    const { display, trial } = this;
    if (trial?.problem) {
      return html`
        <p class="problem" role="alert">${trial.problem}</p>
      `;
    }
    return html`
      <ods-display-preview
        turns
        .width=${display.width}
        .height=${display.height}
        .rotation=${display.rotation}
        .background=${display.background}
        .accent=${dashboardAccent(display.palette)}
        .box=${this.previewBox}
        .picture=${trial?.picture ?? ""}
        aria-busy=${Boolean(trial?.isDrawing)}
      ></ods-display-preview>
    `;
  }

  private renderDrawingNote(): TemplateResult | typeof nothing {
    const { trial } = this;
    if (!trial) return nothing;
    const text = trial.isDrawing ? strings.displayTrial.drawing : "";
    return html`
      <span class="drawing" role="status">${text}</span>
    `;
  }

  /** What is chosen. While it is tried, that has the name of the display too. */
  private get summary(): string {
    const { width, height, rotation } = this.display;
    const name = this.trial ? displayName(this.display, this.devices) : "";
    const size = strings.common.sizeInPixels(width, height);
    return [name, size, `${rotation}°`].filter(Boolean).join(" · ");
  }

  /** The display as it will be, which the arrows turn a quarter at a time. */
  private renderPreview(): TemplateResult {
    const { trial } = this;
    const text = strings.newDashboard;
    return html`
      <section
        class="preview ${trial ? "trial" : ""}"
        aria-label=${text.previewLabel}
      >
        <div class="preview-stage">
          ${this.renderTurnButton(-1, text.turnLeft, "mdi:rotate-left")}
          ${this.renderTurnButton(1, text.turnRight, "mdi:rotate-right")}
          ${this.renderDrawing()} ${this.renderDrawingNote()}
        </div>
        <div class="preview-meta">
          <span class="resolution" aria-live="polite">${this.summary}</span>
          ${this.renderPaletteSummary()}
        </div>
      </section>
    `;
  }

  /** Only a display that Home Assistant knows can show which way up it hangs. */
  private renderOrientation(): TemplateResult | typeof nothing {
    const { deviceId } = this.display;
    if (!deviceId || this.trial) return nothing;
    return html`
      <ods-orientation
        .hass=${this.hass}
        .device=${this.devices.find(({ id }) => id === deviceId)}
        @rotation-found=${this.rotationFound}
      ></ods-orientation>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <ods-choice-tiles
        .tiles=${sourceTiles()}
        .value=${this.source}
        .label=${strings.newDashboard.sources}
        @tile-choose=${this.sourceChosen}
      ></ods-choice-tiles>
      ${this.renderChoice()} ${this.renderPreview()} ${this.renderOrientation()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-display-picker": OdsDisplayPicker;
  }
}
