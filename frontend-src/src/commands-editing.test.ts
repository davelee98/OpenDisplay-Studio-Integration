import { describe, expect, it, vi } from "vitest";
import {
  CANVAS_MENU,
  EMPTY_CANVAS_MENU,
  TEMPLATE_MENU,
  TREE_MENU,
  commandById,
  commandForKey,
  commandView,
  isCommandId,
  menuEntries,
  type CommandActions,
  type CommandContext,
} from "./commands";
import { circleItem, containerItem, widgetItem } from "./test-support";
import { designPolicy } from "./design-policy";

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
  rename: vi.fn(),
  save: vi.fn(),
  toggleCode: vi.fn(),
  tryDisplay: vi.fn(),
  zoom: vi.fn(),
  nudge: vi.fn(),
  showShortcuts: vi.fn(),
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

const selected = (id: string): CommandContext => ({
  ...idle,
  item: circleItem(id),
  targets: [circleItem(id)],
});

describe("editing commands", () => {
  it("act on the selection", () => {
    const effects = actions();

    commandById("copy").run(selected("a"), effects);
    commandById("cut").run(selected("a"), effects);
    commandById("duplicate").run(selected("a"), effects);
    commandById("bring-to-front").run(selected("a"), effects);
    commandById("send-to-back").run(selected("a"), effects);
    commandById("move-up").run(selected("a"), effects);
    commandById("move-down").run(selected("a"), effects);

    expect(effects.copy).toHaveBeenCalledWith(["a"]);
    expect(effects.cut).toHaveBeenCalledWith(["a"]);
    expect(effects.duplicate).toHaveBeenCalledWith(["a"]);
    expect(effects.arrange).toHaveBeenNthCalledWith(1, ["a"], "front");
    expect(effects.arrange).toHaveBeenNthCalledWith(2, ["a"], "back");
    expect(effects.arrange).toHaveBeenNthCalledWith(3, ["a"], "up");
    expect(effects.arrange).toHaveBeenNthCalledWith(4, ["a"], "down");
  });

  it("need something selected, except paste, which needs something to paste", () => {
    for (const id of ["copy", "cut", "duplicate", "bring-to-front"] as const) {
      expect(commandById(id).isEnabled(idle), id).toBe(false);
      expect(commandById(id).isEnabled(selected("a")), id).toBe(true);
    }
    expect(commandById("paste").isEnabled(idle)).toBe(false);
    expect(commandById("paste").isEnabled({ ...idle, canPaste: true })).toBe(
      true
    );
  });

  it("nudge a step in their direction, by the snap size with Shift", () => {
    const effects = actions();

    commandById("nudge-left").run(selected("a"), effects);
    commandById("nudge-down-snap").run(selected("a"), effects);

    expect(effects.nudge).toHaveBeenNthCalledWith(1, ["a"], "left", false);
    expect(effects.nudge).toHaveBeenNthCalledWith(2, ["a"], "down", true);
  });

  it("save only when there is something to save, in the code view too", () => {
    expect(commandById("save").isEnabled(idle)).toBe(false);
    expect(commandById("save").isEnabled({ ...idle, dirty: true })).toBe(true);
    expect(commandById("save").anywhere).toBe(true);
    expect(commandById("copy").anywhere).toBeUndefined();
  });

  it("zoom, switch views and open the help", () => {
    const effects = actions();

    commandById("zoom-in").run(idle, effects);
    commandById("zoom-out").run(idle, effects);
    commandById("zoom-reset").run(idle, effects);
    commandById("toggle-code").run(idle, effects);
    commandById("show-shortcuts").run(idle, effects);

    expect(effects.zoom).toHaveBeenNthCalledWith(1, "in");
    expect(effects.zoom).toHaveBeenNthCalledWith(2, "out");
    expect(effects.zoom).toHaveBeenNthCalledWith(3, "reset");
    expect(effects.toggleCode).toHaveBeenCalled();
    expect(effects.showShortcuts).toHaveBeenCalled();
  });
});

describe("keys shared by several commands", () => {
  it("run the first command that can run: Escape leaves a group, or else deselects", () => {
    const entered: CommandContext = {
      ...idle,
      entered: true,
      targets: [circleItem()],
    };
    const selectedOnly: CommandContext = { ...idle, targets: [circleItem()] };

    expect(commandForKey(key("Escape"), entered)?.id).toBe("exit-group");
    expect(commandForKey(key("Escape"), selectedOnly)?.id).toBe("deselect");
    expect(commandForKey(key("Escape"), idle)).toBeUndefined();
  });

  it("include the arrow keys, with Shift for the larger step", () => {
    const context: CommandContext = { ...idle, targets: [circleItem()] };

    expect(commandForKey(key("ArrowLeft"), context)?.id).toBe("nudge-left");
    expect(commandForKey(key("ArrowUp", { shiftKey: true }), context)?.id).toBe(
      "nudge-up-snap"
    );
  });

  it("move the widget of a basic dashboard with the arrow keys, on the Widgets tab", () => {
    const basic: CommandContext = {
      ...idle,
      basic: true,
      targets: [circleItem()],
    };
    const onWidgets: CommandContext = { ...basic, fillingRegions: true };
    const commandId = (context: CommandContext, shiftKey = false) =>
      commandForKey(key("ArrowLeft", { shiftKey }), context)?.id;

    expect(commandId(onWidgets)).toBe("nudge-left");
    expect(commandById("nudge-left").label(onWidgets)).toBe(
      "Move to the region on the left"
    );
    expect(commandId(basic)).toBeUndefined();
    expect(commandId({ ...onWidgets, targets: [] })).toBeUndefined();
    expect(commandId(onWidgets, true)).toBeUndefined();
  });

  it("include the zoom, file and view keys", () => {
    expect(commandForKey(key("=", { ctrlKey: true }))?.id).toBe("zoom-in");
    expect(commandForKey(key("-", { ctrlKey: true }))?.id).toBe("zoom-out");
    expect(commandForKey(key("0", { ctrlKey: true }))?.id).toBe("zoom-reset");
    expect(commandForKey(key("s", { ctrlKey: true }))?.id).toBe("save");
    expect(commandForKey(key("e", { metaKey: true }))?.id).toBe("toggle-code");
    expect(commandForKey(key("d", { ctrlKey: true }))?.id).toBe("duplicate");
    expect(commandForKey(key("c", { ctrlKey: true }))?.id).toBe("copy");
    expect(commandForKey(key("F2"))?.id).toBe("rename");
    expect(commandForKey(key("?", { shiftKey: true }))?.id).toBe(
      "show-shortcuts"
    );
  });
});

describe("selecting all", () => {
  const all: CommandContext = { ...idle, canSelectAll: true };

  it("has Ctrl+A, and is off in Basic and when there is nothing", () => {
    const pressed = key("a", { ctrlKey: true });

    expect(commandForKey(pressed, all)?.id).toBe("select-all");
    expect(commandForKey(pressed, { ...all, basic: true })).toBeUndefined();
    expect(commandForKey(pressed, idle)).toBeUndefined();
    expect(commandById("select-all").anywhere).toBeFalsy();
  });

  it("keeps its key from the browser, which would mark the page", () => {
    expect(commandById("select-all").keepsKey).toBe(true);
  });
});

describe("the size of the first", () => {
  const [first, second] = [circleItem("first"), circleItem("second")];
  const chosen: CommandContext = { ...idle, targets: [first, second] };
  const matching = {
    modelName: "Clock",
    plan: (side: string) => (side === "width" ? [second] : []),
    isPossible: () => true,
  };

  it("goes to the selection, where that changes somebody", () => {
    const effects = actions();

    commandById("match-width").run({ ...chosen, matching }, effects);

    expect(effects.matchSize).toHaveBeenCalledWith(
      ["first", "second"],
      "width"
    );
    const isEnabled = (id: "match-width" | "match-height") =>
      commandById(id).isEnabled({ ...chosen, matching });
    expect(isEnabled("match-width")).toBe(true);
    expect(isEnabled("match-height")).toBe(false);
    expect(commandById("match-width").isEnabled(chosen)).toBe(false);
  });

  it("says in the tooltip whose size it is", () => {
    const titleOf = (id: "match-width" | "match-height", context = chosen) =>
      commandView(commandById(id), context).title;

    expect(titleOf("match-width", { ...chosen, matching })).toBe(
      "As wide as Clock"
    );
    expect(titleOf("match-height", { ...chosen, matching })).toBe(
      "As tall as Clock"
    );
    expect(titleOf("match-width")).toBe("Same width");
    const impossible = { ...matching, isPossible: () => false };
    expect(titleOf("match-width", { ...chosen, matching: impossible })).toBe(
      "Same width"
    );
    expect(commandView(commandById("match-width"), chosen).label).toBe(
      "Same width"
    );
  });
});

describe("menus", () => {
  const withGroup: CommandContext = {
    ...idle,
    item: circleItem("g"),
    targets: [circleItem("g")],
    canUngroup: true,
    canEnter: true,
    canPaste: true,
  };

  it("offer the commands that apply, in sections split by separators", () => {
    const entries = menuEntries(CANVAS_MENU, withGroup, false);

    expect(entries.map((entry) => entry.id)).toEqual([
      "copy",
      "cut",
      "paste",
      "duplicate",
      "select-all",
      "delete-item",
      "bring-to-front",
      "send-to-back",
      "ungroup",
      "enter-group",
    ]);
    expect(
      entries.filter((entry) => entry.separatorBefore).map((entry) => entry.id)
    ).toEqual(["select-all", "delete-item", "bring-to-front", "ungroup"]);
  });

  it("show the shortcut of each command, and dim the ones that cannot run", () => {
    const entries = menuEntries(
      CANVAS_MENU,
      { ...withGroup, canPaste: false },
      false
    );

    expect(entries.find((entry) => entry.id === "paste")).toMatchObject({
      shortcut: "Ctrl+V",
      disabled: true,
    });
    expect(entries.find((entry) => entry.id === "copy")?.shortcut).toBe(
      "Ctrl+C"
    );
    expect(entries.find((entry) => entry.id === "delete-item")).toMatchObject({
      danger: true,
      shortcut: "Del",
    });
  });

  it("use the symbols of a Mac when asked to", () => {
    const entries = menuEntries(CANVAS_MENU, withGroup, true);

    expect(entries.find((entry) => entry.id === "copy")?.shortcut).toBe("⌘C");
    expect(entries.find((entry) => entry.id === "ungroup")?.shortcut).toBe(
      "⌘⇧G"
    );
  });

  it("leave out group commands that do not apply", () => {
    const plain: CommandContext = {
      ...idle,
      targets: [circleItem()],
      item: circleItem(),
    };

    const ids = menuEntries(TREE_MENU, plain, false).map((entry) => entry.id);

    expect(ids).not.toContain("ungroup");
    expect(ids).not.toContain("enter-group");
    expect(ids).toEqual(
      expect.arrayContaining([
        "move-up",
        "move-down",
        "rename",
        "toggle-hidden",
      ])
    );
  });

  it("offer only Paste, Paste here and Select all on empty canvas", () => {
    const ids = menuEntries(
      EMPTY_CANVAS_MENU,
      { ...idle, canPaste: true },
      false
    ).map((entry) => entry.id);

    expect(ids).toEqual(["paste", "paste-here", "select-all"]);
  });

  it("know which strings are command ids", () => {
    expect(isCommandId("copy")).toBe(true);
    expect(isCommandId("nothing")).toBe(false);
  });
});

describe("a group as a file", () => {
  const block = containerItem("block", [], { grouped: true });
  const context: CommandContext = { ...idle, item: block, targets: [block] };
  const offered = (menu: typeof CANVAS_MENU, about: CommandContext) =>
    menuEntries(menu, about, false).find(({ id }) => id === "export-group");

  it.each([
    { place: "canvas", menu: CANVAS_MENU },
    { place: "list of elements", menu: TREE_MENU },
  ])("is in the menu of a group on the $place", ({ menu }) => {
    const isInMenu = (about: CommandContext): boolean =>
      offered(menu, about) !== undefined;
    const panel = containerItem("panel", []);
    const circle = circleItem();

    expect(isInMenu(context)).toBe(true);
    expect(isInMenu({ ...idle, item: panel, targets: [panel] })).toBe(true);
    expect(isInMenu({ ...idle, item: circle, targets: [circle] })).toBe(false);
    expect(isInMenu({ ...context, targets: [block, panel] })).toBe(false);
    expect(isInMenu({ ...context, basic: true })).toBe(false);
  });

  it("is exported by its id and inserted without one", () => {
    const effects = actions();
    commandById("export-group").run(context, effects);
    commandById("insert-group").run(idle, effects);

    expect(effects.exportGroup).toHaveBeenCalledWith("block");
    expect(effects.insertGroup).toHaveBeenCalledOnce();
  });
});

describe("a group as a template", () => {
  const block = containerItem("block", [], { grouped: true });
  const context: CommandContext = { ...idle, item: block, targets: [block] };
  const saved = { id: "one", name: "Header", width: 80, height: 40 };
  const idsOf = (about: CommandContext) =>
    menuEntries(TEMPLATE_MENU, about, false).map(({ id }) => id);

  it.each([
    { place: "canvas", menu: CANVAS_MENU },
    { place: "list of elements", menu: TREE_MENU },
  ])("is saved from the menu of a group on the $place", ({ menu }) => {
    const isInMenu = (about: CommandContext): boolean =>
      menuEntries(menu, about, false).some(({ id }) => id === "save-template");
    const circle = circleItem();
    const effects = actions();
    commandById("save-template").run(context, effects);

    expect(effects.saveTemplate).toHaveBeenCalledWith("block");
    expect(isInMenu(context)).toBe(true);
    expect(isInMenu({ ...idle, item: circle, targets: [circle] })).toBe(false);
    expect(isInMenu({ ...context, basic: true })).toBe(false);
  });

  it("is renamed, exported and deleted from its own menu", () => {
    const about = { ...idle, template: saved };
    const effects = actions();
    for (const id of idsOf(about)) commandById(id).run(about, effects);

    expect(idsOf(about)).toEqual([
      "rename-template",
      "export-template",
      "delete-template",
    ]);
    expect(effects.renameTemplate).toHaveBeenCalledWith(saved);
    expect(effects.exportTemplate).toHaveBeenCalledWith(saved);
    expect(effects.deleteTemplate).toHaveBeenCalledWith(saved);
  });

  it("has no new name while it is broken", () => {
    const template = { id: "one", name: "Header", error: "no group" };

    expect(idsOf({ ...idle, template })).toEqual([
      "export-template",
      "delete-template",
    ]);
  });

  it("offers nothing without a template", () => {
    expect(idsOf(context)).toEqual([]);
  });
});

describe("converting an Inklet to elements", () => {
  const inklet: CommandContext = {
    ...idle,
    item: widgetItem("clock"),
    targets: [widgetItem("clock")],
    canConvert: true,
  };
  const offered = (context: CommandContext) =>
    [CANVAS_MENU, TREE_MENU].map((menu) =>
      menuEntries(menu, context, false).find(
        ({ id }) => id === "convert-widget"
      )
    );

  it("is in both menus of an Inklet, without a key", () => {
    for (const entry of offered(inklet)) {
      expect(entry).toMatchObject({
        label: "Convert to elements…",
        shortcut: "",
        disabled: false,
      });
    }
    const effects = actions();
    commandById("convert-widget").run(inklet, effects);
    expect(effects.convertWidget).toHaveBeenCalledWith("clock");
  });

  it("is dimmed while the Inklet has nothing to show", () => {
    for (const entry of offered({ ...inklet, canConvert: false })) {
      expect(entry?.disabled).toBe(true);
    }
  });

  it("is not offered for other elements, several, or a basic dashboard", () => {
    const text = circleItem();
    const several = [widgetItem("a"), widgetItem("b")];
    const none = [undefined, undefined];

    expect(offered({ ...inklet, item: text, targets: [text] })).toEqual(none);
    expect(offered({ ...inklet, targets: several })).toEqual(none);
    expect(offered({ ...inklet, basic: true })).toEqual(none);
    expect(
      commandById("convert-widget").isEnabled({ ...inklet, basic: true })
    ).toBe(false);
  });

  it("can be done with one that is locked or arranged by a layout", () => {
    const locked = { ...widgetItem("clock"), locked: true };
    const row = containerItem("row", [locked], {
      layoutRules: { display: "flex" },
    });
    const context: CommandContext = {
      ...inklet,
      item: locked,
      targets: [locked],
      policy: designPolicy([row]),
    };

    expect(offered(context).map((entry) => entry?.disabled)).toEqual([
      false,
      false,
    ]);
  });
});

it("a mixed selection cannot nudge just its absolute items", () => {
  const targets = [circleItem("free"), circleItem("arranged")];
  const row = containerItem("row", [targets[1]], {
    layoutRules: { display: "flex" },
  });
  const context = { ...idle, targets, policy: designPolicy([targets[0], row]) };
  expect(commandForKey(key("ArrowRight"), context)).toBeUndefined();
});
