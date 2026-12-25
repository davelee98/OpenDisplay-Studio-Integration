import type { CommandId } from "./commands";
import { isChildRule } from "./misplaced-rules";
import { isAutomatic, isContainer, isGroup, locate, withOffsets } from "./tree";
import type { ItemBounds, StudioItem } from "./types";

/**
 * What the properties panel changes of an element: where it is, its place in the container
 * around it, its size, its other layout fields, how it arranges its own elements, and what it
 * asks of the container that arranges it, such as a width (`request`).
 */
const FIELD_EDITS = [
  "place",
  "align",
  "size",
  "fields",
  "rules",
  "request",
] as const;
export type FieldEdit = (typeof FIELD_EDITS)[number];
/**
 * Everything else that can change a layout: moving and resizing on the canvas (`drag`),
 * another order or container (`structure`), a new element, and the commands.
 */
type Operation = CommandId | FieldEdit | "drag" | "structure" | "insert";

export interface DesignPolicy {
  allows(operation: Operation, ids: string[], destination?: string): boolean;
  withoutFrame(id: string): boolean;
}

const independentOfGeometry = new Set<Operation>([
  "copy",
  "rename",
  "toggle-hidden",
  "toggle-locked",
  "enter-group",
  "exit-group",
  "undo",
  "redo",
  "deselect",
  "save",
  "toggle-code",
  "zoom-in",
  "zoom-out",
  "zoom-reset",
  "show-shortcuts",
]);

const isFieldEdit = (operation: Operation): operation is FieldEdit =>
  FIELD_EDITS.some((edit) => edit === operation);

const STORED_EDITS: Record<string, FieldEdit> = {
  x: "place",
  y: "place",
  x_start: "place",
  y_start: "place",
  x_end: "place",
  y_end: "place",
  points: "place",
  rotation: "place",
  width: "size",
  height: "size",
};

/** What a field in the layout section of the properties panel changes. */
export const fieldEdit = (key: string): FieldEdit =>
  STORED_EDITS[key] ?? "fields";

/** What a layout rule changes: the elements in the container, or the container around it. */
export const ruleEdit = (key: string): FieldEdit =>
  isChildRule(key) ? "request" : "rules";

/** A wrapper moves or scales its automatic descendants. An unrelated sibling in
 * the same absolute wrapper is still editable, and new siblings can be added.
 *
 * The outermost automatic container is placed by its own stored numbers, also inside an
 * absolute container. The properties panel can change those; the canvas cannot move it yet. */
export const designPolicy = (
  items: StudioItem[],
  bounds?: Record<string, ItemBounds>,
  matchesPreview: () => boolean = () => true
): DesignPolicy => {
  const protectedIds = new Set<string>();
  const protectedParents = new Set<string>();
  const missing = new Set<string>();
  const refused: Record<FieldEdit, Set<string>> = {
    place: new Set(),
    align: new Set(),
    size: new Set(),
    fields: new Set(),
    rules: new Set(),
    request: new Set(),
  };
  let current: boolean | undefined;
  const placed = withOffsets(items);
  for (const { item, parent, arranged, concealed } of placed.reverse()) {
    const automatic = isAutomatic(item);
    if (arranged || automatic) {
      protectedParents.add(item.id);
      protectedIds.add(item.id);
      if (concealed) {
        missing.add(item.id);
      } else if (arranged && bounds && !bounds[item.id]) {
        // Only compare documents when missing bounds could grant permission to delete.
        current ??= matchesPreview();
        if (current) missing.add(item.id);
      }
    }
    if (protectedIds.has(item.id) && parent) protectedIds.add(parent.id);

    const isPlacedByParent = parent !== undefined && isAutomatic(parent);
    if (isPlacedByParent || (arranged && !automatic)) {
      refused.place.add(item.id);
      refused.size.add(item.id);
      // In an absolute container inside an automatic one, nothing can be changed yet.
      if (!isPlacedByParent) refused.fields.add(item.id);
    }
    if (!isPlacedByParent) refused.request.add(item.id);
    // The stored size of a container around it is not the size it has on the display.
    if (arranged) refused.align.add(item.id);
    // Scaling a group would rewrite the elements that an automatic layout in it places.
    if (isGroup(item) && protectedIds.has(item.id)) refused.size.add(item.id);
    // A group scales its elements, so it cannot arrange them too.
    if (!isContainer(item) || isGroup(item)) refused.rules.add(item.id);
  }

  const withoutFrame = (id: string): boolean => missing.has(id);
  return {
    withoutFrame,
    allows(operation, ids, destination) {
      if (isFieldEdit(operation)) {
        return ids.every((id) => !refused[operation].has(id));
      }
      if (independentOfGeometry.has(operation)) return true;
      if (destination && protectedParents.has(destination)) return false;
      if (
        operation === "paste" ||
        operation === "paste-here" ||
        operation === "insert"
      ) {
        return true;
      }
      return ids.every(
        (id) =>
          !protectedIds.has(id) ||
          (operation === "delete-item" && withoutFrame(id))
      );
    },
  };
};

/** Beside a row, the destination is its parent. Dropping inside uses the row itself. */
export const layerDestination = (
  items: StudioItem[],
  id: string,
  edge: "inside" | "before" | "after"
): string | undefined =>
  edge === "inside" ? id : locate(items, id)?.parent?.id;
