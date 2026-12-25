import type { LayoutChoice } from "./layout-controls";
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
type SizeRule = LayoutRuleValues[SizeKey];

/** `auto` leaves the size to the content and the container, or sets no limit. */
export const SIZE_UNITS = ["auto", "px", "%"] as const;
export type SizeUnit = (typeof SIZE_UNITS)[number];

/** The largest numbers the backend accepts (`layout_schema.json`). */
const MAX_PIXELS = 10000;
const MAX_PERCENT = 999;
/** The size of an element that has none yet: that of an Inklet without a known one. */
const FALLBACK_PIXELS = 100;

/** Where a size is measured: the frame of the element and the space around it. */
export interface SizeContext {
  /** The layout of the container around the element. */
  layout: LayoutChoice;
  /** The frame of the last picture; without one the element is hidden or has no place. */
  frame?: ItemBounds;
  /** What the container has inside its padding. */
  inside?: { width: number; height: number };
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
): number => (unit === "%" ? MAX_PERCENT : limits[sideOf(key)]);

/** The rule for a typed number. One typed without a unit is in pixels. */
export const sizeRule = (
  key: SizeKey,
  unit: SizeUnit,
  amount: number,
  context: SizeContext
): SizeRule => {
  const limited = clamp(amount, 0, largestAmount(key, unit, context));
  // The backend accepts no exponent, which a very small number would be written with.
  return unit === "%" ? `${Number(limited.toFixed(4))}%` : limited;
};

/** The size on the display, which stands in the empty box of an automatic one. */
export const shownSize = (
  key: SizeKey,
  { frame }: SizeContext
): number | undefined => frame && Math.round(frame[sideOf(key)]);

/** A percentage of the cells or of the column, which an element without a size fills. */
const isShareOfTracks = (key: SizeKey, { layout }: SizeContext): boolean =>
  layout === "grid" || (layout === "masonry" && isWidth(key));

const presentShare = (key: SizeKey, context: SizeContext): number => {
  const length = context.frame?.[sideOf(key)];
  const whole = context.inside?.[sideOf(key)];
  if (!length || !whole || isShareOfTracks(key, context)) return 100;
  return Math.max(1, Math.round((100 * length) / whole));
};

/** The rule for another unit, which keeps the size about as it is; `null` for none. */
export const withUnit = (
  key: SizeKey,
  unit: SizeUnit,
  context: SizeContext
): SizeRule | null => {
  if (unit === "auto") return null;
  const amount =
    unit === "%"
      ? presentShare(key, context)
      : shownSize(key, context) || FALLBACK_PIXELS;
  return sizeRule(key, unit, amount, context);
};

/** The padding of a container on its left and right, and on its top and bottom. */
const paddingOf = ({ layoutRules }: ContainerItem): [number, number] => {
  const padding =
    layoutRules && "padding" in layoutRules ? (layoutRules.padding ?? 0) : 0;
  if (!Array.isArray(padding)) return [2 * padding, 2 * padding];
  const [top, right, bottom = top, left = right] = padding;
  return [left + right, top + bottom];
};

const insideOf = (
  parent: ContainerItem,
  { width, height }: ItemBounds
): SizeContext["inside"] => {
  const [across, down] = paddingOf(parent);
  return { width: width - across, height: height - down };
};

/** Whether Studio draws an element as a picture, which it only does up to a limit. */
const isPicture = (item: StudioItem): boolean =>
  item.kind === "widget" ||
  (item.kind === "primitive" && item.primitive.type === "dlimg");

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
    inside: around && insideOf(parent, around),
    limits: isPicture(item)
      ? { width: sizeLimit(display.width), height: sizeLimit(display.height) }
      : { width: MAX_PIXELS, height: MAX_PIXELS },
  };
};
