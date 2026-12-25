import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { sendRow } from "./last-sends";
import { LiveWatch } from "./live-watch";
import { clockOf, type Clock } from "./moment-text";
import { strings } from "./strings";
import * as api from "./studio-api";
import { baseStyles, settingsStyles } from "./studio-styles";
import type { HomeAssistant, LastSend, SendsNews } from "./types";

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
  @property({ attribute: false }) public deviceId!: string;

  @state() private isShowingAll = false;

  private readonly watch = new LiveWatch<SendsNews>(this, (connection, tell) =>
    api.subscribeSends(connection, this.deviceId, tell)
  );

  private onToggle(): void {
    this.isShowingAll = !this.isShowingAll;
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
    if (count <= FIRST) return nothing;
    const { showAll, showFewer } = strings.displays.sends;
    return html`
      <button
        class="text-button"
        aria-expanded=${this.isShowingAll ? "true" : "false"}
        @click=${this.onToggle}
      >
        ${this.isShowingAll ? showFewer : showAll(count)}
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
    const shown = this.isShowingAll ? sends : sends.slice(0, FIRST);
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

  private renderState(): TemplateResult | typeof nothing {
    const { news, isRefused } = this.watch;
    const { loadFailed, loading } = strings.displays.sends;
    if (!isRefused && news) return nothing;
    return html`
      <p class="note">${isRefused ? loadFailed : loading}</p>
    `;
  }

  protected render(): TemplateResult {
    const { news } = this.watch;
    return html`
      <h3>${strings.displays.sends.title}</h3>
      ${this.renderState()} ${news ? this.renderSends(news.sends) : nothing}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-last-sends": OdsLastSends;
  }
}
