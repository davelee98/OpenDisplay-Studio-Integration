import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { versionTime } from "./dashboards";
import { codeFrom, messageFrom } from "./error-message";
import { emit } from "./events";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import { strings } from "./strings";
import * as api from "./studio-api";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { Dashboard, DashboardVersion, HomeAssistant } from "./types";

/** Where the picture of a version is, or why there is none. */
type Picture = { url: string } | { error: string };

const STATUS_LABELS = (): Record<string, string | undefined> =>
  strings.dashboardStatus;

/**
 * The earlier versions of a dashboard, newest first, with a button to go back to each. It
 * reads them by itself, because nothing else needs them. `version-restore` reports the
 * choice; the owner saves it and says how that went with `notice` or `error`.
 */
@customElement("ods-versions-dialog")
export class OdsVersionsDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(620px, 100%);
        overflow: hidden;
      }
      .dialog > header {
        overflow-wrap: anywhere;
      }
      .dialog > header > div {
        min-width: 0;
      }
      .introduction {
        display: grid;
        gap: 8px;
        padding: 4px 20px 12px;
        font-size: 13px;
        line-height: 1.5;
      }
      .introduction p {
        margin: 0;
        color: var(--studio-muted);
      }
      .versions {
        flex: 1 1 auto;
        min-height: 0;
        margin: 0;
        padding: 0 20px 16px;
        overflow: auto;
        list-style: none;
      }
      .version {
        display: grid;
        grid-template-columns: 150px minmax(0, 1fr);
        gap: 14px;
        padding: 12px 0;
        border-top: 1px solid var(--studio-border);
      }
      .picture {
        display: grid;
        place-items: center;
        height: 104px;
        padding: 6px;
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-muted);
        font-size: 12px;
        text-align: center;
        overflow: hidden;
      }
      .picture img {
        display: block;
        max-width: 100%;
        max-height: 92px;
      }
      .copy {
        display: grid;
        align-content: center;
        justify-items: start;
        gap: 4px;
        min-width: 0;
        font-size: 13px;
      }
      .copy span {
        max-width: 100%;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .restore {
        margin-top: 4px;
        padding: 7px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        color: var(--studio-accent);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .restore:hover,
      .restore:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .restore[aria-disabled="true"] {
        opacity: 0.55;
        cursor: default;
      }
      @media (max-width: 480px) {
        .version {
          grid-template-columns: 96px minmax(0, 1fr);
        }
        .picture {
          height: 80px;
        }
        .picture img {
          max-height: 68px;
        }
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public dashboard!: Pick<
    Dashboard,
    "id" | "name" | "updatedAt"
  >;
  @property() public language = "en";
  /** What going back did, once it worked. */
  @property() public notice = "";
  /** Why the last choice did not work. */
  @property() public error = "";
  @property({ type: Boolean }) public busy = false;

  @state() private versions?: DashboardVersion[];
  @state() private loadError = "";
  @state() private pictures: ReadonlyMap<string, Picture> = new Map();

  /** Counts the times the list was read, so that an older answer changes nothing. */
  private reading = 0;

  protected readonly modal = new ModalDialog(this, () => this.close());

  protected willUpdate(changed: PropertyValues<this>): void {
    // Every attempt to go back may have changed the list, or found it changed.
    const isAfterAttempt = changed.get("busy") === true && !this.busy;
    if (changed.has("dashboard") || isAfterAttempt) void this.read();
  }

  /** The button that was used may be gone from the list, or somewhere else in it. */
  protected updated(changed: PropertyValues<this>): void {
    if (changed.has("notice") && this.notice) this.modal.focus();
  }

  public disconnectedCallback(): void {
    super.disconnectedCallback();
    // Pictures nobody sees any more are not drawn.
    this.reading += 1;
  }

  private close(): void {
    if (!this.busy) emit(this, "versions-close");
  }

  private restore(version: DashboardVersion): void {
    if (!this.busy) emit(this, "version-restore", { version });
  }

  private async read(): Promise<void> {
    const { hass, dashboard } = this;
    if (!hass) return;
    this.reading += 1;
    const { reading } = this;
    try {
      const versions = await api.listVersions(hass, dashboard.id);
      if (reading !== this.reading) return;
      this.versions = versions;
      this.loadError = "";
    } catch (error) {
      if (reading === this.reading) this.loadError = this.reasonFor(error);
      return;
    }
    await this.draw(hass, dashboard.id, reading);
  }

  private reasonFor(error: unknown): string {
    const code = codeFrom(error);
    if (code === "not_found") return strings.app.dashboardChanged;
    if (code === "versions_unreadable") return strings.versions.unreadable;
    return messageFrom(error, strings.versions.loadFailed);
  }

  /** One after another, so that the editor and the displays do not wait for all of them. */
  private async draw(
    hass: HomeAssistant,
    dashboardId: string,
    reading: number
  ): Promise<void> {
    for (const { updatedAt, error } of this.versions ?? []) {
      const known = this.pictures.get(updatedAt);
      if (error || (known && "url" in known)) continue;
      const picture = await this.pictureOf(hass, dashboardId, updatedAt);
      this.pictures = new Map(this.pictures).set(updatedAt, picture);
      if (reading !== this.reading) return;
    }
  }

  private async pictureOf(
    hass: HomeAssistant,
    dashboardId: string,
    version: string
  ): Promise<Picture> {
    try {
      return { url: await api.previewVersion(hass, dashboardId, version) };
    } catch (error) {
      return { error: messageFrom(error, strings.versions.noPicture) };
    }
  }

  private renderPicture(version: DashboardVersion): TemplateResult {
    if (version.error) {
      return html`
        ${strings.versions.noPicture}
      `;
    }
    const picture = this.pictures.get(version.updatedAt);
    if (!picture) {
      return html`
        ${strings.versions.drawing}
      `;
    }
    if ("error" in picture) {
      return html`
        <span title=${picture.error}>${strings.versions.noPicture}</span>
      `;
    }
    const time = versionTime(version, this.language);
    return html`
      <img src=${picture.url} alt=${strings.versions.picture(time)} />
    `;
  }

  /** A version that cannot be used says why, and there is no way back to it. */
  private renderChoice(version: DashboardVersion): TemplateResult {
    if (version.error) {
      return html`
        <span>${strings.versions.broken} ${version.error}</span>
      `;
    }
    const time = versionTime(version, this.language);
    return html`
      <button
        type="button"
        class="restore"
        aria-label=${strings.versions.restoreLabel(time)}
        aria-disabled=${this.busy}
        @click=${() => this.restore(version)}
      >
        ${strings.versions.restore}
      </button>
    `;
  }

  private renderVersion(version: DashboardVersion): TemplateResult {
    const status = STATUS_LABELS()[version.status];
    const name = version.name || strings.gallery.broken.unnamed;
    return html`
      <li class="version">
        <div class="picture">${this.renderPicture(version)}</div>
        <div class="copy">
          <strong>${versionTime(version, this.language)}</strong>
          <span>${status ? `${name} · ${status}` : name}</span>
          ${this.renderChoice(version)}
        </div>
      </li>
    `;
  }

  private renderList(): TemplateResult | typeof nothing {
    if (!this.versions?.length) return nothing;
    return html`
      <ul class="versions" aria-label=${strings.versions.list}>
        ${repeat(
          this.versions,
          ({ updatedAt }) => updatedAt,
          (version) => this.renderVersion(version)
        )}
      </ul>
    `;
  }

  /** What there is to say instead of a list. */
  private renderPlaceholder(): TemplateResult | typeof nothing {
    if (this.loadError || this.versions?.length) return nothing;
    const text = this.versions
      ? strings.versions.empty
      : strings.versions.loading;
    return html`
      <p>${text}</p>
    `;
  }

  private renderMessage(): TemplateResult | typeof nothing {
    const error = this.error || this.loadError;
    if (error) {
      return html`
        <ha-alert alert-type="error" role="alert">${error}</ha-alert>
      `;
    }
    if (!this.notice) return nothing;
    return html`
      <ha-alert alert-type="success" role="status">${this.notice}</ha-alert>
    `;
  }

  protected render(): TemplateResult {
    const time = versionTime(this.dashboard, this.language);
    const name = this.dashboard.name || strings.gallery.broken.unnamed;
    return html`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="versions-title"
        aria-describedby="versions-hint"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${name}</span>
              <h2 id="versions-title">${strings.versions.title}</h2>
            </div>
          </header>
          <div class="introduction">
            <p id="versions-hint">${strings.versions.hint}</p>
            <p>${strings.versions.current(time)}</p>
            ${this.renderMessage()} ${this.renderPlaceholder()}
          </div>
          ${this.renderList()}
          <footer>
            <ha-button appearance="plain" @click=${this.close}>
              ${strings.versions.close}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-versions-dialog": OdsVersionsDialog;
  }
}
