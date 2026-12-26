import { MAX_WEB_ADDRESSES } from "./dashboard-file";
import {
  askedEntities,
  checkedChoices,
  withChosenEntities,
  type MockSource,
  type RawSlot,
} from "./dev-entity-choices";
import { withRegionFrames } from "./dev-layout";
import { fillDisplay } from "./display-fill";
import { refusal } from "./dev-refusal";
import {
  addressCount,
  webAddresses,
  withoutWebAddresses,
} from "./dev-web-addresses";
import { workingArea } from "./geometry";
import { clamp } from "./math";
import { levelsOf } from "./automatic-children";
import { scaleChildren } from "./scale";
import { MAX_DEPTH, MAX_ITEMS } from "./stored-limits";
import { allItems, isAutomatic } from "./tree";
import { PALETTE_COLORS, PALETTE_IDS } from "./palettes";
import type {
  ContainerItem,
  Dashboard,
  DashboardDesign,
  DashboardImport,
  Display,
  DisplayChange,
  EntityQuestions,
  GroupPlan,
  ImportChoices,
  ImportPlan,
  ItemBounds,
  ImportReport,
  PaletteId,
  PrimitiveDefinition,
  PrimitiveItem,
  StudioItem,
  WebAddress,
  WidgetOptions,
} from "./types";
import { dashboardContent } from "./yaml-draft";

/**
 * The harness's stand-in for how the backend writes and reads dashboard files. A test runs it
 * on the files the backend's own tests use, so both know the same format.
 */

const FILE_FORMAT = "opendisplay-studio-dashboard";
const GROUP_FORMAT = "opendisplay-studio-group";

/** What is installed in the harness, by widget type and by the file name of a font. */
export interface MockInstallation {
  widgets: string[];
  fonts: string[];
  /** What the options of an installed widget are when a file does not say it. */
  defaults: Record<string, WidgetOptions>;
  /** What each installed widget gets its data from. */
  sources: Record<string, MockSource[]>;
  /** The ids of the entities. */
  entities: string[];
}

interface FileContent {
  format?: string;
  version?: number;
  dashboard?: DashboardDesign;
  slots?: RawSlot[];
}

/** The file of a dashboard, as the backend writes it. */
export const exportedFile = (dashboard: Dashboard, exportedAt: string) => ({
  ...dashboardContent(dashboard),
  exportedAt,
});

/** What the file of a group says about the display it was made for. */
type GroupDisplay = Pick<Display, "width" | "height" | "padding" | "palette">;

interface GroupFile {
  format?: string;
  version?: number;
  display?: GroupDisplay;
  group?: ContainerItem;
  slots?: RawSlot[];
}

/** The file of a group or a container, as the backend writes it. */
export const exportedGroup = (
  group: ContainerItem,
  { width, height, padding, palette }: Display,
  exportedAt: string
) => ({
  format: GROUP_FORMAT,
  version: 1,
  exportedAt,
  display: { width, height, padding, palette },
  group,
});

const COLOR_KEYS = ["fill", "outline", "color"];
const EVERY_COLOR = new Set(
  PALETTE_IDS.flatMap((palette) => PALETTE_COLORS[palette])
);

/** Every text the elements of a file have in one of the fields, in order of first use. */
const textsIn = (
  value: unknown,
  keys: string[],
  found = new Set<string>()
): Set<string> => {
  if (Array.isArray(value)) {
    value.forEach((entry) => textsIn(entry, keys, found));
  } else if (typeof value === "object" && value !== null) {
    for (const [key, entry] of Object.entries(value)) {
      if (keys.includes(key) && typeof entry === "string") found.add(entry);
      else textsIn(entry, keys, found);
    }
  }
  return found;
};

const recolored = <T>(value: T, map: Record<string, string>): T =>
  JSON.parse(JSON.stringify(value), (key, entry: unknown) =>
    COLOR_KEYS.includes(key) && typeof entry === "string"
      ? (map[entry] ?? entry)
      : entry
  ) as T;

/** The colors of the elements that a palette lacks and that are not mapped yet. */
const colorsToMap = (
  items: StudioItem[],
  palette: PaletteId,
  colorMap: Record<string, string>
): ImportPlan["colorsToMap"] => {
  const [suggestion] = PALETTE_COLORS[palette];
  return [...textsIn(items, COLOR_KEYS)]
    .filter(
      (color) =>
        EVERY_COLOR.has(color) &&
        !PALETTE_COLORS[palette].includes(color) &&
        !(color in colorMap)
    )
    .map((source) => ({ source, suggestion }));
};

const widgetTypes = (items: StudioItem[]): string[] =>
  items.flatMap((item) => {
    if (item.kind === "container") return widgetTypes(item.children);
    return item.kind === "widget" ? [item.widget.type] : [];
  });

/**
 * The elements with the default of every option an installed widget does not have set. Their
 * keys come in the order of the backend, which is not that of a new element of the panel.
 */
const withDefaults = (
  items: StudioItem[],
  installed: MockInstallation
): StudioItem[] =>
  items.map((entry) => {
    // A file written by hand, such as a starter, can leave these out.
    const { id, locked = false, hidden = false, name, ...body } = entry;
    const item = { id, locked, hidden, name, ...body } as StudioItem;
    if (item.kind === "container") {
      return { ...item, children: withDefaults(item.children, installed) };
    }
    if (item.kind !== "widget") return item;
    const { widget } = item;
    const { sources = {} } = widget;
    const options = { ...installed.defaults[widget.type], ...widget.options };
    return { ...item, widget: { ...widget, sources, options } };
  });

const checkedAddresses = (items: StudioItem[]): WebAddress[] => {
  const found = webAddresses(items);
  const count = found.reduce(
    (sum, { address }) => sum + addressCount(address),
    0
  );
  if (count > MAX_WEB_ADDRESSES) {
    throw refusal("too_many_addresses", "The file has too many web addresses");
  }
  return found;
};

/** The elements of a file with what the user chose, and what there is to choose. */
const importedItems = (
  raw: StudioItem[],
  slots: RawSlot[],
  choices: Partial<ImportChoices>,
  installed: MockInstallation
): { items: StudioItem[]; entities: EntityQuestions } => {
  const all = withDefaults(raw, installed);
  const entities = askedEntities(all, slots, installed);
  const { entities: chosen = {}, slots: filled = {}, leaveOut = [] } = choices;
  const left = itemsWithout(all, leaveOut, installed);
  checkedChoices(entities, chosen, filled, installed.entities);
  const items = withChosenEntities(left, slots, chosen, filled, installed);
  return { items, entities };
};

/** Validated elements without the web addresses that are left out. */
const itemsWithout = (
  items: StudioItem[],
  leaveOut: string[],
  installed: MockInstallation
): StudioItem[] => {
  const found = checkedAddresses(items);
  if (leaveOut.length === 0) return items;
  if (!leaveOut.every((id) => found.some((entry) => entry.id === id))) {
    throw refusal("choice_not_in_file", "The file does not have this address");
  }
  const leftOut = found.filter(({ id }) => leaveOut.includes(id));
  const left = withDefaults(
    withoutWebAddresses(items, new Set(leftOut.map(({ address }) => address))),
    installed
  );
  const kept = found.filter(({ id }) => !leaveOut.includes(id));
  const isReviewed = ({ id, uses }: WebAddress): boolean =>
    uses.every((use) =>
      kept.some((entry) => entry.id === id && entry.uses.includes(use))
    );
  if (!webAddresses(left).every(isReviewed)) {
    throw refusal("address_stays", "A widget uses a web address by default");
  }
  return left;
};

const reportOn = (
  items: StudioItem[],
  gridLost: boolean,
  installed: MockInstallation
): ImportReport => {
  const missing = (used: Iterable<string>, present: string[]): string[] =>
    [...new Set(used)].filter((name) => !present.includes(name)).sort();
  return {
    missingWidgets: missing(widgetTypes(items), installed.widgets),
    missingFonts: missing(textsIn(items, ["font"]), installed.fonts),
    webAddresses: webAddresses(items),
    gridLost,
  };
};

/** The design a file holds and whether it lost its grid, or the refusal of the backend. */
const readFile = (
  raw: unknown
): { design: DashboardDesign; gridLost: boolean; slots: RawSlot[] } => {
  const file = raw as FileContent;
  if (file?.format === GROUP_FORMAT) {
    throw refusal("file_is_group", "The file holds a group");
  }
  if (file?.format !== FILE_FORMAT) {
    throw refusal("not_a_dashboard_file", "This is not a dashboard file");
  }
  if (!file.dashboard?.items) {
    throw refusal("incomplete_file", "The file has no elements");
  }
  if (!file.dashboard.display) {
    throw refusal("incomplete_file", "The file has no display");
  }
  if (file.version !== 1 && !file.dashboard.mode) {
    throw refusal("incomplete_file", "The file has no mode");
  }
  if (file.version !== 1) {
    const { dashboard, slots = [] } = file;
    return { design: dashboard, gridLost: false, slots };
  }
  const { name, display, items } = file.dashboard;
  const design = { name, mode: "advanced" as const, display, items };
  const gridLost = items.some(
    (item) => item.kind === "widget" && item.region !== undefined
  );
  return { design, gridLost, slots: [] };
};

/** Refuses a file that cannot take the place of what the open dashboard has. */
const checkForOpen = (file: unknown, openMode: Dashboard["mode"]): void => {
  const { design, gridLost } = readFile(file);
  if (gridLost) throw refusal("grid_lost", "The file does not have its grid");
  if (design.mode === openMode) return;
  if ((file as FileContent).version === 1) {
    throw refusal("mode_unknown", "The file does not say its editor");
  }
  throw refusal(`file_is_${design.mode}`, "The file is for the other editor");
};

/** What the backend makes of a file for a new dashboard, or of the YAML of the open one. */
export const readNewDashboard = (
  file: unknown,
  installed: MockInstallation,
  choices: Partial<ImportChoices> = {},
  openMode?: Dashboard["mode"]
): DashboardImport => {
  if (openMode) checkForOpen(file, openMode);
  const { design, gridLost, slots } = readFile(file);
  const { items, entities } = importedItems(
    structuredClone(design.items),
    slots,
    choices,
    installed
  );
  for (const item of items) {
    if (gridLost && item.kind === "widget") delete item.region;
  }
  const display = { ...design.display, deviceId: null };
  return {
    design: withFullSides({ ...design, display, items }),
    report: reportOn(items, gridLost, installed),
    entities,
  };
};

/** An Inklet or a container within what the display takes; others stay as they are here. */
const withinReach = (item: StudioItem, display: Display): StudioItem => {
  if (item.kind === "primitive") return item;
  const { width, height } = display;
  const fitted = (frame: ItemBounds): ItemBounds => ({
    x: clamp(frame.x, -width, 2 * width),
    y: clamp(frame.y, -height, 2 * height),
    width: Math.min(frame.width, 2 * width),
    height: Math.min(frame.height, 2 * height),
  });
  if (item.kind === "container") return { ...item, ...fitted(item) };
  return { ...item, frame: fitted(item.frame) };
};

/** The elements with the full sides that a display gives them. */
export const withFullSides = <
  Design extends Pick<Dashboard, "display" | "items">,
>(
  design: Design
): Design => {
  const filled = { ...design, items: structuredClone(design.items) };
  fillDisplay(filled);
  return filled;
};

/** What the backend makes of a dashboard for another display. */
export const changedDisplay = (
  dashboard: Dashboard,
  display: Display,
  colorMap: Record<string, string> = {}
): DisplayChange => {
  const placed = withFullSides(withRegionFrames({ ...dashboard, display }));
  const items = placed.items.map((item) => withinReach(item, display));
  const isMoved = (item: StudioItem, index: number): boolean =>
    JSON.stringify(item) !== JSON.stringify(placed.items[index]);
  return {
    content: { items: recolored(items, colorMap) },
    colorsToMap: colorsToMap(items, display.palette, colorMap),
    moved:
      dashboard.mode === "basic"
        ? []
        : items.filter(isMoved).map(({ name }) => name),
  };
};

/** What the backend makes of a file for the open dashboard. */
export const preparedImport = (
  file: unknown,
  open: Pick<Dashboard, "mode" | "display">,
  choices: Partial<ImportChoices>,
  installed: MockInstallation
): ImportPlan => {
  const { colorMap = {} } = choices;
  checkForOpen(file, open.mode);
  const { design, slots } = readFile(file);
  const { language, timeFormat, layout } = design;
  const placed = withFullSides(
    withRegionFrames({ ...design, display: open.display })
  );
  const imported = importedItems(placed.items, slots, choices, installed);
  const items = recolored(imported.items, colorMap);
  return {
    content: {
      ...(language === undefined ? {} : { language }),
      ...(timeFormat === undefined ? {} : { timeFormat }),
      ...(layout === undefined ? {} : { layout }),
      items,
    },
    colorsToMap: colorsToMap(design.items, open.display.palette, colorMap),
    sourcePalette: design.display.palette,
    adjusted: false,
    report: reportOn(items, false, installed),
    entities: imported.entities,
  };
};

/** The group of a file and the display it was made for, or the refusal of the backend. */
export const readGroup = (
  raw: unknown
): { group: ContainerItem; madeFor: GroupDisplay; slots: RawSlot[] } => {
  const file = raw as GroupFile;
  if (file?.format === FILE_FORMAT) {
    throw refusal("file_is_dashboard", "The file holds a dashboard");
  }
  const { format, version = 0, display, group, slots = [] } = file ?? {};
  if (format !== GROUP_FORMAT) {
    throw refusal("not_a_group_file", "This is not the file of a group");
  }
  if (group?.kind !== "container") {
    throw refusal("incomplete_file", "The file has no group");
  }
  if (!display) throw refusal("incomplete_file", "The file has no display");
  if (version > 1) throw refusal("file_too_new", "The file is too new");
  if (allItems([group]).length > MAX_ITEMS) {
    throw refusal("too_many_elements", "The group has too many elements");
  }
  if (levelsOf(group) > MAX_DEPTH) {
    throw refusal("nested_too_deep", "The group is nested too deeply");
  }
  return { group: structuredClone(group), madeFor: display, slots };
};

const SMALLEST_TEXT = 6;

/** The elements that the backend names, as far as the harness needs them. */
const unscaledNames = (
  group: ContainerItem,
  factor: number
): Pick<GroupPlan, "templated" | "minimum"> => {
  const primitives = allItems([group]).filter(
    (item) => item.kind === "primitive"
  );
  const isTemplated = ({ expressions = {} }: StudioItem): boolean =>
    Object.keys(expressions).some((key) =>
      /^([xy]|[xy]_(start|end)|size)$/.test(key)
    );
  const isTooLarge = ({ primitive }: PrimitiveItem): boolean =>
    primitive.type === "text" && primitive.size * factor < SMALLEST_TEXT;
  return {
    templated: primitives.filter(isTemplated).map(({ name }) => name),
    minimum: primitives.filter(isTooLarge).map(({ name }) => name),
  };
};

/** A group on a display that is smaller than its own; it is never made larger. */
const groupOnDisplay = (
  group: ContainerItem,
  madeFor: GroupDisplay,
  display: Display,
  primitives: PrimitiveDefinition[]
): ContainerItem => {
  if (display.width >= madeFor.width && display.height >= madeFor.height) {
    return group;
  }
  const area = workingArea({ display });
  const factor = Math.min(
    1,
    area.width / group.width,
    area.height / group.height
  );
  const scaled = structuredClone(group);
  scaled.width = Math.max(1, Math.round(group.width * factor));
  scaled.height = Math.max(1, Math.round(group.height * factor));
  scaled.x = clamp(group.x, area.x, area.x + area.width - scaled.width);
  scaled.y = clamp(group.y, area.y, area.y + area.height - scaled.height);
  if (factor < 1 && !isAutomatic(scaled)) {
    scaleChildren(scaled, factor, factor, primitives, display);
  }
  return scaled;
};

/** What the backend makes of the file of a group for the open dashboard. */
export const preparedGroup = (
  file: unknown,
  display: Display,
  choices: Partial<ImportChoices>,
  installed: MockInstallation,
  primitives: PrimitiveDefinition[]
): GroupPlan => {
  const { colorMap = {} } = choices;
  const { group, madeFor, slots } = readGroup(file);
  const placed = groupOnDisplay(group, madeFor, display, primitives);
  const imported = importedItems([placed], slots, choices, installed);
  const [prepared] = recolored(imported.items, colorMap);
  return {
    group: prepared as ContainerItem,
    colorsToMap: colorsToMap([group], display.palette, colorMap),
    sourcePalette: madeFor.palette,
    adjusted: JSON.stringify(placed) !== JSON.stringify(group),
    ...(placed.width < group.width
      ? unscaledNames(group, placed.width / group.width)
      : { templated: [], minimum: [] }),
    report: reportOn([prepared], false, installed),
    entities: imported.entities,
  };
};
