import type { PrimitiveDefinition, StudioItem } from "./types";

/**
 * The field that keeps an item from being placed directly in an automatic container, or
 * `undefined` when nothing does. An absolute container around the item always helps.
 *
 * The backend refuses the same items (`_check_direct_placement` in `items.py`).
 */
export const directPlacementBlocker = (
  item: StudioItem,
  definitions: PrimitiveDefinition[]
): string | undefined => {
  if (item.kind !== "primitive") return undefined;
  const { primitive, expressions = {} } = item;
  const definition = definitions.find(({ type }) => type === primitive.type);
  if (!definition?.automaticPlacement) return "type";
  if ("rotation" in primitive && primitive.rotation) return "rotation";
  const placed = definition.fields.filter(
    ({ key, shape }) =>
      key === "rotation" || shape === "coordinate" || shape === "points"
  );
  return placed.find(({ key }) => key in expressions)?.key;
};
