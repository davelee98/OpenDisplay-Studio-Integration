import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { emit } from "./events";
import { hasNoFocus } from "./floating-part";
import { REOPEN_GUARD_MS, type OdsPopover } from "./ods-popover";
import {
  colorsToName,
  sendControl,
  sendTargets,
  targetsAtFirst,
  type SendControl,
  type SendTarget,
} from "./send-targets";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { Dashboard, DisplayDevice } from "./types";

const POPOVER_WIDTH = 300;

/** Sends the open dashboard to its own display, or to others that the user ticks in a menu. */
@customElement("ods-send-button")
export class OdsSendButton extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        flex: none;
        display: inline-flex;
        align-items: center;
      }
      ha-button {
        white-space: nowrap;
      }
      .others {
        width: 26px;
      }
      [aria-disabled="true"] {
        opacity: 0.5;
        cursor: default;
      }
      .target {
        min-height: 40px;
        display: flex;
        align-items: center;
        gap: 10px;
        overflow-wrap: anywhere;
        cursor: pointer;
      }
      .target input {
        flex: none;
        width: 18px;
        height: 18px;
        margin: 0;
        accent-color: var(--studio-accent);
      }
      .target span {
        min-width: 0;
      }
      p,
      ul {
        margin: 8px 0 0;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
      ul {
        margin-top: 0;
        padding-inline-start: 18px;
      }
      .send {
        display: flex;
        justify-content: flex-end;
        margin-top: 12px;
      }
    `,
  ];

  @property({ attribute: false }) public dashboard!: Dashboard;
  @property({ attribute: false }) public devices: DisplayDevice[] = [];
  /** The names of the displays that are out of reach, whose size nobody knows. */
  @property({ attribute: false }) public unavailable: string[] = [];
  /** The displays that the user ticked for this dashboard, once there was a choice. */
  @property({ attribute: false }) public chosen?: string[];
  @property() public language = "en";
  @property({ type: Boolean }) public sending = false;

  /** Where the button is on screen while the menu is shown. */
  @state() private anchor?: DOMRect;
  /** What was offered when the menu was opened. It stays until the menu is closed. */
  private openedFrom: SendControl = "none";
  @query("input") private firstTarget?: HTMLElement;
  @query("ods-popover") private menu?: OdsPopover;
  @query(".send-to") private button?: HTMLElement;

  private closedAt = 0;

  disconnectedCallback(): void {
    this.anchor = undefined;
    super.disconnectedCallback();
  }

  protected updated(): void {
    // The display that had the focus in the menu may be gone.
    if (!this.anchor || !hasNoFocus()) return;
    (this.firstTarget ?? this.menu)?.focus();
  }

  private get control(): SendControl {
    return this.anchor
      ? this.openedFrom
      : sendControl(this.dashboard.display, this.targets);
  }

  private get targets(): SendTarget[] {
    return sendTargets(this.dashboard.display, this.devices, this.language);
  }

  /** Those that are ticked and still there. */
  private get ticked(): SendTarget[] {
    const { targets } = this;
    const ids = this.chosen ?? targetsAtFirst(this.dashboard.display, targets);
    return targets.filter(({ id }) => ids.includes(id));
  }

  private async open(): Promise<void> {
    if (this.sending || Date.now() - this.closedAt < REOPEN_GUARD_MS) return;
    this.openedFrom = this.control;
    this.anchor = this.getBoundingClientRect();
    // A display may have come or gone since the dashboard was opened.
    emit(this, "send-menu-open");
    await this.updateComplete;
    this.firstTarget?.focus();
  }

  private close(): void {
    this.closedAt = Date.now();
    this.anchor = undefined;
    void this.keepFocus();
  }

  /** The button that opened the menu can be gone with the other displays. */
  private async keepFocus(): Promise<void> {
    await this.updateComplete;
    if (!hasNoFocus()) return;
    if (this.button) this.button.focus();
    else emit(this, "send-menu-gone");
  }

  private tick(id: string, isTicked: boolean): void {
    const others = this.ticked
      .map((target) => target.id)
      .filter((one) => one !== id);
    emit(this, "send-choice-change", {
      deviceIds: isTicked ? [...others, id] : others,
    });
  }

  private sendToOwn(): void {
    if (!this.sending) emit(this, "send-to-device");
  }

  private sendToTicked(): void {
    const { ticked } = this;
    if (this.sending || ticked.length === 0) return;
    this.close();
    const isOwnAlone =
      ticked.length === 1 && ticked[0].id === this.dashboard.display.deviceId;
    if (isOwnAlone) this.sendToOwn();
    else emit(this, "send-to-displays", { targets: ticked });
  }

  private renderTarget({ id, name }: SendTarget): TemplateResult {
    const isTicked = this.ticked.some((target) => target.id === id);
    return html`
      <label class="target">
        <input
          type="checkbox"
          .checked=${isTicked}
          @change=${() => this.tick(id, !isTicked)}
        />
        <span>${name}</span>
      </label>
    `;
  }

  private renderColors(): TemplateResult | typeof nothing {
    const colors = colorsToName(this.dashboard.display, this.targets);
    if (colors.length === 0) return nothing;
    return html`
      <p>${strings.sendMenu.otherColors}</p>
      <ul>
        ${colors.map(
          (text) => html`
            <li>${text}</li>
          `
        )}
      </ul>
    `;
  }

  /** What to know before sending. */
  private renderNotes(): TemplateResult {
    const text = strings.sendMenu;
    const hasOtherSizes = this.devices.length > this.targets.length;
    return html`
      ${
        this.targets.length > 0
          ? html`
              <p>${text.sameWayRound}</p>
            `
          : nothing
      }
      ${this.renderColors()}
      ${
        hasOtherSizes
          ? html`
              <p>${text.otherSizes}</p>
            `
          : nothing
      }
      ${
        this.unavailable.length > 0
          ? html`
              <p>${text.unavailable(this.unavailable.join(", "))}</p>
            `
          : nothing
      }
    `;
  }

  private renderMenu(): TemplateResult | typeof nothing {
    if (!this.anchor) return nothing;
    const count = this.ticked.length;
    return html`
      <ods-popover
        .heading=${strings.sendMenu.heading}
        .anchor=${this.anchor}
        .width=${POPOVER_WIDTH}
        @popover-close=${this.close}
      >
        ${this.targets.map((target) => this.renderTarget(target))}
        ${this.renderNotes()}
        <div class="send">
          <ha-button
            appearance="filled"
            .disabled=${count === 0 || this.sending}
            @click=${this.sendToTicked}
          >
            ${strings.sendMenu.send(count)}
          </ha-button>
        </div>
      </ods-popover>
    `;
  }

  private renderButton(
    label: string,
    press: () => void,
    opensMenu = false
  ): TemplateResult {
    // With `disabled` it would lose the focus. A press while something is sent does nothing.
    return html`
      <ha-button
        class="send-to"
        appearance="plain"
        aria-haspopup=${opensMenu ? "dialog" : nothing}
        aria-disabled=${this.sending ? "true" : "false"}
        @click=${press}
      >
        <ha-icon slot="start" icon="mdi:send"></ha-icon>
        ${this.sending ? strings.header.sendingToDevice : label}
      </ha-button>
    `;
  }

  private renderArrow(): TemplateResult {
    const label = strings.sendMenu.others;
    return html`
      <button
        type="button"
        class="icon-button others"
        title=${label}
        aria-label=${label}
        aria-haspopup="dialog"
        aria-disabled=${this.sending ? "true" : "false"}
        @click=${this.open}
      >
        <ha-icon icon="mdi:chevron-down"></ha-icon>
      </button>
    `;
  }

  private renderControl(): TemplateResult | typeof nothing {
    const { sendToDevice } = strings.header;
    switch (this.control) {
      case "none":
        return nothing;
      case "own":
        return this.renderButton(sendToDevice, this.sendToOwn);
      case "own_and_others":
        return html`
          ${this.renderButton(sendToDevice, this.sendToOwn)}
          ${this.renderArrow()}
        `;
      case "others":
        return this.renderButton(strings.sendMenu.choose, this.open, true);
    }
  }

  protected render(): TemplateResult {
    return html`
      ${this.renderControl()} ${this.renderMenu()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-send-button": OdsSendButton;
  }
}
