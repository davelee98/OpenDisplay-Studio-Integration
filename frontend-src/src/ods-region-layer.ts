import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import "./ods-example-badge";
import { customElement, property, state } from "lit/decorators.js";
import { styleMap } from "lit/directives/style-map.js";
import { widgetInRegion } from "./basic-ops";
import { elementAt } from "./dom";
import { emit } from "./events";
import type { BasicStep } from "./events";
import type { FocusSource } from "./focus-source";
import {
  canMerge,
  rectangleBetween,
  regionLetter,
  regionAt,
  type CellPosition,
  type CellRectangle,
} from "./grid-layout";
import { trackPointerGesture } from "./pointer-gesture";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type {
  Dashboard,
  GridLayout,
  GridRegion,
  ItemFrame,
  LayoutFrames,
  WidgetItem,
} from "./types";

const DRAG_THRESHOLD = 4;

/** A widget on its way to another region. */
interface WidgetDrag {
  itemId: string;
  /** How far it was moved, in display pixels. */
  dx: number;
  dy: number;
  /** Where the pointer was last. */
  pointer: PointerEvent;
  /** The region it would be dropped on. */
  targetId?: string;
}

/** A box on the display, as the canvas draws it: in display pixels. */
const boxStyle = (frame: ItemFrame): Record<string, string> => ({
  left: `${frame.x}px`,
  top: `${frame.y}px`,
  width: `${frame.width}px`,
  height: `${frame.height}px`,
});

/**
 * The regions of a basic dashboard, drawn over the picture of the display. On the Layout
 * tab the cells of the grid take two clicks to join into a region; on the Widgets tab each
 * region is a place a widget goes into. There a click selects what is in it, and a widget
 * can be dragged to another region.
 */
@customElement("ods-region-layer")
export class OdsRegionLayer extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      button {
        position: absolute;
        box-sizing: border-box;
        padding: 0;
        pointer-events: auto;
        cursor: pointer;
        background: transparent;
        color: var(--studio-text);
      }
      .cell {
        border: calc(1px * var(--ui, 1)) dashed var(--studio-accent);
      }
      .cell.joined {
        border-color: transparent;
      }
      .cell:hover,
      .cell.in-rectangle {
        background: var(--studio-accent-soft);
      }
      .cell.corner {
        background: var(--studio-accent-soft);
        border-style: solid;
      }
      .cell.in-rectangle.invalid {
        background: color-mix(
          in srgb,
          var(--error-color, #db4437) 18%,
          transparent
        );
        border-color: var(--error-color, #db4437);
      }
      .outline {
        position: absolute;
        box-sizing: border-box;
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        pointer-events: none;
      }
      .outline {
        display: grid;
        place-content: center;
        justify-items: center;
        gap: calc(2px * var(--ui, 1));
        color: var(--studio-text);
      }
      .letter {
        font-size: calc(26px * var(--ui, 1));
        font-weight: 700;
      }
      .size {
        color: var(--studio-muted);
        font: calc(10px * var(--ui, 1)) var(--code-font-family, monospace);
      }
      .outline.selected {
        background: var(--studio-accent-soft);
        box-shadow: 0 0 0 calc(2px * var(--ui, 1)) var(--studio-accent);
      }
      /* A region with a widget draws nothing of its own, so the picture is what will be
         rendered; only an empty region is marked, and the selected one is outlined. */
      .slot {
        border: 0;
      }
      .slot:hover {
        box-shadow: inset 0 0 0 calc(1px * var(--ui, 1)) var(--studio-accent);
      }
      .slot.empty {
        border: calc(1px * var(--ui, 1)) dashed var(--studio-accent);
        background: color-mix(in srgb, var(--studio-surface) 70%, transparent);
      }
      .slot.empty:hover {
        background: var(--studio-accent-soft);
        box-shadow: none;
      }
      .slot.selected {
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        box-shadow: none;
      }
      .slot.empty.selected {
        background: var(--studio-accent-soft);
      }
      .slot:not(.empty) {
        touch-action: none;
        cursor: grab;
      }
      .slot.dragged {
        background: color-mix(in srgb, var(--studio-surface) 70%, transparent);
      }
      .slot.target,
      .slot.target:hover {
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        background: color-mix(in srgb, var(--studio-accent) 30%, transparent);
      }
      .drop-hint {
        display: inline-block;
        box-sizing: border-box;
        max-width: 100%;
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        overflow: hidden;
        border-radius: calc(14px * var(--ui, 1));
        background: var(--studio-accent);
        color: var(--studio-on-accent, #fff);
        font-size: calc(12px * var(--ui, 1));
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .ghost {
        position: absolute;
        box-sizing: border-box;
        border: calc(1px * var(--ui, 1)) solid var(--studio-accent);
        opacity: 0.85;
        box-shadow: 0 calc(6px * var(--ui, 1)) calc(18px * var(--ui, 1))
          rgba(0, 0, 0, 0.25);
        pointer-events: none;
      }
      .move-message {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .slot-label {
        position: absolute;
        top: 0;
        left: 0;
        max-width: 100%;
        padding: calc(2px * var(--ui, 1)) calc(6px * var(--ui, 1));
        overflow: hidden;
        background: var(--studio-accent);
        color: var(--studio-on-accent, #fff);
        font-size: calc(11px * var(--ui, 1));
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .slot-empty {
        display: grid;
        gap: calc(4px * var(--ui, 1));
        place-items: center;
        font-size: calc(12px * var(--ui, 1));
      }
      .slot-empty ha-icon {
        --mdc-icon-size: calc(28px * var(--ui, 1));
        color: var(--studio-accent);
      }
      .status {
        position: absolute;
        bottom: calc(8px * var(--ui, 1));
        left: 50%;
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        border-radius: 999px;
        background: var(--studio-text);
        color: var(--studio-surface);
        font-size: calc(12px * var(--ui, 1));
        transform: translateX(-50%);
        white-space: nowrap;
      }
    `,
  ];

  @property({ attribute: false }) public dashboard!: Dashboard;
  @property({ attribute: false }) public frames?: LayoutFrames;
  @property({ attribute: false }) public exampleItems: string[] = [];
  @property() public step: BasicStep = "layout";
  @property() public selectedRegionId = "";

  /** Where the widget moved last went, for a screen reader. */
  @property() public moveMessage = "";
  @property({ attribute: false }) public focusSource!: FocusSource;
  /** Whether a press moves the view, so that no widget is dragged. */
  @property({ attribute: false }) public movesView!: (
    event: PointerEvent
  ) => boolean;

  /** The first corner of a region being drawn. */
  @state() private corner?: CellPosition;
  /** The cell under the pointer; with a corner set, it is the second corner. */
  @state() private hover?: CellPosition;

  @state() private drag?: WidgetDrag;
  private stopGesture?: () => void;
  /** A click that ends a drag selects nothing. */
  private suppressClick = false;

  /** The dashboard as it was when the frames last matched its layout. */
  private placed?: Dashboard;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keydown", this.cancelDragOnEscape, true);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keydown", this.cancelDragOnEscape, true);
    this.stopGesture?.();
    this.drag = undefined;
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("step") || this.gridChanged(changed.get("dashboard"))) {
      this.stopJoining();
    }
    if (changed.has("step")) this.cancelDrag();
    if (this.framesMatchLayout()) this.placed = this.dashboard;
  }

  /** The focus goes with the widget that was moved, so the next key moves it on. */
  protected updated(changed: PropertyValues<this>): void {
    this.refreshTarget();
    if (!changed.has("selectedRegionId")) return;
    const focused = this.shadowRoot?.activeElement;
    const selected =
      this.renderRoot.querySelector<HTMLElement>(".slot.selected");
    if (focused?.matches(".slot") && selected && focused !== selected) {
      this.focusSource.moveTo(selected);
    }
  }

  /**
   * The frames come from the backend a moment after the layout changes. Until then the
   * regions stay as they were, like the picture of the display.
   */
  private framesMatchLayout(): boolean {
    const { frames, layout } = this;
    if (!frames || !layout) return false;
    const placedIds = new Set(frames.regions.map((region) => region.id));
    return (
      frames.cells.length === layout.columns * layout.rows &&
      placedIds.size === layout.regions.length &&
      layout.regions.every((region) => placedIds.has(region.id))
    );
  }

  /** A first corner means a cell of the grid it was chosen in, and of no other one. */
  private gridChanged(before: Dashboard | undefined): boolean {
    if (!before) return false;
    return JSON.stringify(before.layout) !== JSON.stringify(this.layout);
  }

  private get layout(): GridLayout | undefined {
    return this.dashboard.layout;
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && this.corner) {
      this.stopJoining();
    }
  };

  private hoverCell(cell: CellPosition): void {
    this.hover = cell;
  }

  private stopJoining(): void {
    this.corner = undefined;
    this.hover = undefined;
  }

  private cellAt(index: number, layout: GridLayout): CellPosition {
    return {
      row: Math.floor(index / layout.columns),
      column: index % layout.columns,
    };
  }

  private isCorner(cell: CellPosition): boolean {
    return this.corner?.row === cell.row && this.corner.column === cell.column;
  }

  /** The cells from the first corner to the one under the pointer. */
  private get joining(): CellRectangle | undefined {
    if (!this.corner || !this.hover) return undefined;
    return rectangleBetween(this.corner, this.hover);
  }

  private isInJoin(cell: CellPosition): boolean {
    const join = this.joining;
    if (!join) return false;
    return (
      cell.row >= join.row &&
      cell.row < join.row + join.rowSpan &&
      cell.column >= join.column &&
      cell.column < join.column + join.columnSpan
    );
  }

  /** A cell of a region of several cells shows no border, so the region reads as one. */
  private isInJoinedRegion(cell: CellPosition, layout: GridLayout): boolean {
    const region = regionAt(layout, cell);
    return (
      region !== undefined && (region.rowSpan > 1 || region.columnSpan > 1)
    );
  }

  /** With the pointer still on the first corner no second one is chosen yet. */
  private joinIsInvalid(layout: GridLayout): boolean {
    const join = this.joining;
    if (!join || !this.hover || this.isCorner(this.hover)) return false;
    return !canMerge(layout, join);
  }

  private onCellClick(cell: CellPosition, layout: GridLayout): void {
    // The cells on the canvas are still those of the grid before.
    if (!this.framesMatchLayout()) return;
    const region = regionAt(layout, cell);
    if (!this.corner) {
      this.corner = cell;
      if (region) emit(this, "region-select", { regionId: region.id });
      return;
    }
    const rectangle = rectangleBetween(this.corner, cell);
    if (rectangle.rowSpan === 1 && rectangle.columnSpan === 1) {
      this.stopJoining();
      return;
    }
    if (!canMerge(layout, rectangle)) return;
    this.stopJoining();
    emit(this, "regions-merge", { rectangle });
  }

  /** Double-clicking a joined region cuts it back into cells. */
  private onCellDoubleClick(cell: CellPosition, layout: GridLayout): void {
    if (!this.framesMatchLayout()) return;
    const region = regionAt(layout, cell);
    if (region && this.isInJoinedRegion(cell, layout)) {
      this.stopJoining();
      emit(this, "region-split", { regionId: region.id });
    }
  }

  /** Ends a drag, or a press that would become one, without moving the widget. */
  public cancelDrag(): void {
    // After a drag the gesture goes on, so that letting go is not taken for a click.
    if (!this.drag) this.stopGesture?.();
    this.drag = undefined;
  }

  private onSlotPointerDown(event: PointerEvent, itemId: string): void {
    if (event.button !== 0 || this.movesView(event)) return;
    this.stopGesture?.();
    this.stopGesture = trackPointerGesture({
      origin: event,
      threshold: DRAG_THRESHOLD,
      onActivate: (pointer) => {
        this.drag = { itemId, dx: 0, dy: 0, pointer };
      },
      onMove: (move) => this.moveDrag(event, move),
      onEnd: (end, activated) => {
        if (activated) this.endDrag(end);
      },
      onCancel: () => {
        this.drag = undefined;
      },
    });
  }

  private moveDrag(start: PointerEvent, move: PointerEvent): void {
    // Escape put the widget back; the gesture only waits for the button to be released.
    if (!this.drag) return;
    const zoom = this.getBoundingClientRect().width / this.offsetWidth;
    this.drag = {
      itemId: this.drag.itemId,
      dx: (move.clientX - start.clientX) / zoom,
      dy: (move.clientY - start.clientY) / zoom,
      pointer: move,
      targetId: this.targetAt(move, this.drag.itemId),
    };
  }

  /** The regions under a pointer that rests can change too, for example when frames arrive. */
  private refreshTarget(): void {
    const { drag } = this;
    if (!drag) return;
    const targetId = this.targetAt(drag.pointer, drag.itemId);
    if (targetId !== drag.targetId) this.drag = { ...drag, targetId };
  }

  /**
   * The other region under the pointer. One that is hidden by a panel or a question does not
   * count, and none does while the regions on the canvas are not yet those of the layout.
   */
  private targetAt(pointer: PointerEvent, itemId: string): string | undefined {
    if (!this.framesMatchLayout()) return undefined;
    const element = elementAt(pointer.clientX, pointer.clientY);
    if (element?.getRootNode() !== this.renderRoot) return undefined;
    const slot = element.closest<HTMLElement>(".slot");
    const regionId = slot?.dataset.regionId;
    if (!regionId || this.placedWidget(regionId)?.id === itemId) {
      return undefined;
    }
    return regionId;
  }

  private endDrag(end: PointerEvent): void {
    const { drag } = this;
    this.drag = undefined;
    this.suppressClick = true;
    window.setTimeout(() => {
      this.suppressClick = false;
    }, 0);
    // A question may have opened over the regions since the last move.
    const regionId = drag && this.targetAt(end, drag.itemId);
    if (regionId) emit(this, "region-move", { itemId: drag.itemId, regionId });
  }

  /** In the capture phase, so that the shell does not take the key as "deselect". */
  private cancelDragOnEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !this.drag) return;
    event.preventDefault();
    this.cancelDrag();
  };

  private onSlotClick(regionId: string): void {
    if (this.suppressClick) return;
    const exists = this.layout?.regions.some(({ id }) => id === regionId);
    if (!exists) return;
    emit(this, "region-select", { regionId });
  }

  private renderCell(
    frame: ItemFrame,
    index: number,
    layout: GridLayout
  ): TemplateResult {
    const cell = this.cellAt(index, layout);
    const inJoin = this.isInJoin(cell);
    const classes = [
      "cell",
      this.isCorner(cell) ? "corner" : "",
      inJoin ? "in-rectangle" : "",
      this.isInJoinedRegion(cell, layout) ? "joined" : "",
      inJoin && this.joinIsInvalid(layout) ? "invalid" : "",
    ].join(" ");
    return html`
      <button
        type="button"
        class=${classes}
        style=${styleMap(boxStyle(frame))}
        aria-label=${strings.basic.cell(cell.row + 1, cell.column + 1)}
        @pointerenter=${() => this.hoverCell(cell)}
        @click=${() => this.onCellClick(cell, layout)}
        @dblclick=${() => this.onCellDoubleClick(cell, layout)}
      ></button>
    `;
  }

  /** A region of the layout: its letter, and how many cells wide and high it is. */
  private renderOutline(
    frames: LayoutFrames,
    region: GridRegion,
    index: number
  ): TemplateResult | typeof nothing {
    const frame = frames.regions.find(
      (candidate) => candidate.id === region.id
    );
    if (!frame) return nothing;
    const selected = region.id === this.selectedRegionId;
    return html`
      <div
        class="outline ${selected ? "selected" : ""}"
        style=${styleMap(boxStyle(frame))}
      >
        ${this.renderExampleBadge(this.placedWidget(region.id))}
        <span class="letter">${regionLetter(index)}</span>
        <span class="size">
          ${strings.basic.regionSize(region.columnSpan, region.rowSpan)}
        </span>
      </div>
    `;
  }

  private renderLayoutStep(
    frames: LayoutFrames,
    layout: GridLayout
  ): TemplateResult {
    return html`
      ${this.placed?.layout?.regions.map((region, index) =>
        this.renderOutline(frames, region, index)
      )}
      ${frames.cells.map((frame, index) =>
        this.renderCell(frame, index, layout)
      )}
      ${this.renderStatus(layout)}
    `;
  }

  /** What to do next while a region is being drawn. */
  private statusMessage(layout: GridLayout): string | undefined {
    if (this.corner) {
      const invalid = this.joinIsInvalid(layout);
      return invalid ? strings.basic.joinInvalid : strings.basic.joinStarted;
    }
    return undefined;
  }

  private renderStatus(layout: GridLayout): TemplateResult | typeof nothing {
    const message = this.statusMessage(layout);
    if (!message) return nothing;
    return html`
      <div class="status" role="status">${message}</div>
    `;
  }

  private placedWidget(regionId: string): WidgetItem | undefined {
    return widgetInRegion(this.placed ?? this.dashboard, regionId);
  }

  private renderExampleBadge(
    widget?: WidgetItem
  ): TemplateResult | typeof nothing {
    if (!widget || !this.exampleItems.includes(widget.id)) return nothing;
    return html`
      <ods-example-badge></ods-example-badge>
    `;
  }

  /** An empty region says so; a filled one names its widget while it is selected. */
  private renderSlotContent(
    regionId: string,
    letter: string
  ): TemplateResult | typeof nothing {
    const widget = this.placedWidget(regionId);
    if (!widget) {
      return html`
        <span class="slot-empty">
          <span class="letter">${letter}</span>
          <span>${strings.basic.emptyRegion}</span>
        </span>
      `;
    }
    return html`
      ${this.renderExampleBadge(widget)}
      ${
        regionId === this.selectedRegionId
          ? html`
              <span class="slot-label">${widget.name}</span>
            `
          : nothing
      }
    `;
  }

  /** What a drop on this region does. */
  private renderDropHint(widget: WidgetItem | undefined): TemplateResult {
    const { moveHere, swapWith } = strings.basic;
    return html`
      <span class="drop-hint">
        ${widget ? swapWith(widget.name) : moveHere}
      </span>
    `;
  }

  /** The widget being dragged, as an outline with its name under the pointer. */
  private renderGhost(frames: LayoutFrames): TemplateResult | typeof nothing {
    const { drag } = this;
    if (!drag) return nothing;
    const region = frames.regions.find(
      ({ id }) => this.placedWidget(id)?.id === drag.itemId
    );
    if (!region) return nothing;
    const frame = { ...region, x: region.x + drag.dx, y: region.y + drag.dy };
    return html`
      <div class="ghost" style=${styleMap(boxStyle(frame))}>
        <span class="slot-label">${this.placedWidget(region.id)?.name}</span>
      </div>
    `;
  }

  private renderSlot(
    frame: ItemFrame,
    regionId: string,
    letter: string
  ): TemplateResult {
    const widget = this.placedWidget(regionId);
    const empty = !widget;
    const selected = regionId === this.selectedRegionId;
    const target = regionId === this.drag?.targetId;
    const classes = [
      "slot",
      target ? "target" : "",
      widget && widget.id === this.drag?.itemId ? "dragged" : "",
      empty ? "empty" : "",
      selected ? "selected" : "",
    ].join(" ");
    return html`
      <button
        type="button"
        class=${classes}
        data-region-id=${regionId}
        style=${styleMap(boxStyle(frame))}
        aria-label=${strings.basic.region(letter)}
        aria-pressed=${selected ? "true" : "false"}
        @click=${() => this.onSlotClick(regionId)}
        @pointerdown=${(event: PointerEvent) => {
          if (widget) this.onSlotPointerDown(event, widget.id);
        }}
      >
        ${
          target
            ? this.renderDropHint(widget)
            : this.renderSlotContent(regionId, letter)
        }
      </button>
    `;
  }

  private renderWidgetsStep(frames: LayoutFrames): TemplateResult {
    return html`
      ${frames.regions.map((region, index) =>
        this.renderSlot(region, region.id, regionLetter(index))
      )}
      ${this.renderGhost(frames)}
      <div class="move-message" role="status">${this.moveMessage}</div>
    `;
  }

  protected render(): TemplateResult | typeof nothing {
    const layout = this.layout;
    const frames = this.frames;
    if (!layout || !frames) return nothing;
    return this.step === "layout"
      ? this.renderLayoutStep(frames, layout)
      : this.renderWidgetsStep(frames);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-region-layer": OdsRegionLayer;
  }
}
