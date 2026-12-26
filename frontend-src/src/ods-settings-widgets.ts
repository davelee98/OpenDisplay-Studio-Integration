import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { keyed } from "lit/directives/keyed.js";
import { focusedElement, focusOnce } from "./dom";
import { emit, type OdsEvent } from "./events";
import { belongsToUser, folderOf } from "./installed-packages";
import { namedSentence } from "./named-sentence";
import type { PackageResult } from "./package-results";
import {
  nameIn,
  NO_PACKAGE_WORK,
  PACKAGE_ACCEPT,
  type PackageReference,
  type PackageState,
} from "./package-work";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { WidgetDefinition, WidgetLoadError } from "./types";
import { fileSizeLabel, MAX_UPLOAD_BYTES } from "./upload-file";
import "./ods-file-drop";
import "./ods-package-dialog";

/**
 * Every widget that can be added to a dashboard, with a picture of it, what it is and how
 * large it starts, and the packages that could not be loaded. Packages are added from a file
 * and removed here. A reload picks up those that were copied to the folder by hand.
 */
@customElement("ods-settings-widgets")
export class OdsSettingsWidgets extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: block;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
        gap: 14px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .widget {
        display: grid;
        align-content: start;
        gap: 8px;
        min-width: 0;
        overflow-wrap: anywhere;
        padding: 12px 12px 14px;
        border: 1px solid var(--studio-border);
        border-radius: 13px;
        background: var(--studio-surface);
      }
      /* Every preview is shown in the same area, whatever size the picture is. */
      .picture {
        position: relative;
        aspect-ratio: 5 / 3;
        overflow: hidden;
        border-radius: 9px;
        background: var(--secondary-background-color, #eef1f2);
      }
      .picture img {
        position: absolute;
        inset: 10px;
        margin: auto;
        max-width: calc(100% - 20px);
        max-height: calc(100% - 20px);
        border-radius: 4px;
        background: #fff;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
      }
      .picture ha-icon {
        position: absolute;
        inset: 0;
        margin: auto;
        width: 44px;
        height: 44px;
        color: var(--studio-muted);
        --mdc-icon-size: 44px;
      }
      .widget .title {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 4px;
        font-size: 14px;
        font-weight: 600;
      }
      .widget .title ha-icon {
        flex: none;
        color: var(--studio-accent);
      }
      .widget .title bdi {
        flex: 1;
        min-width: 0;
      }
      .widget .title .icon-button {
        flex: none;
        margin: -6px -4px -6px 0;
      }
      .widget .title .icon-button ha-icon {
        color: inherit;
      }
      .failed {
        margin-bottom: 18px;
      }
      .failed h2 {
        margin: 0 0 10px;
        font-size: 14px;
      }
      .failed .widget {
        border-color: var(--warning-color, #ffa600);
      }
      .widget p {
        margin: 0;
        padding: 0 4px;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 0 4px;
      }
      .chip {
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--secondary-background-color, #eef1f2);
        color: var(--studio-muted);
        font-size: 11px;
      }
      .result {
        margin-bottom: 14px;
        overflow-wrap: anywhere;
      }
      .result ha-alert {
        display: block;
      }
      .result p {
        margin: 6px 0 0;
      }
      .working.shown {
        margin-bottom: 14px;
        font-size: 13px;
        overflow-wrap: anywhere;
      }
    `,
  ];

  @property({ attribute: false }) public widgets: WidgetDefinition[] = [];
  @property({ attribute: false }) public errors: WidgetLoadError[] = [];

  @property({ attribute: false }) public packages: PackageState =
    NO_PACKAGE_WORK;

  @query(".result") private result?: HTMLElement;
  @query(".working") private working?: HTMLElement;

  protected updated(changed: PropertyValues<this>): void {
    const before = changed.get("packages");
    if (!before) return;
    if (this.packages.isClosed && !before.isClosed) this.showNews(this.working);
    if (this.packages.result !== before.result) this.showNews(this.result);
  }

  /**
   * The card that the user pressed can be far below, and it can be gone with its button that
   * had the focus.
   */
  private showNews(news: HTMLElement | undefined): void {
    news?.scrollIntoView({ block: "nearest" });
    if (focusedElement() === document.body) focusOnce(news ?? this);
  }

  private reload(): void {
    emit(this, "widgets-reload");
  }

  private addPackage(event: OdsEvent<"files-pick">): void {
    emit(this, "package-add", event.detail);
  }

  private confirmQuestion(): void {
    emit(this, "package-confirm");
  }

  private closeQuestion(): void {
    emit(this, "package-close");
  }

  private closeResult(): void {
    emit(this, "package-result-close");
  }

  private renderRemove(reference: PackageReference): TemplateResult {
    const label = strings.settings.widgets.packages.removeLabel(reference.name);
    return html`
      <button
        type="button"
        class="icon-button"
        title=${label}
        aria-label=${label}
        @click=${() => emit(this, "package-remove", reference)}
      >
        <ha-icon icon="mdi:delete-outline"></ha-icon>
      </button>
    `;
  }

  /** The widget's picture, or its icon where there is no picture or it did not load. */
  private renderPicture(widget: WidgetDefinition): TemplateResult {
    if (!widget.preview) {
      return html`
        <div class="picture" title=${strings.settings.widgets.noPreview}>
          <ha-icon icon=${widget.icon}></ha-icon>
        </div>
      `;
    }
    return html`
      <div class="picture">
        <img
          src=${widget.preview}
          alt=${widget.name}
          loading="lazy"
          decoding="async"
        />
      </div>
    `;
  }

  private renderWidget(widget: WidgetDefinition): TemplateResult {
    const { width, height } = widget.layout.defaultSize;
    const { id, name, author } = widget;
    const isOwn = belongsToUser(widget);
    const origin = isOwn
      ? strings.settings.widgets.custom
      : strings.settings.widgets.builtin;
    return html`
      <li class="widget" data-widget=${widget.id}>
        ${this.renderPicture(widget)}
        <span class="title">
          <ha-icon icon=${widget.icon}></ha-icon>
          <bdi>${name}</bdi>
          ${isOwn ? this.renderRemove({ folder: folderOf(id), name }) : nothing}
        </span>
        <p><bdi>${widget.description}</bdi></p>
        ${
          author
            ? html`
                <p>
                  ${namedSentence(
                    strings.settings.widgets.packages.author,
                    author
                  )}
                </p>
              `
            : nothing
        }
        <div class="meta">
          <span class="chip">${widget.category}</span>
          <span class="chip">${origin}</span>
          <span class="chip">
            ${strings.settings.widgets.version(widget.version)}
          </span>
          <span class="chip" title=${strings.settings.widgets.defaultSize}>
            ${strings.common.size(width, height)}
          </span>
        </div>
      </li>
    `;
  }

  /** A package that did not load has no widget, only the folder it is in. */
  private renderFailed(error: WidgetLoadError): TemplateResult {
    const { folder, message } = error;
    return html`
      <li class="widget" data-folder=${folder}>
        <span class="title">
          <ha-icon icon="mdi:package-variant-remove"></ha-icon>
          <bdi>${folder}</bdi>
          ${
            belongsToUser(error)
              ? this.renderRemove({ folder, name: folder })
              : nothing
          }
        </span>
        <p><bdi>${message}</bdi></p>
      </li>
    `;
  }

  private renderAllFailed(): TemplateResult | typeof nothing {
    if (this.errors.length === 0) return nothing;
    return html`
      <section class="failed">
        <h2 id="failed-title">${strings.settings.widgets.errors}</h2>
        <ul class="grid" aria-labelledby="failed-title">
          ${this.errors.map((error) => this.renderFailed(error))}
        </ul>
      </section>
    `;
  }

  private renderDrop(): TemplateResult {
    const text = strings.settings.widgets.packages;
    const { isReading, isWorking } = this.packages;
    const busyLabel = isReading ? text.reading : text.busy;
    return html`
      <ods-file-drop
        .hint=${text.dropHint}
        .limit=${text.limit(fileSizeLabel(MAX_UPLOAD_BYTES))}
        .label=${strings.settings.widgets.upload}
        .busyLabel=${isReading || isWorking ? busyLabel : ""}
        .accept=${PACKAGE_ACCEPT}
        @files-pick=${this.addPackage}
      >
        <ha-button
          appearance="plain"
          .disabled=${isWorking}
          @click=${this.reload}
        >
          <ha-icon slot="start" icon="mdi:refresh"></ha-icon>
          ${strings.settings.widgets.reload}
        </ha-button>
      </ods-file-drop>
    `;
  }

  /** Tells of the work that goes on after its dialog was closed. */
  private renderWorking(): TemplateResult {
    const { question, isClosed } = this.packages;
    const { installing, removing } = strings.settings.widgets.packages;
    const isShown = question !== undefined && isClosed;
    const isUpload = question && "review" in question;
    return html`
      <div class="working ${isShown ? "shown" : ""}" role="status">
        ${
          isShown
            ? namedSentence(isUpload ? installing : removing, nameIn(question))
            : nothing
        }
      </div>
    `;
  }

  private renderReason({ reason }: PackageResult): unknown {
    if (reason === undefined) return nothing;
    return html`
      <p>
        ${strings.settings.widgets.packages.reason}
        <bdi>${reason}</bdi>
      </p>
    `;
  }

  private renderResult(): TemplateResult | typeof nothing {
    const { result } = this.packages;
    if (!result) return nothing;
    const { type, text, name, details, losses = [] } = result;
    return html`
      <div class="result">
        <ha-alert
          alert-type=${type}
          dismissable
          @alert-dismissed-clicked=${this.closeResult}
        >
          <strong>${namedSentence(text, name)}</strong>
          ${details.map(
            (detail) => html`
              <p>${detail}</p>
            `
          )}
          ${losses.map(
            ({ label, names }) => html`
              <p>
                ${label}:
                <bdi>${names.join(", ")}</bdi>
              </p>
            `
          )}
          ${this.renderReason(result)}
        </ha-alert>
      </div>
    `;
  }

  /** Each question is a dialog of its own, which begins at its start. */
  private renderQuestion(): unknown {
    const { question, isWorking, isClosed } = this.packages;
    if (!question || isClosed) return nothing;
    return keyed(
      question,
      html`
        <ods-package-dialog
          .question=${question}
          .working=${isWorking}
          @confirm-accept=${this.confirmQuestion}
          @confirm-cancel=${this.closeQuestion}
        ></ods-package-dialog>
      `
    );
  }

  protected render(): TemplateResult {
    return html`
      ${this.renderDrop()} ${this.renderWorking()}
      ${keyed(this.packages.result, this.renderResult())}
      ${this.renderAllFailed()}
      <ul class="grid" aria-label=${strings.settings.widgets.list}>
        ${this.widgets.map((widget) => this.renderWidget(widget))}
      </ul>
      ${this.renderQuestion()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-settings-widgets": OdsSettingsWidgets;
  }
}
