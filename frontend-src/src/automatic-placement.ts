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

type FindBlocker = (
  item: StudioItem,
  definitions: PrimitiveDefinition[]
) => PlacementBlocker | undefined;

/** The fields of a primitive that an expression sets. */
const expressedFields = (
  { expressions = {} }: StudioItem,
  definition: PrimitiveDefinition | undefined
): PrimitiveDefinition["fields"] =>
  definition?.fields.filter(({ key }) => key in expressions) ?? [];

/**
 * Why an item cannot be in any container, or `undefined` when it can be in one. The backend
 * refuses the same items (`items.py`).
 */
export const containerBlocker: FindBlocker = (item, definitions) => {
  const { expressions = {} } = item;
  const visible = expressions[VISIBLE_KEY];
  if (visible !== undefined && !isSingleExpression(visible)) {
    return { field: VISIBLE_KEY, wrapperHelps: false };
  }
  if (item.kind !== "primitive") return undefined;
  const { primitive } = item;
  const definition = definitions.find(({ type }) => type === primitive.type);
  const field = expressedFields(item, definition).find(
    ({ key, shape }) =>
      shape === "points" ||
      (shape === "coordinate" && !isSingleExpression(expressions[key]))
  );
  return field && { field: field.key, wrapperHelps: false };
};

/**
 * Why an item cannot be placed directly in an automatic container, or `undefined` when it
 * can. The backend refuses the same items (`items.py`).
 */
export const directPlacementBlocker: FindBlocker = (item, definitions) => {
  const blocker = containerBlocker(item, definitions);
  if (blocker || item.kind !== "primitive") return blocker;
  const { primitive } = item;
  const definition = definitions.find(({ type }) => type === primitive.type);
  if (!definition?.automaticPlacement) {
    return { field: "type", wrapperHelps: true };
  }
  if ("rotation" in primitive && primitive.rotation) {
    return { field: "rotation", wrapperHelps: true };
  }
  const placed = expressedFields(item, definition).find(
    ({ key, shape }) => key === "rotation" || shape === "coordinate"
  );
  return placed && { field: placed.key, wrapperHelps: true };
};
