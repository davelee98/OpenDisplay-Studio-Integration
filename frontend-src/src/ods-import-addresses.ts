import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { emit } from "./events";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type { WebAddress } from "./types";
import { visibleText } from "./visible-text";

/**
 * The web addresses a dashboard file would load, each with a choice to leave it out, which it
 * reports with `import-leave-out`. They come from someone else, so they are only ever text:
 * nothing here can be clicked or is loaded.
 */
@customElement("ods-import-addresses")
export class OdsImportAddresses extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: grid;
        gap: 12px;
      }
      ul {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 10px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
      }
      code {
        display: block;
        max-height: 96px;
        overflow: auto;
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
        direction: ltr;
        unicode-bidi: isolate;
        user-select: text;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .template {
        color: var(--studio-text);
        font-weight: 500;
      }
      label {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 8px;
      }
      input {
        margin: 3px 0 0;
      }
      .server {
        display: block;
        color: var(--studio-text);
        font-weight: 600;
        overflow-wrap: anywhere;
        direction: ltr;
        unicode-bidi: isolate;
      }
      .every {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .effect {
        display: grid;
        gap: 6px;
      }
    `,
  ];

  @property({ attribute: false }) public addresses: WebAddress[] = [];
  /** The ids of the addresses the user does not want. */
  @property({ attribute: false }) public leftOut: ReadonlySet<string> =
    new Set();

  private onChange(id: string, event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    emit(this, "import-leave-out", {
      ids: [id],
      leaveOut: event.target.checked,
    });
  }

  private chooseEvery(leaveOut: boolean): void {
    const ids = this.addresses.map(({ id }) => id);
    emit(this, "import-leave-out", { ids, leaveOut });
  }

  private renderEvery(): TemplateResult | typeof nothing {
    if (this.addresses.length < 2) return nothing;
    const text = strings.importDialog.webAddresses;
    return html`
      <div class="every">
        <ha-button appearance="plain" @click=${() => this.chooseEvery(true)}>
          ${text.leaveAllOut}
        </ha-button>
        <ha-button appearance="plain" @click=${() => this.chooseEvery(false)}>
          ${text.keepAll}
        </ha-button>
      </div>
    `;
  }

  /** What leaving an address out does to the elements that use it. */
  private effectsOf(entry: WebAddress): string[] {
    if (!this.leftOut.has(entry.id)) return [];
    const { images, widgets } = entry;
    const text = strings.importDialog.webAddresses;
    return [
      ...(images.length > 0 ? [text.imagesLeftOut(namesOf(images))] : []),
      ...(widgets.length > 0 ? [text.optionsLeftOut(namesOf(widgets))] : []),
    ];
  }

  /** The choice, named after the servers, since the address itself can look like another. */
  private renderChoice(entry: WebAddress, addressId: string): TemplateResult {
    const text = strings.importDialog.webAddresses;
    const unknown =
      entry.servers.length > 0 ? text.otherServerUnknown : text.serverUnknown;
    const names = [...entry.servers, ...(entry.serverUnknown ? [unknown] : [])];
    return html`
      <label>
        <input
          type="checkbox"
          aria-describedby=${addressId}
          .checked=${this.leftOut.has(entry.id)}
          @change=${(event: Event) => this.onChange(entry.id, event)}
        />
        <span>
          ${text.leaveOut}
          ${names.map(
            (name) => html`
              <span class="server">${name}</span>
            `
          )}
        </span>
      </label>
    `;
  }

  private renderEntry(entry: WebAddress, index: number): TemplateResult {
    const text = strings.importDialog.webAddresses;
    const address = visibleText(entry.address);
    const addressId = `address-${index}`;
    return html`
      <li>
        ${this.renderChoice(entry, addressId)}
        <code id=${addressId} tabindex="0">${address.text}</code>
        ${
          address.hidden > 0
            ? html`
                <p>${text.shortened(address.hidden)}</p>
              `
            : nothing
        }
        <p>${text.usedBy(namesOf([...entry.images, ...entry.widgets]))}</p>
        ${
          entry.template
            ? html`
                <p class="template">${text.template}</p>
              `
            : nothing
        }
        <div class="effect" aria-live="polite">
          ${this.effectsOf(entry).map(
            (effect) => html`
              <p>${effect}</p>
            `
          )}
        </div>
      </li>
    `;
  }

  protected render(): TemplateResult {
    const text = strings.importDialog.webAddresses;
    return html`
      <ha-alert alert-type="warning">
        <strong>${text.title}</strong>
        <br />
        ${text.help}
      </ha-alert>
      ${this.renderEvery()}
      <ul>
        ${this.addresses.map((entry, index) => this.renderEntry(entry, index))}
      </ul>
    `;
  }
}

const namesOf = (names: string[]): string =>
  names.map((name) => visibleText(name).text).join(", ");

declare global {
  interface HTMLElementTagNameMap {
    "ods-import-addresses": OdsImportAddresses;
  }
}
