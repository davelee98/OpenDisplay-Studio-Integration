import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";
import { widgetInRegion } from "./basic-ops";
import {
  dividerKey,
  dragTarget,
  handleAt,
  keyTarget,
  movedPieces,
  planDivider,
  positionOf,
  stopAt,
  withDividerAt,
  type DividerPlan,
  type DividerTarget,
  type Need,
  type WidgetNeed,
} from "./divider-move";
import { emit } from "./events";
import { regionLetter } from "./grid-layout";
import { isFinger, trackPointerGesture } from "./pointer-gesture";
import { regionIdsOf } from "./region-splits";
import { strings } from "./strings";
import { baseStyles } from "./studio-styles";
import type {
  Dashboard,
  GridLayout,
  ItemFrame,
  LayoutDivider,
  PlacedLayout,
  WidgetDefinition,
} from "./types";

const DRAG_THRESHOLD = 3;

/** The keys that move a divider with these parts beside it, and which way. */
const KEY_STEPS = {
  columns: { ArrowLeft: -1, ArrowRight: 1 },
  rows: { ArrowUp: -1, ArrowDown: 1 },
} as const;

/** A divider that was moved, and the places it was moved between. */
interface Move {
  key: string;
  /** Every place is worked out from where the divider began, so nothing adds up. */
  plan: DividerPlan;
  position: number;
  layout: GridLayout;
  /** Why it goes no further. */
  need?: Need;
  /** The dashboard that the move began with. */
  from: Dashboard;
  /** A drag changes the dashboard when it ends, a key at once. */
  isDrag: boolean;
}

/** What a move goes by. */
type MoveBasis = Pick<Dashboard, "layout" | "items" | "display">;

const isSame = (first: unknown, second: unknown): boolean =>
  first === second || JSON.stringify(first) === JSON.stringify(second);

/**
 * The dividers between the regions of a basic dashboard, on the Layout tab. They are dragged, or
 * moved with the arrow keys. The line follows at once; the regions follow when the backend has
 * placed them.
 */
@customElement("ods-divider-layer")
export class OdsDividerLayer extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        --grip: calc(12px * var(--ui, 1));
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      .divider {
        position: absolute;
        inset: 0;
        outline: none;
      }
      .piece {
        position: absolute;
        pointer-events: auto;
        touch-action: none;
      }
      .columns .piece {
        min-width: var(--grip);
        transform: translateX(-50%);
        cursor: col-resize;
      }
      .rows .piece {
        min-height: var(--grip);
        transform: translateY(-50%);
        cursor: row-resize;
      }
      .line,
      .handle,
      .stop {
        position: absolute;
        transform: translate(-50%, -50%);
      }
      .columns .line,
      .columns .handle,
      .columns .stop {
        top: var(--handle-at);
        left: 50%;
      }
      .rows .line,
      .rows .handle,
      .rows .stop {
        top: 50%;
        left: var(--handle-at);
      }
      .handle {
        border-radius: 999px;
        background: var(--studio-accent);
      }
      .columns .handle {
        width: calc(4px * var(--ui, 1));
        height: min(calc(28px * var(--ui, 1)), var(--handle-at));
      }
      .rows .handle {
        width: min(calc(28px * var(--ui, 1)), var(--handle-at));
        height: calc(4px * var(--ui, 1));
      }
      /* The whole line shows which regions move with it. */
      .line {
        background: var(--studio-accent);
        opacity: 0;
      }
      .columns .line {
        top: 50%;
        width: calc(4px * var(--ui, 1));
        height: 100%;
      }
      .rows .line {
        left: 50%;
        width: 100%;
        height: calc(4px * var(--ui, 1));
      }
      .divider:hover .line,
      .divider:focus .line,
      .divider.dragged .line {
        opacity: 1;
      }
      .divider:focus-visible .line {
        outline: calc(2px * var(--ui, 1)) solid var(--studio-text);
        outline-offset: calc(1px * var(--ui, 1));
      }
      .stop,
      .status {
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        border-radius: calc(12px * var(--ui, 1));
        font-size: calc(12px * var(--ui, 1));
      }
      .stop {
        background: var(--studio-accent);
        color: var(--studio-on-accent, #fff);
        white-space: nowrap;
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
        overflow-wrap: anywhere;
        text-align: center;
        background: var(--studio-text);
        color: var(--studio-surface);
        transform: translateX(-50%);
      }
      /* It stays there for screen readers, which only tell what changes in it. */
      .status:empty {
        opacity: 0;
      }
    `,
  ];

  @property({ attribute: false }) public dashboard!: Dashboard;
  /** Where the backend placed the layout, which can be one of a moment ago. */
  @property({ attribute: false }) public placed!: PlacedLayout;
  @property({ attribute: false }) public widgets: WidgetDefinition[] = [];
  /** The largest share that the backend takes. */
  @property({ type: Number }) public maxSize = 0;
  /** Whether a press moves the view, so that no divider is dragged. */
  @property({ attribute: false }) public movesView!: (
    event: PointerEvent
  ) => boolean;

  @state() private move?: Move;
  @state() private focusedKey = "";
  private plans = new Map<string, DividerPlan>();
  private stopGesture?: () => void;
  /** The dashboard that the pointer went down on, until it is let go. */
  private pressedOn?: Dashboard;
  private wasActive = false;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("keydown", this.cancelDragOnEscape, true);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("keydown", this.cancelDragOnEscape, true);
    this.cancelDrag();
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("dashboard")) this.endOutdatedMove();
    if (
      changed.has("placed") ||
      changed.has("dashboard") ||
      changed.has("widgets")
    ) {
      this.plans = new Map(
        this.placed.dividers.map((divider) => [
          dividerKey(divider),
          planDivider(this.placed, divider, this.needOf),
        ])
      );
    }
  }

  protected updated(): void {
    const active = this.activeKey !== "";
    if (active === this.wasActive) return;
    this.wasActive = active;
    emit(this, "divider-active", { active });
  }

  /** The divider that is dragged, or else the one with the focus. */
  private get activeKey(): string {
    return this.move?.isDrag ? this.move.key : this.focusedKey;
  }

  private isStillOf({ layout, items, display }: MoveBasis): boolean {
    const { dashboard } = this;
    return (
      isSame(layout, dashboard.layout) &&
      isSame(items, dashboard.items) &&
      isSame(display, dashboard.display)
    );
  }

  /** What was planned for another layout, or what undo changed under the pointer, is over. */
  private endOutdatedMove(): void {
    if (this.pressedOn && !this.isStillOf(this.pressedOn)) this.cancelDrag();
    const { move } = this;
    if (!move || move.isDrag) return;
    const moved = { ...move.from, layout: move.layout };
    if (!this.isStillOf(moved)) this.move = undefined;
  }

  private needOf = (regionId: string): WidgetNeed | undefined => {
    const item = widgetInRegion(this.dashboard, regionId);
    const definition = this.widgets.find(({ id }) => id === item?.widget.type);
    return item && definition
      ? { name: item.name, ...definition.layout.minSize }
      : undefined;
  };

  /**
   * What a move starts from. While the backend still places another layout there is nothing to
   * start from, except for the divider that made that layout.
   */
  private planFor(key: string): DividerPlan | undefined {
    if (this.move?.key === key) return this.move.plan;
    return isSame(this.placed.layout, this.dashboard.layout)
      ? this.plans.get(key)
      : undefined;
  }

  /** Where a divider is, also when the backend has not placed it there yet. */
  private positionNow(key: string, plan: DividerPlan): number {
    return this.move?.key === key ? this.move.position : plan.position;
  }

  private moveOf(
    key: string,
    plan: DividerPlan,
    { position, need }: DividerTarget,
    isDrag: boolean
  ): Move {
    const layout = withDividerAt(plan, position, this.maxSize);
    const from = this.move?.key === key ? this.move.from : this.dashboard;
    return { key, plan, position, need, layout, from, isDrag };
  }

  private onKeyDown(event: KeyboardEvent, divider: LayoutDivider): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const steps: Partial<Record<string, 1 | -1>> = KEY_STEPS[divider.direction];
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const key = dividerKey(divider);
    const plan = this.planFor(key);
    if (!plan || this.move?.isDrag) return;
    const from = this.positionNow(key, plan);
    const target = keyTarget(plan, from, step, event.shiftKey);
    this.move = this.moveOf(key, plan, target, false);
    if (target.position === from) return;
    const { layout } = this.move;
    const press = { divider: key, isHeld: event.repeat };
    emit(this, "divider-move", { layout, press });
  }

  private onPointerDown(event: PointerEvent, divider: LayoutDivider): void {
    if (event.button !== 0 || this.movesView(event)) return;
    const key = dividerKey(divider);
    const plan = this.planFor(key);
    if (!plan) return;
    // A line is thin, so a finger on it means it and not the view.
    if (isFinger(event)) event.stopPropagation();
    const from = this.positionNow(key, plan);
    // The pointer keeps its shape, and the cells below do not light up.
    if (event.currentTarget instanceof Element) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    this.stopGesture?.();
    this.pressedOn = this.dashboard;
    this.stopGesture = trackPointerGesture({
      origin: event,
      threshold: DRAG_THRESHOLD,
      onActivate: () => {
        this.move = {
          ...this.moveOf(key, plan, { position: from }, true),
          from: this.dashboard,
        };
      },
      onMove: (pointer) => {
        const wanted = from + this.distance(event, pointer, divider);
        // As for elements, a modifier turns the pull off.
        const isFree = pointer.altKey || pointer.ctrlKey || pointer.metaKey;
        this.dragTo(dragTarget(plan, wanted, !isFree));
      },
      onEnd: (_, activated) => {
        this.pressedOn = undefined;
        if (activated) this.drop();
      },
      onCancel: () => this.cancelDrag(),
    });
  }

  /** How far the pointer went across the divider, in display pixels. */
  private distance(
    from: PointerEvent,
    to: PointerEvent,
    { direction }: LayoutDivider
  ): number {
    const zoom = this.getBoundingClientRect().width / this.offsetWidth;
    const distance =
      direction === "columns"
        ? to.clientX - from.clientX
        : to.clientY - from.clientY;
    return distance / zoom;
  }

  private dragTo(target: DividerTarget): void {
    const { move } = this;
    if (!move?.isDrag) return;
    this.move = this.moveOf(move.key, move.plan, target, true);
    if (target.position !== move.position) {
      emit(this, "divider-drag", { layout: this.move.layout });
    }
  }

  private drop(): void {
    const { move } = this;
    if (!move?.isDrag) return;
    const { layout, from } = move;
    if (isSame(layout, from.layout)) {
      this.cancelDrag();
      return;
    }
    this.move = { ...move, isDrag: false, need: undefined };
    emit(this, "divider-move", { layout });
  }

  /** Ends a drag, or a press that would become one, with nothing changed. */
  public cancelDrag(): void {
    this.stopGesture?.();
    this.stopGesture = undefined;
    this.pressedOn = undefined;
    if (!this.move?.isDrag) return;
    this.move = undefined;
    emit(this, "divider-drag", {});
  }

  /** In the capture phase, so that the shell does not take the key as "deselect". */
  private cancelDragOnEscape = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !this.move?.isDrag) return;
    event.preventDefault();
    this.cancelDrag();
  };

  private labelOf(divider: LayoutDivider): string {
    const { betweenColumns, betweenRows, betweenRegions } = strings.basic;
    if ("line" in divider) {
      const between =
        divider.direction === "columns" ? betweenColumns : betweenRows;
      return between(divider.line, divider.line + 1);
    }
    const { layout } = this.placed;
    const ids = regionIdsOf(layout);
    const split = layout.splits?.find(
      ({ newRegion }) => newRegion === divider.newRegion
    );
    return betweenRegions(
      regionLetter(ids.indexOf(split?.region ?? "")),
      regionLetter(ids.indexOf(divider.newRegion))
    );
  }

  private valueText(
    { divider, before, after, position }: DividerPlan,
    now: number
  ): string {
    const { leftAndRight, aboveAndBelow } = strings.basic;
    const sizes =
      divider.direction === "columns" ? leftAndRight : aboveAndBelow;
    const change = now - position;
    return sizes(before + change, after - change);
  }

  /** In the middle of the gap, because what takes the pointer is wider than a small gap. */
  private pieceStyle(
    divider: LayoutDivider,
    piece: ItemFrame,
    index: number
  ): Record<string, string> {
    const { x, y, width, height } = piece;
    const isColumns = divider.direction === "columns";
    const handle = handleAt(this.placed, divider, divider.pieces[index]);
    return {
      left: `${isColumns ? x + width / 2 : x}px`,
      top: `${isColumns ? y : y + height / 2}px`,
      width: `${width}px`,
      height: `${height}px`,
      "--handle-at": `${handle}px`,
    };
  }

  /** Which part of the whole the divider is at, such as 1/3. */
  private renderStop(
    plan: DividerPlan,
    position: number
  ): TemplateResult | typeof nothing {
    const stop = stopAt(plan, position);
    if (!stop) return nothing;
    return html`
      <span class="stop">${stop.numerator}/${stop.denominator}</span>
    `;
  }

  private renderDivider(divider: LayoutDivider): TemplateResult | undefined {
    const key = dividerKey(divider);
    const move = this.move?.key === key ? this.move : undefined;
    const plan = move?.plan ?? this.plans.get(key);
    if (!plan) return undefined;
    const position = move?.position ?? plan.position;
    // Where the backend placed it last can be behind where it is now.
    const placedAt = positionOf(divider, this.placed.layout.gap);
    const pieces = movedPieces(divider, position - placedAt);
    const isActive = key === this.activeKey;
    return html`
      <div
        class="divider ${divider.direction} ${move?.isDrag ? "dragged" : ""}"
        role="separator"
        tabindex="0"
        aria-label=${this.labelOf(divider)}
        aria-orientation=${divider.direction === "columns" ? "vertical" : "horizontal"}
        aria-valuemin=${plan.lowest.position}
        aria-valuemax=${plan.highest.position}
        aria-valuenow=${position}
        aria-valuetext=${this.valueText(plan, position)}
        @keydown=${(event: KeyboardEvent) => this.onKeyDown(event, divider)}
        @focus=${() => this.onFocus(key)}
        @blur=${this.onBlur}
      >
        ${pieces.map(
          (piece, index) => html`
            <div
              class="piece"
              style=${styleMap(this.pieceStyle(divider, piece, index))}
              @pointerdown=${(event: PointerEvent) =>
                this.onPointerDown(event, divider)}
            >
              <span class="line"></span>
              <span class="handle"></span>
              ${isActive && index === 0 ? this.renderStop(plan, position) : nothing}
            </div>
          `
        )}
      </div>
    `;
  }

  private onFocus(key: string): void {
    this.focusedKey = key;
  }

  private onBlur(): void {
    this.focusedKey = "";
    if (this.move?.need) this.move = { ...this.move, need: undefined };
  }

  private needMessage(): string {
    const need = this.move?.need;
    if (!need) return "";
    const { widgetNeeds, partNeeds } = strings.basic;
    return need.name === undefined
      ? partNeeds(need.pixels)
      : widgetNeeds(need.name, need.pixels);
  }

  protected render(): TemplateResult {
    return html`
      ${repeat(this.placed.dividers, dividerKey, (divider) =>
        this.renderDivider(divider)
      )}
      <div class="status" role="status">${this.needMessage()}</div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-divider-layer": OdsDividerLayer;
  }
}
