import { participants } from "./align-selection";
import type { DesignPolicy } from "./design-policy";
import { itemBounds, packageMinSize, transformItem } from "./geometry";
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
}

interface MatchScene extends PicturedDashboard {
  widgets: WidgetDefinition[];
  policy: Pick<DesignPolicy, "isArranged">;
}

const SIDES = {
  width: { axis: "x", handle: "e" },
  height: { axis: "y", handle: "s" },
} as const;

/** Whether the size of an element is known: only the backend can measure a text or a QR code. */
const hasKnownSize = (scene: MatchScene, item: StudioItem): boolean =>
  item.kind !== "primitive" ||
  !isMeasured(item.primitive) ||
  measuredBox(scene, item) !== undefined;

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

/** An element with another size on one side, as dragging the handle there makes it. */
const resized = (
  scene: MatchScene,
  id: string,
  side: MatchedSide,
  size: number
): StudioItem | undefined => {
  const { dashboard, primitives, widgets } = scene;
  const found = locate(dashboard.items, id);
  if (!found) return undefined;
  const { item, offset } = found;
  const measured = measuredBox(scene, item);
  const before = itemBounds(item, measured);
  const difference = Math.round(size - before[side]);
  if (difference === 0) return undefined;
  const minimum = packageMinSize(item, widgets);
  const after = transformItem(
    item,
    { mode: "resize", handle: SIDES[side].handle, shiftKey: false },
    side === "width" ? difference : 0,
    side === "height" ? difference : 0,
    dashboard,
    {
      snapEnabled: false,
      offset,
      measured,
      definitions: primitives,
      // One that is smaller already does not jump to its smallest size.
      minSize: minimum && {
        width: Math.min(minimum.width, before.width),
        height: Math.min(minimum.height, before.height),
      },
    }
  );
  return JSON.stringify(after) === JSON.stringify(item) ? undefined : after;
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
  const plan = (side: MatchedSide): StudioItem[] =>
    participants(scene.dashboard, ids, SIDES[side].axis, {
      measure: (item) => measuredBox(scene, item),
      movable: (item) => canMatch(scene, item, side, modelId),
    }).flatMap(({ id }) => resized(scene, id, side, box[side]) ?? []);
  return { modelName: model.name, plan };
};
