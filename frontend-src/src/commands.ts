import type { DesignPolicy } from "./design-policy";
import {
  MINIMUM_ITEMS,
  alignTargetFor,
  type AlignEdge,
  type AlignTarget,
  type DistributeAxis,
} from "./align-selection";
import type { MatchedSide, SizeMatching } from "./match-size";
import type { Direction } from "./region-splits";
import type { SplitChoice } from "./split-room";
import { strings } from "./strings";
import type { CutDirection, GroupTemplate, StudioItem } from "./types";

/**
 * Every action a user can take, defined once. Buttons, the keyboard handler, context
 * menus and the shortcuts dialog all read their label, icon, shortcut and availability
 * from here, so nothing is implemented, or described, twice.
 */

export type CommandId =
  | "undo"
  | "redo"
  | "delete-item"
  | "toggle-hidden"
  | "toggle-locked"
  | "group"
  | "ungroup"
  | "enter-group"
  | "exit-group"
  | "convert-widget"
  | "save-template"
  | "export-group"
  | "insert-group"
  | "rename-template"
  | "export-template"
  | "delete-template"
  | "deselect"
  | "select-all"
  | "copy"
  | "cut"
  | "paste"
  | "paste-here"
  | "duplicate"
  | "bring-to-front"
  | "send-to-back"
  | "move-up"
  | "move-down"
  | `align-${AlignEdge}`
  | `distribute-${DistributeAxis}`
  | `match-${MatchedSide}`
  | `split-${CutDirection}`
  | "rename"
  | "save"
  | "toggle-code"
  | "try-display"
  | "zoom-in"
  | "zoom-out"
  | "zoom-reset"
  | "show-shortcuts"
  | `nudge-${Direction}`
  | `nudge-${Direction}-snap`;

export type ItemFlag = "locked" | "hidden";

/** What decides whether a command can run and how it is described. */
export interface CommandContext {
  policy?: DesignPolicy;
  canUndo: boolean;
  canRedo: boolean;
  /** The item the command is about: the selection, or the row whose button was used. */
  item?: StudioItem;
  /** Everything the command acts on: the whole selection, or just the row's item. */
  targets?: StudioItem[];
  /** Whether `Make group` / `Ungroup` apply to the targets, decided by the shell. */
  canGroup?: boolean;
  canUngroup?: boolean;
  /** Whether the item is a group that can be entered, and whether one is entered now. */
  canEnter?: boolean;
  entered?: boolean;
  /** Whether the item is an Inklet that is installed and has the sources it needs. */
  canConvert?: boolean;
  /** What aligning and spacing out measure against: the selection, or the parent. */
  alignTo?: AlignTarget;
  /** What the selection can be matched to in size, if there is something. */
  matching?: SizeMatching;
  /** Whether there is something that can be seen where the user edits. */
  canSelectAll?: boolean;
  /** Whether something is on the clipboard. */
  canPaste?: boolean;
  /** Whether the dashboard has unsaved changes. */
  dirty?: boolean;
  /** Whether the dashboard is edited by regions, which leaves out most editing commands. */
  basic?: boolean;
  /** Whether the regions of a basic dashboard are being filled, on its Widgets tab. */
  fillingRegions?: boolean;
  /** The group template of the library that a menu is about. */
  template?: GroupTemplate;
  /** The region that can be split, on the Layout tab of a basic dashboard. */
  splitting?: SplitChoice;
}

/** The effects a command can have; the shell provides them. */
export interface CommandActions {
  undo(): void;
  redo(): void;
  requestDelete(itemIds: string[]): void;
  toggleFlag(itemIds: string[], flag: ItemFlag): void;
  group(itemIds: string[]): void;
  ungroup(itemId: string): void;
  enterGroup(itemId: string): void;
  exitGroup(): void;
  /** Asks whether an Inklet may become the elements that it draws now. */
  convertWidget(itemId: string): void;
  /** Asks for the name of a new template that is a copy of a group or a container. */
  saveTemplate(itemId: string): void;
  renameTemplate(template: GroupTemplate): void;
  exportTemplate(template: GroupTemplate): void;
  deleteTemplate(template: GroupTemplate): void;
  /** Downloads a group or a container as a file. */
  exportGroup(itemId: string): void;
  /** Asks for the file of a group and puts the group in the dashboard. */
  insertGroup(): void;
  deselect(): void;
  selectAll(): void;
  copy(itemIds: string[]): void;
  cut(itemIds: string[]): void;
  paste(): void;
  pasteHere(): void;
  duplicate(itemIds: string[]): void;
  arrange(itemIds: string[], how: "front" | "back" | "up" | "down"): void;
  align(itemIds: string[], edge: AlignEdge): void;
  distribute(itemIds: string[], direction: DistributeAxis): void;
  /** Gives the items the width or the height of the first one. */
  matchSize(itemIds: string[], side: MatchedSide): void;
  rename(itemId: string): void;
  save(): void;
  toggleCode(): void;
  tryDisplay(): void;
  zoom(how: "in" | "out" | "reset"): void;
  /**
   * Moves the items by one step in a direction. `snapped` steps by the snap size, or to the
   * next column or row where the dashboard has them.
   */
  nudge(itemIds: string[], direction: Direction, snapped: boolean): void;
  /** Splits the selected region of a basic dashboard in two. */
  split(direction: CutDirection): void;
  showShortcuts(): void;
}

/** A key combination. `mod` is Ctrl, or ⌘ on a Mac. */
export interface Shortcut {
  key: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
}

/** The heading a command has in the shortcuts dialog. */
export type CommandGroup = "edit" | "arrange" | "group" | "view" | "history";

export interface Command {
  id: CommandId;
  group: CommandGroup;
  /** The verb shown on a button or menu item. */
  label(context: CommandContext): string;
  icon(context: CommandContext): string;
  /** What a tooltip says in place of the label, if it can say more. */
  tooltip?(context: CommandContext): string | undefined;
  /** The first one is shown in tooltips. */
  shortcuts: Shortcut[];
  isEnabled(context: CommandContext): boolean;
  /** Whether a menu should offer the command at all; defaults to always. */
  isRelevant?(context: CommandContext): boolean;
  /** Whether the shortcut also works in the ODL and YAML tabs. */
  anywhere?: boolean;
  /** Whether its key is kept from the browser on the canvas also when the command cannot run. */
  keepsKey?: boolean;
  /** Whether holding the key does no more than pressing it once. */
  ignoresRepeat?(context: CommandContext): boolean;
  run(context: CommandContext, actions: CommandActions): void;
}

/** The part of a keyboard event the shortcuts look at. */
export interface KeyInput {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** Context for a command about one item, outside the undo history. */
export const itemContext = (item: StudioItem): CommandContext => ({
  canUndo: false,
  canRedo: false,
  item,
  targets: [item],
  canGroup: item.kind === "container" && !item.grouped,
  canUngroup: item.kind === "container" && item.grouped,
  canEnter: item.kind === "container" && item.grouped,
});

const targetsOf = (context: CommandContext): StudioItem[] =>
  context.targets ?? (context.item ? [context.item] : []);

const hasTargets = (context: CommandContext): boolean =>
  targetsOf(context).length > 0;

/** Whether the layout of a container takes the item in the order of its elements. */
const isInOrder = ({ item, policy }: CommandContext): boolean =>
  item !== undefined && Boolean(policy?.isInOrder(item.id));

/** The items an alignment can move: a locked item stays where it is and is not counted. */
const movableCount = (context: CommandContext): number =>
  targetsOf(context).filter((item) => !item.locked).length;

const canAlign = (context: CommandContext): boolean => {
  const count = movableCount(context);
  const target = alignTargetFor(context.alignTo ?? "selection", count);
  return count >= MINIMUM_ITEMS.align[target];
};

const canDistribute = (context: CommandContext): boolean =>
  movableCount(context) >=
  MINIMUM_ITEMS.distribute[context.alignTo ?? "selection"];

const isOneAdvancedWidget = (context: CommandContext): boolean =>
  !context.basic &&
  context.item?.kind === "widget" &&
  targetsOf(context).length === 1;

const isOneAdvancedContainer = (context: CommandContext): boolean =>
  !context.basic &&
  context.item?.kind === "container" &&
  targetsOf(context).length === 1;

const hasTemplate = ({ basic, template }: CommandContext): boolean =>
  !basic && template !== undefined;

const hasUsableTemplate = (context: CommandContext): boolean =>
  hasTemplate(context) && context.template?.error === undefined;

/** Runs `run` with the ids of the targets, unless there are none. */
const withTargets = (
  context: CommandContext,
  run: (ids: string[]) => void
): void => {
  const ids = targetsOf(context).map((item) => item.id);
  if (ids.length > 0) run(ids);
};

const DIRECTIONS: Record<Direction, { key: string; icon: string }> = {
  left: { key: "ArrowLeft", icon: "mdi:arrow-left" },
  right: { key: "ArrowRight", icon: "mdi:arrow-right" },
  up: { key: "ArrowUp", icon: "mdi:arrow-up" },
  down: { key: "ArrowDown", icon: "mdi:arrow-down" },
};

/**
 * One nudge command per direction and step: 1 px, or with Shift the snap size or as far as the
 * next column. In a basic dashboard the arrow keys move the widget to the next region instead.
 */
const nudgeCommands = (): Command[] =>
  (Object.keys(DIRECTIONS) as Direction[]).flatMap((direction) =>
    [false, true].map((snapped): Command => ({
      id: snapped ? `nudge-${direction}-snap` : `nudge-${direction}`,
      group: "arrange",
      label: ({ basic }) =>
        basic && !snapped
          ? strings.commands.moveToRegion[direction]
          : strings.commands.nudge[direction],
      icon: () => DIRECTIONS[direction].icon,
      shortcuts: [{ key: DIRECTIONS[direction].key, shift: snapped }],
      isEnabled: (context) =>
        hasTargets(context) &&
        (!context.basic || Boolean(context.fillingRegions)),
      ignoresRepeat: ({ basic }) => Boolean(basic),
      isRelevant: () => false,
      run: (context, actions) =>
        withTargets(context, (ids) => actions.nudge(ids, direction, snapped)),
    }))
  );

const ALIGN_ICONS: Record<AlignEdge, string> = {
  left: "mdi:align-horizontal-left",
  center: "mdi:align-horizontal-center",
  right: "mdi:align-horizontal-right",
  top: "mdi:align-vertical-top",
  middle: "mdi:align-vertical-center",
  bottom: "mdi:align-vertical-bottom",
};

const DISTRIBUTE_ICONS: Record<DistributeAxis, string> = {
  horizontal: "mdi:arrow-expand-horizontal",
  vertical: "mdi:arrow-expand-vertical",
};

/** Put the edges or middles of the selection on one line. */
const alignCommands = (): Command[] =>
  (Object.keys(ALIGN_ICONS) as AlignEdge[]).map((edge): Command => ({
    id: `align-${edge}`,
    group: "arrange",
    label: () => strings.commands.align[edge],
    icon: () => ALIGN_ICONS[edge],
    shortcuts: [],
    isEnabled: canAlign,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.align(ids, edge)),
  }));

/** Make the gaps between the items of the selection equal. */
const distributeCommands = (): Command[] =>
  (Object.keys(DISTRIBUTE_ICONS) as DistributeAxis[]).map(
    (direction): Command => ({
      id: `distribute-${direction}`,
      group: "arrange",
      label: () => strings.commands.distribute[direction],
      icon: () => DISTRIBUTE_ICONS[direction],
      shortcuts: [],
      isEnabled: canDistribute,
      run: (context, actions) =>
        withTargets(context, (ids) => actions.distribute(ids, direction)),
    })
  );

const MATCH_ICONS: Record<MatchedSide, string> = {
  width: "mdi:table-column-width",
  height: "mdi:table-row-height",
};

/** Give the selection the width or the height of the element that was selected first. */
const matchCommands = (): Command[] =>
  (Object.keys(MATCH_ICONS) as MatchedSide[]).map((side): Command => ({
    id: `match-${side}`,
    group: "arrange",
    label: () => strings.commands.matchSize[side],
    tooltip: ({ matching }) =>
      matching?.isPossible(side)
        ? strings.commands.matchSizeOf[side](matching.modelName)
        : undefined,
    icon: () => MATCH_ICONS[side],
    shortcuts: [],
    isEnabled: ({ matching }) =>
      matching !== undefined && matching.plan(side).length > 0,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.matchSize(ids, side)),
  }));

const SPLIT_ICONS: Record<CutDirection, string> = {
  columns: "mdi:view-split-vertical",
  rows: "mdi:view-split-horizontal",
};

const splitCommands = (): Command[] =>
  (Object.keys(SPLIT_ICONS) as CutDirection[]).map((direction): Command => ({
    id: `split-${direction}`,
    group: "arrange",
    label: () => strings.commands.split[direction],
    icon: () => SPLIT_ICONS[direction],
    shortcuts: [],
    isEnabled: ({ splitting }) =>
      splitting !== undefined && !splitting.refusals[direction],
    run: (_context, actions) => actions.split(direction),
  }));

const EDITOR_COMMANDS: Command[] = [
  {
    id: "undo",
    group: "history",
    label: () => strings.commands.undo,
    icon: () => "mdi:undo",
    shortcuts: [{ key: "z", mod: true }],
    isEnabled: (context) => context.canUndo,
    run: (_context, actions) => actions.undo(),
  },
  {
    id: "redo",
    group: "history",
    label: () => strings.commands.redo,
    icon: () => "mdi:redo",
    shortcuts: [
      { key: "z", mod: true, shift: true },
      { key: "y", mod: true },
    ],
    isEnabled: (context) => context.canRedo,
    run: (_context, actions) => actions.redo(),
  },
  {
    id: "delete-item",
    group: "edit",
    label: () => strings.commands.delete,
    icon: () => "mdi:delete-outline",
    shortcuts: [{ key: "Delete" }, { key: "Backspace" }],
    isEnabled: hasTargets,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.requestDelete(ids)),
  },
  {
    id: "toggle-hidden",
    group: "edit",
    label: ({ item }) =>
      item?.hidden ? strings.commands.show : strings.commands.hide,
    icon: ({ item }) =>
      item?.hidden ? "mdi:eye-off-outline" : "mdi:eye-outline",
    shortcuts: [],
    isEnabled: hasTargets,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.toggleFlag(ids, "hidden")),
  },
  {
    id: "toggle-locked",
    group: "edit",
    label: ({ item }) =>
      item?.locked ? strings.commands.unlock : strings.commands.lock,
    icon: ({ item }) =>
      item?.locked ? "mdi:lock" : "mdi:lock-open-variant-outline",
    shortcuts: [],
    isEnabled: hasTargets,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.toggleFlag(ids, "locked")),
  },
  {
    id: "copy",
    group: "edit",
    label: () => strings.commands.copy,
    icon: () => "mdi:content-copy",
    shortcuts: [{ key: "c", mod: true }],
    isEnabled: hasTargets,
    run: (context, actions) => withTargets(context, (ids) => actions.copy(ids)),
  },
  {
    id: "cut",
    group: "edit",
    label: () => strings.commands.cut,
    icon: () => "mdi:content-cut",
    shortcuts: [{ key: "x", mod: true }],
    isEnabled: hasTargets,
    run: (context, actions) => withTargets(context, (ids) => actions.cut(ids)),
  },
  {
    id: "paste",
    group: "edit",
    label: () => strings.commands.paste,
    icon: () => "mdi:content-paste",
    shortcuts: [{ key: "v", mod: true }],
    isEnabled: (context) => Boolean(context.canPaste),
    run: (_context, actions) => actions.paste(),
  },
  {
    id: "paste-here",
    group: "edit",
    label: () => strings.commands.pasteHere,
    icon: () => "mdi:content-paste",
    shortcuts: [],
    isEnabled: (context) => Boolean(context.canPaste),
    run: (_context, actions) => actions.pasteHere(),
  },
  {
    id: "duplicate",
    group: "edit",
    label: () => strings.commands.duplicate,
    icon: () => "mdi:content-duplicate",
    shortcuts: [{ key: "d", mod: true }],
    isEnabled: hasTargets,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.duplicate(ids)),
  },
  {
    id: "rename",
    group: "edit",
    label: () => strings.commands.rename,
    icon: () => "mdi:pencil-outline",
    shortcuts: [{ key: "F2" }],
    isEnabled: (context) => context.item !== undefined,
    run: ({ item }, actions) => {
      if (item) actions.rename(item.id);
    },
  },
  {
    id: "bring-to-front",
    group: "arrange",
    label: (context) =>
      isInOrder(context)
        ? strings.commands.moveToEnd
        : strings.commands.bringToFront,
    icon: (context) =>
      isInOrder(context) ? "mdi:page-last" : "mdi:arrange-bring-to-front",
    shortcuts: [],
    isEnabled: hasTargets,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.arrange(ids, "front")),
  },
  {
    id: "send-to-back",
    group: "arrange",
    label: (context) =>
      isInOrder(context)
        ? strings.commands.moveToStart
        : strings.commands.sendToBack,
    icon: (context) =>
      isInOrder(context) ? "mdi:page-first" : "mdi:arrange-send-to-back",
    shortcuts: [],
    isEnabled: hasTargets,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.arrange(ids, "back")),
  },
  {
    id: "move-up",
    group: "arrange",
    label: (context) =>
      isInOrder(context)
        ? strings.commands.moveUpInOrder
        : strings.commands.moveUp,
    icon: () => "mdi:arrow-up",
    shortcuts: [{ key: "ArrowUp", alt: true }],
    isEnabled: hasTargets,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.arrange(ids, "up")),
  },
  {
    id: "move-down",
    group: "arrange",
    label: (context) =>
      isInOrder(context)
        ? strings.commands.moveDownInOrder
        : strings.commands.moveDown,
    icon: () => "mdi:arrow-down",
    shortcuts: [{ key: "ArrowDown", alt: true }],
    isEnabled: hasTargets,
    run: (context, actions) =>
      withTargets(context, (ids) => actions.arrange(ids, "down")),
  },
  ...alignCommands(),
  ...distributeCommands(),
  ...matchCommands(),
  ...nudgeCommands(),
  ...splitCommands(),
  {
    id: "group",
    group: "group",
    label: () => strings.commands.group,
    icon: () => "mdi:group",
    shortcuts: [{ key: "g", mod: true }],
    isEnabled: (context) => Boolean(context.canGroup),
    isRelevant: (context) => Boolean(context.canGroup),
    run: (context, actions) =>
      withTargets(context, (ids) => actions.group(ids)),
  },
  {
    id: "ungroup",
    group: "group",
    label: () => strings.commands.ungroup,
    icon: () => "mdi:ungroup",
    shortcuts: [{ key: "g", mod: true, shift: true }],
    isEnabled: (context) => Boolean(context.canUngroup),
    isRelevant: (context) => Boolean(context.canUngroup),
    run: ({ item }, actions) => {
      if (item) actions.ungroup(item.id);
    },
  },
  {
    id: "enter-group",
    group: "group",
    label: () => strings.commands.enterGroup,
    icon: () => "mdi:login-variant",
    shortcuts: [{ key: "Enter" }],
    isEnabled: (context) => Boolean(context.canEnter),
    isRelevant: (context) => Boolean(context.canEnter),
    run: ({ item }, actions) => {
      if (item) actions.enterGroup(item.id);
    },
  },
  {
    id: "exit-group",
    group: "group",
    label: () => strings.commands.exitGroup,
    icon: () => "mdi:logout-variant",
    shortcuts: [{ key: "Escape" }],
    isEnabled: (context) => Boolean(context.entered),
    isRelevant: (context) => Boolean(context.entered),
    run: (_context, actions) => actions.exitGroup(),
  },
  {
    id: "convert-widget",
    group: "group",
    label: () => strings.commands.convertWidget,
    icon: () => "mdi:puzzle-remove-outline",
    shortcuts: [],
    isEnabled: (context) =>
      isOneAdvancedWidget(context) && Boolean(context.canConvert),
    isRelevant: isOneAdvancedWidget,
    run: ({ item }, actions) => {
      if (item) actions.convertWidget(item.id);
    },
  },
  {
    id: "save-template",
    group: "group",
    label: () => strings.commands.saveTemplate,
    icon: () => "mdi:bookmark-plus-outline",
    shortcuts: [],
    isEnabled: isOneAdvancedContainer,
    isRelevant: isOneAdvancedContainer,
    run: ({ item }, actions) => {
      if (item) actions.saveTemplate(item.id);
    },
  },
  {
    id: "export-group",
    group: "group",
    label: () => strings.commands.exportGroup,
    icon: () => "mdi:file-export-outline",
    shortcuts: [],
    isEnabled: isOneAdvancedContainer,
    isRelevant: isOneAdvancedContainer,
    run: ({ item }, actions) => {
      if (item) actions.exportGroup(item.id);
    },
  },
  {
    id: "insert-group",
    group: "group",
    label: () => strings.commands.insertGroup,
    icon: () => "mdi:file-import-outline",
    shortcuts: [],
    isEnabled: () => true,
    run: (_context, actions) => actions.insertGroup(),
  },
  {
    id: "rename-template",
    group: "group",
    label: () => strings.commands.renameTemplate,
    icon: () => "mdi:pencil-outline",
    shortcuts: [],
    isEnabled: hasUsableTemplate,
    isRelevant: hasUsableTemplate,
    run: ({ template }, actions) => {
      if (template) actions.renameTemplate(template);
    },
  },
  {
    id: "export-template",
    group: "group",
    label: () => strings.commands.exportGroup,
    icon: () => "mdi:file-export-outline",
    shortcuts: [],
    isEnabled: hasTemplate,
    isRelevant: hasTemplate,
    run: ({ template }, actions) => {
      if (template) actions.exportTemplate(template);
    },
  },
  {
    id: "delete-template",
    group: "group",
    label: () => strings.commands.deleteTemplate,
    icon: () => "mdi:delete-outline",
    shortcuts: [],
    isEnabled: hasTemplate,
    isRelevant: hasTemplate,
    run: ({ template }, actions) => {
      if (template) actions.deleteTemplate(template);
    },
  },
  {
    id: "deselect",
    group: "edit",
    label: () => strings.commands.deselect,
    icon: () => "mdi:selection-off",
    shortcuts: [{ key: "Escape" }],
    isEnabled: hasTargets,
    isRelevant: () => false,
    run: (_context, actions) => actions.deselect(),
  },
  {
    id: "select-all",
    group: "edit",
    label: () => strings.commands.selectAll,
    icon: () => "mdi:select-all",
    shortcuts: [{ key: "a", mod: true }],
    keepsKey: true,
    isEnabled: (context) => Boolean(context.canSelectAll),
    run: (_context, actions) => actions.selectAll(),
  },
  {
    id: "save",
    group: "view",
    label: () => strings.commands.save,
    icon: () => "mdi:content-save-outline",
    shortcuts: [{ key: "s", mod: true }],
    anywhere: true,
    isEnabled: (context) => Boolean(context.dirty),
    run: (_context, actions) => actions.save(),
  },
  {
    id: "toggle-code",
    group: "view",
    label: () => strings.commands.toggleCode,
    icon: () => "mdi:code-tags",
    shortcuts: [{ key: "e", mod: true }],
    anywhere: true,
    isEnabled: () => true,
    run: (_context, actions) => actions.toggleCode(),
  },
  {
    id: "try-display",
    group: "view",
    label: () => strings.commands.tryDisplay,
    icon: () => "mdi:monitor-eye",
    shortcuts: [],
    isEnabled: () => true,
    run: (_context, actions) => actions.tryDisplay(),
  },
  {
    id: "zoom-in",
    group: "view",
    label: () => strings.commands.zoomIn,
    icon: () => "mdi:magnify-plus-outline",
    shortcuts: [
      { key: "=", mod: true },
      { key: "+", mod: true },
    ],
    isEnabled: () => true,
    run: (_context, actions) => actions.zoom("in"),
  },
  {
    id: "zoom-out",
    group: "view",
    label: () => strings.commands.zoomOut,
    icon: () => "mdi:magnify-minus-outline",
    shortcuts: [{ key: "-", mod: true }],
    isEnabled: () => true,
    run: (_context, actions) => actions.zoom("out"),
  },
  {
    id: "zoom-reset",
    group: "view",
    label: () => strings.commands.zoomReset,
    icon: () => "mdi:magnify-scan",
    shortcuts: [{ key: "0", mod: true }],
    isEnabled: () => true,
    run: (_context, actions) => actions.zoom("reset"),
  },
  {
    id: "show-shortcuts",
    group: "view",
    label: () => strings.commands.showShortcuts,
    icon: () => "mdi:keyboard-outline",
    shortcuts: [{ key: "?" }],
    anywhere: true,
    isEnabled: () => true,
    run: (_context, actions) => actions.showShortcuts(),
  },
];

/**
 * What a basic dashboard still allows. The rest places, copies or regroups elements, and
 * in a basic dashboard a widget goes where its region is and nowhere else.
 */
const BASIC_COMMAND_IDS: ReadonlySet<CommandId> = new Set<CommandId>([
  "undo",
  "redo",
  "delete-item",
  "deselect",
  "save",
  "toggle-code",
  "try-display",
  "zoom-in",
  "zoom-out",
  "zoom-reset",
  "show-shortcuts",
  "nudge-left",
  "nudge-right",
  "nudge-up",
  "nudge-down",
  "split-columns",
  "split-rows",
]);

const permitted = (id: CommandId, context: CommandContext): boolean => {
  if (context.basic) return BASIC_COMMAND_IDS.has(id);
  return (
    context.policy?.allows(
      id,
      targetsOf(context).map((item) => item.id)
    ) ?? true
  );
};

export const COMMANDS: Command[] = EDITOR_COMMANDS.map((command) => ({
  ...command,
  isEnabled: (context) =>
    permitted(command.id, context) && command.isEnabled(context),
  run: (context, actions) => {
    if (permitted(command.id, context)) command.run(context, actions);
  },
}));

/** Whether a string is the id of a registered command. */
export const isCommandId = (id: string): id is CommandId =>
  COMMANDS.some((command) => command.id === id);

export const commandById = (id: CommandId): Command => {
  const command = COMMANDS.find((candidate) => candidate.id === id);
  if (!command) {
    throw new Error(`Unknown command ${id}`);
  }
  return command;
};

const matches = (shortcut: Shortcut, input: KeyInput): boolean => {
  const mod = input.ctrlKey || input.metaKey;
  return (
    input.key.toLowerCase() === shortcut.key.toLowerCase() &&
    mod === Boolean(shortcut.mod) &&
    // Symbols such as "?" and "+" need Shift on most keyboards; it is part of the key.
    (input.shiftKey === Boolean(shortcut.shift) || isShiftedSymbol(shortcut)) &&
    input.altKey === Boolean(shortcut.alt)
  );
};

const isShiftedSymbol = (shortcut: Shortcut): boolean =>
  shortcut.key === "?" || shortcut.key === "+";

/**
 * The command a key press stands for, if any. Several commands can share a key (Escape
 * leaves a group, or else deselects); with a `context` the first one that can run wins.
 */
export const commandForKey = (
  input: KeyInput,
  context?: CommandContext
): Command | undefined => {
  const candidates = COMMANDS.filter((command) =>
    command.shortcuts.some((shortcut) => matches(shortcut, input))
  );
  if (!context) return candidates[0];
  return candidates.find((command) => command.isEnabled(context));
};

const KEY_NAMES: Record<string, string> = {
  Delete: "Del",
  Backspace: "⌫",
  Escape: "Esc",
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
};

/** A shortcut as the platform writes it: `Ctrl+Shift+Z`, or `⌘⇧Z` on a Mac. */
export const formatShortcut = (shortcut: Shortcut, mac: boolean): string => {
  const key = KEY_NAMES[shortcut.key] ?? shortcut.key.toUpperCase();
  if (mac) {
    const option = shortcut.alt ? "⌥" : "";
    return `${option}${shortcut.mod ? "⌘" : ""}${shortcut.shift ? "⇧" : ""}${key}`;
  }
  const parts = [
    shortcut.mod ? "Ctrl" : "",
    shortcut.alt ? "Alt" : "",
    shortcut.shift ? "Shift" : "",
    key,
  ].filter(Boolean);
  return parts.join("+");
};

/** How a command looks right now, ready for a button. */
export interface CommandView {
  label: string;
  icon: string;
  /** The tooltip, or else the label, with the first shortcut when there is one. */
  title: string;
  /** The first shortcut as the platform writes it, or an empty string. */
  shortcut: string;
  enabled: boolean;
}

export const commandView = (
  command: Command,
  context: CommandContext,
  mac = false
): CommandView => {
  const label = command.label(context);
  const [first] = command.shortcuts;
  const shortcut = first ? formatShortcut(first, mac) : "";
  const tooltip = command.tooltip?.(context) ?? label;
  return {
    label,
    icon: command.icon(context),
    title: shortcut ? `${tooltip} (${shortcut})` : tooltip,
    shortcut,
    enabled: command.isEnabled(context),
  };
};

/** Groups of commands for a menu; a separator is drawn between groups. */
export type MenuLayout = CommandId[][];

const GROUP_MENU: CommandId[] = [
  "group",
  "ungroup",
  "enter-group",
  "exit-group",
  "convert-widget",
  "save-template",
  "export-group",
];

export const CANVAS_MENU: MenuLayout = [
  ["copy", "cut", "paste", "duplicate"],
  // A full display has no empty place to open the other menu on.
  ["select-all"],
  ["delete-item"],
  ["bring-to-front", "send-to-back"],
  GROUP_MENU,
];

export const TREE_MENU: MenuLayout = [
  ["copy", "cut", "paste"],
  ["move-up", "move-down"],
  ["toggle-hidden", "toggle-locked"],
  ["delete-item"],
  ["rename"],
  GROUP_MENU,
];

export const TEMPLATE_MENU: MenuLayout = [
  ["rename-template", "export-template"],
  ["delete-template"],
];

export const EMPTY_CANVAS_MENU: MenuLayout = [
  ["paste", "paste-here"],
  ["select-all"],
];

/** What takes something away. */
const DANGEROUS: ReadonlySet<CommandId> = new Set<CommandId>([
  "delete-item",
  "delete-template",
]);

/** One line of a menu. */
export interface MenuEntry {
  id: CommandId;
  label: string;
  icon: string;
  shortcut: string;
  disabled: boolean;
  danger: boolean;
  /** A separator is drawn above this entry. */
  separatorBefore: boolean;
}

/** The entries a menu offers in a context: relevant commands, dimmed when they cannot run. */
export const menuEntries = (
  layout: MenuLayout,
  context: CommandContext,
  mac: boolean
): MenuEntry[] =>
  layout.flatMap((section, sectionIndex) => {
    const entries = section
      .map((id) => commandById(id))
      .filter((command) => command.isRelevant?.(context) ?? true)
      .map((command, index) => {
        const view = commandView(command, context, mac);
        return {
          id: command.id,
          label: view.label,
          icon: view.icon,
          shortcut: view.shortcut,
          disabled: !view.enabled,
          danger: DANGEROUS.has(command.id),
          separatorBefore: index === 0 && sectionIndex > 0,
        };
      });
    return entries;
  });
