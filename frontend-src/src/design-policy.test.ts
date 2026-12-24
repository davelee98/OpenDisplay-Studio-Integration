import { describe, expect, it } from "vitest";
import { commandById, type CommandId } from "./commands";
import { designPolicy } from "./design-policy";
import { containerItem, widgetItem } from "./test-support";

const frame = { x: 10, y: 10, width: 80, height: 90 };

describe("editing automatic layouts in Design", () => {
  it.each(["flex", "grid", "masonry"] as const)(
    "protects %s through absolute wrappers in either direction",
    (display) => {
      const widget = widgetItem();
      const nested = containerItem("nested", [widget]);
      const layoutRules =
        display === "flex" ? { display } : { display, columns: 2 };
      const row = containerItem("row", [nested], { layoutRules });
      const outer = containerItem("outer", [row]);
      const free = widgetItem("free");
      const policy = designPolicy([outer, free], {
        widget: frame,
        nested: frame,
      });
      expect(policy.allows("move", ["free"])).toBe(true);
      expect(policy.allows("insert", [], "outer")).toBe(true);
      for (const item of [outer, row, nested, widget]) {
        expect(policy.allows("move", [item.id])).toBe(false);
        expect(policy.allows("delete-item", [item.id])).toBe(false);
        expect(policy.allows("copy", [item.id])).toBe(true);
      }
      for (const parent of [nested, row]) {
        expect(policy.allows("insert", [], parent.id)).toBe(false);
        expect(policy.allows("move", ["free"], parent.id)).toBe(false);
        expect(policy.allows("paste", ["free"], parent.id)).toBe(false);
      }
      const context = {
        targets: [widget, free, outer],
        canUndo: true,
        canRedo: true,
        canGroup: true,
        policy,
      };
      const blocked: CommandId[] = [
        "group",
        "cut",
        "duplicate",
        "nudge-up",
        "move-up",
        "align-left",
        "distribute-horizontal",
        "delete-item",
      ];
      for (const id of blocked) {
        expect(commandById(id).isEnabled(context), id).toBe(false);
      }
      for (const id of ["undo", "redo", "copy"] as const) {
        expect(commandById(id).isEnabled(context)).toBe(true);
      }
    }
  );

  it("keeps tree actions for hidden or unplaced elements without enabling movement", () => {
    const child = widgetItem();
    const row = containerItem("row", [child], {
      layoutRules: { display: "flex" },
    });
    for (const policy of [
      designPolicy([row], {}),
      designPolicy([{ ...row, hidden: true }], { widget: frame }),
    ]) {
      expect(policy.withoutFrame(child.id)).toBe(true);
      for (const action of [
        "copy",
        "rename",
        "toggle-hidden",
        "delete-item",
      ] as const) {
        expect(policy.allows(action, [child.id])).toBe(true);
      }
      expect(policy.allows("move", [child.id])).toBe(false);
    }
  });
});
