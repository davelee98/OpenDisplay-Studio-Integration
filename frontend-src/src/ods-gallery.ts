import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import {
  customElement,
  property,
  query,
  queryAll,
  state,
} from "lit/decorators.js";
import { listDashboards, type DashboardSort } from "./dashboards";
import { focusOnce, inputValue } from "./dom";
import {
  emit,
  type DashboardDialog,
  type DashboardReference,
  type GalleryFailure,
  type OdsEvent,
} from "./events";
import { strings } from "./strings";
import { baseStyles, chromeStyles, tileStyles } from "./studio-styles";
import type { BrokenDashboard, Dashboard, HomeAssistant } from "./types";
import type { OdsBrokenCard } from "./ods-broken-card";
import type { OdsDashboardCard } from "./ods-dashboard-card";
import "./ods-broken-card";
import "./ods-broken-dialog";
import "./ods-dashboard-card";

/** The dashboard library: search, sort, the cards, and the delete dialog. */
@customElement("ods-gallery")
export class OdsGallery extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    tileStyles,
    css`
      :host {
        display: contents;
      }
      .dashboard-library {
        height: 100%;
        overflow: auto;
        padding: clamp(22px, 4vw, 48px);
        background: var(--primary-background-color, #f5f7f8);
        outline-offset: -2px;
      }
      .dashboard-library-header,
      .dashboard-library-tools,
      .dashboard-grid,
      .dashboard-library > ha-alert {
        width: min(1180px, 100%);
        margin-inline: auto;
      }
      .dashboard-library-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        margin-bottom: 24px;
      }
      .dashboard-library-header h1 {
        margin: 0;
        font-size: 25px;
        letter-spacing: -0.025em;
      }
      .dashboard-library-header p {
        margin: 5px 0 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
      .dashboard-library-title {
        --menu-button-gap: 0px;
        display: flex;
        align-items: center;
      }
      .dashboard-library-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      /* A block, not an inline box: an inline one sits on the bottom edge of its icon and
         carries the text above the middle of the button. */
      .dashboard-new-button-label {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        line-height: 1;
      }
      .dashboard-new-button-label ha-icon {
        width: 17px;
        height: 17px;
        line-height: 1;
        --mdc-icon-size: 17px;
      }
      .dashboard-library-tools {
        display: grid;
        grid-template-columns: minmax(220px, 1fr) auto;
        gap: 10px;
        margin-bottom: 18px;
      }
      .dashboard-search,
      .dashboard-sort {
        min-height: 40px;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 12px;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
      }
      .dashboard-search ha-icon {
        width: 17px;
        color: var(--studio-muted);
      }
      .dashboard-search input {
        width: 100%;
        border: 0;
        outline: 0;
        background: transparent;
      }
      .dashboard-sort span {
        color: var(--studio-muted);
        font-size: 11px;
      }
      .dashboard-sort select {
        min-width: 130px;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 12px;
      }
      .dashboard-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 16px;
        align-items: stretch;
      }
      .dashboard-add-card {
        display: grid;
        place-items: center;
        align-content: center;
        gap: 10px;
        border-style: dashed;
        color: var(--studio-muted);
        box-shadow: none;
      }
      .dashboard-add-card ha-icon {
        width: 38px;
        height: 38px;
        display: grid;
        place-items: center;
        padding: 9px;
        border-radius: 10px;
        color: var(--studio-accent);
        background: var(--studio-accent-soft);
        line-height: 1;
        --mdc-icon-size: 20px;
      }
      .dashboard-add-card strong {
        color: var(--studio-text);
        font-size: 13px;
      }
      .dashboard-no-results {
        min-height: 236px;
        display: grid;
        place-items: center;
        align-content: center;
        gap: 8px;
        color: var(--studio-muted);
        text-align: center;
      }
      .dashboard-no-results ha-icon {
        width: 30px;
        height: 30px;
      }
      .dashboard-no-results strong {
        color: var(--studio-text);
      }
      .dashboard-no-results span {
        font-size: 12px;
      }
      .dashboard-first {
        gap: 12px;
        padding: 24px 16px;
      }
      .dashboard-first strong {
        font-size: 18px;
      }
      .dashboard-first span {
        font-size: 13px;
      }
      .dashboard-first ha-button {
        --ha-button-height: 48px;
        margin-top: 6px;
      }
      .dashboard-delete-content {
        padding: 8px 22px 22px;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .dashboard-delete-content p {
        margin: 0;
      }
      .dashboard-delete-content p + p {
        margin-top: 8px;
      }
      .dashboard-delete-content strong {
        color: var(--studio-text);
      }
      @media (max-width: 600px) {
        .dashboard-library {
          padding: 18px 12px;
        }
        .dashboard-library-header,
        .dashboard-library-actions {
          flex-wrap: wrap;
        }
        .dashboard-library-tools {
          grid-template-columns: 1fr;
        }
        .dashboard-sort {
          justify-content: space-between;
        }
        .dashboard-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ];

  @property({ attribute: false }) public dashboards: Dashboard[] = [];
  @property({ attribute: false }) public brokenDashboards: BrokenDashboard[] =
    [];
  /** The address of the picture of each dashboard that has one, by id. */
  @property({ attribute: false }) public pictures: ReadonlyMap<string, string> =
    new Map();
  @property({ attribute: false }) public hass?: HomeAssistant;
  /** What went wrong outside the gallery, such as loading or drawing a dashboard. */
  @property() public error = "";
  @property({ attribute: false }) public failure?: GalleryFailure;
  @property({ type: Boolean }) public saving = false;
  /** The open dialog, if any; the owner keeps it so it can close it once a save succeeds. */
  @property() public dialog?: DashboardDialog;
  @property({ attribute: false }) public draft?: Dashboard;
  /** The dashboard, broken or not, the delete dialog asks about. */
  @property({ attribute: false }) public deleting?: DashboardReference;

  @state() private searchText = "";
  @state() private sort: DashboardSort = "updated";
  @state() private menuDashboardId = "";
  /** The broken dashboard whose explanation is open. */
  @state() private brokenDashboardId = "";

  @query(".dashboard-library") private page?: HTMLElement;
  @queryAll("ods-dashboard-card")
  private cards!: NodeListOf<OdsDashboardCard>;

  /** The boxes on the screen. A card can show another dashboard after a search. */
  private readonly boxesOnScreen = new Set<Element>();
  private readonly screen = new IntersectionObserver((entries) =>
    this.onScreenChange(entries)
  );
  private seen: string[] = [];

  private get language(): string {
    return this.hass?.language || "en";
  }

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("pointerdown", this.onOutsidePointerDown);
    // Home Assistant takes the panel off the page for a while and puts it back.
    if (this.hasUpdated) void this.watchCards();
  }
  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("pointerdown", this.onOutsidePointerDown);
    this.screen.disconnect();
    this.boxesOnScreen.clear();
  }

  protected updated(): void {
    void this.watchCards();
  }

  /** Observes the cards that are new, and tells when the same ones stand for others. */
  private async watchCards(): Promise<void> {
    const cards = [...this.cards];
    await Promise.all(cards.map((card) => card.updateComplete));
    if (!this.isConnected) return;
    for (const { box } of cards) {
      if (box) this.screen.observe(box);
    }
    this.reportSeen();
  }

  private onScreenChange(entries: IntersectionObserverEntry[]): void {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) this.boxesOnScreen.add(target);
      else this.boxesOnScreen.delete(target);
      if (!target.isConnected) this.screen.unobserve(target);
    }
    this.reportSeen();
  }

  private reportSeen(): void {
    const seen = [...this.cards]
      .filter(({ box }) => box && this.boxesOnScreen.has(box))
      .map(({ dashboard }) => dashboard.id);
    if (seen.join() === this.seen.join()) return;
    this.seen = seen;
    emit(this, "dashboards-seen", { dashboardIds: seen });
  }

  private onOutsidePointerDown = (event: PointerEvent): void => {
    if (!this.menuDashboardId) return;
    const insideMenu = event
      .composedPath()
      .some(
        (node) =>
          node instanceof HTMLElement &&
          (node.classList.contains("dashboard-menu") ||
            node.classList.contains("dashboard-menu-trigger"))
      );
    if (!insideMenu) this.menuDashboardId = "";
  };
  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    if (this.brokenDashboardId) {
      this.closeBroken();
      event.stopPropagation();
    } else if (this.dialog) {
      emit(this, "dashboard-dialog-close");
      event.stopPropagation();
    }
  };

  /** Puts the focus at the start of the page. */
  public focus(): void {
    if (this.page) focusOnce(this.page);
  }

  /** Shows every dashboard again, also one that a search would hide. */
  public clearSearch(): void {
    this.searchText = "";
  }

  /** Puts the focus on the card of a dashboard, if there still is one. */
  public async focusCard(dashboardId: string): Promise<void> {
    await this.updateComplete;
    const cards = this.renderRoot.querySelectorAll<
      OdsDashboardCard | OdsBrokenCard
    >("ods-dashboard-card, ods-broken-card");
    const card = [...cards].find(
      ({ dashboard }) => dashboard.id === dashboardId
    );
    await card?.updateComplete;
    card?.focus({ preventScroll: true });
  }

  private openSettings(): void {
    emit(this, "settings-open");
  }

  private importFile(): void {
    emit(this, "dashboard-new-from-file");
  }

  private onSearchInput(event: Event): void {
    this.searchText = inputValue(event);
  }

  private onSortChange(event: Event): void {
    this.sort = inputValue(event) === "name" ? "name" : "updated";
  }

  private onMenuToggle(event: OdsEvent<"dashboard-menu-toggle">): void {
    event.stopPropagation();
    const { dashboardId } = event.detail;
    this.menuDashboardId =
      this.menuDashboardId === dashboardId ? "" : dashboardId;
  }

  /** An action was chosen in a card's menu; the menu closes, the action goes on to the app. */
  private closeMenu(): void {
    this.menuDashboardId = "";
  }

  private openBroken(event: OdsEvent<"broken-dashboard-open">): void {
    this.brokenDashboardId = event.detail.dashboardId;
  }

  private closeBroken(): void {
    this.brokenDashboardId = "";
  }

  /** The broken dashboards, each with a name to show it by. */
  private get namedBroken(): BrokenDashboard[] {
    return this.brokenDashboards.map((dashboard) => ({
      ...dashboard,
      name: dashboard.name || strings.gallery.broken.unnamed,
    }));
  }

  private countLabel(): string {
    const count = strings.gallery.count(this.dashboards.length);
    const broken = this.brokenDashboards.length;
    return broken === 0
      ? count
      : `${count} · ${strings.gallery.broken.count(broken)}`;
  }

  private renderCard(dashboard: Dashboard): TemplateResult {
    const renaming =
      this.dialog === "rename" && this.draft?.id === dashboard.id;
    return html`
      <ods-dashboard-card
        .dashboard=${dashboard}
        .language=${this.language}
        .picture=${this.pictures.get(dashboard.id) ?? ""}
        .menuOpen=${this.menuDashboardId === dashboard.id}
        .renaming=${renaming}
        .draftName=${this.draft?.name ?? dashboard.name}
        @dashboard-menu-toggle=${this.onMenuToggle}
        @dashboard-menu-action=${this.closeMenu}
      ></ods-dashboard-card>
    `;
  }

  private renderBrokenCard(dashboard: BrokenDashboard): TemplateResult {
    return html`
      <ods-broken-card
        .dashboard=${dashboard}
        .language=${this.language}
        @broken-dashboard-open=${this.openBroken}
      ></ods-broken-card>
    `;
  }

  /** What is wrong with the chosen broken dashboard; gone as soon as it recovers. */
  private renderBrokenDialog(): TemplateResult | typeof nothing {
    const dashboard = this.namedBroken.find(
      (candidate) => candidate.id === this.brokenDashboardId
    );
    if (!dashboard) return nothing;
    return html`
      <ods-broken-dialog
        .dashboard=${dashboard}
        .saving=${this.saving}
        .error=${this.failureInDialog}
        @broken-dashboard-close=${this.closeBroken}
        @broken-dashboard-versions=${this.closeBroken}
        @broken-dashboard-delete=${this.closeBroken}
      ></ods-broken-dialog>
    `;
  }

  private renderDeleteDialog(): TemplateResult | typeof nothing {
    if (this.dialog !== "delete" || !this.deleting) return nothing;
    return html`
      <ha-dialog
        .open=${true}
        width="small"
        header-title=${strings.gallery.deleteTitle}
        @closed=${() => emit(this, "dashboard-dialog-close")}
      >
        <div class="dashboard-delete-content">
          ${this.renderError(this.failureInDialog)}
          <p>
            <strong>${this.deleting.name}</strong>
            ${strings.gallery.deleteBody}
          </p>
          <p>${strings.gallery.deleteWarning}</p>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            appearance="plain"
            @click=${() => emit(this, "dashboard-dialog-close")}
          >
            ${strings.common.cancel}
          </ha-button>
          <ha-button
            slot="primaryAction"
            variant="danger"
            appearance="filled"
            .disabled=${this.saving}
            @click=${() => emit(this, "dashboard-delete-confirm")}
          >
            ${this.saving ? strings.gallery.deleting : strings.gallery.deleteAction}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
  }

  /** The dashboard the open dialog is about; empty when no dialog covers the page. */
  private get dialogDashboardId(): string {
    if (this.dialog === "delete") return this.deleting?.id ?? "";
    return this.brokenDashboards.some(({ id }) => id === this.brokenDashboardId)
      ? this.brokenDashboardId
      : "";
  }

  private get failureInDialog(): string {
    return this.failure?.dashboardId === this.dialogDashboardId
      ? this.failure.message
      : "";
  }

  /** The failure on the page, unless the open dialog shows it. */
  private get failureOnPage(): string {
    return this.failureInDialog ? "" : (this.failure?.message ?? "");
  }

  private renderError(message: string): TemplateResult | typeof nothing {
    if (!message) return nothing;
    return html`
      <ha-alert alert-type="error">${message}</ha-alert>
    `;
  }

  /** The way to the first dashboard, or a word about a search that found none. */
  private renderNothing(): TemplateResult {
    if (this.dashboards.length + this.brokenDashboards.length > 0) {
      return html`
        <div class="dashboard-no-results">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <strong>${strings.gallery.noResults}</strong>
          <span>${strings.gallery.noResultsHint}</span>
        </div>
      `;
    }
    const text = strings.guide;
    return html`
      <div class="dashboard-no-results dashboard-first">
        <strong>${text.emptyTitle}</strong>
        <span>${text.emptyHint}</span>
        <ha-button
          appearance="filled"
          size="large"
          @click=${() => emit(this, "guide-open")}
        >
          ${text.start}
        </ha-button>
      </div>
    `;
  }

  protected render(): TemplateResult {
    const dashboards = listDashboards(
      this.dashboards,
      this.searchText,
      this.sort,
      this.language
    );
    const broken = listDashboards(
      this.namedBroken,
      this.searchText,
      this.sort,
      this.language
    );
    return html`
      <main class="dashboard-library">
        <header class="dashboard-library-header">
          <div class="dashboard-library-title">
            <ha-menu-button></ha-menu-button>
            <div>
              <h1>${strings.gallery.title}</h1>
              <p>${this.countLabel()}</p>
            </div>
          </div>
          <div class="dashboard-library-actions">
            <ha-button
              class="dashboard-settings-button"
              appearance="plain"
              aria-label=${strings.settings.open}
              @click=${this.openSettings}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:cog-outline"></ha-icon>
                <span>${strings.gallery.settings}</span>
              </span>
            </ha-button>
            <ha-button
              class="dashboard-import-button"
              appearance="plain"
              title=${strings.gallery.importTitle}
              @click=${this.importFile}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:upload"></ha-icon>
                <span>${strings.gallery.importDashboard}</span>
              </span>
            </ha-button>
            <ha-button
              class="dashboard-new-button"
              appearance="filled"
              aria-label=${strings.gallery.newDashboard}
              @click=${() => emit(this, "dashboard-new")}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:plus"></ha-icon>
                <span>${strings.gallery.newDashboard}</span>
              </span>
            </ha-button>
          </div>
        </header>
        ${this.renderError(this.error)} ${this.renderError(this.failureOnPage)}
        <section
          class="dashboard-library-tools"
          aria-label=${strings.gallery.filters}
        >
          <label class="dashboard-search">
            <ha-icon icon="mdi:magnify"></ha-icon>
            <input
              type="search"
              aria-label=${strings.gallery.search}
              placeholder=${strings.gallery.searchPlaceholder}
              .value=${this.searchText}
              @input=${this.onSearchInput}
            />
          </label>
          <label class="dashboard-sort">
            <span>${strings.gallery.sort}</span>
            <select
              aria-label=${strings.gallery.sortDashboards}
              .value=${this.sort}
              @change=${this.onSortChange}
            >
              <option value="updated">${strings.gallery.sortUpdated}</option>
              <option value="name">${strings.gallery.sortName}</option>
            </select>
          </label>
        </section>
        <section
          class="dashboard-grid"
          aria-label=${strings.gallery.savedDashboards}
        >
          <button
            class="dashboard-add-card"
            aria-label=${strings.gallery.addDashboard}
            @click=${() => emit(this, "dashboard-new")}
          >
            <ha-icon icon="mdi:plus"></ha-icon>
            <strong>${strings.gallery.newDashboard}</strong>
          </button>
          ${broken.map((dashboard) => this.renderBrokenCard(dashboard))}
          ${dashboards.map((dashboard) => this.renderCard(dashboard))}
          ${dashboards.length + broken.length === 0 ? this.renderNothing() : nothing}
        </section>
      </main>
      ${this.renderDeleteDialog()} ${this.renderBrokenDialog()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-gallery": OdsGallery;
  }
}
