import { describe, expect, it, vi } from "vitest";
import {
  COMMANDS,
  commandById,
  commandForKey,
  commandView,
  formatShortcut,
  itemContext,
  type CommandActions,
  type CommandContext,
} from "./commands";
import { designPolicy } from "./design-policy";
import {
  circleItem,
  containerItem,
  rectangleItem,
  textItem,
} from "./test-support";
import type { ContainerItem } from "./types";

const idle: CommandContext = { canUndo: false, canRedo: false };

const actions = (): CommandActions => ({
  undo: vi.fn(),
  redo: vi.fn(),
  requestDelete: vi.fn(),
  toggleFlag: vi.fn(),
  group: vi.fn(),
  ungroup: vi.fn(),
  enterGroup: vi.fn(),
  exitGroup: vi.fn(),
  deselect: vi.fn(),
  selectAll: vi.fn(),
  matchSize: vi.fn(),
  copy: vi.fn(),
  cut: vi.fn(),
  paste: vi.fn(),
  pasteHere: vi.fn(),
  duplicate: vi.fn(),
  arrange: vi.fn(),
  align: vi.fn(),
  distribute: vi.fn(),
  rename: vi.fn(),
  save: vi.fn(),
  toggleCode: vi.fn(),
  tryDisplay: vi.fn(),
  zoom: vi.fn(),
  nudge: vi.fn(),
  showShortcuts: vi.fn(),
  split: vi.fn(),
  convertWidget: vi.fn(),
  saveTemplate: vi.fn(),
  renameTemplate: vi.fn(),
  exportTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
  exportGroup: vi.fn(),
  insertGroup: vi.fn(),
});

const key = (
  name: string,
  modifiers: Partial<{
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
  }> = {}
) => ({
  key: name,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...modifiers,
});

describe("the registry", () => {
  it("has one command per id, each with a label, icon and enabled rule", () => {
    const ids = COMMANDS.map((command) => command.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining([
        "undo",
        "redo",
        "delete-item",
        "toggle-hidden",
        "toggle-locked",
        "group",
        "ungroup",
        "enter-group",
        "exit-group",
        "copy",
        "cut",
        "paste",
        "duplicate",
        "bring-to-front",
        "send-to-back",
        "move-up",
        "move-down",
        "save",
      ])
    );
  });

  it("finds a command by id", () => {
    expect(commandById("undo").id).toBe("undo");
  });
});

describe("undo and redo", () => {
  it("are enabled only when there is something to undo or redo", () => {
    expect(commandById("undo").isEnabled(idle)).toBe(false);
    expect(commandById("undo").isEnabled({ ...idle, canUndo: true })).toBe(
      true
    );
    expect(commandById("redo").isEnabled({ ...idle, canUndo: true })).toBe(
      false
    );
    expect(commandById("redo").isEnabled({ ...idle, canRedo: true })).toBe(
      true
    );
  });

  it("run the matching action", () => {
    const effects = actions();
    commandById("undo").run(idle, effects);
    commandById("redo").run(idle, effects);
    expect(effects.undo).toHaveBeenCalledTimes(1);
    expect(effects.redo).toHaveBeenCalledTimes(1);
  });
});

describe("commands about an item", () => {
  it("need an item to be enabled", () => {
    for (const id of [
      "delete-item",
      "toggle-hidden",
      "toggle-locked",
    ] as const) {
      expect(commandById(id).isEnabled(idle), id).toBe(false);
      expect(commandById(id).isEnabled(itemContext(circleItem())), id).toBe(
        true
      );
    }
  });

  it("delete asks to delete the item; they never act without one", () => {
    const effects = actions();
    commandById("delete-item").run(itemContext(circleItem("c")), effects);
    commandById("delete-item").run(idle, effects);
    expect(effects.requestDelete).toHaveBeenCalledTimes(1);
    expect(effects.requestDelete).toHaveBeenCalledWith(["c"]);
  });

  it("toggle the flag they are named after", () => {
    const effects = actions();
    commandById("toggle-hidden").run(itemContext(circleItem("c")), effects);
    commandById("toggle-locked").run(itemContext(circleItem("c")), effects);
    expect(effects.toggleFlag).toHaveBeenNthCalledWith(1, ["c"], "hidden");
    expect(effects.toggleFlag).toHaveBeenNthCalledWith(2, ["c"], "locked");
  });

  it("change their label and icon with the state of the item", () => {
    const item = rectangleItem();
    expect(
      commandView(commandById("toggle-hidden"), itemContext(item))
    ).toMatchObject({
      label: "Hide",
      icon: "mdi:eye-outline",
    });
    expect(
      commandView(commandById("toggle-locked"), itemContext(item))
    ).toMatchObject({
      label: "Lock",
      icon: "mdi:lock-open-variant-outline",
    });
    item.hidden = true;
    item.locked = true;
    expect(
      commandView(commandById("toggle-hidden"), itemContext(item))
    ).toMatchObject({
      label: "Show",
      icon: "mdi:eye-off-outline",
    });
    expect(
      commandView(commandById("toggle-locked"), itemContext(item))
    ).toMatchObject({
      label: "Unlock",
      icon: "mdi:lock",
    });
  });
});

describe("commands about several items", () => {
  it("delete and hide act on the whole selection at once", () => {
    const effects = actions();
    const context: CommandContext = {
      ...idle,
      item: circleItem("b"),
      targets: [circleItem("a"), circleItem("b")],
    };

    commandById("delete-item").run(context, effects);
    commandById("toggle-hidden").run(context, effects);

    expect(effects.requestDelete).toHaveBeenCalledWith(["a", "b"]);
    expect(effects.toggleFlag).toHaveBeenCalledWith(["a", "b"], "hidden");
  });
});

describe("commands about the order", () => {
  const names = (parentRules?: ContainerItem["layoutRules"]) => {
    const child = textItem("child");
    const box = containerItem("box", [child], { layoutRules: parentRules });
    const context = { ...idle, item: child, policy: designPolicy([box]) };
    const ids = ["bring-to-front", "send-to-back", "move-up"] as const;
    return ids.map((id) => commandById(id).label(context));
  };

  it("name the ends of the order in an automatic container, and layers elsewhere", () => {
    expect(names({ display: "flex" })).toEqual([
      "Move to end",
      "Move to start",
      "Move up",
    ]);
    expect(names()).toEqual(["Bring to front", "Send to back", "Move up"]);
  });
});

describe("group commands", () => {
  it("are available only when the shell says they apply", () => {
    expect(commandById("group").isEnabled(idle)).toBe(false);
    expect(commandById("group").isEnabled({ ...idle, canGroup: true })).toBe(
      true
    );
    expect(
      commandById("ungroup").isEnabled({ ...idle, canUngroup: true })
    ).toBe(true);
    expect(
      commandById("enter-group").isEnabled({ ...idle, canEnter: true })
    ).toBe(true);
    expect(
      commandById("exit-group").isEnabled({ ...idle, entered: true })
    ).toBe(true);
    expect(commandById("exit-group").isEnabled(idle)).toBe(false);
  });

  it("group the whole selection, and ungroup or enter the main item", () => {
    const effects = actions();
    const context: CommandContext = {
      ...idle,
      item: circleItem("b"),
      targets: [circleItem("a"), circleItem("b")],
      canGroup: true,
      canUngroup: true,
      canEnter: true,
      entered: true,
    };

    commandById("group").run(context, effects);
    commandById("ungroup").run(context, effects);
    commandById("enter-group").run(context, effects);
    commandById("exit-group").run(context, effects);

    expect(effects.group).toHaveBeenCalledWith(["a", "b"]);
    expect(effects.ungroup).toHaveBeenCalledWith("b");
    expect(effects.enterGroup).toHaveBeenCalledWith("b");
    expect(effects.exitGroup).toHaveBeenCalledTimes(1);
  });

  it("show their shortcuts in the tooltip", () => {
    expect(commandView(commandById("group"), idle, false).title).toBe(
      "Make group (Ctrl+G)"
    );
    expect(commandView(commandById("ungroup"), idle, false).title).toBe(
      "Ungroup (Ctrl+Shift+G)"
    );
    expect(commandView(commandById("exit-group"), idle, false).title).toBe(
      "Exit group (Esc)"
    );
  });
});

describe("shortcuts", () => {
  it.each([
    [key("z", { ctrlKey: true }), "undo"],
    [key("z", { metaKey: true }), "undo"],
    [key("Z", { ctrlKey: true }), "undo"],
    [key("z", { ctrlKey: true, shiftKey: true }), "redo"],
    [key("y", { ctrlKey: true }), "redo"],
    [key("Delete"), "delete-item"],
    [key("Backspace"), "delete-item"],
    [key("g", { ctrlKey: true }), "group"],
    [key("g", { ctrlKey: true, shiftKey: true }), "ungroup"],
    [key("Enter"), "enter-group"],
    [key("Escape"), "exit-group"],
  ])("%j runs %s", (event, expected) => {
    expect(commandForKey(event)?.id).toBe(expected);
  });

  it.each([
    ["a bare letter", key("z")],
    ["Ctrl with another letter", key("q", { ctrlKey: true })],
    ["Ctrl+Alt+Z", key("z", { ctrlKey: true, altKey: true })],
    ["Ctrl+Delete", key("Delete", { ctrlKey: true })],
    ["Shift+Delete", key("Delete", { shiftKey: true })],
    ["an unrelated key", key("F5")],
    ["Ctrl+Enter", key("Enter", { ctrlKey: true })],
  ])("do not match %s", (_name, event) => {
    expect(commandForKey(event)).toBeUndefined();
  });

  it("shows the first shortcut of a command in its tooltip", () => {
    expect(commandView(commandById("undo"), idle, false).title).toBe(
      "Undo (Ctrl+Z)"
    );
    expect(commandView(commandById("redo"), idle, false).title).toBe(
      "Redo (Ctrl+Shift+Z)"
    );
    expect(commandView(commandById("delete-item"), idle, false).title).toBe(
      "Delete (Del)"
    );
  });

  it("uses the platform's symbols", () => {
    expect(formatShortcut({ key: "z", mod: true }, false)).toBe("Ctrl+Z");
    expect(formatShortcut({ key: "z", mod: true, shift: true }, false)).toBe(
      "Ctrl+Shift+Z"
    );
    expect(formatShortcut({ key: "z", mod: true }, true)).toBe("⌘Z");
    expect(formatShortcut({ key: "z", mod: true, shift: true }, true)).toBe(
      "⌘⇧Z"
    );
    expect(formatShortcut({ key: "Delete" }, false)).toBe("Del");
    const alt = { key: "ArrowUp", alt: true };
    expect(formatShortcut(alt, false)).toBe("Alt+↑");
    expect(formatShortcut(alt, true)).toBe("⌥↑");
  });

  it("move a row with Alt, and an element on the canvas without", () => {
    const pressed = (name: string, altKey: boolean) =>
      commandForKey(key(name, { altKey }))?.id;
    expect(pressed("ArrowUp", true)).toBe("move-up");
    expect(pressed("ArrowDown", true)).toBe("move-down");
    expect(pressed("ArrowLeft", true)).toBeUndefined();
    expect(pressed("ArrowUp", false)).toBe("nudge-up");
  });

  it("gives a command without a shortcut a tooltip of just its label", () => {
    expect(
      commandView(commandById("toggle-hidden"), itemContext(circleItem())).title
    ).toBe("Hide");
  });
});

describe("commandView", () => {
  it("reports whether the command can run right now", () => {
    expect(commandView(commandById("undo"), idle).enabled).toBe(false);
    expect(
      commandView(commandById("undo"), { ...idle, canUndo: true }).enabled
    ).toBe(true);
  });
});

describe("the align and distribute commands", () => {
  const items = (count: number, locked = 0) =>
    Array.from({ length: count }, (_, index) => ({
      ...rectangleItem(`r${index}`),
      locked: index < locked,
    }));

  const enabled = (id: string, context: CommandContext) =>
    commandView(commandById(id as never), context).enabled;

  it("align works on one item, in its parent, and on two against the selection", () => {
    const one = { ...idle, targets: items(1), alignTo: "selection" as const };
    const two = { ...idle, targets: items(2), alignTo: "selection" as const };

    expect(enabled("align-left", one)).toBe(true);
    expect(enabled("align-left", two)).toBe(true);
    expect(
      enabled("align-left", { ...idle, targets: [], alignTo: "selection" })
    ).toBe(false);
    expect(enabled("align-left", { ...one, alignTo: "parent" })).toBe(true);
    expect(
      enabled("align-left", { ...idle, targets: [], alignTo: "parent" })
    ).toBe(false);
  });

  it("distribute needs three items against the selection and two against the parent", () => {
    const two = { ...idle, targets: items(2), alignTo: "selection" as const };
    const three = { ...idle, targets: items(3), alignTo: "selection" as const };

    expect(enabled("distribute-horizontal", two)).toBe(false);
    expect(enabled("distribute-vertical", three)).toBe(true);
    expect(
      enabled("distribute-horizontal", { ...two, alignTo: "parent" })
    ).toBe(true);
    expect(
      enabled("distribute-horizontal", {
        ...idle,
        targets: items(1),
        alignTo: "parent",
      })
    ).toBe(false);
  });

  it("do not count a locked item", () => {
    const context = {
      ...idle,
      targets: items(3, 1),
      alignTo: "selection" as const,
    };

    expect(enabled("align-top", context)).toBe(true);
    expect(enabled("distribute-horizontal", context)).toBe(false);
  });

  it("run the action with the ids of the selection", () => {
    const calls = actions();
    const targets = items(3);
    const context = { ...idle, targets, alignTo: "selection" as const };

    commandById("align-middle").run(context, calls);
    commandById("distribute-vertical").run(context, calls);

    expect(calls.align).toHaveBeenCalledWith(["r0", "r1", "r2"], "middle");
    expect(calls.distribute).toHaveBeenCalledWith(
      ["r0", "r1", "r2"],
      "vertical"
    );
  });

  it("is named in words, with an icon, in the tooltip", () => {
    const view = commandView(commandById("align-left"), idle);

    expect(view.label).toBe("Align left edges");
    expect(view.icon).toBe("mdi:align-horizontal-left");
  });
});

describe("trying another display", () => {
  it("is possible in either editor, whatever is selected", () => {
    const arranged = containerItem("row", [textItem("in-row")], {
      layoutRules: { display: "flex" },
    });
    const command = commandById("try-display");
    const contexts: CommandContext[] = [
      idle,
      { ...idle, basic: true },
      { ...idle, targets: [arranged], policy: designPolicy([arranged]) },
    ];
    const effects = actions();

    for (const context of contexts) {
      expect(command.isEnabled(context)).toBe(true);
      command.run(context, effects);
    }
    expect(effects.tryDisplay).toHaveBeenCalledTimes(contexts.length);
  });
});

describe("splitting a region", () => {
  const layoutTab: CommandContext = { ...idle, basic: true };
  const small = { reason: "small" as const, pixels: 50, needed: 56 };

  it("needs a selected region with room in that direction", () => {
    const context = {
      ...layoutTab,
      splitting: { letter: "B", refusals: { columns: small } },
    };

    expect(commandById("split-columns").isEnabled(layoutTab)).toBe(false);
    expect(commandById("split-columns").isEnabled(context)).toBe(false);
    expect(commandById("split-rows").isEnabled(context)).toBe(true);
  });

  it("runs in its direction", () => {
    const effects = actions();
    const context = { ...layoutTab, splitting: { letter: "B", refusals: {} } };

    commandById("split-columns").run(context, effects);

    expect(effects.split).toHaveBeenCalledWith("columns");
  });
});
