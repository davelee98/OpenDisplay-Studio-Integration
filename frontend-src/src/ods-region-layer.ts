import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import { widgetInRegion } from "./basic-ops";
import { elementAt } from "./dom";
import { gridFitsDisplay } from "./divider-move";
import { emit } from "./events";
import type { BasicStep, OdsEvent } from "./events";
import type { FocusSource } from "./focus-source";
import {
  canBreakUp,
  canMerge,
  isInside,
  letterOfRegion,
  rectangleAround,
  regionLetter,
  regionAt,
  type CellPosition,
  type CellRectangle,
} from "./grid-layout";
import { isFinger, trackPointerGesture } from "./pointer-gesture";
import { isSplit, partsOf, regionIdsOf } from "./region-splits";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import "./ods-divider-layer";
import type { OdsDividerLayer } from "./ods-divider-layer";
import type {
  Dashboard,
  GridLayout,
  GridRegion,
  ItemFrame,
  LayoutFrames,
  LayoutLimits,
  PlacedLayout,
  WidgetDefinition,
  WidgetItem,
} from "./types";

const DRAG_THRESHOLD = 4;

/** The room on the screen that a size in pixels needs across, and below its letter. */
const SIZE_WIDTH = 64;
const LETTER_AND_SIZE_HEIGHT = 56;

/** What can be clicked to join regions: a cell, or a part of a region that was split. */
interface JoinTarget extends CellRectangle {
  /** A part stands for all cells of the region that was split. */
  partId?: string;
}

const isSameTarget = (first?: JoinTarget, second?: JoinTarget): boolean =>
  first?.row === second?.row &&
  first?.column === second?.column &&
  first?.partId === second?.partId;

/** A target with its place on the display and its name. */
interface PlacedTarget {
  target: JoinTarget;
  frame: ItemFrame;
  label: string;
}

/** The same for the same part or cell, however the others change. */
const keyOf = ({ partId, row, column }: JoinTarget): string =>
  partId ?? `${row},${column}`;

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
      /* The display can have any color, so they bring their own. */
      .outline .letter,
      .size {
        padding: 0 calc(5px * var(--ui, 1));
        border-radius: calc(5px * var(--ui, 1));
        background: var(--studio-surface);
      }
      .size {
        color: var(--studio-muted);
        font: calc(10px * var(--ui, 1)) var(--code-font-family, monospace);
        white-space: nowrap;
      }
      /* In a small region the size that changes counts more than the letter. */
      .cramped .letter {
        display: none;
      }
      .cramped .size {
        line-height: 1;
      }
      .upright .size {
        writing-mode: vertical-rl;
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
        --empty-in-use: color-mix(
          in srgb,
          var(--studio-accent) 14%,
          var(--studio-surface)
        );
        border: calc(1px * var(--ui, 1)) dashed var(--studio-accent);
        background: color-mix(in srgb, var(--studio-surface) 70%, transparent);
      }
      .slot.empty:hover {
        background: var(--empty-in-use);
        box-shadow: none;
      }
      .slot.selected {
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        box-shadow: none;
      }
      .slot.empty.selected {
        background: var(--empty-in-use);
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
      /* At the top, because the zoom bar can cover the bottom of the display. */
      .status {
        position: absolute;
        z-index: 3;
        top: calc(8px * var(--ui, 1));
        left: 50%;
        box-sizing: border-box;
        width: max-content;
        max-width: calc(100% - 16px * var(--ui, 1));
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        border-radius: calc(12px * var(--ui, 1));
        background: var(--studio-text);
        color: var(--studio-surface);
        font-size: calc(12px * var(--ui, 1));
        overflow-wrap: anywhere;
        text-align: center;
        transform: translateX(-50%);
      }
      /* It stays there for screen readers, which only tell what changes in it. */
      .status.idle {
        opacity: 0;
      }
      .cancel {
        position: static;
        margin-inline-start: calc(6px * var(--ui, 1));
        border: 0;
        color: inherit;
        font: inherit;
        font-weight: 700;
        text-decoration: underline;
        /* It can appear under the pointer, where the second press of a double click is
           still meant for the region below it. */
        animation: let-press-through 500ms;
      }
      @keyframes let-press-through {
        from,
        to {
          pointer-events: none;
        }
      }
    `,
  ];

  @property({ attribute: false }) public dashboard!: Dashboard;
  @property({ attribute: false }) public frames?: PlacedLayout;
  @property({ attribute: false }) public limits?: LayoutLimits;
  @property({ attribute: false }) public widgets: WidgetDefinition[] = [];
  @property() public step: BasicStep = "layout";
  /** How many screen pixels a pixel of the display has. */
  @property({ type: Number }) public zoom = 1;
  @property() public selectedRegionId = "";

  /** Where the widget moved last went, for a screen reader. */
  @property() public moveMessage = "";
  @property({ attribute: false }) public focusSource!: FocusSource;
  /** Whether a press moves the view, so that no widget is dragged. */
  @property({ attribute: false }) public movesView!: (
    event: PointerEvent
  ) => boolean;

  /** The first corner of a region being drawn. */
  @state() private corner?: JoinTarget;
  /** The target under the pointer or with the focus; with a corner set, the second corner. */
  @state() private hover?: JoinTarget;

  @state() private drag?: WidgetDrag;
  /** Whether the outlines show their pixels, because a divider is being moved. */
  @state() private showsPixels = false;
  @query("ods-divider-layer") private dividers?: OdsDividerLayer;
  private stopGesture?: () => void;
  /** A click that ends a drag selects nothing. */
  private suppressClick = false;
  /** Whether the focus was on a cell, a part or the button that stops joining. */
  private hadFocus = false;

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
    if (changed.has("step")) {
      this.cancelDrag();
    }
    if (!this.showsDividers) this.showsPixels = false;
    if (this.framesMatchLayout()) this.placed = this.dashboard;
    const focused = this.shadowRoot?.activeElement;
    this.hadFocus = focused?.matches(".cell, .cancel") ?? false;
  }

  /**
   * Joining and breaking up take cells and parts away, maybe the one with the focus. The
   * focus then goes to the selected region, which is the one that they became.
   */
  private keepFocusOnRegion(before: Dashboard | undefined): void {
    if (!this.hadFocus) return;
    const isLost = !this.shadowRoot?.activeElement;
    if (!isLost && !this.gridChanged(before)) return;
    const targets = [...this.renderRoot.querySelectorAll<HTMLElement>(".cell")];
    const selected = targets.find(
      ({ dataset }) => dataset.region === this.selectedRegionId
    );
    if (selected) this.focusSource.moveTo(selected);
  }

  /** The focus goes with the widget that was moved, so the next key moves it on. */
  protected updated(changed: PropertyValues<this>): void {
    this.refreshTarget();
    this.keepFocusOnRegion(changed.get("dashboard"));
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
    const ids = regionIdsOf(layout);
    return (
      frames.cells.length === layout.columns * layout.rows &&
      placedIds.size === ids.length &&
      ids.every((id) => placedIds.has(id))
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

  private hoverTarget(target: JoinTarget): void {
    this.hover = target;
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

  /** The cells from the first corner to the one under the pointer. */
  private get joining(): CellRectangle | undefined {
    if (!this.corner || !this.hover) return undefined;
    return rectangleAround(this.corner, this.hover);
  }

  /** The parts of one region have the same cells, so they count once there are two of them. */
  private isInJoin(target: JoinTarget): boolean {
    const join = this.joining;
    if (isSameTarget(this.corner, this.hover)) {
      return isSameTarget(this.corner, target);
    }
    return join !== undefined && isInside(target, join);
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
    if (!join || isSameTarget(this.corner, this.hover)) return false;
    return !canMerge(layout, join);
  }

  private regionIdAt(
    target: JoinTarget,
    layout: GridLayout
  ): string | undefined {
    return target.partId ?? regionAt(layout, target)?.id;
  }

  private onTargetClick(target: JoinTarget, layout: GridLayout): void {
    // The cells on the canvas are still those of the grid before.
    if (!this.framesMatchLayout()) return;
    if (!this.corner) {
      const regionId = this.regionIdAt(target, layout);
      // The lines go away now, and could not end their drag any more.
      this.dividers?.cancelDrag();
      this.corner = target;
      if (regionId) emit(this, "region-select", { regionId });
      return;
    }
    const rectangle = rectangleAround(this.corner, target);
    if (isSameTarget(this.corner, target)) {
      this.stopJoining();
      return;
    }
    if (!canMerge(layout, rectangle)) return;
    this.stopJoining();
    emit(this, "regions-merge", { rectangle });
  }

  /** Double-clicking a joined or split region breaks it up. */
  private onTargetDoubleClick(target: JoinTarget, layout: GridLayout): void {
    if (!this.framesMatchLayout()) return;
    const region = regionAt(layout, target);
    const regionId = this.regionIdAt(target, layout);
    if (region && regionId && canBreakUp(layout, region)) {
      this.stopJoining();
      emit(this, "region-break-up", { regionId });
    }
  }

  /** Ends a drag, or a press that would become one, without moving the widget. */
  public cancelDrag(): void {
    // After a drag the gesture goes on, so that letting go is not taken for a click.
    if (!this.drag) this.stopGesture?.();
    this.drag = undefined;
    this.dividers?.cancelDrag();
  }

  private onSlotPointerDown(
    event: PointerEvent,
    itemId: string,
    isSelected: boolean
  ): void {
    if (event.button !== 0 || this.movesView(event)) return;
    if (isFinger(event)) {
      // It drags only what is selected. Everywhere else the canvas moves the view.
      if (!isSelected) return;
      event.stopPropagation();
    }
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
    const { layout } = this;
    if (!layout || !regionIdsOf(layout).includes(regionId)) return;
    emit(this, "region-select", { regionId });
  }

  private renderTarget(
    { target, frame, label }: PlacedTarget,
    layout: GridLayout
  ): TemplateResult {
    const inJoin = this.isInJoin(target);
    const isCorner =
      this.corner !== undefined && isSameTarget(this.corner, target);
    const isPart = target.partId !== undefined;
    const classes = [
      "cell",
      isCorner ? "corner" : "",
      inJoin ? "in-rectangle" : "",
      isPart || this.isInJoinedRegion(target, layout) ? "joined" : "",
      inJoin && this.joinIsInvalid(layout) ? "invalid" : "",
    ].join(" ");
    return html`
      <button
        type="button"
        class=${classes}
        style=${styleMap(boxStyle(frame))}
        aria-label=${label}
        data-region=${this.regionIdAt(target, layout) ?? nothing}
        @pointerenter=${() => this.hoverTarget(target)}
        @focus=${() => this.hoverTarget(target)}
        @click=${() => this.onTargetClick(target, layout)}
        @dblclick=${() => this.onTargetDoubleClick(target, layout)}
      ></button>
    `;
  }

  /** How the size in pixels fits into a small region: alone, and upright in a narrow one. */
  private pixelsClass({ width, height }: ItemFrame): string {
    if (!this.showsPixels) return "";
    const isNarrow = width * this.zoom < SIZE_WIDTH;
    const isShort = height * this.zoom < LETTER_AND_SIZE_HEIGHT;
    if (isNarrow && height > width) return "cramped upright";
    return isNarrow || isShort ? "cramped" : "";
  }

  /** The parts of a split region, from top to bottom and from left to right. */
  private placedParts(
    block: GridRegion,
    frames: LayoutFrames,
    layout: GridLayout
  ): PlacedTarget[] {
    const { row, column, rowSpan, columnSpan } = block;
    const ids = regionIdsOf(layout);
    const parts = partsOf(layout, [block]);
    return frames.regions
      .filter(({ id }) => parts.has(id))
      .sort((first, second) => first.y - second.y || first.x - second.x)
      .map((frame) => {
        const target = { row, column, rowSpan, columnSpan, partId: frame.id };
        const letter = regionLetter(ids.indexOf(frame.id));
        return { target, frame, label: strings.basic.region(letter) };
      });
  }

  /** The cells of the grid; the parts of a split region take the place of its cells. */
  private placedTargets(
    frames: LayoutFrames,
    layout: GridLayout
  ): PlacedTarget[] {
    return frames.cells.flatMap((frame, index) => {
      const cell = this.cellAt(index, layout);
      const { row, column } = cell;
      const block = regionAt(layout, cell);
      if (block && isSplit(layout, block)) {
        const isFirst = block.row === row && block.column === column;
        return isFirst ? this.placedParts(block, frames, layout) : [];
      }
      const target = { row, column, rowSpan: 1, columnSpan: 1 };
      const label = strings.basic.cell(row + 1, column + 1);
      return [{ target, frame, label }];
    });
  }

  /** Each keeps its element while others come and go, and with it the focus. */
  private renderTargets(frames: LayoutFrames, layout: GridLayout): unknown {
    return repeat(
      this.placedTargets(frames, layout),
      ({ target }) => keyOf(target),
      (placed) => this.renderTarget(placed, layout)
    );
  }

  /**
   * How many cells wide and high a region is; the parts of a split one have no cells. While a
   * divider is moved it is the size in pixels.
   */
  private renderRegionSize(
    layout: GridLayout,
    regionId: string,
    frame: ItemFrame
  ): TemplateResult | typeof nothing {
    if (this.showsPixels) {
      return html`
        <span class="size">
          ${strings.basic.regionPixels(frame.width, frame.height)}
        </span>
      `;
    }
    const region = layout.regions.find(({ id }) => id === regionId);
    if (!region || isSplit(layout, region)) return nothing;
    return html`
      <span class="size">
        ${strings.basic.regionSize(region.columnSpan, region.rowSpan)}
      </span>
    `;
  }

  /** A region of the layout: its letter and its size. */
  private renderOutline(
    frames: LayoutFrames,
    layout: GridLayout,
    regionId: string,
    index: number
  ): TemplateResult | typeof nothing {
    const frame = frames.regions.find(({ id }) => id === regionId);
    if (!frame) return nothing;
    const selected = regionId === this.selectedRegionId ? "selected" : "";
    return html`
      <div
        class="outline ${selected} ${this.pixelsClass(frame)}"
        style=${styleMap(boxStyle(frame))}
      >
        <span class="letter">${regionLetter(index)}</span>
        ${this.renderRegionSize(layout, regionId, frame)}
      </div>
    `;
  }

  private onDividerActive(event: OdsEvent<"divider-active">): void {
    this.showsPixels = event.detail.active;
  }

  /** There are no dividers to move while a second cell is being chosen. */
  private get showsDividers(): boolean {
    const { frames, dashboard } = this;
    if (this.step !== "layout" || this.corner || !frames) return false;
    return gridFitsDisplay(frames, dashboard.display);
  }

  private renderDividers(
    placed: PlacedLayout
  ): TemplateResult | typeof nothing {
    if (!this.showsDividers) return nothing;
    return html`
      <ods-divider-layer
        .dashboard=${this.dashboard}
        .placed=${placed}
        .widgets=${this.widgets}
        .maxSize=${this.limits?.maxSize ?? 0}
        .movesView=${this.movesView}
        @divider-active=${this.onDividerActive}
      ></ods-divider-layer>
    `;
  }

  private renderLayoutStep(
    frames: PlacedLayout,
    layout: GridLayout
  ): TemplateResult {
    const placed = this.placed?.layout;
    return html`
      ${
        placed &&
        regionIdsOf(placed).map((id, index) =>
          this.renderOutline(frames, placed, id, index)
        )
      }
      ${this.renderTargets(frames, layout)} ${this.renderDividers(frames)}
      ${this.renderStatus(layout)}
    `;
  }

  /** What to do next while a region is being drawn. */
  private statusMessage(layout: GridLayout): string | undefined {
    if (this.corner) {
      if (this.joinIsInvalid(layout)) return strings.basic.joinInvalid;
      const regionId = this.regionIdAt(this.corner, layout);
      return strings.basic.joinStarted(letterOfRegion(layout, regionId));
    }
    return undefined;
  }

  private renderCancelJoin(): TemplateResult {
    return html`
      <button type="button" class="cancel" @click=${this.stopJoining}>
        ${strings.basic.cancelJoin}
      </button>
    `;
  }

  private renderStatus(layout: GridLayout): TemplateResult {
    const message = this.statusMessage(layout);
    return html`
      <div class="status ${message ? "" : "idle"}">
        <span role="status">${message}</span>
        ${message ? this.renderCancelJoin() : nothing}
      </div>
    `;
  }

  private placedWidget(regionId: string): WidgetItem | undefined {
    return widgetInRegion(this.placed ?? this.dashboard, regionId);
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
    if (regionId !== this.selectedRegionId) return nothing;
    return html`
      <span class="slot-label">${widget.name}</span>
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
          if (widget) this.onSlotPointerDown(event, widget.id, selected);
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
      <div class="only-spoken" role="status">${this.moveMessage}</div>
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
