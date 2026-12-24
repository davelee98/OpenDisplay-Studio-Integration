import { isSingleExpression, VISIBLE_KEY } from "./expressions";
import type { PrimitiveDefinition, StudioItem } from "./types";

/** What keeps an item from being placed directly in an automatic container. */
export interface PlacementBlocker {
  /** The field of the item, or `type` for a primitive that is not supported at all. */
  field: string;
  /**
   * Whether an absolute container around the item helps. It does not for a template that
   * no container accepts, because the offset of the container cannot be added to it.
   */
  wrapperHelps: boolean;
}

/**
 * Why an item cannot be placed directly in an automatic container, or `undefined` when it
 * can. The backend refuses the same items (`items.py`).
 */
export const directPlacementBlocker = (
  item: StudioItem,
  definitions: PrimitiveDefinition[]
): PlacementBlocker | undefined => {
  const { expressions = {} } = item;
  const visible = expressions[VISIBLE_KEY];
  if (visible !== undefined && !isSingleExpression(visible)) {
    return { field: VISIBLE_KEY, wrapperHelps: false };
  }
  if (item.kind !== "primitive") return undefined;
  const { primitive } = item;
  const definition = definitions.find(({ type }) => type === primitive.type);
  const expressed =
    definition?.fields.filter(({ key }) => key in expressions) ?? [];
  const refusedInContainers = expressed.find(
    ({ key, shape }) =>
      shape === "points" ||
      (shape === "coordinate" && !isSingleExpression(expressions[key]))
  );
  if (refusedInContainers) {
    return { field: refusedInContainers.key, wrapperHelps: false };
  }
  if (!definition?.automaticPlacement) {
    return { field: "type", wrapperHelps: true };
  }
  if ("rotation" in primitive && primitive.rotation) {
    return { field: "rotation", wrapperHelps: true };
  }
  const placed = expressed.find(
    ({ key, shape }) => key === "rotation" || shape === "coordinate"
  );
  return placed && { field: placed.key, wrapperHelps: true };
};
