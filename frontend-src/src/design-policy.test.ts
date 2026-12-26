import { describe, expect, it } from "vitest";
import { commandById, type CommandId } from "./commands";
import {
  designPolicy,
  fieldEdit,
  ruleEdit,
  type FieldEdit,
} from "./design-policy";
import { containerItem, textItem, widgetItem } from "./test-support";
import type { StudioItem } from "./types";

const OPENED = [
  "structure",
  "delete-item",
  "cut",
  "copy",
  "paste",
  "paste-here",
  "duplicate",
  "move-up",
  "move-down",
  "bring-to-front",
  "send-to-back",
] as const;

const frame = { x: 10, y: 10, width: 80, height: 90 };

describe("editing automatic layouts in Design", () => {
  it.each(["flex", "grid", "masonry"] as const)(
    "tells what %s arranges from what only lies around it",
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
      expect(policy.isAbsolute("free")).toBe(true);
      for (const item of [outer, row, nested, widget]) {
        expect(policy.allows("drag", [item.id])).toBe(true);
        // What an absolute container in a layout holds is placed for good.
        expect(policy.allows("resize", [item.id])).toBe(item !== widget);
        expect(policy.isAbsolute(item.id)).toBe(false);
        expect(policy.isArranged(item.id)).toBe(
          item === nested || item === widget
        );
        for (const command of OPENED) {
          expect(policy.allows(command, [item.id]), command).toBe(true);
        }
        expect(policy.isInOrder(item.id)).toBe(item === nested);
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
        "nudge-up",
        "align-left",
        "distribute-horizontal",
      ];
      for (const id of blocked) {
        expect(commandById(id).isEnabled(context), id).toBe(false);
      }
      // The plan leaves out what a layout places (`match-size.ts`).
      const matching = {
        modelName: "free",
        plan: () => [outer],
        isPossible: () => true,
      };
      expect(
        commandById("match-width").isEnabled({ ...context, matching })
      ).toBe(true);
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

  it("moves what a layout arranges one at a time, and the rest together", () => {
    const row = containerItem(
      "row",
      [textItem("a"), textItem("b"), { ...textItem("fixed"), locked: true }],
      { layoutRules: { display: "flex" } }
    );
    const box = containerItem("box", [row]);
    const policy = designPolicy([box, textItem("free")]);
    expect(policy.allows("drag", ["a"])).toBe(true);
    expect(policy.allows("drag", ["fixed"])).toBe(false);
    expect(policy.allows("drag", ["a", "b"])).toBe(false);
    expect(policy.allows("drag", ["a", "free"])).toBe(false);
    for (const move of ["drag", "nudge-left", "nudge-up-snap"] as const) {
      expect(policy.allows(move, ["box", "free"]), move).toBe(true);
      expect(policy.allows(move, ["row", "free"]), move).toBe(true);
    }
    expect(policy.allows("nudge-left-snap", ["a"])).toBe(false);
  });

  it("keeps a locked element in its place, and only moves whole selections", () => {
    const row = containerItem(
      "row",
      [textItem("a"), { ...textItem("fixed"), locked: true }, textItem("b")],
      { layoutRules: { display: "flex" }, locked: true }
    );
    const policy = designPolicy([row, textItem("free")]);
    const moves = ["structure", "move-up", "bring-to-front", "nudge-left"];
    for (const move of moves as CommandId[]) {
      expect(policy.allows(move, ["a", "b"]), move).toBe(true);
      expect(policy.allows(move, ["a", "fixed"]), move).toBe(false);
    }
    expect(policy.allows("delete-item", ["fixed"])).toBe(true);
    expect(policy.allows("nudge-left", ["a", "free"])).toBe(false);
    expect(policy.allows("nudge-left-snap", ["a"])).toBe(false);
  });

  it("does not resize what is locked in a layout or has no frame", () => {
    const strip = containerItem(
      "row",
      [textItem("a"), { ...textItem("fixed"), locked: true }, textItem("new")],
      { layoutRules: { display: "flex" } }
    );
    const policy = designPolicy([strip], { a: frame, fixed: frame });
    expect(policy.allows("resize", ["a"])).toBe(true);
    expect(policy.allows("resize", ["fixed"])).toBe(false);
    expect(policy.allows("resize", ["new"])).toBe(false);
  });

  /** What the properties panel may change of an element, by name. */
  const editsOf = (items: StudioItem[], id: string): FieldEdit[] => {
    const policy = designPolicy(items);
    const all = [
      "place",
      "align",
      "size",
      "fields",
      "rules",
      "request",
    ] as const;
    return all.filter((edit) => policy.allows(edit, [id]));
  };
  const PLACED: FieldEdit[] = ["place", "align", "size", "fields"];
  const row = (id: string, children: StudioItem[] = []): StudioItem =>
    containerItem(id, children, { layoutRules: { display: "flex" } });

  it("lets the outermost container be placed, and what it arranges ask for a size", () => {
    const items = [
      containerItem("wrapper", [
        row("outer", [
          textItem("label"),
          row("nested"),
          containerItem("absolute", [textItem("deep"), row("inside")]),
        ]),
      ]),
    ];
    expect(editsOf(items, "wrapper")).toEqual([...PLACED, "rules"]);
    expect(editsOf(items, "outer")).toEqual([...PLACED, "rules"]);
    expect(editsOf(items, "label")).toEqual(["fields", "request"]);
    expect(editsOf(items, "nested")).toEqual(["fields", "rules", "request"]);
    expect(editsOf(items, "absolute")).toEqual(["fields", "rules", "request"]);
    // It has a place of its own again, but in a container that has none.
    expect(editsOf(items, "deep")).toEqual([]);
    // Its own place counts, but the stored size of the container around it may not.
    expect(editsOf(items, "inside")).toEqual([
      "place",
      "size",
      "fields",
      "rules",
    ]);
  });

  it("scales a group with an automatic layout in it", () => {
    const group = containerItem("group", [containerItem("box", [row("row")])], {
      grouped: true,
    });
    expect(editsOf([group], "group")).toEqual(PLACED);
    expect(designPolicy([group]).allows("resize", ["group"])).toBe(true);
    expect(editsOf([group], "box")).toEqual([...PLACED, "rules"]);
  });

  it("offers a layout for every container but a group", () => {
    const box = containerItem("box", [textItem()]);
    expect(editsOf([box], "box")).toEqual([...PLACED, "rules"]);
    expect(editsOf([box], "text")).toEqual(PLACED);
    const group = containerItem("group", [textItem()], { grouped: true });
    expect(editsOf([group], "group")).toEqual(PLACED);
    expect(editsOf([group], "text")).toEqual(PLACED);
  });

  it("knows what a number of the panel changes", () => {
    const edits: Record<FieldEdit, string[]> = {
      place: ["x", "y", "x_start", "y_end", "points", "rotation"],
      align: [],
      size: ["width", "height"],
      fields: ["radius", "size", "xsize", "anchor", "padding"],
      rules: ["display", "gap", "columns"],
      request: ["w", "max_h", "span", "grow", "aspect_ratio"],
    };
    for (const [edit, keys] of Object.entries(edits)) {
      for (const key of keys) {
        const changes =
          edit === "rules" || edit === "request"
            ? ruleEdit(key)
            : fieldEdit(key);
        expect(changes, key).toBe(edit);
      }
    }
  });
});
