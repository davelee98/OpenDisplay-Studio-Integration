import { participants } from "./align-selection";
import type { DesignPolicy } from "./design-policy";
import {
  itemBounds,
  packageMinSize,
  resizeConstraints,
  transformItem,
} from "./geometry";
import { drivesGeometry } from "./locks";
import { measuredBox, type PicturedDashboard } from "./measured-box";
import { isMeasured } from "./primitive-shape";
import { ROTATION_KEY, rotationOf } from "./rotation";
import { placedBox } from "./selection-gesture";
import { isWithin, locate, withOffsets } from "./tree";
import type { ItemBounds, StudioItem, WidgetDefinition } from "./types";

/**
 * Giving the elements of a selection the width or the height of the one that was selected first.
 * It is planned as a list of changed elements, so that a button knows whether it does anything.
 */

export type MatchedSide = "width" | "height";

/** What a selection can be matched to, and what that changes. */
export interface SizeMatching {
  modelName: string;
  /** The elements that change, as they are afterwards. */
  plan: (side: MatchedSide) => StudioItem[];
  /** Whether any of the others can have that size, or has it already. */
  isPossible: (side: MatchedSide) => boolean;
}

interface MatchScene extends PicturedDashboard {
  widgets: WidgetDefinition[];
  policy: Pick<DesignPolicy, "isArranged">;
}

const SIDES = {
  width: { axis: "x", handle: "e" },
  height: { axis: "y", handle: "s" },
} as const;

/**
 * Whether the size of an element is known. Only the backend knows that of a text or a QR code, and
 * of one that a template drives.
 */
const hasKnownSize = (scene: MatchScene, item: StudioItem): boolean => {
  if (item.kind !== "primitive") return true;
  const isLeftToBackend =
    isMeasured(item.primitive) || drivesGeometry(item, scene.primitives);
  return !isLeftToBackend || measuredBox(scene, item) !== undefined;
};

const modelBox = (scene: MatchScene, id: string): ItemBounds | undefined => {
  const placed = withOffsets(scene.dashboard.items).find(
    ({ item }) => item.id === id
  );
  if (!placed || !hasKnownSize(scene, placed.item)) return undefined;
  return placedBox(placed, (item, arranged) =>
    measuredBox(scene, item, arranged)
  );
};

/** A text is as large as its letters, and the box of a turned element is not what one sees. */
const hasMatchableShape = (item: StudioItem): boolean => {
  if (item.kind !== "primitive") return true;
  const { type } = item.primitive;
  const isTurned =
    rotationOf(item) !== 0 || item.expressions?.[ROTATION_KEY] !== undefined;
  return type !== "text" && type !== "multiline" && !isTurned;
};

/** Whether a line goes straight along the other side, so that a size would make it slanted. */
const isStraightAcross = (item: StudioItem, side: MatchedSide): boolean =>
  item.kind === "primitive" &&
  item.primitive.type === "line" &&
  itemBounds(item)[side] === 1;

const canMatch = (
  scene: MatchScene,
  item: StudioItem,
  side: MatchedSide,
  modelId: string
): boolean =>
  // Resizing what is around the first one could resize that too.
  !isWithin(scene.dashboard.items, modelId, item.id) &&
  !scene.policy.isArranged(item.id) &&
  !drivesGeometry(item, scene.primitives) &&
  hasMatchableShape(item) &&
  hasKnownSize(scene, item) &&
  !isStraightAcross(item, side);

/** How long an element is on one side. */
const lengthOf = (
  scene: MatchScene,
  item: StudioItem,
  side: MatchedSide
): number => itemBounds(item, measuredBox(scene, item))[side];

/** An element after dragging the handle of one side until it should be `size` long. */
const dragged = (
  scene: MatchScene,
  item: StudioItem,
  side: MatchedSide,
  size: number
): StudioItem => {
  const { dashboard, primitives, widgets } = scene;
  const measured = measuredBox(scene, item);
  const { width, height } = itemBounds(item, measured);
  const minimum = resizeConstraints(item, packageMinSize(item, widgets));
  const difference = Math.round(size - (side === "width" ? width : height));
  return transformItem(
    item,
    { mode: "resize", handle: SIDES[side].handle, shiftKey: false },
    side === "width" ? difference : 0,
    side === "height" ? difference : 0,
    dashboard,
    {
      snapEnabled: false,
      offset: locate(dashboard.items, item.id)?.offset,
      measured,
      definitions: primitives,
      // One that is smaller already does not jump to its smallest size.
      minSize: {
        width: Math.min(minimum.minimumWidth, width),
        height: Math.min(minimum.minimumHeight, height),
      },
    }
  );
};

/** The pixels from one size that an element can have to the next. */
const stepOf = (
  item: StudioItem,
  side: MatchedSide,
  length: number
): number => {
  if (item.kind !== "primitive") return 1;
  const { primitive } = item;
  if (primitive.type === "qrcode") return length / primitive.boxsize;
  if (primitive.type !== "rectangle_pattern") return 1;
  return side === "width" ? primitive.x_repeat : primitive.y_repeat;
};

/**
 * The element with the size nearest to `size` that it can have, or nothing if it has that already.
 * A drag never goes beyond the pointer, so the next larger size is tried as well. Each round
 * comes closer, and the last one leaves nothing for another press of the button.
 */
const resized = (
  scene: MatchScene,
  item: StudioItem,
  side: MatchedSide,
  size: number
): StudioItem | undefined => {
  const distance = (one: StudioItem): number =>
    Math.abs(size - lengthOf(scene, one, side));
  const nearest = (first: StudioItem, second: StudioItem): StudioItem =>
    distance(second) < distance(first) ? second : first;

  const before = lengthOf(scene, item, side);
  const reached = dragged(scene, item, side, size);
  const beyond = lengthOf(scene, reached, side) + stepOf(item, side, before);
  const best = [reached, dragged(scene, item, side, beyond)].reduce(
    nearest,
    item
  );
  if (best === item) return undefined;
  return resized(scene, best, side, size) ?? best;
};

/** What the elements with these ids can be matched to: the first, if there are others. */
export const sizeMatching = (
  scene: MatchScene,
  ids: string[]
): SizeMatching | undefined => {
  const [modelId, ...others] = ids;
  if (others.length === 0) return undefined;
  const model = locate(scene.dashboard.items, modelId)?.item;
  const box = modelBox(scene, modelId);
  if (!model || !box) return undefined;
  const candidates = (side: MatchedSide): StudioItem[] =>
    participants(scene.dashboard, ids, SIDES[side].axis, {
      measure: (item) => measuredBox(scene, item),
      movable: (item) => canMatch(scene, item, side, modelId),
    }).flatMap(({ id }) => locate(scene.dashboard.items, id)?.item ?? []);
  const plans: Partial<Record<MatchedSide, StudioItem[]>> = {};
  /** Planned once for a side: the button and its tooltip both ask for it. */
  const plan = (side: MatchedSide): StudioItem[] =>
    (plans[side] ??= candidates(side).flatMap(
      (item) => resized(scene, item, side, box[side]) ?? []
    ));
  return {
    modelName: model.name,
    plan,
    isPossible: (side) =>
      candidates(side).some(
        (item) => lengthOf(scene, item, side) === box[side]
      ) || plan(side).length > 0,
  };
};
