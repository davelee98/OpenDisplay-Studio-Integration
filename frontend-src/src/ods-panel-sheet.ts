import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import { focusedElement, focusOnce, isInside } from "./dom";
import { emit, type PanelTabId } from "./events";
import { clamp } from "./math";
import type { PanelTab } from "./panel-tabs";
import { trackPointerGesture } from "./pointer-gesture";
import {
  heightAfterDrag,
  sheetSizes,
  Speed,
  type SheetHeight,
  type SheetSizes,
} from "./sheet-heights";
import { strings } from "./strings";
import { baseStyles, chromeStyles } from "./studio-styles";

const DRAG_THRESHOLD = 4;

/**
 * Places the panels of the editor around the canvas. The wide editor has them at both sides.
 * In a narrow Studio a bar at the bottom has a tab for each of them, which opens it in a sheet
 * above the bar. The panels are the same elements in both, so nothing in them gets lost.
 *
 * The panels are in the slots `start` and `end`, and the canvas is between them. The owner
 * decides what each tab shows in its slot. The slot `selection` lies over a narrow canvas.
 */
@customElement("ods-panel-sheet")
export class OdsPanelSheet extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    css`
      :host {
        display: grid;
        min-height: 0;
        grid-template-columns: var(--toolbox-width) minmax(0, 1fr) var(
            --inspector-width
          );
        overflow: hidden;
      }
      :host([narrow]) {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
      }
      /* The sheet gets its size as long as that leaves the toolbars of the canvas. */
      .narrow {
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows:
          minmax(var(--least-canvas, 0px), 1fr) minmax(0, var(--sheet-size))
          auto;
      }
      .canvas-room {
        position: relative;
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
      }
      ::slotted([slot="selection"]) {
        position: absolute;
        inset-inline: 8px;
        bottom: 8px;
        width: fit-content;
        max-width: calc(100% - 16px);
        margin-inline: auto;
      }
      .sheet {
        grid-row: 2;
        min-height: 0;
        overflow: hidden;
        display: grid;
        grid-template-rows: auto minmax(0, 1fr);
        border-top: 1px solid var(--studio-border);
        background: var(--studio-surface);
        outline-offset: -2px;
      }
      .sheet[hidden],
      slot[hidden] {
        display: none;
      }
      .sheet > header {
        height: 40px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        position: relative;
        padding-inline: 14px 6px;
        border-bottom: 1px solid var(--studio-border);
        cursor: grab;
        touch-action: none;
        user-select: none;
      }
      .sheet > header:active {
        cursor: grabbing;
      }
      .handle {
        position: absolute;
        inset-block: 0;
        inset-inline-start: calc(50% - 40px);
        width: 80px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: inherit;
        outline-offset: -4px;
      }
      /* A line only, because the sheet cannot get higher. */
      span.handle {
        pointer-events: none;
      }
      .handle::before {
        content: "";
        width: 40px;
        height: 4px;
        border-radius: 2px;
        background: var(--studio-muted);
      }
      button.handle:hover::before {
        background: var(--studio-accent);
      }
      h2 {
        margin: 0;
        font-size: 14px;
      }
      .tabs {
        grid-row: 3;
        height: var(--panel-bar-height);
        display: grid;
        grid-auto-columns: minmax(0, 1fr);
        grid-auto-flow: column;
        padding-bottom: var(--safe-area-inset-bottom, 0px);
        border-top: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .tabs button {
        position: relative;
        min-width: 0;
        display: grid;
        align-content: center;
        justify-items: center;
        gap: 3px;
        padding: 0 4px;
        border: 0;
        color: var(--studio-muted);
        background: transparent;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.2;
        outline-offset: -3px;
      }
      .tabs button[aria-selected="true"] {
        color: var(--studio-text);
        background: var(--studio-accent-soft);
        box-shadow: inset 0 2px var(--studio-accent);
      }
      .tabs button[aria-selected="true"] ha-icon {
        color: var(--studio-accent);
      }
      /* The step that the canvas is in while no sheet is open: a line under the name only. */
      .tabs button[aria-current] {
        color: var(--studio-text);
      }
      .tabs button[aria-current] .name {
        box-shadow: 0 2px var(--studio-accent);
        padding-bottom: 1px;
      }
      .tabs ha-icon {
        width: 20px;
        height: 20px;
        --mdc-icon-size: 20px;
      }
      .name {
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      /* Beside the icon of the tab, which stays in the middle. */
      .hint {
        position: absolute;
        inset-block-start: 4px;
        inset-inline-start: calc(50% + 12px);
        color: var(--warning-color, #ffa600);
      }
      .tabs .hint ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) public narrow = false;
  @property({ attribute: false }) public tabs: PanelTab[] = [];
  /** The tab whose panel is shown; without one the sheet is closed. */
  @property({ attribute: false }) public open?: PanelTabId;
  @property({ attribute: false }) public height: SheetHeight = "half";

  /** The tab the arrow keys went to last. Tab goes to it, and not to each one. */
  @state() private reachedTab?: PanelTabId;

  /** Whether there is room for more than half of the window. */
  @state() private hasTwoHeights = true;

  /** The size of the sheet while its handle is dragged, in px. */
  @state() private draggedSize?: number;

  @query(".canvas-room") private canvasRoom?: HTMLElement;
  @query(".sheet") private sheet?: HTMLElement;
  @query(".tabs") private bar?: HTMLElement;

  /** Whether the bar or the sheet has the focus, which hiding a panel would lose. */
  private hadFocus = false;
  private stopGesture?: () => void;
  private suppressClick = false;
  private readonly roomObserver = new ResizeObserver(() => this.tellRoom());
  private observedRoom?: HTMLElement;

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.endDrag();
    this.roomObserver.disconnect();
    this.observedRoom = undefined;
  }

  private get openTab(): PanelTab | undefined {
    return this.tabs.find(({ id }) => id === this.open);
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    // The sheet that was dragged is gone, or shows something else.
    if (changed.has("open") || changed.has("narrow")) this.endDrag();
    if (!changed.has("open")) return;
    this.reachedTab = this.open ?? changed.get("open") ?? this.reachedTab;
    const focused = focusedElement();
    this.hadFocus =
      focused !== undefined &&
      [this.sheet, this.bar].some((part) => part && isInside(part, focused));
  }

  protected updated(changed: PropertyValues<this>): void {
    this.observeRoom();
    if (!changed.has("open") || !this.narrow || !this.hadFocus) return;
    if (this.openTab && this.sheet) focusOnce(this.sheet);
    else this.focusTab(this.reachedTab);
  }

  // --- the room for the canvas and the sheet ---------------------------------------------------

  /** A narrow Studio that was wide in the meantime has another element for the canvas. */
  private observeRoom(): void {
    const room = this.canvasRoom ?? undefined;
    if (room === this.observedRoom) return;
    this.roomObserver.disconnect();
    this.observedRoom = room;
    if (!room) return;
    this.roomObserver.observe(room);
    // The sheet can keep the room for the canvas while the window gets another height.
    this.roomObserver.observe(this);
  }

  /** A size that the owner sets, without its unit. */
  private sizeOf(
    property: "--toolbars" | "--least-canvas" | "--half-sheet"
  ): number {
    const size = getComputedStyle(this).getPropertyValue(property);
    return Number.parseFloat(size) || 0;
  }

  private tellRoom(): void {
    const { canvasRoom, bar } = this;
    if (!canvasRoom || !bar) return;
    const { half, high } = this.sizes;
    this.hasTwoHeights = half < high;
    const withoutToolbars = canvasRoom.clientHeight - this.sizeOf("--toolbars");
    emit(this, "canvas-room-change", {
      width: canvasRoom.clientWidth,
      height: Math.max(0, withoutToolbars),
      below: this.clientHeight - canvasRoom.clientHeight,
      tabBar: bar.offsetHeight,
    });
  }

  private get sizes(): SheetSizes {
    const taken = this.sizeOf("--least-canvas") + (this.bar?.offsetHeight ?? 0);
    const half = (this.sizeOf("--half-sheet") / 100) * window.innerHeight;
    return sheetSizes(half, this.clientHeight - taken);
  }

  // --- the handle ------------------------------------------------------------------------------

  /** The whole title of the sheet can be dragged, because the handle is small. */
  private startDrag(event: PointerEvent): void {
    const pressed = event.target;
    const isOnClose =
      pressed instanceof Element && pressed.closest(".icon-button");
    if (event.button !== 0 || isOnClose || !this.sheet) return;
    const { sizes } = this;
    const before = this.sheet.offsetHeight;
    const speed = new Speed(event);
    this.stopGesture = trackPointerGesture({
      origin: event,
      threshold: DRAG_THRESHOLD,
      onActivate: () => {
        this.suppressClick = true;
      },
      onMove: (move) => {
        speed.add(move);
        const size = before + event.clientY - move.clientY;
        this.draggedSize = clamp(size, 0, sizes.high);
      },
      onEnd: (end, activated) => {
        this.stopGesture = undefined;
        if (activated) this.letGo(speed.at(end.timeStamp), sizes);
      },
      onCancel: () => this.endDrag(),
    });
  }

  private letGo(speed: number, sizes: SheetSizes): void {
    const height = heightAfterDrag(this.draggedSize ?? 0, speed, sizes);
    this.draggedSize = undefined;
    window.setTimeout(() => {
      this.suppressClick = false;
    }, 0);
    if (height === "closed") this.close();
    // Without a second height the one that was chosen stays for a higher window.
    else if (sizes.half < sizes.high) {
      emit(this, "panel-height-change", { height });
    }
  }

  /** Puts the sheet back. After the drag has ended by itself, its click is still to come. */
  private endDrag(): void {
    if (!this.stopGesture) return;
    this.stopGesture();
    this.stopGesture = undefined;
    this.draggedSize = undefined;
    this.suppressClick = false;
  }

  private onHandleClick(): void {
    // The click that follows a drag is not one on the handle.
    if (this.suppressClick) return;
    emit(this, "panel-height-change", {
      height: this.height === "high" ? "half" : "high",
    });
  }

  private get sheetSize(): string {
    if (!this.openTab) return "0px";
    if (this.draggedSize !== undefined) return `${this.draggedSize}px`;
    return this.height === "high" ? "100dvh" : "var(--half-sheet)";
  }

  // --- the tabs --------------------------------------------------------------------------------

  /** The tab whose panel or button an element is in. */
  public panelOf(element: Element): PanelTabId | undefined {
    if (this.sheet && isInside(this.sheet, element)) return this.open;
    if (!this.bar || !isInside(this.bar, element)) return undefined;
    const button = element.closest<HTMLElement>("[data-tab]");
    return this.tabs.find(({ id }) => id === button?.dataset.tab)?.id;
  }

  /** Puts the focus on the sheet if it shows the panel, and otherwise on its tab. */
  public focusPanel(id: PanelTabId): void {
    this.reachedTab = id;
    if (id === this.open && this.sheet) focusOnce(this.sheet);
    else this.focusTab(id);
  }

  private focusTab(id: PanelTabId | undefined): void {
    this.bar
      ?.querySelector<HTMLElement>(`[data-tab="${id}"]`)
      ?.focus({ preventScroll: true });
  }

  private press(id: PanelTabId): void {
    emit(this, "panel-open", { panel: id === this.open ? undefined : id });
  }

  private close(): void {
    emit(this, "panel-open", { panel: undefined });
  }

  /** The arrow keys go round in the bar. They open nothing, because that moves the canvas. */
  private onBarKeyDown(event: KeyboardEvent): void {
    const { length } = this.tabs;
    const ids = this.tabs.map(({ id }) => id);
    const index = ids.findIndex((id) => id === this.tabStop);
    const targets: Partial<Record<string, number>> = {
      ArrowLeft: (index - 1 + length) % length,
      ArrowRight: (index + 1) % length,
      Home: 0,
      End: length - 1,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    this.reachedTab = ids[target];
    this.focusTab(this.reachedTab);
  }

  private get tabStop(): PanelTabId | undefined {
    const isThere = this.tabs.some(({ id }) => id === this.reachedTab);
    return isThere ? this.reachedTab : this.tabs[0]?.id;
  }

  private renderHandle(): TemplateResult {
    if (!this.hasTwoHeights) {
      return html`
        <span class="handle"></span>
      `;
    }
    return html`
      <button
        class="handle"
        title=${strings.panels.height}
        aria-label=${strings.panels.height}
        aria-expanded=${this.height === "high" ? "true" : "false"}
        @click=${this.onHandleClick}
      ></button>
    `;
  }

  private renderSheet(): TemplateResult {
    const { openTab } = this;
    const label = openTab?.label ?? "";
    return html`
      <section
        id="sheet"
        class="sheet"
        role="tabpanel"
        aria-label=${label}
        ?hidden=${!openTab}
      >
        <header @pointerdown=${this.startDrag}>
          <h2>${label}</h2>
          ${this.renderHandle()}
          <button
            class="icon-button"
            title=${strings.panels.close}
            aria-label=${strings.panels.close}
            @click=${this.close}
          >
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </header>
        <slot name="start" ?hidden=${openTab?.slot !== "start"}></slot>
        <slot name="end" ?hidden=${openTab?.slot !== "end"}></slot>
      </section>
    `;
  }

  private renderHint(hint: string): TemplateResult {
    return html`
      <span class="hint" role="img" title=${hint} aria-label=${hint}>
        <ha-icon icon="mdi:alert-outline"></ha-icon>
      </span>
    `;
  }

  private renderTab(tab: PanelTab): TemplateResult {
    const { id, label, icon, hint } = tab;
    // An open sheet says it already.
    const isOnlyStep = tab.isStep && !this.openTab;
    return html`
      <button
        type="button"
        role="tab"
        data-tab=${id}
        aria-selected=${id === this.open ? "true" : "false"}
        aria-current=${isOnlyStep ? "step" : nothing}
        aria-controls="sheet"
        tabindex=${id === this.tabStop ? 0 : -1}
        @click=${() => this.press(id)}
      >
        <ha-icon icon=${icon}></ha-icon>
        <span class="name">${label}</span>
        ${hint ? this.renderHint(hint) : nothing}
      </button>
    `;
  }

  private renderBar(): TemplateResult {
    return html`
      <div
        class="tabs"
        role="tablist"
        aria-label=${strings.panels.label}
        @keydown=${this.onBarKeyDown}
      >
        ${this.tabs.map((tab) => this.renderTab(tab))}
      </div>
    `;
  }

  protected render(): TemplateResult {
    if (!this.narrow) {
      return html`
        <slot name="start"></slot>
        <slot></slot>
        <slot name="end"></slot>
      `;
    }
    return html`
      <div class="narrow" style=${styleMap({ "--sheet-size": this.sheetSize })}>
        <div class="canvas-room">
          <slot></slot>
          <slot name="selection"></slot>
        </div>
        ${this.renderSheet()} ${this.renderBar()}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-panel-sheet": OdsPanelSheet;
  }
}
