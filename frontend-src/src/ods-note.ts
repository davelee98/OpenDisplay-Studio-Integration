import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import { baseStyles } from "./studio-styles";
import type { Note } from "./types";

/** Something the user has to know before going on, with the names it is about. */
@customElement("ods-note")
export class OdsNote extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: block;
      }
      ul {
        margin: 4px 0 0;
        padding-inline-start: 20px;
        overflow-wrap: anywhere;
      }
    `,
  ];

  @property({ attribute: false }) public note!: Note;

  private renderNames(): TemplateResult | typeof nothing {
    const { names } = this.note;
    if (names.length === 0) return nothing;
    return html`
      <ul>
        ${names.map(
          (name) => html`
            <li>${name}</li>
          `
        )}
      </ul>
    `;
  }

  protected render(): TemplateResult {
    return html`
      <ha-alert alert-type="info">
        <strong>${this.note.title}</strong>
        <br />
        ${this.note.help} ${this.renderNames()}
      </ha-alert>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-note": OdsNote;
  }
}
