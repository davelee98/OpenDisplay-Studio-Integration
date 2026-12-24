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
        display: flex;
        align-items: center;
        gap: 8px;
      }
      input {
        margin: 0;
      }
    `,
  ];

  @property({ attribute: false }) public addresses: WebAddress[] = [];
  /** The addresses the user does not want. */
  @property({ attribute: false }) public leftOut: ReadonlySet<string> =
    new Set();

  private onChange(address: string, event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) return;
    emit(this, "import-leave-out", {
      address,
      leaveOut: event.target.checked,
    });
  }

  /** What leaving an address out does to the elements that use it. */
  private renderEffect(entry: WebAddress): TemplateResult | typeof nothing {
    if (!this.leftOut.has(entry.address)) return nothing;
    const text = strings.importDialog.webAddresses;
    return html`
      ${
        entry.images.length > 0
          ? html`
              <p>${text.imagesLeftOut(namesOf(entry.images))}</p>
            `
          : nothing
      }
      ${
        entry.widgets.length > 0
          ? html`
              <p>${text.optionsLeftOut(namesOf(entry.widgets))}</p>
            `
          : nothing
      }
    `;
  }

  private renderEntry(entry: WebAddress, index: number): TemplateResult {
    const text = strings.importDialog.webAddresses;
    const address = visibleText(entry.address);
    const addressId = `address-${index}`;
    return html`
      <li>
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
        <label>
          <input
            type="checkbox"
            aria-describedby=${addressId}
            .checked=${this.leftOut.has(entry.address)}
            @change=${(event: Event) => this.onChange(entry.address, event)}
          />
          ${text.leaveOut}
        </label>
        ${this.renderEffect(entry)}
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
