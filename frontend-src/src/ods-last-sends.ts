import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import type { GuideNews } from "./guide-session";
import { goneNote, newestFirst, sendRow, type SendRow } from "./last-sends";
import { clockOf, type Clock } from "./moment-text";
import { strings } from "./strings";
import { baseStyles, settingsStyles } from "./studio-styles";
import type {
  HomeAssistant,
  LastSend,
  ScheduledDisplay,
  SendsNews,
} from "./types";
import "./ods-sent-picture";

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
      li:focus-visible,
      h3:focus-visible {
        outline: 2px solid var(--studio-accent);
        outline-offset: 2px;
      }
      .text-button {
        padding: 6px 0;
        cursor: pointer;
      }
    `,
  ];

  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public display!: ScheduledDisplay;
  /** What is known, if anything yet. */
  @property({ attribute: false }) public news?: SendsNews;
  /** Home Assistant refused to tell. What is known may be old. */
  @property({ type: Boolean }) public isRefused = false;
  /** Says in the page why a picture was not sent after its dialog was closed. */
  @property({ attribute: false }) public tell?: (news: GuideNews) => void;

  @state() private isShowingAll = false;
  /** The send whose picture is shown, as it was told last. */
  @state() private opened?: LastSend;
  /** The row that the focus is in, or comes back to. It stays although newer ones push it out. */
  @state() private heldId = "";

  @query("li.held") private heldRow?: HTMLElement;
  @query("h3") private heading?: HTMLElement;

  protected willUpdate(): void {
    const { opened, news } = this;
    if (!opened) return;
    this.opened = news?.sends.find(({ id }) => id === opened.id) ?? opened;
  }

  private open(send: LastSend): void {
    this.heldId = send.id;
    this.opened = send;
  }

  /** The focus goes back to the button by itself, unless that is gone meanwhile. */
  private async closePicture(): Promise<void> {
    this.opened = undefined;
    await this.updateComplete;
    if (this.shadowRoot?.activeElement) return;
    (this.heldRow ?? this.heading)?.focus();
  }

  private onRowBlur(): void {
    // The dialog has the focus then, and gives it back.
    if (!this.opened) this.heldId = "";
  }

  private onToggle(): void {
    this.isShowingAll = !this.isShowingAll;
  }

  private onLeave(): void {
    this.requestUpdate();
  }

  private renderPictureButton(
    send: LastSend,
    { dashboard, time }: SendRow
  ): TemplateResult | typeof nothing {
    if (send.picture !== "kept") return nothing;
    const { show } = strings.displays.sentPicture;
    return html`
      <button
        type="button"
        class="text-button"
        aria-haspopup="dialog"
        aria-label=${`${show}: ${dashboard}, ${time}`}
        @click=${() => this.open(send)}
      >
        ${show}
      </button>
    `;
  }

  private renderPicture(): TemplateResult | typeof nothing {
    if (!this.opened) return nothing;
    return html`
      <ods-sent-picture
        .hass=${this.hass}
        .display=${this.display}
        .send=${this.opened}
        .tell=${this.tell}
        @sent-picture-close=${this.closePicture}
      ></ods-sent-picture>
    `;
  }

  private renderSend(send: LastSend, clock: Clock): TemplateResult {
    const row = sendRow(send, this.hass.states, clock);
    return html`
      <li
        class=${send.id === this.heldId ? "held" : ""}
        tabindex="-1"
        @focusout=${this.onRowBlur}
      >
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
        ${this.renderPictureButton(send, row)}
      </li>
    `;
  }

  private renderButton(count: number): TemplateResult | typeof nothing {
    // The list can get shorter, and the focus must not be lost with the button.
    const focused = this.shadowRoot?.activeElement;
    const isInUse = this.isShowingAll || focused?.classList.contains("toggle");
    if (count <= FIRST && !isInUse) return nothing;
    const { showAll, showFewer } = strings.displays.sends;
    const label = this.isShowingAll ? showFewer : showAll(count);
    return html`
      <button
        class="text-button toggle"
        aria-expanded=${this.isShowingAll ? "true" : "false"}
        aria-label=${`${label}: ${this.display.name}`}
        @click=${this.onToggle}
        @blur=${this.onLeave}
      >
        ${label}
      </button>
    `;
  }

  /** Such a row has no button, and the reason is the same for all of them. */
  private renderGone(shown: LastSend[]): TemplateResult | typeof nothing {
    const text = goneNote(shown);
    if (!text) return nothing;
    return html`
      <p class="note">${text}</p>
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
    const shown = ordered.filter(
      ({ id }, index) =>
        this.isShowingAll || index < FIRST || id === this.heldId
    );
    return html`
      <ul>
        ${repeat(
          shown,
          ({ id }) => id,
          (send) => this.renderSend(send, clock)
        )}
      </ul>
      ${this.renderGone(shown)} ${this.renderButton(sends.length)}
    `;
  }

  private stateText(): string {
    const { news, isRefused } = this;
    const { loadFailed, loading } = strings.displays.sends;
    if (isRefused) return loadFailed;
    return news ? "" : loading;
  }

  protected render(): TemplateResult {
    const { news } = this;
    return html`
      <header>
        <h3 tabindex="-1">${strings.displays.sends.title}</h3>
        <p class="note" role="status">${this.stateText()}</p>
      </header>
      ${news ? this.renderSends(news.sends) : nothing} ${this.renderPicture()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-last-sends": OdsLastSends;
  }
}
