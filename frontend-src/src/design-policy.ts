import type { CommandId } from "./commands";
import { isAutomatic, locate, withOffsets } from "./tree";
import type { ItemBounds, StudioItem } from "./types";

type Operation = CommandId | "move" | "insert";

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

/** A wrapper moves or scales its automatic descendants. An unrelated sibling in
 * the same absolute wrapper is still editable, and new siblings can be added. */
export const designPolicy = (
  items: StudioItem[],
  bounds?: Record<string, ItemBounds>,
  matchesPreview: () => boolean = () => true
): DesignPolicy => {
  const protectedIds = new Set<string>();
  const protectedParents = new Set<string>();
  const missing = new Set<string>();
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
  }

  const withoutFrame = (id: string): boolean => missing.has(id);
  return {
    withoutFrame,
    allows(operation, ids, destination) {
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
