/** What the user has to know before a dashboard gets another display, and how it is found. */

import { hasSameContent, type DashboardSettings } from "./dashboards";
import { suggestedMapping, type ColorToMap } from "./dashboard-file";
import { needsNewItems } from "./display-choice";
import { hasFullSide, isFull } from "./display-fill";
import { PALETTE_SWATCHES } from "./palettes";
import { pivotOf, rotationOf, type Position } from "./rotation";
import { strings } from "./strings";
import * as api from "./studio-api";
import { absoluteBox, isAutomatic, isContainer, type Offset } from "./tree";
import type {
  ComposePreviewResponse,
  ContainerItem,
  Dashboard,
  DisplayChange,
  HomeAssistant,
  ItemBounds,
  Note,
  PaletteId,
  StudioItem,
} from "./types";

type Canvas = Pick<Dashboard["display"], "width" | "height">;

/** Where the renderer drew the elements of a dashboard. */
export type DrawnDashboard = Pick<
  ComposePreviewResponse,
  "itemBounds" | "itemPivots"
>;

export interface DisplayReview {
  /** The dashboard this was found for. */
  of: Dashboard;
  /** The colors its elements use that the new display lacks. */
  colors: ColorToMap[];
  /** The names of what the new display cuts or does not show; `undefined` if unknown. */
  outside?: string[];
  /** The names of the elements that cannot keep their place or size. */
  moved: string[];
}

/** What the user agreed to: a review, and the color for each color it asked about. */
export interface AgreedReview {
  of: Dashboard;
  colorMap: Record<string, string>;
}

export interface SettledChange {
  /** What changes in the dashboard besides its settings. */
  content: Partial<Dashboard>;
  /** What to ask the user first; without it there is nothing to tell. */
  review?: DisplayReview;
}

/** A rounding error of the renderer is not an element that is cut. */
const TOLERANCE = 0.5;

const fitsOn = (box: ItemBounds, canvas: Canvas): boolean =>
  box.x >= -TOLERANCE &&
  box.y >= -TOLERANCE &&
  box.x + box.width <= canvas.width + TOLERANCE &&
  box.y + box.height <= canvas.height + TOLERANCE;

const isGoneFrom = (box: ItemBounds, canvas: Canvas): boolean =>
  box.x >= canvas.width ||
  box.y >= canvas.height ||
  box.x + box.width <= 0 ||
  box.y + box.height <= 0;

/** Whether a display shows everything that another one shows. */
const hasRoomFor = (canvas: Canvas, before: Canvas): boolean =>
  canvas.width >= before.width && canvas.height >= before.height;

/** The upright box around a box that is turned clockwise about a point. */
const turnedBox = (
  box: ItemBounds,
  pivot: Position,
  degrees: number
): ItemBounds => {
  const radians = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const corners = [box.x, box.x + box.width].flatMap((left) =>
    [box.y, box.y + box.height].map((top) => ({
      x: pivot.x + (left - pivot.x) * cos - (top - pivot.y) * sin,
      y: pivot.y + (left - pivot.x) * sin + (top - pivot.y) * cos,
    }))
  );
  const x = Math.min(...corners.map((corner) => corner.x));
  const y = Math.min(...corners.map((corner) => corner.y));
  const right = Math.max(...corners.map((corner) => corner.x));
  const bottom = Math.max(...corners.map((corner) => corner.y));
  return { x, y, width: right - x, height: bottom - y };
};

/** Where an element is on the picture; `undefined` when nothing of it was drawn. */
const drawnBox = (
  item: StudioItem,
  drawn: DrawnDashboard
): ItemBounds | undefined => {
  const box = drawn.itemBounds[item.id];
  if (!box || box.width <= 0 || box.height <= 0) return undefined;
  const degrees = rotationOf(item);
  if (degrees === 0) return box;
  const pivot = drawn.itemPivots?.[item.id];
  return turnedBox(box, pivotOf(box, pivot && { pivot, box }), degrees);
};

/** The debug grid is drawn anew over the whole of any display. */
const coversDisplay = (item: StudioItem): boolean =>
  item.kind === "primitive" && item.primitive.type === "debug_grid";

/** Whether an automatic container places its children anew, so where they were says nothing. */
const isArrangedAnew = (
  item: ContainerItem,
  fitted: StudioItem | undefined
): boolean =>
  isAutomatic(item) &&
  fitted?.kind === "container" &&
  (item.width !== fitted.width || item.height !== fitted.height);

/** The same for any container among `items`; `fitted` are they as the new display takes them. */
const isAnyArrangedAnew = (
  items: StudioItem[],
  fitted: StudioItem[]
): boolean =>
  items.some((item, index) => {
    const next = fitted[index];
    if (!isContainer(item) || !next || !isContainer(next)) return false;
    return (
      isArrangedAnew(item, next) ||
      isAnyArrangedAnew(item.children, next.children)
    );
  });

/** Where an element is on the new display: a full side is there already as long as that is. */
const boxAfter = (
  box: ItemBounds,
  fitted: StudioItem | undefined,
  shift: Offset
): ItemBounds => {
  const after = absoluteBox(box, shift);
  if (!fitted || !isContainer(fitted)) return after;
  const { x, y, width, height } = fitted;
  return {
    ...after,
    ...(isFull(fitted, "x") ? { x, width } : {}),
    ...(isFull(fitted, "y") ? { y, height } : {}),
  };
};

/**
 * The names of the elements that a new display cuts or does not show, although the display
 * before showed all of them, or that it no longer shows any of. `fitted` are the elements as
 * the new display takes them, and `drawn` is where they are now. Only the picture of the new
 * display, `drawnAnew`, can tell where a container puts its elements that arranges them anew.
 * Of a container that is named as gone, nothing else is named.
 */
export const leftOutside = (
  before: Dashboard,
  canvas: Canvas,
  fitted: StudioItem[],
  drawn: DrawnDashboard,
  drawnAnew?: DrawnDashboard
): string[] => {
  const isGone = (box: ItemBounds | undefined): boolean =>
    box === undefined || isGoneFrom(box, canvas);
  const isLost = (box: ItemBounds, next: ItemBounds | undefined): boolean =>
    fitsOn(box, before.display)
      ? next === undefined || !fitsOn(next, canvas)
      : !isGoneFrom(box, before.display) && isGone(next);

  const namesIn = (
    items: StudioItem[],
    after: StudioItem[],
    shift: Offset,
    isAnew: boolean
  ): string[] =>
    items.flatMap((item, index) => {
      if (coversDisplay(item)) return [];
      const next = after[index];
      const shown = drawnBox(item, drawn);
      const box =
        isAnew && drawnAnew
          ? drawnBox(item, drawnAnew)
          : shown && boxAfter(shown, next, shift);
      const isNamed = shown !== undefined && isLost(shown, box);
      const names = isNamed ? [item.name.trim() || item.id] : [];
      if (!isContainer(item) || (isNamed && isGone(box))) return names;
      const isInsideAnew = isAnew || isArrangedAnew(item, next);
      if (isInsideAnew && !drawnAnew) return names;
      const children = next?.kind === "container" ? next.children : [];
      const moved =
        shown && box ? { x: box.x - shown.x, y: box.y - shown.y } : shift;
      return [
        ...names,
        ...namesIn(item.children, children, moved, isInsideAnew),
      ];
    });

  return namesIn(before.items, fitted, { x: 0, y: 0 }, false);
};

/** The colors to begin with: what the user picked before, if the palette has it. */
export const startMapping = (
  colors: ColorToMap[],
  picked: Record<string, string>,
  palette: PaletteId
): Record<string, string> => {
  const offered = PALETTE_SWATCHES[palette].map(({ value }) => value);
  const kept = colors
    .map(({ source }) => [source, picked[source]] as const)
    .filter(([, color]) => offered.includes(color));
  return { ...suggestedMapping(colors), ...Object.fromEntries(kept) };
};

/** How the names of a review are told. */
interface ReviewText {
  outside: Pick<Note, "title" | "help"> & { helpWithMoved: string };
  cannotTell: Pick<Note, "title" | "help">;
  moved: Pick<Note, "title" | "help">;
}

/** The names a review tells, in the order the dialog shows them. */
export const reviewNotes = (
  { outside, moved }: DisplayReview,
  text: ReviewText = strings.displayReview
): Note[] => {
  const notes: Note[] = [];
  if (!outside) notes.push({ ...text.cannotTell, names: [] });
  else if (outside.length > 0) {
    const { title, help, helpWithMoved } = text.outside;
    notes.push({
      title,
      help: moved.length > 0 ? helpWithMoved : help,
      names: outside,
    });
  }
  if (moved.length > 0) notes.push({ ...text.moved, names: moved });
  return notes;
};

const hasSomethingToTell = (review: DisplayReview): boolean =>
  review.colors.length > 0 || reviewNotes(review).length > 0;

interface Questions {
  /** The dashboard as it is now; `undefined` once nobody wants the answer. */
  now: () => Dashboard | undefined;
  /** A picture of the dashboard, or `undefined` when it cannot be drawn. */
  draw: (dashboard: Dashboard) => Promise<DrawnDashboard | undefined>;
  agreed?: AgreedReview;
}

/** A dashboard with the colors of another one, for which none was picked anew yet. */
const withItsColors = (
  dashboard: Dashboard,
  { display: { palette, background } }: Dashboard
): Dashboard => ({
  ...dashboard,
  display: { ...dashboard.display, palette, background },
});

/** What a change of the display means for a dashboard that the user has not agreed to. */
const reviewOf = async (
  before: Dashboard,
  settings: DashboardSettings,
  { content, colorsToMap, moved }: DisplayChange,
  draw: Questions["draw"]
): Promise<DisplayReview> => {
  const { display } = settings;
  // Colors that the display lacked already are not new to the user.
  const colors = before.display.palette === display.palette ? [] : colorsToMap;
  const review = { of: before, colors, outside: [], moved };
  // The regions of a basic dashboard adapt to any display.
  if (before.mode === "basic") return review;
  // A full side can get shorter on a larger display too, because of its padding.
  const isKept =
    hasRoomFor(display, before.display) && !before.items.some(hasFullSide);
  if (isKept) return review;
  const drawn = await draw(before);
  if (!drawn) return { ...review, outside: undefined };
  const { items } = content;
  const isAnew = isAnyArrangedAnew(before.items, items);
  const drawnAnew = isAnew
    ? await draw(withItsColors({ ...before, ...settings, items }, before))
    : undefined;
  if (isAnew && !drawnAnew) return { ...review, outside: undefined };
  const outside = leftOutside(before, display, items, drawn, drawnAnew);
  return { ...review, outside };
};

/**
 * What new settings make of the elements, and what to ask the user first. A save that ends
 * meanwhile may bring back other elements, which have to be asked about again, also when the
 * user agreed to a review of those before. Gives `undefined` once nobody wants the answer.
 */
export const settledChange = async (
  hass: HomeAssistant,
  settings: DashboardSettings,
  questions: Questions
): Promise<SettledChange | undefined> => {
  const { now, draw, agreed } = questions;
  const current = now();
  if (!current) return undefined;
  if (!needsNewItems(current.display, settings.display)) return { content: {} };
  const isAgreed = agreed !== undefined && hasSameContent(agreed.of, current);
  const change = await api.changeDisplay(
    hass,
    { ...current, ...settings },
    isAgreed ? agreed.colorMap : undefined
  );
  if (!now()) return undefined;
  const review = isAgreed
    ? undefined
    : await reviewOf(current, settings, change, draw);
  const after = now();
  if (!after) return undefined;
  if (!hasSameContent(current, after)) {
    return settledChange(hass, settings, questions);
  }
  const { content } = change;
  return review && hasSomethingToTell(review)
    ? { content, review }
    : { content };
};
