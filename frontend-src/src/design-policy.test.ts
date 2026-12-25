import { describe, expect, it } from "vitest";
import { commandById, type CommandId } from "./commands";
import { designPolicy, fieldEdit, type FieldEdit } from "./design-policy";
import { containerItem, textItem, widgetItem } from "./test-support";
import type { StudioItem } from "./types";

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
      expect(policy.allows("drag", ["free"])).toBe(true);
      expect(policy.allows("insert", [], "outer")).toBe(true);
      for (const item of [outer, row, nested, widget]) {
        expect(policy.allows("drag", [item.id])).toBe(false);
        expect(policy.allows("structure", [item.id])).toBe(false);
        expect(policy.allows("delete-item", [item.id])).toBe(false);
        expect(policy.allows("copy", [item.id])).toBe(true);
      }
      for (const parent of [nested, row]) {
        expect(policy.allows("insert", [], parent.id)).toBe(false);
        expect(policy.allows("structure", ["free"], parent.id)).toBe(false);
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
      expect(policy.allows("drag", [child.id])).toBe(false);
    }
  });

  /** What the properties panel may change of an element, by name. */
  const editsOf = (items: StudioItem[], id: string): FieldEdit[] => {
    const policy = designPolicy(items);
    const all = ["place", "align", "size", "fields", "rules"] as const;
    return all.filter((edit) => policy.allows(edit, [id]));
  };
  const PLACED: FieldEdit[] = ["place", "align", "size", "fields"];
  const row = (id: string, children: StudioItem[] = []): StudioItem =>
    containerItem(id, children, { layoutRules: { display: "flex" } });

  it("lets the outermost container be placed and changed, not what it arranges", () => {
    const items = [
      containerItem("wrapper", [
        row("outer", [
          textItem("label"),
          row("nested"),
          containerItem("absolute", [textItem("deep"), row("inside")]),
        ]),
      ]),
    ];
    expect(editsOf(items, "wrapper")).toEqual(PLACED);
    expect(editsOf(items, "outer")).toEqual([...PLACED, "rules"]);
    expect(editsOf(items, "label")).toEqual([]);
    expect(editsOf(items, "nested")).toEqual(["rules"]);
    expect(editsOf(items, "absolute")).toEqual([]);
    expect(editsOf(items, "deep")).toEqual([]);
    // Its own place counts, but the stored size of the container around it may not.
    expect(editsOf(items, "inside")).toEqual([
      "place",
      "size",
      "fields",
      "rules",
    ]);
  });

  it("does not scale a group with an automatic layout in it", () => {
    const group = containerItem("group", [containerItem("box", [row("row")])], {
      grouped: true,
    });
    expect(editsOf([group], "group")).toEqual(["place", "align", "fields"]);
    expect(editsOf([group], "box")).toEqual(PLACED);
  });

  it("allows everything but layout rules in an absolute dashboard", () => {
    const group = containerItem("group", [textItem()], { grouped: true });
    expect(editsOf([group], "group")).toEqual(PLACED);
    expect(editsOf([group], "text")).toEqual(PLACED);
  });

  it("knows what a number of the panel changes", () => {
    expect(["x", "y", "width", "height", "radius"].map(fieldEdit)).toEqual([
      "place",
      "place",
      "size",
      "size",
      "fields",
    ]);
  });
});
