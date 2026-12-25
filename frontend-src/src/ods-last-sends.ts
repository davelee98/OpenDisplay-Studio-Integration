import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { newestFirst, sendRow } from "./last-sends";
import { LiveWatch } from "./live-watch";
import { clockOf, type Clock } from "./moment-text";
import { strings } from "./strings";
import * as api from "./studio-api";
import { baseStyles, settingsStyles } from "./studio-styles";
import type {
  HomeAssistant,
  LastSend,
  ScheduledDisplay,
  SendsNews,
} from "./types";

/** How many are there before the user asks for all. */
const FIRST = 5;

/** The last sends to one display: when, which dashboard, and why or why not. */
@customElement("ods-last-sends")
export class OdsLastSends extends LitElement {
  static styles = [
    baseStyles,
    settingsStyles,
    css`
      :host {
        display: grid;
        justify-items: start;
        gap: 8px;
        min-width: 0;
        font-size: 12px;
        line-height: 1.45;
      }
      h3,
      p {
        margin: 0;
      }
      h3,
      time,
      .note {
        color: var(--studio-muted);
        font-size: 11px;
      }
      h3 {
        font-weight: 400;
      }
      ul {
        display: grid;
        justify-self: stretch;
        gap: 8px;
        min-width: 0;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      li + li {
        padding-top: 8px;
        border-top: 1px solid var(--studio-border);
      }
      .what {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 10px;
      }
      .dashboard {
        min-width: 0;
        font-weight: 600;
      }
      time {
        flex: none;
      }
      .text-button {
        padding: 6px 0;
        cursor: pointer;
      }
    `,
  ];

  @property({ attribute: false }) public hass!: HomeAssistant;
  /** An element is for one display and never gets another one. */
  @property({ attribute: false }) public display!: ScheduledDisplay;

  @state() private isShowingAll = false;

  private readonly watch = new LiveWatch<SendsNews>(this, (connection, tell) =>
    api.subscribeSends(connection, this.display.deviceId, tell)
  );

  private onToggle(): void {
    this.isShowingAll = !this.isShowingAll;
  }

  private onLeave(): void {
    this.requestUpdate();
  }

  private renderSend(send: LastSend, clock: Clock): TemplateResult {
    const row = sendRow(send, this.hass.states, clock);
    return html`
      <li>
        <p class="what">
          <span class="dashboard">${row.dashboard}</span>
          <time datetime=${send.endedAt ?? send.at}>${row.time}</time>
        </p>
        <p>${row.sentence}</p>
        ${
          row.note
            ? html`
                <p class="note">${row.note}</p>
              `
            : nothing
        }
      </li>
    `;
  }

  private renderButton(count: number): TemplateResult | typeof nothing {
    // The list can get shorter, and the focus must not be lost with the button.
    const isInUse = this.isShowingAll || this.shadowRoot?.activeElement;
    if (count <= FIRST && !isInUse) return nothing;
    const { showAll, showFewer } = strings.displays.sends;
    const label = this.isShowingAll ? showFewer : showAll(count);
    return html`
      <button
        class="text-button"
        aria-expanded=${this.isShowingAll ? "true" : "false"}
        aria-label=${`${label}: ${this.display.name}`}
        @click=${this.onToggle}
        @blur=${this.onLeave}
      >
        ${label}
      </button>
    `;
  }

  private renderSends(sends: LastSend[]): TemplateResult {
    if (sends.length === 0) {
      return html`
        <p>${strings.displays.sends.none}</p>
      `;
    }
    const clock = clockOf(this.hass);
    const ordered = newestFirst(sends);
    const shown = this.isShowingAll ? ordered : ordered.slice(0, FIRST);
    return html`
      <ul>
        ${repeat(
          shown,
          ({ id }) => id,
          (send) => this.renderSend(send, clock)
        )}
      </ul>
      ${this.renderButton(sends.length)}
    `;
  }

  private stateText(): string {
    const { news, isRefused } = this.watch;
    const { loadFailed, loading } = strings.displays.sends;
    if (isRefused) return loadFailed;
    return news ? "" : loading;
  }

  protected render(): TemplateResult {
    const { news } = this.watch;
    return html`
      <header>
        <h3>${strings.displays.sends.title}</h3>
        <p class="note" role="status">${this.stateText()}</p>
      </header>
      ${news ? this.renderSends(news.sends) : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-last-sends": OdsLastSends;
  }
}
