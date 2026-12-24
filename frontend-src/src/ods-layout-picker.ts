import { css, html, LitElement, svg, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import type { Size } from "./display-shape";
import { emit } from "./events";
import type { CellRectangle } from "./grid-layout";
import {
  layoutName,
  matchingLayout,
  offeredLayouts,
  type LayoutSpace,
  type ReadyMadeLayout,
} from "./ready-made-layouts";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type { GridLayout } from "./types";

/** The field a layout is drawn in, and the space between its regions. */
const PICTURE_BOX: Size = { width: 56, height: 40 };
const PICTURE_GAP = 3;
/** A long, narrow display is drawn a little wider, so its regions can be told apart. */
const MIN_PICTURE_SIDE = 22;

/** The largest picture in the box with the proportions of the display. */
const pictureSize = (space: LayoutSpace): Size => {
  const scale = Math.min(
    PICTURE_BOX.width / space.width,
    PICTURE_BOX.height / space.height
  );
  return {
    width: Math.round(Math.max(space.width * scale, MIN_PICTURE_SIDE)),
    height: Math.round(Math.max(space.height * scale, MIN_PICTURE_SIDE)),
  };
};

/**
 * The ready-made layouts as small pictures with a name. The arrow keys only move the focus:
 * picking a layout can take widgets away, so that needs a click, Enter or the space bar.
 */
@customElement("ods-layout-picker")
export class OdsLayoutPicker extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: block;
      }
      .layouts {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
        gap: var(--ha-space-2, 8px);
      }
      button {
        min-width: 0;
        display: grid;
        grid-template-rows: 40px auto;
        justify-items: center;
        gap: 5px;
        padding: 7px 4px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 11px;
        line-height: 1.25;
        overflow-wrap: anywhere;
      }
      button:hover {
        border-color: var(--studio-accent);
      }
      button:focus-visible {
        outline: 2px solid var(--studio-accent);
        outline-offset: 2px;
      }
      button[aria-checked="true"] {
        border-color: var(--studio-accent);
        box-shadow: inset 0 0 0 1px var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      svg {
        align-self: center;
      }
      rect {
        fill: color-mix(in srgb, var(--studio-text) 16%, transparent);
        stroke: var(--studio-muted);
      }
      button[aria-checked="true"] rect {
        fill: color-mix(in srgb, var(--studio-accent) 35%, transparent);
        stroke: var(--studio-accent);
      }
    `,
  ];

  /** The display the regions have to suit. */
  @property({ attribute: false }) public space!: LayoutSpace;
  /** The layout the dashboard has now. */
  @property({ attribute: false }) public layout!: GridLayout;

  /** The layout the arrow keys went to, while the focus is in the list. */
  @state() private focusedId = "";

  private get offered(): ReadyMadeLayout[] {
    return offeredLayouts(this.space, this.layout.gap, this.layout);
  }

  /** The one picture Tab stops at: the focused one, the current layout or the first. */
  private tabStop(
    offered: ReadyMadeLayout[],
    currentId: string | undefined
  ): string {
    const ids = offered.map(({ id }) => id);
    const wanted = [this.focusedId, currentId];
    return wanted.find((id) => id && ids.includes(id)) ?? ids[0];
  }

  private onFocus(layoutId: string): void {
    this.focusedId = layoutId;
  }

  private onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (next instanceof Node && this.renderRoot.contains(next)) return;
    this.focusedId = "";
  }

  /** How far a key moves the focus; left and right change places in a right-to-left page. */
  private stepOf(key: string): number {
    const forward = getComputedStyle(this).direction === "rtl" ? -1 : 1;
    const steps: Record<string, number> = {
      ArrowRight: forward,
      ArrowLeft: -forward,
      ArrowDown: 1,
      ArrowUp: -1,
    };
    return steps[key] ?? 0;
  }

  private onKeyDown(event: KeyboardEvent): void {
    // With one of these the key is a shortcut of the browser or the panel.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = [...this.renderRoot.querySelectorAll("button")];
    const index = buttons.findIndex((button) => button.matches(":focus"));
    const step = this.stepOf(event.key);
    let target: HTMLButtonElement | undefined;
    if (event.key === "Home") {
      target = buttons[0];
    } else if (event.key === "End") {
      target = buttons.at(-1);
    } else if (step !== 0) {
      target = buttons[(index + step + buttons.length) % buttons.length];
    }
    if (!target) return;
    event.preventDefault();
    target.focus();
  }

  private pick(layout: ReadyMadeLayout): void {
    emit(this, "ready-made-pick", { layout });
  }

  private renderRegion(
    region: CellRectangle,
    layout: ReadyMadeLayout,
    picture: Size
  ): TemplateResult {
    const column = (picture.width + PICTURE_GAP) / layout.columns;
    const row = (picture.height + PICTURE_GAP) / layout.rows;
    return svg`
      <rect
        x=${region.column * column + 0.5}
        y=${region.row * row + 0.5}
        width=${region.columnSpan * column - PICTURE_GAP - 1}
        height=${region.rowSpan * row - PICTURE_GAP - 1}
        rx="2"
      ></rect>
    `;
  }

  private renderPicture(layout: ReadyMadeLayout): TemplateResult {
    const picture = pictureSize(this.space);
    return html`
      <svg width=${picture.width} height=${picture.height} aria-hidden="true">
        ${layout.regions.map((region) =>
          this.renderRegion(region, layout, picture)
        )}
      </svg>
    `;
  }

  private renderLayout(
    layout: ReadyMadeLayout,
    checked: boolean,
    isTabStop: boolean
  ): TemplateResult {
    return html`
      <button
        type="button"
        role="radio"
        data-layout=${layout.id}
        aria-checked=${checked ? "true" : "false"}
        tabindex=${isTabStop ? "0" : "-1"}
        @focus=${() => this.onFocus(layout.id)}
        @click=${() => this.pick(layout)}
      >
        ${this.renderPicture(layout)}
        <span>${layoutName(layout.id)}</span>
      </button>
    `;
  }

  protected render(): TemplateResult {
    const { offered } = this;
    const currentId = matchingLayout(this.layout)?.id;
    const tabStop = this.tabStop(offered, currentId);
    return html`
      <div
        class="layouts"
        role="radiogroup"
        aria-label=${strings.basic.readyMadeHeading}
        @keydown=${this.onKeyDown}
        @focusout=${this.onFocusOut}
      >
        ${repeat(
          offered,
          ({ id }) => id,
          (layout) =>
            this.renderLayout(
              layout,
              layout.id === currentId,
              layout.id === tabStop
            )
        )}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-layout-picker": OdsLayoutPicker;
  }
}
