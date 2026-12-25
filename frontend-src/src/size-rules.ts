import {
  MAX_PIXELS,
  type LayoutChoice,
  type LayoutRules,
} from "./layout-controls";
import type { LayoutRuleValues } from "./layout-schema";
import { clamp } from "./math";
import { sizeLimit } from "./primitives";
import type { ContainerItem, Display, ItemBounds, StudioItem } from "./types";

/**
 * The sizes an element asks of the automatic container around it: a rule such as `w: 120`,
 * `w: 50%` or none, as a number and a unit that the properties panel can show.
 */

export type SizeKey = "w" | "h" | "min_w" | "min_h" | "max_w" | "max_h";
/** The rules that hold a size within limits. */
export const LIMIT_KEYS = ["min_w", "max_w", "min_h", "max_h"] as const;
export type SizeRule = LayoutRuleValues[SizeKey];

/** `auto` leaves the size to the content and the container, or sets no limit. */
export const SIZE_UNITS = ["auto", "px", "%"] as const;
export type SizeUnit = (typeof SIZE_UNITS)[number];

/** The backend accepts a percentage below this one (`layout_schema.json`). */
const PERCENT_END = 1000;
/** The most decimal places that a number can be written with. */
const MAX_DECIMALS = 100;
/** The size of an element that has none yet: that of an Inklet without a known one. */
const FALLBACK_PIXELS = 100;

/** The part of a context that a share of the space needs. */
type KnownSpace = Pick<SizeContext, "whole">;

/** Where a size is measured: the frame of the element and the space around it. */
export interface SizeContext {
  /** The layout of the container around the element. */
  layout: LayoutChoice;
  /** The frame of the last picture; without one the element is hidden or has no place. */
  frame?: ItemBounds;
  /** What 100 % is, where it can be worked out from the container. */
  whole: { width?: number; height?: number };
  /** The largest number of pixels for each side. */
  limits: { width: number; height: number };
}

export const isLimit = (key: SizeKey): boolean =>
  LIMIT_KEYS.some((limit) => limit === key);
const isWidth = (key: SizeKey): boolean => key.endsWith("w");
const sideOf = (key: SizeKey): "width" | "height" =>
  isWidth(key) ? "width" : "height";

export const sizeUnitOf = (rule: SizeRule | undefined): SizeUnit => {
  if (rule === undefined || rule === "auto") return "auto";
  return typeof rule === "number" ? "px" : "%";
};

/** The number of a size as it was written, or `null` for a size without one. */
export const sizeAmountOf = (rule: SizeRule | undefined): number | null => {
  if (rule === undefined || rule === "auto") return null;
  return typeof rule === "number" ? rule : Number.parseFloat(rule);
};

export const largestAmount = (
  key: SizeKey,
  unit: SizeUnit,
  { limits }: SizeContext
): number => (unit === "%" ? PERCENT_END : limits[sideOf(key)]);

const percentBelowEnd = (amount: number): number =>
  amount < PERCENT_END ? Math.max(0, amount) : PERCENT_END - 1;

/** A number without an exponent, which the backend does not accept in a percentage. */
const decimal = (amount: number): `${number}` => {
  const [digits, exponent] = String(amount).split("e-");
  if (exponent === undefined) return `${amount}`;
  const [, fraction = ""] = digits.split(".");
  const places = fraction.length + Number(exponent);
  // `toFixed` writes a number, but its type is any text.
  return amount.toFixed(Math.min(places, MAX_DECIMALS)) as `${number}`;
};

/** The rule for a typed number. One typed without a unit is in pixels. */
export const sizeRule = (
  key: SizeKey,
  unit: SizeUnit,
  amount: number,
  context: SizeContext
): SizeRule => {
  if (unit === "%") return `${decimal(percentBelowEnd(amount))}%`;
  return clamp(amount, 0, largestAmount(key, unit, context));
};

/** The size on the display, which stands in the empty box of an automatic one. */
export const shownSize = (
  key: SizeKey,
  { frame }: SizeContext
): number | undefined => frame && Math.round(frame[sideOf(key)]);

/** An element without a size fills its cells in a grid and its column in a masonry. */
const fillsTracks = (key: SizeKey, { layout }: SizeContext): boolean =>
  layout === "grid" || (layout === "masonry" && isWidth(key));

/** A whole number for a size, which does not disappear unless it was 0. */
const rounded = (amount: number): number =>
  amount === 0 ? 0 : Math.max(1, Math.round(amount));

const percentOf = (
  key: SizeKey,
  rule: SizeRule | undefined,
  context: SizeContext
): number => {
  const whole = context.whole[sideOf(key)];
  if (!whole || whole < 0) return 100;
  // The frame may have grown or shrunk, so an element with a size keeps that one.
  if (typeof rule === "number") return rounded((100 * rule) / whole);
  const length = context.frame?.[sideOf(key)];
  if (!length || (!isLimit(key) && fillsTracks(key, context))) return 100;
  return rounded((100 * length) / whole);
};

const pixelsOf = (
  key: SizeKey,
  rule: SizeRule | undefined,
  context: SizeContext
): number => {
  const whole = context.whole[sideOf(key)];
  const percent = sizeUnitOf(rule) === "%" ? sizeAmountOf(rule) : null;
  if (whole && whole > 0 && percent !== null) {
    return rounded((whole * percent) / 100);
  }
  return shownSize(key, context) || FALLBACK_PIXELS;
};

/** The pixels of a size or a limit, unless it is a share of something unknown. */
export const knownPixels = (
  key: SizeKey,
  rule: SizeRule | undefined,
  { whole }: KnownSpace
): number | undefined => {
  const amount = sizeAmountOf(rule);
  if (amount === null || sizeUnitOf(rule) === "px") return amount ?? undefined;
  const all = whole[sideOf(key)];
  return all === undefined ? undefined : (Math.max(0, all) * amount) / 100;
};

/** The rule in another unit, for about the same size; `null` for none. */
export const withUnit = (
  key: SizeKey,
  unit: SizeUnit,
  rule: SizeRule | undefined,
  context: SizeContext
): SizeRule | null => {
  if (unit === "auto") return null;
  const convert = unit === "%" ? percentOf : pixelsOf;
  return sizeRule(key, unit, convert(key, rule, context), context);
};

/** The padding of a container on its left and right, and on its top and bottom. */
const paddingOf = ({ layoutRules }: ContainerItem): [number, number] => {
  const padding =
    layoutRules && "padding" in layoutRules ? (layoutRules.padding ?? 0) : 0;
  if (!Array.isArray(padding)) return [2 * padding, 2 * padding];
  const [top, right, bottom = top, left = right] = padding;
  return [left + right, top + bottom];
};

/**
 * The width of the cells of an element in equal columns. Columns of unequal width, which
 * only YAML can write, have no width that is known here.
 */
const tracksWidth = (
  item: StudioItem,
  parent: ContainerItem,
  inside: number
): number | undefined => {
  const rules: LayoutRules = parent.layoutRules ?? {};
  const { columns, gap = 0, column_gap: columnGap = gap } = rules;
  if (typeof columns !== "number") return undefined;
  const { span = 1 }: LayoutRules = item.layoutRules ?? {};
  const covered = Math.min(span, columns);
  // Gaps can need more than there is. Then the columns have no width, as in the engine.
  const column = Math.max(0, inside - columnGap * (columns - 1)) / columns;
  return covered * column + (covered - 1) * columnGap;
};

/** What 100 % of a width and of a height is, for an element in a container of this size. */
const wholeOf = (
  item: StudioItem,
  parent: ContainerItem,
  layout: LayoutChoice,
  { width, height }: ItemBounds
): SizeContext["whole"] => {
  const [across, down] = paddingOf(parent);
  const inside = width - across;
  const hasColumns = layout === "grid" || layout === "masonry";
  return {
    width: hasColumns ? tracksWidth(item, parent, inside) : inside,
    // The rows of a grid can follow their content.
    height: layout === "grid" ? undefined : height - down,
  };
};

/** Whether Studio draws an element as a picture, which it only does up to a limit. */
const isPicture = (item: StudioItem): boolean =>
  item.kind === "widget" ||
  (item.kind === "primitive" && item.primitive.type === "dlimg");

/** The largest number of pixels that `item` can ask for on each side. */
export const sizeLimits = (
  item: StudioItem,
  display: Pick<Display, "width" | "height">
): SizeContext["limits"] =>
  isPicture(item)
    ? { width: sizeLimit(display.width), height: sizeLimit(display.height) }
    : { width: MAX_PIXELS, height: MAX_PIXELS };

/** Where the sizes of `item` are measured. `bounds` is on the display. */
export const sizeContext = (
  item: StudioItem,
  parent: ContainerItem,
  layout: LayoutChoice,
  display: Pick<Display, "width" | "height">,
  bounds: Record<string, ItemBounds> = {}
): SizeContext => {
  const around = bounds[parent.id];
  const own = bounds[item.id];
  return {
    layout,
    frame: own &&
      around && { ...own, x: own.x - around.x, y: own.y - around.y },
    whole: around ? wholeOf(item, parent, layout, around) : {},
    limits: sizeLimits(item, display),
  };
};
