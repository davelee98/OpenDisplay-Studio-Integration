import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { emit } from "./events";
import { listedNames } from "./listed-names";
import { dialogStyles, ModalDialog, modalStyles } from "./modal-dialog";
import { namedSentence } from "./named-sentence";
import { authorBefore, questionText, workingText } from "./package-texts";
import {
  nameIn,
  type PackageLosses,
  type PackageQuestion,
} from "./package-work";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";
import type { PackageReview } from "./types";

/**
 * Asks before a package is added, replaced or removed. It says what the file says about itself
 * and always that nobody has checked it. All texts of the package are shown as they are.
 */
@customElement("ods-package-dialog")
export class OdsPackageDialog extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    modalStyles,
    dialogStyles,
    css`
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(500px, 100%);
        overflow: hidden;
        overflow-wrap: anywhere;
      }
      .dialog > header {
        padding-bottom: 12px;
      }
      /* Only the text scrolls, so the title and the buttons are always there. */
      .content {
        display: grid;
        gap: 14px;
        min-height: 0;
        overflow: auto;
        padding: 4px 20px 18px;
        font-size: 13px;
        line-height: 1.5;
      }
      .content > * {
        min-width: 0;
      }
      /* It is always there, so that a screen reader hears what comes into it. */
      .content > .idle {
        height: 0;
        margin-bottom: -14px;
      }
      .heard {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      p,
      h3,
      ul {
        margin: 0;
      }
      h3 {
        font-size: 13px;
      }
      ul {
        padding-inline-start: 18px;
      }
      .package {
        display: flex;
        flex-wrap: wrap;
        gap: 14px;
      }
      .package img {
        flex: none;
        max-width: min(180px, 100%);
        max-height: 120px;
        align-self: flex-start;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: #fff;
      }
      .facts {
        flex: 1 1 200px;
        display: grid;
        align-content: start;
        gap: 4px;
        min-width: 0;
      }
      .muted {
        color: var(--studio-muted);
      }
      .trust {
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr);
        gap: 10px;
        padding: 12px;
        border: 1px solid var(--warning-color, #ffa600);
        border-radius: 10px;
        background: color-mix(
          in srgb,
          var(--warning-color, #ffa600) 12%,
          transparent
        );
      }
      .trust ha-icon {
        color: var(--warning-color, #ffa600);
      }
      .trust strong {
        display: block;
      }
    `,
  ];

  @property({ attribute: false }) public question?: PackageQuestion;
  /** What was asked is being done. The dialog can go, and the work goes on. */
  @property({ type: Boolean }) public working = false;

  @query("#package-cancel") private cancelButton?: HTMLElement;

  /** It starts on the button that does nothing. */
  protected readonly modal = new ModalDialog(this, () => this.cancel(), {
    start: () => this.cancelButton,
  });

  protected updated(changed: PropertyValues<this>): void {
    // The button that had the focus cannot be pressed any more.
    if (changed.has("working") && this.working) this.modal.focus();
  }

  private cancel(): void {
    emit(this, "confirm-cancel");
  }

  private accept(event: MouseEvent): void {
    // The second click of two was meant for the question before.
    if (this.working || event.detail > 1) return;
    emit(this, "confirm-accept");
  }

  private renderVersions({ version, replaces }: PackageReview): TemplateResult {
    const text = strings.settings.widgets.packages;
    if (!replaces) {
      return html`
        <p>${strings.settings.widgets.version(version)}</p>
      `;
    }
    return html`
      <p>${text.installed(replaces.version ?? text.unknownVersion)}</p>
      <p>${text.isNew(version)}</p>
    `;
  }

  private renderAuthor(review: PackageReview): TemplateResult {
    const text = strings.settings.widgets.packages;
    const before = authorBefore(review);
    return html`
      <p>
        ${
          review.author
            ? html`
                ${namedSentence(text.author, review.author)}
                <span class="muted">(${text.authorAsSaid})</span>
              `
            : text.noAuthor
        }
      </p>
      ${
        before === undefined
          ? nothing
          : html`
              <p>
                ${
                  before
                    ? namedSentence(text.authorBefore, before)
                    : text.noAuthorBefore
                }
              </p>
            `
      }
    `;
  }

  private renderUsage({ replaces }: PackageReview): unknown {
    const usedBy = replaces?.usedBy ?? [];
    if (usedBy.length === 0) return nothing;
    const { usedIn } = strings.settings.widgets.packages;
    return html`
      <p>${usedIn(usedBy.length, listedNames(usedBy))}</p>
    `;
  }

  private renderReview(review: PackageReview): TemplateResult {
    const { preview, description } = review;
    return html`
      <div class="package">
        ${
          preview
            ? html`
                <img src=${preview} alt="" />
              `
            : nothing
        }
        <div class="facts">
          ${this.renderVersions(review)} ${this.renderAuthor(review)}
          ${
            description
              ? html`
                  <p class="muted"><bdi>${description}</bdi></p>
                `
              : nothing
          }
          ${this.renderUsage(review)}
        </div>
      </div>
    `;
  }

  private renderTrust(): TemplateResult {
    const { trust, trustBody } = strings.settings.widgets.packages;
    return html`
      <div class="trust">
        <ha-icon icon="mdi:alert-outline"></ha-icon>
        <p>
          <strong>${trust}</strong>
          ${trustBody}
        </p>
      </div>
    `;
  }

  private renderLoss(label: string, names: string[]): unknown {
    if (names.length === 0) return nothing;
    return html`
      <section>
        <h3>${label}</h3>
        <ul>
          ${names.map(
            (name) => html`
              <li><bdi>${name}</bdi></li>
            `
          )}
        </ul>
      </section>
    `;
  }

  private renderLosses(losses: PackageLosses): TemplateResult {
    const labels = strings.settings.widgets.packages.losses;
    return html`
      ${this.renderLoss(labels.dashboards, losses.dashboards)}
      ${this.renderLoss(labels.templates, losses.templates)}
      ${this.renderLoss(labels.widgets, losses.widgets)}
    `;
  }

  /** A screen reader does not read the changed heading by itself, so it is here once more. */
  private renderWorking(question: PackageQuestion): TemplateResult {
    return html`
      <p>
        <span class="heard">
          ${namedSentence(workingText(question), nameIn(question))}
        </span>
        ${strings.settings.widgets.packages.workingBody}
      </p>
    `;
  }

  /** The warning comes before what the file says about itself, so that it is seen on a phone. */
  private renderContent(
    question: PackageQuestion,
    note: string | undefined
  ): TemplateResult {
    const { againNote } = strings.settings.widgets.packages;
    return html`
      ${
        question.kind === "install" && question.isAgain
          ? html`
              <p><strong>${againNote}</strong></p>
            `
          : nothing
      }
      ${
        note
          ? html`
              <p>${note}</p>
            `
          : nothing
      }
      ${question.kind === "install" ? this.renderTrust() : nothing}
      ${question.kind === "install" ? this.renderReview(question.review) : nothing}
      ${"losses" in question ? this.renderLosses(question.losses) : nothing}
    `;
  }

  /** Without anything to agree to, the only button closes the dialog. */
  private renderFooter(confirm: string | undefined): TemplateResult {
    const { close, cancel } = strings.common;
    return html`
      <footer>
        <ha-button id="package-cancel" appearance="plain" @click=${this.cancel}>
          ${this.working || !confirm ? close : cancel}
        </ha-button>
        ${
          confirm
            ? html`
                <ha-button
                  variant=${this.question?.kind === "install" ? "brand" : "danger"}
                  appearance="filled"
                  .disabled=${this.working}
                  @click=${this.accept}
                >
                  ${confirm}
                </ha-button>
              `
            : nothing
        }
      </footer>
    `;
  }

  protected render(): TemplateResult | typeof nothing {
    const { question, working } = this;
    if (!question) return nothing;
    const { heading, note, confirm } = questionText(question);
    return html`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="package-title"
        aria-describedby="package-content"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">
                ${strings.settings.widgets.packages.eyebrow}
              </span>
              <h2 id="package-title">
                ${namedSentence(
                  working ? workingText(question) : heading,
                  nameIn(question)
                )}
              </h2>
            </div>
          </header>
          <div id="package-content" class="content">
            <div role="status" class=${working ? "" : "idle"}>
              ${working ? this.renderWorking(question) : nothing}
            </div>
            ${working ? nothing : this.renderContent(question, note)}
          </div>
          ${this.renderFooter(confirm)}
        </section>
      </dialog>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-package-dialog": OdsPackageDialog;
  }
}
