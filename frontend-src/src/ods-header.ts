import { css, html, LitElement, type TemplateResult } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { nameFrom } from "./dom";
import { emit, type EditorTab } from "./events";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { Dashboard, DisplayDevice } from "./types";
import "./ods-export-button";
import "./ods-send-button";

/** The editor's top bar: breadcrumb, the tabs of the editor, status and save. */
@customElement("ods-header")
export class OdsHeader extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      /* The bar follows the room of the page, beside the sidebar of Home Assistant or not. */
      :host {
        display: block;
        flex: none;
        position: relative;
        z-index: 5;
        container-type: inline-size;
      }
      .topbar {
        height: calc(
          var(--header-height, 56px) + var(--safe-area-inset-top, 0px)
        );
        min-height: 0;
        display: grid;
        /* The buttons keep their width; the name of the dashboard gives way. */
        grid-template-columns: minmax(0, 1fr) auto minmax(max-content, 1fr);
        align-items: center;
        gap: 14px;
        padding: var(--safe-area-inset-top, 0px) 14px 0;
        border-bottom: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .editor-title {
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .editor-breadcrumb {
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 8px;
        overflow: hidden;
        white-space: nowrap;
      }
      .studio-name {
        flex: none;
        font-size: 14px;
        letter-spacing: -0.01em;
      }
      .breadcrumb-divider {
        flex: none;
        color: var(--studio-border);
      }
      .breadcrumb-link {
        flex: none;
        min-height: 30px;
        padding: 0 3px;
        border: 0;
        color: var(--studio-accent);
        background: transparent;
        font-size: 12px;
        font-weight: 600;
      }
      .breadcrumb-link:hover {
        text-decoration: underline;
      }
      .dashboard-name {
        min-width: 80px;
        width: min(210px, 18vw);
        height: 32px;
        border: 1px solid transparent;
        border-radius: 7px;
        padding: 0 7px;
        background: transparent;
        font-size: 12px;
        font-weight: 600;
        text-overflow: ellipsis;
      }
      .dashboard-name:hover,
      .dashboard-name:focus {
        border-color: var(--studio-border);
        background: var(--secondary-background-color, #f3f5f6);
        outline: 0;
      }
      .display-button {
        min-width: 0;
        height: 32px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 8px;
        border: 1px solid transparent;
        border-radius: 7px;
        color: var(--studio-muted);
        background: transparent;
        font-size: 11px;
      }
      .display-button:hover,
      .display-button:focus-visible {
        border-color: var(--studio-border);
        color: var(--studio-text);
        background: var(--secondary-background-color, #f3f5f6);
        outline: 0;
      }
      .display-button ha-icon {
        flex: none;
        width: 15px;
        height: 15px;
        --mdc-icon-size: 15px;
      }
      .display-button span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .view-switch {
        display: inline-flex;
        align-items: center;
        padding: 3px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .view-switch button {
        min-height: 30px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 12px;
        border: 0;
        border-radius: 6px;
        color: var(--studio-muted);
        background: transparent;
        font-size: 11px;
        font-weight: 700;
      }
      .view-switch button.active {
        color: var(--studio-text);
        background: var(--studio-surface);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
      }
      .view-switch ha-icon {
        width: 15px;
        height: 15px;
        --mdc-icon-size: 15px;
      }
      .editor-actions {
        min-width: 0;
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
      }
      .editor-actions .icon-button {
        flex: none;
      }
      @container (max-width: 1420px) {
        .studio-name,
        .studio-name + .breadcrumb-divider {
          display: none;
        }
      }
      @container (max-width: 1260px) {
        .display-button {
          flex: none;
          width: 32px;
          justify-content: center;
          padding: 0;
        }
        .display-button span,
        .editor-actions .status {
          display: none;
        }
      }
      @container (max-width: 1080px) {
        .topbar {
          height: auto;
          min-height: calc(
            var(--header-height, 56px) + var(--safe-area-inset-top, 0px)
          );
          grid-template-columns: minmax(0, 1fr) auto;
          grid-template-areas: "breadcrumb actions" "switch switch";
          gap: 5px 10px;
          padding: calc(var(--safe-area-inset-top, 0px) + 6px) 9px 6px;
        }
        .editor-title {
          display: contents;
        }
        .editor-breadcrumb {
          grid-area: breadcrumb;
        }
        .dashboard-name {
          width: min(180px, 36vw);
        }
        /* Beside the tabs, because the first row can be full. */
        .display-button {
          grid-area: switch;
          justify-self: start;
          z-index: 1;
        }
        .view-switch {
          grid-area: switch;
          justify-self: center;
        }
        .editor-actions {
          grid-area: actions;
        }
      }
      @container (max-width: 840px) {
        .topbar {
          grid-template-columns: minmax(0, 1fr);
          grid-template-areas: "breadcrumb" "actions" "switch";
        }
        .dashboard-name {
          flex: 1;
        }
        .editor-actions {
          flex-wrap: wrap;
        }
      }
      /* A phone held sideways has the width, but not the height for a third row. */
      @media (max-height: 500px) {
        @container (min-width: 520px) and (max-width: 840px) {
          .topbar {
            grid-template-columns: minmax(0, 1fr) auto;
            grid-template-areas: "breadcrumb switch" "actions actions";
          }
          .display-button {
            grid-area: actions;
          }
        }
      }
      @container (max-width: 600px) {
        ods-export-button {
          display: none;
        }
      }
    `,
  ];

  @property({ attribute: false }) public dashboard!: Dashboard;
  /** The name of the device the dashboard is linked to, when it is known. */
  @property() public deviceName = "";
  @property() public view: EditorTab = "design";
  @property({ type: Boolean }) public dirty = false;
  @property({ type: Boolean }) public saving = false;
  @property({ type: Boolean }) public sending = false;
  /** For the menu of the Send button; see `ods-send-button`. */
  @property({ attribute: false }) public devices: DisplayDevice[] = [];
  @property({ attribute: false }) public unavailable: string[] = [];
  @property({ attribute: false }) public sendChoice?: string[];
  @property() public language = "en";

  @query(".display-button") private displayButton?: HTMLElement;

  /** Puts the focus on the button of the settings, after their dialog was closed. */
  public focusSettings(): void {
    this.displayButton?.focus({ preventScroll: true });
  }

  private onNameInput(event: Event): void {
    const name = nameFrom(event);
    if (name !== undefined) emit(this, "dashboard-name-change", { name });
  }

  private get statusToggleLabel(): string {
    return this.dashboard.status === "ready"
      ? strings.header.setDraft
      : strings.header.setReady;
  }

  /** Shows the display of the dashboard, and opens the settings that change it. */
  private renderDisplayButton(): TemplateResult {
    const { width, height } = this.dashboard.display;
    const display = [strings.common.size(width, height), this.deviceName]
      .filter(Boolean)
      .join(" · ");
    const label = strings.header.settings(display);
    return html`
      <button
        class="display-button"
        type="button"
        title=${label}
        aria-label=${label}
        @click=${() => emit(this, "dashboard-settings-open")}
      >
        <ha-icon icon="mdi:monitor"></ha-icon>
        <span>${display}</span>
      </button>
    `;
  }

  /** Only icons, so that the bar has room for what is used more. */
  private renderFileButtons(): TemplateResult {
    return html`
      <ods-export-button></ods-export-button>
      <button
        class="icon-button"
        title=${strings.header.importTitle}
        aria-label=${strings.header.importDashboard}
        @click=${() => emit(this, "dashboard-import")}
      >
        <ha-icon icon="mdi:upload"></ha-icon>
      </button>
    `;
  }

  private renderSendButton(): TemplateResult {
    return html`
      <ods-send-button
        .dashboard=${this.dashboard}
        .devices=${this.devices}
        .unavailable=${this.unavailable}
        .chosen=${this.sendChoice}
        .language=${this.language}
        .sending=${this.sending}
      ></ods-send-button>
    `;
  }

  private renderTab(tab: EditorTab, icon: string): TemplateResult {
    const isActive = this.view === tab;
    return html`
      <button
        class=${isActive ? "active" : ""}
        aria-pressed=${isActive}
        @click=${() => emit(this, "view-change", { view: tab })}
      >
        <ha-icon icon=${icon}></ha-icon>
        ${strings.header[tab]}
      </button>
    `;
  }

  protected render(): TemplateResult {
    const dashboard = this.dashboard;
    return html`
      <header class="topbar">
        <div class="editor-title">
          <div class="editor-breadcrumb">
            <ha-menu-button></ha-menu-button>
            <strong class="studio-name">${strings.header.studio}</strong>
            <span class="breadcrumb-divider">/</span>
            <button
              class="breadcrumb-link"
              @click=${() => emit(this, "show-dashboards")}
            >
              ${strings.header.dashboards}
            </button>
            <span class="breadcrumb-divider">/</span>
            <input
              class="dashboard-name"
              aria-label=${strings.header.name}
              .value=${dashboard.name}
              @input=${this.onNameInput}
              @compositionend=${this.onNameInput}
            />
          </div>
          ${this.renderDisplayButton()}
        </div>
        <nav class="view-switch" aria-label=${strings.header.view}>
          ${this.renderTab("design", "mdi:tools")}
          ${this.renderTab("yaml", "mdi:file-document-edit-outline")}
          ${this.renderTab("code", "mdi:code-tags")}
        </nav>
        <div class="editor-actions">
          ${this.renderFileButtons()} ${this.renderSendButton()}
          <span class="status ${dashboard.status}">
            ${strings.dashboardStatus[dashboard.status]}
          </span>
          <ha-button
            appearance="plain"
            @click=${() => emit(this, "toggle-ready")}
          >
            ${this.statusToggleLabel}
          </ha-button>
          <button
            class="icon-button"
            title=${strings.header.help}
            aria-label=${strings.header.help}
            @click=${() => emit(this, "help-open")}
          >
            <ha-icon icon="mdi:keyboard-outline"></ha-icon>
          </button>
          <ha-button
            appearance="filled"
            .disabled=${!this.dirty || this.saving}
            @click=${() => emit(this, "dashboard-save")}
          >
            ${this.saving ? strings.common.saving : strings.common.save}
          </ha-button>
        </div>
      </header>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-header": OdsHeader;
  }
}
