import { type DesignPolicy } from "./design-policy";
import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { keyed } from "lit/directives/keyed.js";
import { styleMap } from "lit/directives/style-map.js";
import type { AlignTarget } from "./align-selection";
import {
  commandById,
  commandView,
  type CommandContext,
  type CommandId,
} from "./commands";
import { columnLines } from "./column-grid";
import { isPictureOf } from "./dashboards";
import {
  focusOnce,
  isAdditiveClick,
  isMacPlatform,
  leaveTree,
  usesSpace,
} from "./dom";
import { dropPlaceAt, isPictured, type DropPlace } from "./drop-place";
import { freeHandles, hasFullSide, isFullSize } from "./display-fill";
import { emit, type BasicStep, type OdsEvent } from "./events";
import type { FocusSource } from "./focus-source";
import {
  outwardRange,
  packageMinSize,
  resizeConstraints,
  workingArea,
} from "./geometry";
import type { Marker } from "./insertion-slot";
import {
  handleStyle,
  outlinedFrame,
  placedFrame,
  sizeBadgeGap,
  HIDDEN_OUTLINE,
  SMALLEST_FRAME,
  type Frame,
} from "./handle-areas";
import { layoutChoiceOf } from "./layout-controls";
import {
  layoutHandles,
  resizedInLayout,
  type LayoutHandle,
  type ResizeStart,
} from "./layout-resize";
import {
  boxBetween,
  marqueeSelection,
  dragPoint,
  moveSelection,
  movedGuides,
  movedSpacing,
  isZeroSized,
  moveTargets,
  placedBox,
  resizeWithSnapping,
  snapTargetsFor,
  selectionBox,
} from "./selection-gesture";
import {
  countItems,
  findItem,
  isAutomatic,
  isContainer,
  locate,
  selectionTarget,
  withOffsets,
  type MeasuredBox,
  type Offset,
  type Placed,
} from "./tree";
import {
  gesturesEnded,
  isFinger,
  trackPointerGesture,
} from "./pointer-gesture";
import {
  canAddPoint,
  editablePoints,
  insertPoint,
  midpoint,
  removePoint,
  type Point,
} from "./polygon-points";
import { hasZoomBar, roomForFit } from "./canvas-bars";
import { displayBox, shownArea } from "./framed-picture";
import type { Guide, SpacingMark, StickyState } from "./snapping";
import { itemLocks } from "./locks";
import { clamp } from "./math";
import { sizeMatching } from "./match-size";
import { measuredBox, type Measurement } from "./measured-box";
import { isResizable } from "./primitive-resize";
import type { ResizeHandle } from "./resize";
import {
  isTurnable,
  originPercent,
  pivotOf,
  ROTATION_KEY,
  rotationOf,
  turnByPointer,
  withRotation,
  type Position,
} from "./rotation";
import { baseStyles, blackOrWhiteOn } from "./studio-styles";
import { sizeContext } from "./size-rules";
import { strings } from "./strings";
import type {
  PreviewState,
  Dashboard,
  ItemBounds,
  LayoutLimits,
  PictureFit,
  PlacedLayout,
  PrimitiveDefinition,
  PrimitiveItem,
  StudioItem,
  WidgetDefinition,
} from "./types";
import { TouchView } from "./touch-view";
import {
  DEFAULT_VIEWPORT,
  fitViewport,
  isFitted,
  panBy,
  toggleFit,
  withZoom,
  wheelPixels,
  wheelViewport,
  zoomStep,
  type ShownArea,
  type Stage,
  type Viewport,
} from "./viewport";
import type { OdsRegionLayer } from "./ods-region-layer";
import "./ods-region-layer";
import "./ods-column-grid";
import "./ods-example-badge";
import "./ods-frame-cover";
import "./ods-zoom-bar";

const GESTURE_THRESHOLD = 3;
const MIDDLE_BUTTON = 1;
/**
 * The primary color shows on white by itself up to this luminance, about as well as the usual
 * blue. A lighter one has black beside it, so that one of the two shows on every color.
 */
const LIGHTEST_ACCENT_ON_WHITE = 0.36;
/** As far from black as from white: black text can be read above it, white text below it. */
const MIDDLE_LUMINANCE = 0.18;
/** So close to its side, in pixels of the screen, a container in a layout is not entered. */
const EDGE_OF_CONTAINER = 8;

/** A box in display pixels as percentages of the display, so it scales with the canvas. */
const percentBox = (
  box: ItemBounds,
  display: { width: number; height: number }
): Record<string, string> => ({
  left: `${(box.x / display.width) * 100}%`,
  top: `${(box.y / display.height) * 100}%`,
  width: `${(box.width / display.width) * 100}%`,
  height: `${(box.height / display.height) * 100}%`,
});

/** The commands of the arrange bar, in the order the bar shows them. */
const ALIGN_COMMANDS: CommandId[] = [
  "align-left",
  "align-center",
  "align-right",
  "align-top",
  "align-middle",
  "align-bottom",
];
const DISTRIBUTE_COMMANDS: CommandId[] = [
  "distribute-horizontal",
  "distribute-vertical",
];
const MATCH_COMMANDS: CommandId[] = ["match-width", "match-height"];
const ORDER_COMMANDS: CommandId[] = [
  "bring-to-front",
  "move-up",
  "move-down",
  "send-to-back",
];

/**
 * The canvas: the rendered PNG, an interaction overlay drawn from the backend's
 * bounds, and the viewport.
 */
@customElement("ods-canvas")
export class OdsCanvas extends LitElement {
  static styles = [
    baseStyles,
    css`
      :host {
        display: contents;
      }
      .workspace {
        min-width: 0;
        min-height: 0;
        display: grid;
        grid-template-rows: 42px 40px minmax(0, 1fr);
        background: var(--primary-background-color, #f4f6f8);
        color: var(--studio-text);
        overflow: hidden;
      }
      .workspace.basic {
        grid-template-rows: 42px minmax(0, 1fr);
      }
      .history-controls {
        flex: none;
        display: flex;
        align-items: center;
        gap: 2px;
        margin-inline-start: auto;
      }
      .history-controls button,
      .arrange-bar button {
        width: 30px;
        height: 30px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
      }
      .history-controls button:hover:not(:disabled),
      .arrange-bar button:hover:not(:disabled) {
        color: var(--studio-text);
        background: var(--secondary-background-color, #eef1f4);
      }
      .history-controls button:disabled,
      .arrange-bar button:disabled {
        cursor: default;
        opacity: 0.32;
      }
      .history-controls ha-icon,
      .arrange-bar ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
      .workspace-meta {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 16px;
        /* A scrollbar would take its height from the buttons. */
        overflow-x: auto;
        scrollbar-width: none;
        scroll-padding-inline: 8px;
        border-bottom: 1px solid var(--studio-border);
        color: var(--studio-muted);
        background: var(--studio-surface);
        font: 11px var(--code-font-family, monospace);
        white-space: nowrap;
        container-type: inline-size;
      }
      /* It stays on the page, so that a screen reader tells of a text that appears in it. */
      .work:empty {
        position: absolute;
      }
      /* It takes the room of what the panel says elsewhere too, so no button moves away. */
      .work:not(:empty) ~ :is(.layer-count, .padding) {
        display: none;
      }
      /*
       * Each width is what the longest language needs for all that is still shown. The layers
       * go first, because the structure panel counts them too.
       */
      @container (max-width: 950px) {
        .layer-count {
          display: none;
        }
      }
      @container (max-width: 870px) {
        .free .try-display span {
          display: none;
        }
      }
      @container (max-width: 715px) {
        .free .padding {
          display: none;
        }
      }
      @container (max-width: 620px) {
        .free .icon-if-narrow span,
        .basic .try-display span {
          display: none;
        }
      }
      @container (max-width: 480px) {
        .basic .padding {
          display: none;
        }
      }
      @container (max-width: 390px) {
        .basic .icon-if-narrow span {
          display: none;
        }
      }
      .tool-toggle {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 6px;
        min-height: 28px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--studio-surface);
        color: var(--studio-muted);
        font-size: 10px;
        line-height: 1;
        white-space: nowrap;
      }
      .arrange-bar {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 0 16px;
        /* A scrollbar would take its height from the buttons. */
        overflow-x: auto;
        scrollbar-width: none;
        scroll-padding-inline: 18px;
        border-bottom: 1px solid var(--studio-border);
        /* A shadow at an end that has more. At the end itself, a cover scrolls over it. */
        --cover: var(--studio-surface) 40%, transparent;
        --more: color-mix(in srgb, var(--studio-text) 45%, transparent);
        background:
          linear-gradient(to right, var(--cover)) left / 40px 100% local,
          linear-gradient(to left, var(--cover)) right / 40px 100% local,
          linear-gradient(to right, var(--more), transparent) left / 14px 100%
            scroll,
          linear-gradient(to left, var(--more), transparent) right / 14px 100%
            scroll,
          var(--studio-surface);
        background-repeat: no-repeat;
      }
      .arrange-bar button {
        flex: 0 1 30px;
        min-width: 22px;
      }
      .workspace.narrow .arrange-bar button {
        flex-shrink: 0;
      }
      /* Squeezed ones would be too small for a finger. */
      @media (pointer: coarse) {
        .arrange-bar button {
          flex-shrink: 0;
        }
      }
      .arrange-bar .separator {
        flex: none;
        width: 1px;
        height: 18px;
        margin: 0 8px;
        background: var(--studio-border);
      }
      .arrange-bar button[aria-pressed="true"] {
        color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .tool-toggle ha-icon {
        width: 14px;
        height: 14px;
        --mdc-icon-size: 14px;
      }
      .tool-toggle.active {
        color: var(--studio-accent);
        border-color: color-mix(
          in srgb,
          var(--studio-accent) 65%,
          var(--studio-border)
        );
        background: var(--studio-accent-soft);
      }
      .zoom-readout {
        min-width: 42px;
        text-align: right;
        color: var(--studio-text);
      }
      .canvas-stage {
        position: relative;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        overflow-anchor: none;
        overscroll-behavior: contain;
        touch-action: none;
        contain: layout paint;
        background-color: var(--secondary-background-color, #eef1f4);
        background-image: radial-gradient(
          circle,
          color-mix(in srgb, var(--studio-muted) 27%, transparent) 0.8px,
          transparent 0.9px
        );
        background-size: 18px 18px;
      }
      .canvas-stage.accepting-drop {
        box-shadow: inset 0 0 0 3px var(--studio-accent);
      }
      .canvas-viewport {
        position: absolute;
        left: 50%;
        top: 50%;
        transform-origin: center;
        overflow-anchor: none;
      }
      .view-drag,
      .view-drag .selection {
        cursor: grab;
      }
      .canvas {
        --line: calc(1px * var(--ui, 1));
        --line-strong: calc(2px * var(--ui, 1));
        /*
         * The overlay lies on a picture of any color, so its frames have two lines: the
         * primary color of the theme, and beside it one that stands out from that.
         */
        --overlay: var(--studio-accent);
        --overlay-against: var(--studio-surface);
        --overlay-ring: 0 0 0 var(--line) var(--overlay-against);
        --badge: var(--studio-text);
        --badge-text: var(--studio-surface);
        --guide-color: var(--pink-color, #e91e63);
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        background: #fff;
        box-shadow: 0 14px 38px rgba(28, 38, 48, 0.18);
        user-select: none;
        overflow-anchor: none;
      }
      @supports (color: color(from red srgb-linear r g b / 1)) {
        .canvas {
          --overlay-against: ${blackOrWhiteOn("var(--studio-accent)", LIGHTEST_ACCENT_ON_WHITE)};
          --badge: rgb(from var(--studio-text) r g b / 1);
          --badge-text: ${blackOrWhiteOn("var(--studio-text)", MIDDLE_LUMINANCE)};
        }
      }
      .canvas > img,
      .canvas-placeholder {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
      }
      .canvas-placeholder {
        display: grid;
        place-items: center;
        color: #59636b;
        background: #fff;
      }
      .clip-frame {
        position: absolute;
        z-index: 2;
        inset: 0;
        box-shadow: 0 0 0 var(--line) rgba(8, 15, 24, 0.7);
        pointer-events: none;
      }
      .working-area {
        position: absolute;
        pointer-events: none;
        z-index: 2;
        border: var(--line) dashed
          color-mix(in srgb, var(--overlay) 72%, transparent);
        background-image: radial-gradient(
          circle,
          color-mix(in srgb, var(--overlay) 22%, transparent) 0.7px,
          transparent 0.8px
        );
        background-size: max(12px, var(--snap-size)) max(12px, var(--snap-size));
      }
      .working-area.no-grid {
        background-image: none;
      }
      .selection {
        position: absolute;
        z-index: 3;
        min-width: calc(3px * var(--ui, 1));
        min-height: calc(3px * var(--ui, 1));
        /* Badges are placed from the border box, which this width must not move. */
        --border: var(--line);
        border: var(--border) solid transparent;
        cursor: move;
        touch-action: none;
      }
      /* A dashed outline just outside the element, so hovering never moves its border. */
      .selection:hover {
        outline: var(--line) dashed
          color-mix(in srgb, var(--overlay) 65%, transparent);
        outline-offset: calc(2px * var(--ui, 1));
      }
      .selection.selected {
        --border: var(--line-strong);
        border: var(--border) solid var(--overlay);
        box-shadow: var(--overlay-ring);
      }
      .selection.container {
        z-index: 2;
        border-color: transparent;
      }
      .selection.container:hover {
        border-color: color-mix(in srgb, var(--overlay) 50%, transparent);
      }
      .selection.holds-selection {
        --border: var(--line);
        border: var(--border) solid
          color-mix(in srgb, var(--overlay) 70%, transparent);
      }
      .selection.group {
        border-style: dashed;
      }
      .selection.entered {
        --border: var(--line-strong);
        border: var(--border) dashed var(--overlay);
        box-shadow: var(--overlay-ring);
        background: color-mix(in srgb, var(--overlay) 5%, transparent);
      }
      .selection.drop-target {
        --border: var(--line-strong);
        border: var(--border) solid var(--overlay);
        box-shadow: var(--overlay-ring);
        background: color-mix(in srgb, var(--overlay) 14%, transparent);
      }
      /* The first of several, which the others can get their size from. */
      .selection.selected.model {
        --border: calc(4px * var(--ui, 1));
        border-color: var(--overlay);
      }
      /* Two colors, so that it shows on every picture. */
      .insertion-marker {
        position: absolute;
        z-index: 8;
        border-radius: calc(2px * var(--ui, 1));
        background: var(--studio-accent);
        box-shadow: 0 0 0 calc(1.5px * var(--ui, 1)) var(--overlay-against);
        pointer-events: none;
      }
      .insertion-marker.vertical {
        width: calc(4px * var(--ui, 1));
        min-height: calc(12px * var(--ui, 1));
        transform: translateX(-50%);
      }
      .insertion-marker.horizontal {
        height: calc(4px * var(--ui, 1));
        min-width: calc(12px * var(--ui, 1));
        transform: translateY(-50%);
      }
      .layout-handles {
        position: absolute;
        min-width: calc(${SMALLEST_FRAME} * 1px * var(--ui, 1));
        min-height: calc(${SMALLEST_FRAME} * 1px * var(--ui, 1));
        z-index: 7;
        pointer-events: none;
      }
      .layout-handles .resize-handle {
        pointer-events: auto;
      }
      .drag-ghost {
        position: absolute;
        z-index: 7;
        border: var(--line-strong) dashed var(--studio-accent);
        background: color-mix(in srgb, var(--studio-accent) 18%, transparent);
        box-shadow: 0 0 0 var(--line) var(--overlay-against);
        pointer-events: none;
      }
      .group-hint {
        position: absolute;
        left: 0;
        bottom: calc(100% + 6px * var(--ui, 1));
        min-width: max-content;
        transform: scale(var(--ui, 1));
        transform-origin: left bottom;
        padding: 2px 7px;
        border-radius: 4px;
        color: var(--badge-text);
        background: var(--badge);
        font-size: 10px;
        pointer-events: none;
      }
      .multi-selection {
        position: absolute;
        z-index: 5;
        border: var(--line-strong) dashed var(--overlay);
        box-shadow: var(--overlay-ring);
        pointer-events: none;
      }
      .guide {
        position: absolute;
        z-index: 7;
        border: 0 dashed var(--guide-color);
        pointer-events: none;
      }
      .spacing {
        position: absolute;
        z-index: 7;
        border: 0 solid var(--guide-color);
        pointer-events: none;
      }
      .spacing.horizontal {
        height: 0;
        border-top-width: var(--line);
      }
      .spacing.vertical {
        width: 0;
        border-left-width: var(--line);
      }
      .spacing span {
        position: absolute;
        padding: 1px 4px;
        border-radius: 3px;
        color: var(--text-primary-color, #fff);
        background: var(--guide-color);
        font: 700 9px/1.2 var(--code-font-family, monospace);
        transform: translate(-50%, -50%) scale(var(--ui, 1));
      }
      .spacing.horizontal span {
        left: 50%;
        top: 0;
      }
      .spacing.vertical span {
        left: 0;
        top: 50%;
      }
      .guide.vertical {
        width: 0;
        border-left-width: var(--line);
      }
      .guide.horizontal {
        height: 0;
        border-top-width: var(--line);
      }
      .marquee {
        position: absolute;
        z-index: 6;
        border: var(--line) solid var(--overlay);
        box-shadow: var(--overlay-ring);
        background: color-mix(in srgb, var(--overlay) 12%, transparent);
        pointer-events: none;
      }
      .selection.locked {
        cursor: default;
        border-style: dashed;
      }
      .selection.hidden {
        background: color-mix(in srgb, var(--overlay) 9%, transparent);
        --border: var(--line);
        border: var(--border) dashed
          color-mix(in srgb, var(--overlay) 75%, transparent);
      }
      .selection.zero-sized {
        pointer-events: none;
      }
      .hidden-label {
        position: absolute;
        left: calc(3px - var(--border));
        top: calc(3px - var(--border));
        transform: scale(var(--ui, 1));
        transform-origin: left top;
        color: var(--badge-text);
        background: var(--badge);
        padding: 1px 4px;
        font-size: 8px;
      }
      .lock-badge {
        position: absolute;
        right: calc(2px - var(--border));
        top: calc(2px - var(--border));
        width: 15px;
        height: 15px;
        transform: scale(var(--ui, 1));
        transform-origin: right top;
        padding: 2px;
        color: var(--badge-text);
        background: var(--badge);
        border-radius: 3px;
      }
      .resize-handle {
        --more-top: 0;
        --more-right: 0;
        --more-bottom: 0;
        --more-left: 0;
        position: absolute;
        z-index: 7;
        width: calc(8px * var(--ui, 1));
        height: calc(8px * var(--ui, 1));
        padding: 0;
        border: var(--line) solid var(--overlay);
        border-radius: 1px;
        background: var(--overlay-against);
        box-shadow: var(--overlay-ring);
        touch-action: none;
        /* On a small element the square stands further out (handle-areas.ts). */
        translate: calc(var(--shift-x) * 1px * var(--ui, 1))
          calc(var(--shift-y) * 1px * var(--ui, 1));
      }
      /* What a press takes hold of. It begins inside the border of the square, which is 1 px. */
      .resize-handle::after {
        content: "";
        position: absolute;
        inset: calc(
            (var(--area-top) + var(--more-top) + 1) * -1px * var(--ui, 1)
          )
          calc(
            (var(--area-right) + var(--more-right) + 1) * -1px * var(--ui, 1)
          )
          calc(
            (var(--area-bottom) + var(--more-bottom) + 1) * -1px * var(--ui, 1)
          )
          calc((var(--area-left) + var(--more-left) + 1) * -1px * var(--ui, 1));
      }
      .point-handle::after {
        content: "";
        position: absolute;
        inset: calc(-6px * var(--ui, 1));
      }
      .rotate-handle {
        position: absolute;
        /* Its stem runs behind the handle of the upper edge. */
        z-index: 6;
        left: 50%;
        top: calc(-22px * var(--ui, 1));
        width: calc(10px * var(--ui, 1));
        height: calc(10px * var(--ui, 1));
        padding: 0;
        border: var(--line) solid var(--overlay);
        border-radius: 50%;
        background: var(--overlay-against);
        box-shadow: var(--overlay-ring);
        transform: translate(-50%, -50%);
        cursor: grab;
        touch-action: none;
      }
      /* The stem that joins the handle to the frame. */
      .rotate-handle::before {
        content: "";
        position: absolute;
        left: 50%;
        top: 100%;
        height: calc(17px * var(--ui, 1));
        border-left: var(--line) solid var(--overlay);
        transform: translateX(-50%);
      }
      .rotate-handle::after {
        content: "";
        position: absolute;
        inset: calc(-6px * var(--ui, 1));
      }
      .edge-add {
        position: absolute;
        z-index: 7;
        display: grid;
        place-items: center;
        width: calc(12px * var(--ui, 1));
        height: calc(12px * var(--ui, 1));
        padding: 0;
        border: var(--line) dashed var(--overlay);
        border-radius: 50%;
        color: var(--overlay);
        background: var(--overlay-against);
        transform: translate(-50%, -50%);
        cursor: crosshair;
        touch-action: none;
      }
      .edge-add::before {
        content: "+";
        font: 700 calc(11px * var(--ui, 1)) / 1 sans-serif;
      }
      .edge-add::after {
        content: "";
        position: absolute;
        inset: calc(-4px * var(--ui, 1));
      }
      .point-handle {
        position: absolute;
        z-index: 8;
        width: calc(11px * var(--ui, 1));
        height: calc(11px * var(--ui, 1));
        padding: 0;
        border: var(--line-strong) solid var(--overlay);
        border-radius: 50%;
        background: var(--overlay-against);
        box-shadow: var(--overlay-ring);
        transform: translate(-50%, -50%);
        /* A cross, not the arrows that move a whole element: this edits one point. */
        cursor: crosshair;
        touch-action: none;
      }
      /* The corners of a very small element would cover the handles between them. */
      .resize-nw,
      .resize-ne,
      .resize-se,
      .resize-sw {
        z-index: 6;
      }
      .resize-nw {
        left: 0;
        top: 0;
        transform: translate(-50%, -50%);
        cursor: nwse-resize;
      }
      .resize-n {
        left: 50%;
        top: 0;
        transform: translate(-50%, -50%);
        cursor: ns-resize;
      }
      .resize-ne {
        right: 0;
        top: 0;
        transform: translate(50%, -50%);
        cursor: nesw-resize;
      }
      .resize-e {
        right: 0;
        top: 50%;
        transform: translate(50%, -50%);
        cursor: ew-resize;
      }
      .resize-se {
        right: 0;
        bottom: 0;
        transform: translate(50%, 50%);
        cursor: nwse-resize;
      }
      .resize-s {
        left: 50%;
        bottom: 0;
        transform: translate(-50%, 50%);
        cursor: ns-resize;
      }
      .resize-sw {
        left: 0;
        bottom: 0;
        transform: translate(-50%, 50%);
        cursor: nesw-resize;
      }
      .resize-w {
        left: 0;
        top: 50%;
        transform: translate(-50%, -50%);
        cursor: ew-resize;
      }
      .selection-size {
        position: absolute;
        z-index: 6;
        left: 50%;
        top: calc(100% + var(--gap) * 1px * var(--ui, 1));
        transform: translateX(-50%) scale(var(--ui, 1));
        transform-origin: top center;
        min-width: max-content;
        padding: 2px 7px;
        border: var(--line) solid var(--overlay);
        border-radius: 999px;
        color: var(--badge-text);
        background: var(--badge);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
        font: 700 10px/1.2 var(--code-font-family, monospace);
        white-space: nowrap;
        pointer-events: none;
      }
      /* The frame of a turned item is turned too; its label stays upright. */
      .selection.turned .selection-size {
        transform: translateX(-50%) scale(var(--ui, 1))
          rotate(calc(-1 * var(--turn)));
      }
      /* For a finger the handles reach further, but only away from the element. */
      @media (pointer: coarse) {
        .resize-nw,
        .resize-n,
        .resize-ne {
          --more-top: 6;
        }
        .resize-ne,
        .resize-e,
        .resize-se {
          --more-right: 6;
        }
        .resize-se,
        .resize-s,
        .resize-sw {
          --more-bottom: 6;
        }
        .resize-sw,
        .resize-w,
        .resize-nw {
          --more-left: 6;
        }
        /* It ends where the handle of the upper edge begins. */
        .rotate-handle::after {
          inset: calc(-12px * var(--ui, 1)) calc(-12px * var(--ui, 1)) 0;
        }
      }
      .workspace.narrow .workspace-meta {
        gap: 8px;
        padding: 0 8px;
      }
      .workspace.narrow .history-controls {
        margin-inline-start: 0;
      }
      .workspace.narrow .padding + .tool-toggle {
        margin-inline-start: auto;
      }
      /* A message takes its place, so that none of the buttons before it moves. */
      .workspace.narrow .workspace-meta:has(.work:not(:empty)) .size {
        display: none;
      }
    `,
  ];

  @property({ attribute: false }) public policy!: DesignPolicy;
  @property({ attribute: false }) public dashboard!: Dashboard;
  @property({ attribute: false }) public preview?: PreviewState;
  /** The name of the display whose frame hides the edges, if it is known. */
  @property() public displayName = "";
  @property({ attribute: false }) public widgets: WidgetDefinition[] = [];
  @property({ attribute: false }) public primitives: PrimitiveDefinition[] = [];
  /** Whether Studio is narrow. A panel then takes its room from the canvas, and gives it back. */
  @property({ type: Boolean }) public narrow = false;
  /** Whether a narrow canvas gets a bar when something is selected, and whether it has it now. */
  @property({ type: Boolean }) public canHaveSelectionBar = false;
  @property({ type: Boolean }) public hasSelectionBar = false;
  @property() public selectedItemId = "";
  /** Every selected item; `selectedItemId` is the main one. */
  @property({ attribute: false }) public selectedItemIds: string[] = [];
  /** The group whose children can be selected one by one. */
  @property() public enteredGroupId = "";
  @property({ type: Boolean }) public snapEnabled = true;
  /** What aligning and spacing out measure against. */
  @property() public alignTo: AlignTarget = "selection";
  /** True while a catalog drag is in progress, so the stage shows it accepts a drop. */
  @property({ type: Boolean }) public acceptingDrop = false;
  @property({ type: Boolean }) public canUndo = false;
  @property({ type: Boolean }) public canRedo = false;
  /** Where the cells and regions of a basic dashboard are; the backend lays them out. */
  @property({ attribute: false }) public layoutFrames?: PlacedLayout;
  @property({ attribute: false }) public layoutLimits?: LayoutLimits;
  /** The tab of the basic editor, which decides what the regions on the canvas do. */
  @property() public basicStep: BasicStep = "layout";
  @property() public selectedRegionId = "";
  /** Where the widget moved last went, for a screen reader. */
  @property() public moveMessage = "";
  /** What Studio is working on for the user, while that takes long. */
  @property() public workMessage = "";

  @property({ attribute: false }) public focusSource!: FocusSource;
  /** Pan and zoom live in the shell so they survive a trip to the code view. */
  @property({ attribute: false }) public viewport: Viewport = DEFAULT_VIEWPORT;
  /** The last press on a handle was that of a finger that meant the element. */
  private pressedElement = false;
  @query(".canvas") private canvas?: HTMLElement;
  @query(".canvas-stage") private stage?: HTMLElement;
  @query("ods-region-layer") private regionLayer?: OdsRegionLayer;
  /** The container a dragged element would drop into. */
  @state() private dropContainerId = "";
  /** Where a dragged element would go in a container that arranges its elements. */
  @state() private marker?: Marker;
  /** An element of a layout that is dragged. It stays in its place; its outline moves. */
  @state() private ghost?: { itemId: string; by: Offset };
  /** An element of a layout whose handle is dragged, as large as it is going to be. */
  @state() private layoutSize?: { itemId: string; frame: ItemBounds };
  /** The dashboard as it was when a drag of such an element or its handle began. */
  private layoutDragStart?: Dashboard;
  /** Shows again what letting go of the pointer would do. */
  private refreshDrag?: () => void;
  /** The box being dragged out on empty canvas, on the display. */
  @state() private marquee?: ItemBounds;
  /** The lines the moved items share with their siblings and parent. */
  @state() private guides: Guide[] = [];
  /** The equal gaps between the moved elements and their siblings, with their sizes. */
  @state() private spacing: SpacingMark[] = [];
  /** With Pan on the wheel moves the view; with it off the wheel zooms. */
  @state() private panMode = true;
  /** Whether a drag snaps to the column grid, which is then shown in any case. */
  @state() private usesColumns = false;
  /** The dots or the columns that elements snap to; the Grid toggle shows or hides them. */
  @state() private gridVisible = true;
  /** While Space is held a drag moves the view, whatever is under the pointer. */
  @state() private spaceHeld = false;
  /** What the view was fitted to last. */
  private fittedArea?: ShownArea;
  /** The room it was fitted to, and whether that was in a narrow Studio. */
  private fittedStage?: Stage & { isNarrow: boolean };
  /** The room of the stage, as soon as it is measured. */
  @state() private measuredStage?: Stage;
  private readonly stageObserver = new ResizeObserver(() => {
    this.measuredStage = this.stageSize;
    this.onStageResize();
  });
  private stopGesture?: () => void;
  /** Ends a gesture that changes items and puts them back. */
  private cancelChange?: () => void;
  private readonly touchView = new TouchView(this, {
    isOnView: (event) => this.isOnView(event),
    pointAt: ({ clientX, clientY }) => this.stagePoint(clientX, clientY),
    viewport: () => this.viewport,
    setViewport: (viewport) => this.setViewport(viewport),
    onLifted: () => void this.catchUpFitted(),
  });

  connectedCallback(): void {
    super.connectedCallback();
    // The elements stop the press, so it is caught on its way to them.
    this.addEventListener("pointerdown", leaveTree, true);
    window.addEventListener("keydown", this.onSpaceDown);
    window.addEventListener("keyup", this.onSpaceUp);
    window.addEventListener("blur", this.releaseSpace);
    if (this.stage) this.stageObserver.observe(this.stage);
  }

  protected firstUpdated(): void {
    if (this.stage) this.stageObserver.observe(this.stage);
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (this.layoutDragStart && changed.has("dashboard")) {
      // Something else changed it, so the element may not even be there any more.
      if (!isPictureOf(this.layoutDragStart, this.dashboard)) this.cancelDrag();
    }
    // The elements can be somewhere else now, under a pointer that does not move.
    if (changed.has("preview")) this.refreshDrag?.();
  }

  protected updated(changed: PropertyValues<this>): void {
    if (changed.has("preview") && this.preview) this.keepFitted();
    // The bar needs its room, or gives it back, without another size of the stage.
    if (changed.has("canHaveSelectionBar")) this.onStageResize();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener("pointerdown", leaveTree, true);
    window.removeEventListener("keydown", this.onSpaceDown);
    window.removeEventListener("keyup", this.onSpaceUp);
    window.removeEventListener("blur", this.releaseSpace);
    this.stageObserver.disconnect();
    this.stopGesture?.();
  }

  /** Ends what the pointer is changing, as Escape does. Returns whether it changed items. */
  public cancelDrag(): boolean {
    const isChanging = this.cancelChange !== undefined;
    this.cancelChange?.();
    this.regionLayer?.cancelDrag();
    return isChanging;
  }

  /** The same, and a drag that changes no item ends too, such as one that moves the view. */
  private endGesture(): void {
    this.cancelDrag();
    this.stopGesture?.();
  }

  /** What letting go of an element at a point of the display would do. */
  public dropPlaceAt(item: StudioItem, point: Offset): DropPlace {
    const scale = (this.canvas?.getBoundingClientRect().width ?? 0) || 1;
    return dropPlaceAt(
      {
        dashboard: this.dashboard,
        preview: this.preview,
        definitions: this.primitives,
        enteredGroupId: this.enteredGroupId || undefined,
        measure: this.measure,
        edge: (EDGE_OF_CONTAINER * this.dashboard.display.width) / scale,
      },
      item,
      point
    );
  }

  /**
   * Shows where letting go would take an element: the container it goes to, and the place in
   * it if that arranges its elements. Without a place, nothing is shown any more.
   */
  public showDropPlace(place?: DropPlace, itemId = ""): void {
    this.marker = place?.kind === "layout" ? place.slot.marker : undefined;
    const parent = locate(this.dashboard.items, itemId)?.parent;
    const isGoingIn =
      place?.kind === "layout" ||
      (place?.kind === "absolute" && place.containerId !== parent?.id);
    this.dropContainerId = isGoingIn ? (place.containerId ?? "") : "";
  }

  /** The display pixel under a screen point, or undefined outside the canvas. */
  public displayPointAt(
    clientX: number,
    clientY: number
  ): { x: number; y: number } | undefined {
    const canvas = this.canvas;
    if (!canvas) return undefined;
    const rect = canvas.getBoundingClientRect();
    if (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    ) {
      return undefined;
    }
    const { width, height } = this.dashboard.display;
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height,
    };
  }

  /** A basic dashboard is edited by regions: nothing on the canvas is moved or resized. */
  private get isBasic(): boolean {
    return this.dashboard.mode === "basic";
  }

  private setViewport(viewport: Viewport): void {
    emit(this, "viewport-change", viewport);
  }

  public resetView(): void {
    this.setViewport(DEFAULT_VIEWPORT);
  }

  private get stageSize(): Stage | undefined {
    const stage = this.stage;
    if (!stage) return undefined;
    const size = { width: stage.clientWidth, height: stage.clientHeight };
    if (!this.narrow) return size;
    return roomForFit(size, this.shownArea, this.canHaveSelectionBar);
  }

  /** The display with the edges that its frame hides, as the picture shows it. */
  private get shownArea(): ShownArea {
    return shownArea(this.dashboard.display, this.preview?.fit);
  }

  /** Zoom so the whole display fits the stage with a margin. */
  public fitView(): void {
    const size = this.stageSize;
    this.rememberFit();
    if (size) this.setViewport(fitViewport(size, this.shownArea));
  }

  private rememberFit(): void {
    const { stageSize: size, narrow: isNarrow } = this;
    this.fittedArea = this.shownArea;
    this.fittedStage = size && { ...size, isNarrow };
  }

  /** Only the picture tells what the frame hides. A view that was fitted takes that in. */
  private keepFitted(stageBefore = this.stageSize): void {
    const { fittedArea: before, shownArea: area, stageSize: size } = this;
    // Neither a picture that arrives nor the stage may pull the view from under a finger.
    if (this.touchView.isTouched || !before || !stageBefore || !size) return;
    const isSame = isFitted(fitViewport(stageBefore, before), size, area);
    if (!isSame && isFitted(this.viewport, stageBefore, before)) this.fitView();
  }

  /**
   * In a narrow Studio a view that was fitted follows the room that the sheet leaves, also when
   * Studio gets wide again. In the wide editor the view stays, as when a panel is folded there.
   */
  private onStageResize(): void {
    const { fittedStage, stageSize: size } = this;
    if (!this.narrow && !fittedStage?.isNarrow) return;
    if (fittedStage) this.keepFitted(fittedStage);
    // The canvas was away for a while, and its view was fitted before.
    else if (size && isFitted(this.viewport, size, this.shownArea)) {
      this.rememberFit();
    }
  }

  /**
   * What `keepFitted` left out while a finger was down. The drag that ends with the finger is
   * still measured in the view as it was, so the view waits for it.
   */
  private async catchUpFitted(): Promise<void> {
    await gesturesEnded();
    if (!this.isConnected) return;
    this.onStageResize();
    this.keepFitted();
  }

  /** The Fit button: fit, or back to 100 % when the display already fits. */
  private toggleFitView(): void {
    const size = this.stageSize;
    if (size) {
      this.rememberFit();
      this.setViewport(toggleFit(this.viewport, size, this.shownArea));
    }
  }

  /** A point of the stage, measured from its centre, where the canvas is centred. */
  private stagePoint(
    clientX: number,
    clientY: number
  ): { x: number; y: number } {
    const rect = this.stage?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: clientX - rect.left - rect.width / 2,
      y: clientY - rect.top - rect.height / 2,
    };
  }

  private onWheel(event: WheelEvent): void {
    event.preventDefault();
    const point = this.stagePoint(event.clientX, event.clientY);
    this.setViewport(wheelViewport(this.viewport, event, point, this.panMode));
  }

  /** An ordinary wheel only goes up and down, and the bar scrolls sideways. */
  private onArrangeBarWheel(event: WheelEvent): void {
    const { currentTarget: bar, deltaX, deltaY, deltaMode } = event;
    if (!(bar instanceof HTMLElement) || event.ctrlKey || deltaX !== 0) return;
    if (bar.scrollWidth <= bar.clientWidth) return;
    event.preventDefault();
    bar.scrollLeft += wheelPixels(deltaY, deltaMode);
  }

  private onSpaceDown = (event: KeyboardEvent): void => {
    if (event.key !== " " || usesSpace(event, this.focusSource.isPointer)) {
      return;
    }
    // Space would otherwise scroll the page or press the button that was clicked last.
    event.preventDefault();
    this.spaceHeld = true;
  };

  private onSpaceUp = (event: KeyboardEvent): void => {
    if (event.key === " ") this.releaseSpace();
  };

  private releaseSpace = (): void => {
    this.spaceHeld = false;
  };

  /**
   * Whether a press drags the view: the middle button, or Space held. On the empty
   * canvas and stage `Ctrl` or `Cmd` held does too; on an element it keeps meaning
   * "do not snap", which is held before the press as well.
   */
  private startsViewDrag(event: PointerEvent, onEmptyArea = false): boolean {
    if (event.button === MIDDLE_BUTTON) return true;
    if (event.button !== 0) return false;
    return this.spaceHeld || (onEmptyArea && (event.ctrlKey || event.metaKey));
  }

  /** The regions leave such a press to the stage. */
  private readonly movesViewOnStage = (event: PointerEvent): boolean =>
    this.startsViewDrag(event, true);

  /** Whether something happened on the canvas or beside it, and not on the zoom bar. */
  private isOnView(event: Event): boolean {
    const { stage } = this;
    const path = event.composedPath();
    const isOnZoomBar = path.some(
      (target) => target instanceof Element && target.matches("ods-zoom-bar")
    );
    return stage !== undefined && path.includes(stage) && !isOnZoomBar;
  }

  /** What nothing on the canvas has kept for itself. */
  private onStagePointerDown(event: PointerEvent): void {
    if (isFinger(event)) {
      if (!this.isOnView(event)) return;
      this.beginMovingView(event, this.tapOnStage(event));
      return;
    }
    if (!this.movesViewOnStage(event)) {
      if (this.releasesRegion(event)) this.releaseRegion();
      return;
    }
    event.preventDefault();
    this.beginMovingView(event);
  }

  /** What a tap does here that hits no element. It is known only when it begins. */
  private tapOnStage(event: PointerEvent): () => void {
    if (this.releasesRegion(event)) return () => this.releaseRegion();
    const { target } = event;
    const isOnCanvas = target instanceof Element && target.closest(".canvas");
    if (this.isBasic || !isOnCanvas) return () => undefined;
    return () => this.deselect();
  }

  /** A drag that moves the view, wherever the pointer is. Only a finger can tap instead. */
  private beginMovingView(event: PointerEvent, onTap?: () => void): void {
    let last = event;
    this.stopGesture?.();
    this.stopGesture = trackPointerGesture({
      origin: event,
      threshold: onTap ? GESTURE_THRESHOLD : 0,
      onMove: (move) => {
        this.setViewport(
          panBy(
            this.viewport,
            move.clientX - last.clientX,
            move.clientY - last.clientY
          )
        );
        last = move;
      },
      onEnd: (_end, activated) => {
        if (!activated) onTap?.();
      },
    });
  }

  /** Pressing beside the regions lets go of the selected one, as it does for elements. */
  private releasesRegion(event: PointerEvent): boolean {
    if (!this.isBasic || event.button !== 0) return false;
    const target = event.target;
    const onRegions =
      target instanceof Element &&
      target.closest("ods-region-layer, ods-zoom-bar");
    return !onRegions;
  }

  private releaseRegion(): void {
    emit(this, "region-select", { regionId: "" });
  }

  private toggleGrid(): void {
    this.gridVisible = !this.gridVisible;
  }

  private togglePan(): void {
    this.panMode = !this.panMode;
  }

  /**
   * The item being resized and what was measured for it when the drag began. A preview
   * that arrives mid-drag must not change the size the drag is working from.
   */
  private resizing?: Measurement & { original: StudioItem };

  /** What the backend measured for the item, brought up to date for edits it has not rendered. */
  private measure = (
    item: StudioItem,
    arranged = false
  ): MeasuredBox | undefined => {
    const { resizing } = this;
    const since = resizing?.original.id === item.id ? resizing : undefined;
    return measuredBox(this, item, arranged, since);
  };

  /** The display pixel under a screen point; points outside the canvas are clamped to it. */
  private clampedPointAt(
    clientX: number,
    clientY: number
  ): { x: number; y: number } | undefined {
    const canvas = this.canvas;
    if (!canvas) return undefined;
    const rect = canvas.getBoundingClientRect();
    const { width, height } = this.dashboard.display;
    const x = ((clientX - rect.left) / rect.width) * width;
    const y = ((clientY - rect.top) / rect.height) * height;
    return {
      x: Math.min(width, Math.max(0, x)),
      y: Math.min(height, Math.max(0, y)),
    };
  }

  /** What a pointer press on an item selects: its outermost group, unless entered. */
  private targetOf(item: StudioItem): StudioItem {
    const id = selectionTarget(
      this.dashboard.items,
      item.id,
      this.enteredGroupId || undefined
    );
    return findItem(this.dashboard.items, id) ?? item;
  }

  private onItemPointerDown(event: PointerEvent, pressed: StudioItem): void {
    if (this.startsViewDrag(event)) return;
    event.stopPropagation();
    event.preventDefault();
    const target = this.targetOf(this.itemUnderFinger(event) ?? pressed);
    if (isAdditiveClick(event)) {
      emit(this, "item-select", { itemId: target.id, additive: true });
      return;
    }
    const alreadySelected = this.selectedItemIds.includes(target.id);
    const moving =
      alreadySelected && this.selectedItemIds.length > 1
        ? this.selectedItemIds
        : [target.id];
    const select = (): void => {
      if (!alreadySelected) emit(this, "item-select", { itemId: target.id });
    };
    const isMovable = this.isMovable(target, moving);
    if (isFinger(event) && !(alreadySelected && isMovable)) {
      // A full display has no empty place to move the view from.
      this.beginMovingView(event, select);
      return;
    }
    select();
    if (isMovable) this.beginMove(event, target, moving);
  }

  /**
   * A browser gives the press of a finger to something close to it that can be pressed. This is
   * the element that the finger is on, unless a button is over it there.
   */
  private itemUnderFinger(event: PointerEvent): StudioItem | undefined {
    if (!isFinger(event)) return undefined;
    const touched = this.shadowRoot
      ?.elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("button, [data-item-id]");
    const itemId = touched?.dataset.itemId ?? "";
    return locate(this.dashboard.items, itemId)?.item;
  }

  /**
   * On a small element a browser gives the press of a finger always to one of the handles. A
   * finger on an element means that element.
   */
  private startsMoveOfTouched(event: PointerEvent): boolean {
    this.pressedElement = false;
    const item = this.itemUnderFinger(event);
    if (!item) return false;
    this.pressedElement = true;
    this.onItemPointerDown(event, item);
    return true;
  }

  private onHandlePointerDown(
    event: PointerEvent,
    item: StudioItem,
    handle: ResizeHandle
  ): void {
    if (this.startsViewDrag(event) || this.startsMoveOfTouched(event)) return;
    event.stopPropagation();
    event.preventDefault();
    emit(this, "item-select", { itemId: item.id });
    const locks = itemLocks(item, this.primitives);
    if (item.locked || locks.handles.includes(handle)) return;
    this.beginResize(event, item, handle);
  }

  private onLayoutHandlePointerDown(
    event: PointerEvent,
    item: StudioItem,
    handle: LayoutHandle
  ): void {
    if (this.startsViewDrag(event) || this.startsMoveOfTouched(event)) return;
    event.stopPropagation();
    event.preventDefault();
    emit(this, "item-select", { itemId: item.id });
    this.beginResizeInLayout(event, item, handle);
  }

  private isMovable(target: StudioItem, moving: string[]): boolean {
    const locks = itemLocks(target, this.primitives);
    return (
      this.policy.allows("drag", moving) &&
      !target.locked &&
      locks.position.length === 0 &&
      !isFullSize(target)
    );
  }

  private beginMove(
    event: PointerEvent,
    target: StudioItem,
    moving: string[]
  ): void {
    if (this.policy.isArranged(target.id)) {
      this.beginDragInLayout(event, target);
      return;
    }
    this.stopGesture?.();
    const before = structuredClone(this.dashboard);
    const clear = (): void => {
      this.refreshDrag = undefined;
      this.showDropPlace();
      this.guides = [];
      this.spacing = [];
      this.usesColumns = false;
    };
    const stopWatching = this.watchEscape(clear, before);
    const sticky: StickyState = {};
    const targets = moveTargets(
      this.dashboard,
      moving,
      this.measure,
      this.primitives
    );
    const snap = snapTargetsFor(
      this.dashboard,
      moving,
      target.id,
      this.measure
    );
    let last = event;
    const stopTracking = trackPointerGesture({
      origin: event,
      threshold: GESTURE_THRESHOLD,
      onMove: (move) => {
        last = move;
        const { dx, dy } = this.displayDelta(event, move);
        // Ctrl or Cmd held turns off every kind of snapping, as the Snap toggle does.
        const snapping = this.snapEnabled && !move.ctrlKey && !move.metaKey;
        const items = moveSelection(
          targets,
          target.id,
          dx,
          dy,
          this.dashboard,
          snapping,
          snap,
          sticky
        );
        this.usesColumns = snapping && snap?.columns !== undefined;
        this.guides = snapping && snap ? movedGuides(targets, items, snap) : [];
        this.spacing =
          snapping && snap ? movedSpacing(targets, items, snap) : [];
        emit(this, "items-transform", { items });
        if (moving.length === 1) {
          this.refreshDrag = () => this.showPlaceOfMoved(last, target);
          this.refreshDrag();
        }
      },
      onEnd: (_end, activated) => {
        stopWatching();
        clear();
        if (!activated) return;
        const place =
          moving.length === 1 ? this.placeOfMoved(last, target) : undefined;
        const drop = place && { itemId: target.id, place };
        emit(this, "item-transform-end", { before, drop });
      },
      onCancel: this.cancelChange,
    });
    this.stopGesture = () => {
      stopTracking();
      stopWatching();
    };
  }

  /**
   * Drags an element that an automatic layout has placed. Nothing changes until it is let go:
   * its outline follows the pointer, and a marker shows where in a layout it would go.
   */
  private beginDragInLayout(event: PointerEvent, item: StudioItem): void {
    this.stopGesture?.();
    this.layoutDragStart = this.dashboard;
    const clear = (): void => {
      this.layoutDragStart = undefined;
      this.ghost = undefined;
      this.refreshDrag = undefined;
      this.showDropPlace();
    };
    const stopWatching = this.watchEscape(clear);
    const stopTracking = trackPointerGesture({
      origin: event,
      threshold: GESTURE_THRESHOLD,
      onMove: (move) => {
        this.ghost = { itemId: item.id, by: this.reachBy(event, move, item) };
        this.refreshDrag = () =>
          this.showDropPlace(this.dropPlaceUnder(move, item, true), item.id);
        this.refreshDrag();
      },
      onEnd: (end, activated) => {
        stopWatching();
        clear();
        if (!activated) return;
        const place = this.dropPlaceUnder(end, item, true);
        const by = this.reachBy(event, end, item);
        emit(this, "item-drop", { itemId: item.id, place, by });
      },
      onCancel: this.cancelChange,
    });
    this.stopGesture = () => {
      stopTracking();
      stopWatching();
      clear();
    };
  }

  /** How far an element follows the pointer: no farther than any other can be moved. */
  private reachBy(
    origin: PointerEvent,
    move: PointerEvent,
    item: StudioItem
  ): Offset {
    const { dx, dy } = this.displayDelta(origin, move);
    const frame = this.measure(item, true);
    if (!frame) return { x: dx, y: dy };
    const area = workingArea(this.dashboard);
    const { x, y, width, height } = frame;
    return {
      x: clamp(x + dx, ...outwardRange(area.x, area.width, width)) - x,
      y: clamp(y + dy, ...outwardRange(area.y, area.height, height)) - y,
    };
  }

  /**
   * What letting go of an element does where the pointer is. With something in front of the
   * canvas, such as a panel or a question, it does nothing to a layout. `isOfLayout` is for
   * an element that a layout has placed.
   */
  private dropPlaceUnder(
    pointer: PointerEvent,
    item: StudioItem,
    isOfLayout = false
  ): DropPlace {
    const { clientX, clientY } = pointer;
    const point = this.clampedPointAt(clientX, clientY);
    if (!point) return { kind: "nothing" };
    const place = this.dropPlaceAt(item, point);
    if (place.kind === "absolute" && !isOfLayout) return place;
    return this.isUncoveredAt(clientX, clientY) ? place : { kind: "nothing" };
  }

  /**
   * The same for an element that was moved. A container with a full side stays directly on the
   * display, because it would not follow that any more in another container.
   */
  private placeOfMoved(pointer: PointerEvent, item: StudioItem): DropPlace {
    return hasFullSide(item)
      ? { kind: "absolute" }
      : this.dropPlaceUnder(pointer, item);
  }

  private isUncoveredAt(clientX: number, clientY: number): boolean {
    const front = this.shadowRoot?.elementFromPoint(clientX, clientY);
    return Boolean(front && this.stage?.contains(front));
  }

  /**
   * Escape and pointer cancellation end the same gesture. The pointer listeners go, the dashboard
   * is put back as it was `before` the gesture if that changes it, and no history step is
   * made. It listens in the capture phase so the shell does not also treat the key as
   * "deselect".
   */
  private watchEscape(cleanup: () => void, before?: Dashboard): () => void {
    const cancel = (): void => {
      this.stopGesture?.();
      cleanup();
      if (before) emit(this, "gesture-cancel", { before });
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      cancel();
    };
    this.cancelChange = cancel;
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      this.cancelChange = undefined;
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }

  /**
   * Resizes an element that an automatic layout has placed. Only its outline and the size on it
   * follow the pointer; the layout arranges everything again once the handle is let go.
   */
  private beginResizeInLayout(
    event: PointerEvent,
    item: StudioItem,
    handle: LayoutHandle
  ): void {
    this.stopGesture?.();
    this.layoutDragStart = this.dashboard;
    const resizedAt = (move: PointerEvent) => {
      const start = this.layoutResizeStart(item);
      const { dx, dy } = this.displayDelta(event, move);
      return start && resizedInLayout(start, handle, dx, dy);
    };
    const clear = (): void => {
      this.layoutDragStart = undefined;
      this.layoutSize = undefined;
      this.refreshDrag = undefined;
    };
    const stopWatching = this.watchEscape(clear);
    const stopTracking = trackPointerGesture({
      origin: event,
      threshold: GESTURE_THRESHOLD,
      onMove: (move) => {
        this.refreshDrag = () => {
          const frame = resizedAt(move)?.frame;
          this.layoutSize = frame && { itemId: item.id, frame };
        };
        this.refreshDrag();
      },
      onEnd: (end, activated) => {
        stopWatching();
        clear();
        if (!activated) return;
        const resized = resizedAt(end);
        if (resized && !resized.size) return;
        emit(this, "layout-resize", { itemId: item.id, size: resized?.size });
      },
      onCancel: this.cancelChange,
    });
    this.stopGesture = () => {
      stopTracking();
      stopWatching();
      clear();
    };
  }

  /**
   * What a drag of a handle of an element in a layout starts from. Without a picture of the
   * layout as it is, nobody knows how large the element is.
   */
  private layoutResizeStart(item: StudioItem): ResizeStart | undefined {
    const frame = this.measure(item, true);
    const parent = locate(this.dashboard.items, item.id)?.parent;
    if (!frame || !parent || !isPictured(this, item.id)) return undefined;
    const { minimumWidth, minimumHeight } = resizeConstraints(
      item,
      packageMinSize(item, this.widgets)
    );
    return {
      item,
      frame,
      minimum: { width: minimumWidth, height: minimumHeight },
      context: sizeContext(
        item,
        parent,
        layoutChoiceOf(parent.layoutRules ?? {}),
        this.dashboard.display,
        this.preview?.itemBounds
      ),
    };
  }

  private beginResize(
    event: PointerEvent,
    item: StudioItem,
    handle: ResizeHandle
  ): void {
    this.stopGesture?.();
    const before = structuredClone(this.dashboard);
    const clear = (): void => {
      this.resizing = undefined;
      this.guides = [];
      this.usesColumns = false;
    };
    const stopWatching = this.watchEscape(clear, before);
    const original = structuredClone(item);
    const found = locate(this.dashboard.items, item.id);
    const measured = this.measure(item);
    this.resizing = { original, measured };
    const targets = snapTargetsFor(
      this.dashboard,
      [item.id],
      item.id,
      this.measure
    );
    const minSize = packageMinSize(item, this.widgets);
    const stopTracking = trackPointerGesture({
      origin: event,
      threshold: GESTURE_THRESHOLD,
      onMove: (move) => {
        // Alt, like Ctrl or Cmd, turns off the grid and the alignment with other elements.
        const snapping =
          this.snapEnabled && !move.altKey && !move.ctrlKey && !move.metaKey;
        const resized = resizeWithSnapping(
          original,
          handle,
          move.shiftKey,
          this.displayDelta(event, move),
          this.dashboard,
          {
            snapEnabled: snapping,
            minSize,
            measured,
            definitions: this.primitives,
            offset: found?.offset,
          },
          targets
        );
        this.usesColumns = snapping && targets?.columns !== undefined;
        this.guides = resized.guides;
        emit(this, "items-transform", { items: [resized.item] });
      },
      onEnd: (_end, activated) => {
        stopWatching();
        clear();
        if (activated) emit(this, "item-transform-end", { before });
      },
      onCancel: this.cancelChange,
    });
    this.stopGesture = () => {
      stopTracking();
      stopWatching();
    };
  }

  private onRotateHandlePointerDown(
    event: PointerEvent,
    item: PrimitiveItem
  ): void {
    if (this.startsViewDrag(event) || this.startsMoveOfTouched(event)) return;
    event.stopPropagation();
    event.preventDefault();
    emit(this, "item-select", { itemId: item.id });
    const box = this.measure(item);
    if (item.locked || !box) return;
    const pivot = this.screenPositionOf(this.pivotFor(item, box));
    this.beginRotate(event, item, pivot);
  }

  /** The screen position of a display pixel. */
  private screenPositionOf(pixel: Position): Position {
    const rect = this.canvas?.getBoundingClientRect();
    if (!rect) return pixel;
    const { width, height } = this.dashboard.display;
    return {
      x: rect.left + (pixel.x / width) * rect.width,
      y: rect.top + (pixel.y / height) * rect.height,
    };
  }

  /**
   * Turn an item by dragging the rotate handle: the item follows the pointer's angle
   * about the pivot. Shift snaps to steps, Escape cancels, and the whole turn is one
   * step of the history.
   */
  private beginRotate(
    event: PointerEvent,
    item: PrimitiveItem,
    pivot: Position
  ): void {
    this.stopGesture?.();
    const before = structuredClone(this.dashboard);
    const stopWatching = this.watchEscape(() => undefined, before);
    const grabbed = { x: event.clientX, y: event.clientY };
    const startRotation = rotationOf(item);
    const stopTracking = trackPointerGesture({
      origin: event,
      threshold: GESTURE_THRESHOLD,
      onMove: (move) => {
        const pointer = { x: move.clientX, y: move.clientY };
        const degrees = turnByPointer(
          startRotation,
          pivot,
          grabbed,
          pointer,
          move.shiftKey
        );
        emit(this, "items-transform", { items: [withRotation(item, degrees)] });
      },
      onEnd: (_end, activated) => {
        stopWatching();
        if (activated) emit(this, "item-transform-end", { before });
      },
      onCancel: this.cancelChange,
    });
    this.stopGesture = () => {
      stopTracking();
      stopWatching();
    };
  }

  /** How far the pointer moved since the gesture began, in display pixels. */
  private displayDelta(
    origin: PointerEvent,
    move: PointerEvent
  ): { dx: number; dy: number } {
    const canvas = this.canvas;
    if (!canvas) return { dx: 0, dy: 0 };
    const rect = canvas.getBoundingClientRect();
    const { width, height } = this.dashboard.display;
    return {
      dx: Math.round(((move.clientX - origin.clientX) / rect.width) * width),
      dy: Math.round(((move.clientY - origin.clientY) / rect.height) * height),
    };
  }

  /** Shows what letting go of an element does that is moved together with the pointer. */
  private showPlaceOfMoved(pointer: PointerEvent, item: StudioItem): void {
    const place = this.placeOfMoved(pointer, item);
    this.showDropPlace(place, item.id);
    if (place.kind === "layout") {
      // The layout decides where it goes, so there is nothing to line it up with.
      this.guides = [];
      this.spacing = [];
    }
  }

  /** Drag out a box on empty canvas to select what it touches; a plain click deselects. */
  private onCanvasPointerDown(event: PointerEvent): void {
    if (this.startsViewDrag(event, true)) return;
    if (this.isBasic || isFinger(event)) return;
    const start = this.clampedPointAt(event.clientX, event.clientY);
    if (!start) return;
    const additive = event.shiftKey;
    const base = additive ? this.selectedItemIds : [];
    this.stopGesture?.();
    const clear = (): void => {
      this.marquee = undefined;
    };
    const stopTracking = trackPointerGesture({
      origin: event,
      threshold: GESTURE_THRESHOLD,
      onMove: (move) => {
        const end = this.clampedPointAt(move.clientX, move.clientY);
        if (!end) return;
        const box = boxBetween(start, end);
        this.marquee = box;
        const touched = marqueeSelection(
          this.dashboard,
          box,
          this.enteredGroupId || undefined,
          this.measure
        );
        emit(this, "selection-change", {
          itemIds: [...new Set([...base, ...touched])],
        });
      },
      onEnd: (_end, activated) => {
        clear();
        if (!activated && !additive) this.deselect();
      },
      onCancel: clear,
    });
    this.stopGesture = () => {
      stopTracking();
      clear();
    };
  }

  /** A long press opens the menu while the finger is down, which then drags no more. */
  private leaveToMenu(): void {
    if (this.touchView.isTouched) this.endGesture();
  }

  private onItemContextMenu(event: MouseEvent, pressed: StudioItem): void {
    event.preventDefault();
    event.stopPropagation();
    this.leaveToMenu();
    emit(this, "context-menu", {
      source: "canvas",
      itemId: this.targetOf(pressed).id,
      clientX: event.clientX,
      clientY: event.clientY,
    });
  }

  private onCanvasContextMenu(event: MouseEvent): void {
    event.preventDefault();
    if (this.isBasic) return;
    this.leaveToMenu();
    emit(this, "context-menu", {
      source: "empty",
      clientX: event.clientX,
      clientY: event.clientY,
      point: this.clampedPointAt(event.clientX, event.clientY),
    });
  }

  private onItemDoubleClick(event: MouseEvent, pressed: StudioItem): void {
    event.stopPropagation();
    const target = this.targetOf(pressed);
    if (isContainer(target) && target.grouped) {
      emit(this, "group-enter", { groupId: target.id });
    }
  }

  // --- events from the toolbar and the stage -------------------------------

  private runCommand(id: CommandId): void {
    emit(this, "command", { id });
  }

  private toggleSnap(): void {
    emit(this, "snap-toggle");
  }

  private deselect(): void {
    emit(this, "item-select", { itemId: "" });
  }

  private onStageDragOver(event: DragEvent): void {
    if (this.acceptingDrop) {
      event.preventDefault();
    }
  }

  private onStageDrop(event: DragEvent): void {
    event.preventDefault();
  }

  private onZoomChange(event: OdsEvent<"zoom-change">): void {
    event.stopPropagation();
    this.setViewport(withZoom(this.viewport, event.detail.zoom));
  }

  private onZoomReset(event: Event): void {
    event.stopPropagation();
    this.resetView();
  }

  private onZoomStep(event: OdsEvent<"zoom-step">): void {
    event.stopPropagation();
    this.setViewport(zoomStep(this.viewport, event.detail.direction));
  }

  private onZoomFit(event: Event): void {
    event.stopPropagation();
    this.toggleFitView();
    // The button alone goes with the press, and must not take the focus with it.
    if (this.zoomControls === "fit" && this.stage) focusOnce(this.stage);
  }

  /**
   * A low canvas has only a way back to a view that was lost. That needs no room of its own, so
   * it is not there together with the bar of the selection.
   */
  private get zoomControls(): "all" | "fit" | "none" {
    const { measuredStage } = this;
    if (!this.narrow || !measuredStage || hasZoomBar(measuredStage)) {
      return "all";
    }
    const { stageSize } = this;
    const isLost =
      stageSize && !isFitted(this.viewport, stageSize, this.shownArea);
    return isLost && !this.hasSelectionBar ? "fit" : "none";
  }

  private renderZoomBar(): TemplateResult | typeof nothing {
    const { zoomControls } = this;
    if (zoomControls === "none") return nothing;
    return html`
      <ods-zoom-bar
        .zoom=${this.viewport.zoom}
        .narrow=${this.narrow}
        .onlyFit=${zoomControls === "fit"}
        @zoom-change=${this.onZoomChange}
        @zoom-step=${this.onZoomStep}
        @zoom-reset=${this.onZoomReset}
        @zoom-fit=${this.onZoomFit}
      ></ods-zoom-bar>
    `;
  }

  // --- items -----------------------------------------------------------------

  private resizeHandleLabel(item: StudioItem, handle: ResizeHandle): string {
    return strings.canvas.resizeHandle(item.name, strings.canvas.sides[handle]);
  }

  private renderBadges(item: StudioItem): TemplateResult {
    return html`
      ${
        item.hidden
          ? html`
              <span class="hidden-label">${strings.canvas.hidden}</span>
            `
          : nothing
      }
      ${
        item.locked
          ? html`
              <ha-icon class="lock-badge" icon="mdi:lock"></ha-icon>
            `
          : [this.renderExpressionLock(item), this.renderFullSize(item)]
      }
    `;
  }

  /** Says why a container cannot be dragged: both of its sides follow the display. */
  private renderFullSize(item: StudioItem): TemplateResult | typeof nothing {
    if (!isFullSize(item)) return nothing;
    const reason = strings.canvas.fillsDisplay;
    return html`
      <ha-icon
        class="lock-badge full-size"
        icon="mdi:fit-to-screen-outline"
        role="img"
        title=${reason}
        aria-label=${reason}
      ></ha-icon>
    `;
  }

  /** Says why an item cannot be dragged: a position field is an expression. */
  private renderExpressionLock(
    item: StudioItem
  ): TemplateResult | typeof nothing {
    const { position, scalingBlockedBy } = itemLocks(item, this.primitives);
    const reason = this.lockReason(position, scalingBlockedBy);
    if (!reason) return nothing;
    return html`
      <ha-icon
        class="lock-badge expression-lock"
        icon="mdi:function-variant"
        title=${reason}
        aria-label=${reason}
      ></ha-icon>
    `;
  }

  private lockReason(position: string[], blockedBy: string[]): string {
    if (position.length > 0) {
      return strings.expression.positionLocked(position.join(", "));
    }
    if (blockedBy.length > 0) {
      return strings.expression.scalingLocked(blockedBy.join(", "));
    }
    return "";
  }

  private renderSelectionSize(box: ItemBounds, degrees = 0): TemplateResult {
    const width = Math.round(box.width);
    const height = Math.round(box.height);
    const turn = degrees === 0 ? "" : ` · ${degrees}°`;
    const { zoom } = this.viewport;
    const gap = sizeBadgeGap(
      outlinedFrame(box.width * zoom, box.height * zoom)
    );
    return html`
      <output
        class="selection-size"
        aria-live="off"
        style=${styleMap({ "--gap": String(gap) })}
      >
        ${strings.common.size(width, height)}${turn}
      </output>
    `;
  }

  private renderHandles(item: StudioItem, box: ItemBounds): TemplateResult[] {
    // The handles are those of an upright box; a turned item is moved and turned.
    if (rotationOf(item) !== 0) return [];
    if (item.kind === "primitive" && !isResizable(item.primitive)) return [];
    // A line is shaped by its two ends, which have handles of their own.
    if (item.kind === "primitive" && item.primitive.type === "line") return [];
    const disabled = itemLocks(item, this.primitives).handles;
    const { zoom } = this.viewport;
    const frame = outlinedFrame(
      box.width * zoom,
      box.height * zoom,
      item.hidden ? HIDDEN_OUTLINE : undefined
    );
    return freeHandles(item)
      .filter((handle) => !disabled.includes(handle))
      .map((handle) =>
        this.renderResizeHandle(item, handle, frame, (event) =>
          this.onHandlePointerDown(event, item, handle)
        )
      );
  }

  /**
   * The handles of an element that an automatic layout has placed. They are not in its outline,
   * because the next element can begin where it ends and would cover them.
   */
  private renderLayoutHandles(placed: Placed): TemplateResult | typeof nothing {
    const { item, parent } = placed;
    if (!parent || !isAutomatic(parent)) return nothing;
    const box = this.boxOf(placed);
    if (!this.showsHandles(item) || !box || isZeroSized(placed, box)) {
      return nothing;
    }
    const { zoom } = this.viewport;
    const frame = placedFrame(box.width * zoom, box.height * zoom);
    return html`
      <div
        class="layout-handles"
        style=${styleMap(percentBox(box, this.dashboard.display))}
        @contextmenu=${(event: MouseEvent) =>
          this.onItemContextMenu(event, item)}
      >
        ${layoutHandles(item, parent).map((handle) =>
          this.renderResizeHandle(item, handle, frame, (event) =>
            this.onLayoutHandlePointerDown(event, item, handle)
          )
        )}
      </div>
    `;
  }

  private renderResizeHandle(
    item: StudioItem,
    handle: ResizeHandle,
    frame: Frame,
    onPointerDown: (event: PointerEvent) => void
  ): TemplateResult {
    return html`
      <button
        data-resize-handle=${handle}
        class=${`resize-handle resize-${handle}`}
        tabindex="-1"
        style=${styleMap(handleStyle(handle, frame))}
        aria-label=${this.resizeHandleLabel(item, handle)}
        @pointerdown=${onPointerDown}
      ></button>
    `;
  }

  /** Everything around a selected element that changes its size, its turn or its points. */
  private renderControls(
    placed: Placed,
    box: ItemBounds
  ): TemplateResult | typeof nothing {
    const { item, parent } = placed;
    if (!this.showsHandles(item) || (parent && isAutomatic(parent))) {
      return nothing;
    }
    return html`
      ${this.renderHandles(item, box)} ${this.renderRotateHandle(item)}
      ${this.renderPointHandles(placed, box)}
    `;
  }

  /** A primitive the renderer turns, whose turn no expression drives. */
  private isTurnableByHand(item: StudioItem): item is PrimitiveItem {
    return (
      item.kind === "primitive" &&
      isTurnable(item.primitive) &&
      item.expressions?.[ROTATION_KEY] === undefined
    );
  }

  private renderRotateHandle(
    item: StudioItem
  ): TemplateResult | typeof nothing {
    if (!this.isTurnableByHand(item)) return nothing;
    return html`
      <button
        data-rotate-handle
        class="rotate-handle"
        tabindex="-1"
        aria-label=${strings.canvas.rotateHandle(item.name)}
        title=${strings.canvas.rotateHandle(item.name)}
        @pointerdown=${(event: PointerEvent) =>
          this.onRotateHandlePointerDown(event, item)}
      ></button>
    `;
  }

  /** Where an item turns about, in display pixels. */
  private pivotFor(item: StudioItem, box: ItemBounds): Position {
    const pivot = this.preview?.itemPivots?.[item.id];
    const composed = this.preview?.itemBounds[item.id];
    return pivotOf(
      box,
      pivot && composed ? { pivot, box: composed } : undefined
    );
  }

  /** The inline style that turns an item's frame about its pivot; none while upright. */
  private turnStyle(item: StudioItem, box: ItemBounds): Record<string, string> {
    const degrees = rotationOf(item);
    if (degrees === 0) return {};
    const origin = originPercent(box, this.pivotFor(item, box));
    return {
      transform: `rotate(${degrees}deg)`,
      "transform-origin": `${origin.x}% ${origin.y}%`,
      "--turn": `${degrees}deg`,
    };
  }

  /** Where a point of the item lies inside the item's selection box, in percent. */
  private pointPosition(
    point: Point,
    offset: { x: number; y: number },
    box: ItemBounds
  ): Record<string, string> {
    const left =
      ((point[0] + offset.x - box.x + 0.5) / Math.max(box.width, 1)) * 100;
    const top =
      ((point[1] + offset.y - box.y + 0.5) / Math.max(box.height, 1)) * 100;
    return { left: `${left}%`, top: `${top}%` };
  }

  /**
   * A selected polygon or line has a round handle on each of its points. Dragging one moves
   * that point, double-clicking one of a polygon removes it, and the `+` in the middle of an
   * edge of a polygon adds a point there.
   */
  private renderPointHandles(
    placed: Placed,
    box: ItemBounds
  ): TemplateResult[] {
    const { item, offset } = placed;
    // The stored points do not say where the backend drew them.
    if (placed.arranged) return [];
    if (item.kind !== "primitive" || rotationOf(item) !== 0) return [];
    const points = editablePoints(item.primitive);
    if (!points || itemLocks(item, this.primitives).position.length > 0) {
      return [];
    }
    const handles = points.map(
      (point, index) => html`
        <button
          data-point-handle=${index}
          class="point-handle"
          tabindex="-1"
          aria-label=${strings.canvas.pointHandle(item.name, index + 1)}
          style=${styleMap(this.pointPosition(point, offset, box))}
          @pointerdown=${(event: PointerEvent) =>
            this.onPointHandlePointerDown(event, item, index)}
          @dblclick=${(event: MouseEvent) =>
            this.onPointHandleDoubleClick(event, item, index)}
        ></button>
      `
    );
    return [...handles, ...this.renderEdgeAdders(item, points, offset, box)];
  }

  /** The `+` handles in the middle of every edge of a polygon, closing edge included. */
  private renderEdgeAdders(
    item: PrimitiveItem,
    points: Point[],
    offset: { x: number; y: number },
    box: ItemBounds
  ): TemplateResult[] {
    if (item.primitive.type !== "polygon" || !canAddPoint(points)) return [];
    return points.map(
      (point, index) => html`
        <button
          data-edge-add=${index}
          class="edge-add"
          tabindex="-1"
          aria-label=${strings.canvas.addPoint(item.name, index + 1)}
          style=${styleMap(
            this.pointPosition(
              midpoint(point, points[(index + 1) % points.length]),
              offset,
              box
            )
          )}
          @pointerdown=${this.onEdgeAddPointerDown}
          @click=${() => this.addPointAfter(item, points, index)}
        ></button>
      `
    );
  }

  /** A press on an add handle must not start moving the element under it. */
  private onEdgeAddPointerDown(event: PointerEvent): void {
    if (this.startsViewDrag(event) || this.startsMoveOfTouched(event)) return;
    event.stopPropagation();
    event.preventDefault();
  }

  private changePoints(item: PrimitiveItem, points: Point[]): void {
    emit(this, "item-select", { itemId: item.id });
    emit(this, "primitive-field-change", { key: "points", value: points });
  }

  private addPointAfter(
    item: PrimitiveItem,
    points: Point[],
    index: number
  ): void {
    if (this.pressedElement) return;
    const next = points[(index + 1) % points.length];
    this.changePoints(
      item,
      insertPoint(points, index, midpoint(points[index], next))
    );
  }

  private onPointHandleDoubleClick(
    event: MouseEvent,
    item: StudioItem,
    index: number
  ): void {
    if (this.pressedElement) return;
    event.stopPropagation();
    if (item.kind !== "primitive" || item.locked) return;
    const points = editablePoints(item.primitive);
    if (!points || item.primitive.type !== "polygon") return;
    this.changePoints(item, removePoint(points, index));
  }

  private onPointHandlePointerDown(
    event: PointerEvent,
    item: StudioItem,
    index: number
  ): void {
    if (this.startsViewDrag(event) || this.startsMoveOfTouched(event)) return;
    event.stopPropagation();
    event.preventDefault();
    emit(this, "item-select", { itemId: item.id });
    if (item.kind !== "primitive" || item.locked) return;
    this.beginPointDrag(event, item, index);
  }

  /** Drag one point of a polygon or line; the others stay where they are. */
  private beginPointDrag(
    event: PointerEvent,
    item: PrimitiveItem,
    index: number
  ): void {
    if (!editablePoints(item.primitive)) return;
    this.stopGesture?.();
    const before = structuredClone(this.dashboard);
    const clear = (): void => {
      this.usesColumns = false;
    };
    const stopWatching = this.watchEscape(clear, before);
    const { offset, parent } = locate(this.dashboard.items, item.id) ?? {};
    const columns = parent ? undefined : columnLines(this.dashboard.display);
    const stopTracking = trackPointerGesture({
      origin: event,
      threshold: GESTURE_THRESHOLD,
      onMove: (move) => {
        const { dx, dy } = this.displayDelta(event, move);
        const snapping = this.snapEnabled && !move.ctrlKey && !move.metaKey;
        this.usesColumns = snapping && columns !== undefined;
        const moved = dragPoint(
          item,
          index,
          { x: dx, y: dy },
          this.dashboard,
          { offset, snapEnabled: snapping, definitions: this.primitives },
          columns
        );
        if (moved) emit(this, "items-transform", { items: [moved] });
      },
      onEnd: (_end, activated) => {
        stopWatching();
        clear();
        if (activated) emit(this, "item-transform-end", { before });
      },
      onCancel: this.cancelChange,
    });
    this.stopGesture = () => {
      stopTracking();
      stopWatching();
    };
  }

  /** Several items have no shared handles; a group scales what is in it. */
  private showsHandles(item: StudioItem): boolean {
    const [only, ...others] = this.selectedItemIds;
    if (only !== item.id || item.locked || others.length > 0) return false;
    return this.policy.allows("resize", [item.id]);
  }

  private showsGroupHint(item: StudioItem, selected: boolean): boolean {
    return (
      selected &&
      this.selectedItemIds.length === 1 &&
      isContainer(item) &&
      item.grouped &&
      this.enteredGroupId !== item.id
    );
  }

  private renderGroupHint(): TemplateResult {
    return html`
      <span class="group-hint">${strings.canvas.enterGroupHint}</span>
    `;
  }

  /** Whether the others in the selection can get their size from this one. */
  private isFirstOfSeveral({ id }: StudioItem): boolean {
    const [first, ...others] = this.selectedItemIds;
    return first === id && others.length > 0;
  }

  private itemClasses(placed: Placed): Record<string, boolean> {
    const { item } = placed;
    const selected = this.selectedItemIds.includes(item.id);
    const holdsSelection =
      isContainer(item) &&
      this.selectedItemIds.some(
        (id) => id !== item.id && locate(item.children, id) !== undefined
      );
    return {
      selection: true,
      selected,
      model: this.isFirstOfSeveral(item),
      container: isContainer(item),
      group: isContainer(item) && item.grouped,
      entered: item.id === this.enteredGroupId,
      "holds-selection": holdsSelection,
      "drop-target": item.id === this.dropContainerId,
      locked: item.locked || !this.policy.allows("drag", [item.id]),
      hidden: item.hidden,
      turned: rotationOf(item) !== 0,
    };
  }

  /** Where the outline of an item is, also while one of its handles is dragged. */
  private boxOf(placed: Placed): ItemBounds | undefined {
    const { layoutSize } = this;
    return layoutSize?.itemId === placed.item.id
      ? layoutSize.frame
      : placedBox(placed, this.measure);
  }

  private renderPlaced(placed: Placed): TemplateResult | typeof nothing {
    const { item } = placed;
    const box = this.boxOf(placed);
    if (!box) return nothing;
    const selected = this.selectedItemIds.includes(item.id);
    if (isZeroSized(placed, box)) {
      return selected ? this.renderZeroSized(item, box) : nothing;
    }
    const single = this.selectedItemIds.length === 1;
    return html`
      <div
        data-item-id=${item.id}
        class=${classMap(this.itemClasses(placed))}
        style=${styleMap({
          ...percentBox(box, this.dashboard.display),
          ...this.turnStyle(item, box),
        })}
        @pointerdown=${(event: PointerEvent) =>
          this.onItemPointerDown(event, item)}
        @dblclick=${(event: MouseEvent) => this.onItemDoubleClick(event, item)}
        @contextmenu=${(event: MouseEvent) =>
          this.onItemContextMenu(event, item)}
      >
        ${this.renderBadges(item)}
        ${selected && single ? this.renderSelectionSize(box, rotationOf(item)) : nothing}
        ${this.showsGroupHint(item, selected) ? this.renderGroupHint() : nothing}
        ${this.renderControls(placed, box)}
      </div>
    `;
  }

  /** Shows where a selected item without a size is; there is nothing to point at. */
  private renderZeroSized(item: StudioItem, box: ItemBounds): TemplateResult {
    const single = this.selectedItemIds.length === 1;
    const classes = classMap({
      selection: true,
      selected: true,
      model: this.isFirstOfSeveral(item),
      "zero-sized": true,
    });
    return html`
      <div
        data-item-id=${item.id}
        class=${classes}
        style=${styleMap(percentBox(box, this.dashboard.display))}
      >
        ${single ? this.renderSelectionSize(box) : nothing}
      </div>
    `;
  }

  /** One box around a selection of several items, with the size of all of them. */
  private renderSelectionBox(): TemplateResult | typeof nothing {
    if (this.selectedItemIds.length < 2) return nothing;
    const box = selectionBox(
      this.dashboard,
      this.selectedItemIds,
      this.measure
    );
    if (!box) return nothing;
    return html`
      <div
        class="multi-selection"
        style=${styleMap(percentBox(box, this.dashboard.display))}
      >
        ${this.renderSelectionSize(box)}
      </div>
    `;
  }

  /** A gap between two elements: a line across it with its size on a label. */
  private renderSpacing(mark: SpacingMark): TemplateResult {
    const { width, height } = this.dashboard.display;
    const horizontal = mark.axis === "x";
    const style = horizontal
      ? {
          left: `${(mark.from / width) * 100}%`,
          width: `${((mark.to - mark.from) / width) * 100}%`,
          top: `${(mark.across / height) * 100}%`,
        }
      : {
          top: `${(mark.from / height) * 100}%`,
          height: `${((mark.to - mark.from) / height) * 100}%`,
          left: `${(mark.across / width) * 100}%`,
        };
    return html`
      <div
        class="spacing ${horizontal ? "horizontal" : "vertical"}"
        style=${styleMap(style)}
      >
        <span>${Math.round(mark.to - mark.from)}</span>
      </div>
    `;
  }

  private renderGuide(guide: Guide): TemplateResult {
    const { width, height } = this.dashboard.display;
    const vertical = guide.axis === "x";
    const style = vertical
      ? {
          left: `${(guide.position / width) * 100}%`,
          top: `${(guide.from / height) * 100}%`,
          height: `${((guide.to - guide.from) / height) * 100}%`,
        }
      : {
          top: `${(guide.position / height) * 100}%`,
          left: `${(guide.from / width) * 100}%`,
          width: `${((guide.to - guide.from) / width) * 100}%`,
        };
    return html`
      <div
        class="guide ${vertical ? "vertical" : "horizontal"}"
        style=${styleMap(style)}
      ></div>
    `;
  }

  /** The outline of an element of a layout, on its way with the pointer. */
  private renderGhost(): TemplateResult | typeof nothing {
    const { ghost } = this;
    const placed = withOffsets(this.dashboard.items).find(
      ({ item }) => item.id === ghost?.itemId
    );
    const box = placed && placedBox(placed, this.measure);
    if (!ghost || !box) return nothing;
    const { x, y } = ghost.by;
    return html`
      <div
        class="drag-ghost"
        aria-hidden="true"
        style=${styleMap({
          ...percentBox(
            { ...box, x: box.x + x, y: box.y + y },
            this.dashboard.display
          ),
          ...this.turnStyle(placed.item, box),
        })}
      ></div>
    `;
  }

  private renderMarker(): TemplateResult | typeof nothing {
    const { marker } = this;
    if (!marker) return nothing;
    const { width, height } = this.dashboard.display;
    const { x, y, length, isVertical } = marker;
    const extent = isVertical
      ? { height: `${(length / height) * 100}%` }
      : { width: `${(length / width) * 100}%` };
    return html`
      <div
        class="insertion-marker ${isVertical ? "vertical" : "horizontal"}"
        aria-hidden="true"
        style=${styleMap({
          left: `${(x / width) * 100}%`,
          top: `${(y / height) * 100}%`,
          ...extent,
        })}
      ></div>
    `;
  }

  private renderMarquee(): TemplateResult | typeof nothing {
    if (!this.marquee) return nothing;
    return html`
      <div
        class="marquee"
        style=${styleMap(percentBox(this.marquee, this.dashboard.display))}
      ></div>
    `;
  }

  // --- the canvas ------------------------------------------------------------

  /** An icon button for a command, dimmed when the context says it cannot run. */
  private renderCommandButton(
    id: CommandId,
    context: CommandContext
  ): TemplateResult {
    const view = commandView(commandById(id), context, isMacPlatform());
    return html`
      <button
        aria-label=${view.label}
        title=${view.title}
        ?disabled=${!view.enabled}
        @click=${() => this.runCommand(id)}
      >
        <ha-icon icon=${view.icon}></ha-icon>
      </button>
    `;
  }

  private get historyContext(): CommandContext {
    return { canUndo: this.canUndo, canRedo: this.canRedo };
  }

  /** What the commands of the arrange bar decide on: the selection and what it aligns to. */
  private get arrangeContext(): CommandContext {
    const targets = this.selectedItemIds.flatMap(
      (id) => findItem(this.dashboard.items, id) ?? []
    );
    return {
      canUndo: false,
      canRedo: false,
      targets,
      policy: this.policy,
      alignTo: this.alignTo,
      matching: sizeMatching(this, this.selectedItemIds),
    };
  }

  private renderAlignTargetButton(
    target: AlignTarget,
    icon: string,
    label: string
  ): TemplateResult {
    return html`
      <button
        aria-label=${label}
        title=${label}
        aria-pressed=${this.alignTo === target}
        @click=${() => emit(this, "align-target-change", { target })}
      >
        <ha-icon icon=${icon}></ha-icon>
      </button>
    `;
  }

  private renderArrangeGroup(ids: CommandId[]): TemplateResult {
    const context = this.arrangeContext;
    return html`
      ${ids.map((id) => this.renderCommandButton(id, context))}
    `;
  }

  /** Align, space out, match and stack the selection; a button lights up when it can do it. */
  private renderArrangeBar(): TemplateResult {
    return html`
      <div
        class="arrange-bar"
        role="toolbar"
        aria-label=${strings.canvas.arrangeLabel}
        @focusin=${this.showFocused}
        @wheel=${this.onArrangeBarWheel}
      >
        ${this.renderArrangeGroup(ALIGN_COMMANDS)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(DISTRIBUTE_COMMANDS)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(MATCH_COMMANDS)}
        <span class="separator"></span>
        ${this.renderAlignTargetButton(
          "selection",
          "mdi:selection",
          strings.canvas.alignToSelection
        )}
        ${this.renderAlignTargetButton(
          "parent",
          "mdi:crop-free",
          strings.canvas.alignToParent
        )}
        <span class="separator"></span>
        ${this.renderArrangeGroup(ORDER_COMMANDS)}
      </div>
    `;
  }

  private renderPanToggle(): TemplateResult {
    const classes = classMap({
      "tool-toggle": true,
      "icon-if-narrow": true,
      active: this.panMode,
    });
    return html`
      <button
        class=${classes}
        aria-label=${strings.canvas.pan}
        aria-pressed=${this.panMode}
        title=${strings.canvas.panTitle}
        @click=${this.togglePan}
      >
        <ha-icon icon="mdi:pan"></ha-icon>
        <span>${strings.canvas.pan}</span>
      </button>
    `;
  }

  private renderGridToggle(): TemplateResult {
    const classes = classMap({
      "tool-toggle": true,
      "icon-if-narrow": true,
      active: this.gridVisible,
    });
    return html`
      <button
        class=${classes}
        aria-label=${strings.canvas.grid}
        aria-pressed=${this.gridVisible}
        title=${
          columnLines(this.dashboard.display)
            ? strings.columnGrid.shownTitle
            : strings.canvas.gridTitle
        }
        @click=${this.toggleGrid}
      >
        <ha-icon icon="mdi:grid"></ha-icon>
        <span>${strings.canvas.grid}</span>
      </button>
    `;
  }

  private renderSnapToggle(): TemplateResult {
    const { display } = this.dashboard;
    const { columnGrid, snapSize } = display;
    const label =
      columnGrid && columnLines(display)
        ? strings.columnGrid.snap(columnGrid.columns, columnGrid.rows)
        : strings.canvas.snap(snapSize);
    const classes = classMap({
      "tool-toggle": true,
      active: this.snapEnabled,
    });
    return html`
      <button
        class=${classes}
        aria-pressed=${this.snapEnabled}
        @click=${this.toggleSnap}
      >
        <ha-icon icon="mdi:magnet"></ha-icon>
        <span>${label}</span>
      </button>
    `;
  }

  private renderHistoryControls(): TemplateResult {
    return html`
      <div class="history-controls">
        ${this.renderCommandButton("undo", this.historyContext)}
        ${this.renderCommandButton("redo", this.historyContext)}
      </div>
    `;
  }

  private renderZoomReadout(): TemplateResult {
    return html`
      <span class="zoom-readout">${Math.round(this.viewport.zoom * 100)}%</span>
    `;
  }

  private renderSize(): TemplateResult {
    const { width, height } = this.dashboard.display;
    return html`
      <span class="size">${strings.common.sizeInPixels(width, height)}</span>
    `;
  }

  /** The way to see the dashboard on another display. */
  private renderTryDisplay(): TemplateResult {
    const { label, icon } = commandView(
      commandById("try-display"),
      this.historyContext
    );
    return html`
      <button
        class="tool-toggle try-display"
        aria-label=${label}
        title=${label}
        @click=${() => this.runCommand("try-display")}
      >
        <ha-icon icon=${icon}></ha-icon>
        <span>${label}</span>
      </button>
    `;
  }

  /**
   * The browser leaves a button that is cut where it is. One that is pressed stays there too,
   * because it must not move away from the pointer.
   */
  private readonly showFocused = ({ target }: Event): void => {
    if (!(target instanceof HTMLElement)) return;
    if (!target.matches(":focus-visible")) return;
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  /** A narrow bar begins with the buttons used most, which nothing before them can move. */
  private renderToolbarStart(): TemplateResult {
    if (!this.narrow) {
      return html`
        ${this.renderSize()} ${this.renderTryDisplay()}
      `;
    }
    return html`
      ${this.renderHistoryControls()} ${this.renderTryDisplay()}
      ${this.renderSize()}
    `;
  }

  /** Free placement: layers, pan, the snap grid and snapping. */
  private renderToolbar(): TemplateResult {
    const dashboard = this.dashboard;
    const { padding } = dashboard.display;
    return html`
      <div class="workspace-meta" @focusin=${this.showFocused}>
        ${this.renderToolbarStart()}
        <span
          class="work"
          role="status"
          .textContent=${this.workMessage}
        ></span>
        <span class="layer-count">
          ${strings.canvas.layers(countItems(dashboard.items))}
        </span>
        <span class="padding">${strings.canvas.padding(padding)}</span>
        ${this.narrow ? nothing : this.renderHistoryControls()}
        ${this.renderPanToggle()} ${this.renderGridToggle()}
        ${this.renderSnapToggle()} ${this.renderZoomReadout()}
      </div>
    `;
  }

  /** Regions: the size, undo and redo, pan and zoom; there is nothing to snap to. */
  private renderBasicToolbar(): TemplateResult {
    const { padding } = this.dashboard.display;
    return html`
      <div class="workspace-meta" @focusin=${this.showFocused}>
        ${this.renderToolbarStart()}
        <span class="padding">${strings.canvas.padding(padding)}</span>
        ${this.narrow ? nothing : this.renderHistoryControls()}
        ${this.renderPanToggle()} ${this.renderZoomReadout()}
      </div>
    `;
  }

  private renderPreview(): TemplateResult {
    if (!this.preview) {
      return html`
        <div class="canvas-placeholder">${strings.canvas.rendering}</div>
      `;
    }
    const preview = this.preview;
    const margin = preview.margin ?? 0;
    // A reused img can show the old pixels while the next URL loads. Replace the
    // image with its own labels, positioned by the same preview even during edits.
    return html`
      ${keyed(
        preview.imageUrl,
        html`
          <img
            draggable="false"
            src=${preview.imageUrl}
            alt=${strings.canvas.previewAlt}
            style=${styleMap(this.pixelBox(preview.fit, margin))}
          />
        `
      )}
      ${preview.exampleItems.map((id) => {
        const box = preview.itemBounds[id];
        if (!box) return nothing;
        const position = { left: `${box.x}px`, top: `${box.y + box.height}px` };
        return html`
          <ods-example-badge style=${styleMap(position)}></ods-example-badge>
        `;
      })}
      ${this.renderClipFrame(margin > 0 || preview.fit !== undefined)}
      ${this.renderFrameCover(preview)}
    `;
  }

  /**
   * The picture is larger than the display by `margin` on each side, so what hangs out of
   * the display is seen; its middle is the display.
   */
  private pixelBox(
    fit: PictureFit | undefined,
    margin = 0
  ): Record<string, string> {
    const box = displayBox(this.dashboard.display, fit, margin);
    return {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    };
  }

  /** Outlines the dashboard: what is outside the frame is cut off. */
  private renderClipFrame(isShown: boolean): TemplateResult | typeof nothing {
    if (!isShown) return nothing;
    return html`
      <div class="clip-frame" aria-hidden="true"></div>
    `;
  }

  private renderFrameCover({
    fit,
    hidden,
  }: PreviewState): TemplateResult | typeof nothing {
    if (!fit || !hidden) return nothing;
    const { width, height } = this.dashboard.display;
    return html`
      <ods-frame-cover
        aria-hidden="true"
        style=${styleMap(this.pixelBox(fit))}
        .width=${width}
        .height=${height}
        .margins=${hidden}
        .name=${this.displayName}
      ></ods-frame-cover>
    `;
  }

  private renderRegions(): TemplateResult {
    return html`
      <ods-region-layer
        .dashboard=${this.dashboard}
        .frames=${this.layoutFrames}
        .limits=${this.layoutLimits}
        .widgets=${this.widgets}
        .step=${this.basicStep}
        .zoom=${this.viewport.zoom}
        .selectedRegionId=${this.selectedRegionId}
        .moveMessage=${this.moveMessage}
        .focusSource=${this.focusSource}
        .movesView=${this.movesViewOnStage}
      ></ods-region-layer>
    `;
  }

  /** The elements of an advanced dashboard, with their handles and guides. */
  private renderItems(): TemplateResult {
    const dashboard = this.dashboard;
    const placedItems = withOffsets(dashboard.items);
    const workingAreaStyle = styleMap({
      ...percentBox(workingArea(dashboard), dashboard.display),
      "--snap-size": `${dashboard.display.snapSize * this.viewport.zoom}px`,
    });
    const columns = columnLines(dashboard.display);
    const hasDots = this.gridVisible && !columns;
    const showsColumns = this.gridVisible || this.usesColumns;
    return html`
      <div
        class="working-area ${hasDots ? "" : "no-grid"}"
        aria-hidden="true"
        style=${workingAreaStyle}
      ></div>
      ${
        columns && showsColumns
          ? html`
              <ods-column-grid
                aria-hidden="true"
                .lines=${columns}
              ></ods-column-grid>
            `
          : nothing
      }
      ${placedItems.map((placed) => this.renderPlaced(placed))}
      ${this.renderSelectionBox()} ${this.renderMarquee()}
      ${this.guides.map((guide) => this.renderGuide(guide))}
      ${this.spacing.map((mark) => this.renderSpacing(mark))}
      ${placedItems.map((placed) => this.renderLayoutHandles(placed))}
      ${this.renderGhost()} ${this.renderMarker()}
    `;
  }

  private renderMoveMessage(): TemplateResult {
    return html`
      <div class="only-spoken" role="status">${this.moveMessage}</div>
    `;
  }

  private renderStage(): TemplateResult {
    const dashboard = this.dashboard;
    const { width, height } = dashboard.display;
    const { zoom, panX, panY } = this.viewport;
    const viewportStyle = styleMap({
      transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
    });
    const canvasStyle = styleMap({
      width: `${width}px`,
      height: `${height}px`,
      // The overlay is drawn inside the zoomed canvas; this brings its sizes back to the screen.
      "--ui": String(1 / zoom),
    });
    const stageClasses = classMap({
      "canvas-stage": true,
      "view-drag": this.spaceHeld,
      "accepting-drop": this.acceptingDrop,
    });
    return html`
      <section
        class=${stageClasses}
        @wheel=${this.onWheel}
        @pointerdown=${this.onStagePointerDown}
        @dragover=${this.onStageDragOver}
        @drop=${this.onStageDrop}
      >
        <div class="canvas-viewport" style=${viewportStyle}>
          <div
            class="canvas"
            style=${canvasStyle}
            @pointerdown=${this.onCanvasPointerDown}
            @contextmenu=${this.onCanvasContextMenu}
          >
            ${this.renderPreview()}
            ${this.isBasic ? this.renderRegions() : this.renderItems()}
          </div>
        </div>
        ${this.renderZoomBar()}
      </section>
    `;
  }

  protected render(): TemplateResult {
    const classes = classMap({
      workspace: true,
      basic: this.isBasic,
      free: !this.isBasic,
      narrow: this.narrow,
    });
    return html`
      <main class=${classes}>
        ${this.isBasic ? this.renderBasicToolbar() : this.renderToolbar()}
        ${this.isBasic ? nothing : this.renderArrangeBar()}
        ${this.renderStage()}
        ${this.isBasic ? nothing : this.renderMoveMessage()}
      </main>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-canvas": OdsCanvas;
  }
}
