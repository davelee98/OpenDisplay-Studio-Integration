import { css, html, LitElement, nothing, type TemplateResult } from "lit";
import { customElement, property } from "lit/decorators.js";
import type { DeliveryLine } from "./display-deliveries";
import { afterSendText } from "./display-pause";
import { DisplayWatch } from "./display-watch";
import { emit } from "./events";
import { baseStyles, hintStyles } from "./studio-styles";
import type { HomeAssistant } from "./types";

type LineType = DeliveryLine["message"]["type"];

/** What needs a look goes before what is fine. */
const BY_WEIGHT: LineType[] = ["warning", "info", "success"];

/** After a send to several displays: one line for each, with its name in front. */
@customElement("ods-delivery-lines")
export class OdsDeliveryLines extends LitElement {
  static styles = [
    baseStyles,
    hintStyles,
    css`
      :host {
        display: flex;
        justify-content: center;
      }
      .hint-text {
        max-height: min(15em, 40vh);
      }
      ul {
        display: grid;
        gap: 4px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;
  @property({ attribute: false }) public lines: DeliveryLine[] = [];
  /** The dashboard that several displays got, where another one may come back. */
  @property() public sentId = "";

  private readonly watch = new DisplayWatch(this);

  /** That the display is paused, or that its usual dashboard comes back by itself. */
  private whatFollows({ deviceId, message }: DeliveryLine): string | undefined {
    const display = this.watch.find(deviceId);
    if (!display || !this.sentId || this.watch.news?.error) return undefined;
    // A picture that did not get there does not stay either.
    if (display.pause && message.type === "warning") return undefined;
    return afterSendText(display, this.sentId);
  }

  private renderLine(line: DeliveryLine): TemplateResult {
    const { name, message } = line;
    const following = this.whatFollows(line);
    const text = following ? `${message.text}. ${following}` : message.text;
    // Only the line that changes is read again.
    return html`
      <li aria-atomic="true">
        ${
          name
            ? html`
                <strong>${name}:</strong>
              `
            : nothing
        }
        ${text}
      </li>
    `;
  }

  protected render(): TemplateResult | typeof nothing {
    const types = this.lines.map(({ message }) => message.type);
    const type = BY_WEIGHT.find((one) => types.includes(one));
    if (!type) return nothing;
    return html`
      <ha-alert
        class="hint"
        alert-type=${type}
        dismissable
        @alert-dismissed-clicked=${() => emit(this, "delivery-status-close")}
      >
        <div class="hint-text" role="group" tabindex="0">
          <ul aria-atomic="false">
            ${this.lines.map((line) => this.renderLine(line))}
          </ul>
        </div>
      </ha-alert>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-delivery-lines": OdsDeliveryLines;
  }
}
