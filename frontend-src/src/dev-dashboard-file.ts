import { withRegionFrames } from "./dev-layout";
import { PALETTE_COLORS, PALETTE_IDS } from "./palettes";
import { allItems } from "./tree";
import type {
  Dashboard,
  DashboardDesign,
  DashboardImport,
  ImportChoices,
  ImportPlan,
  ImportReport,
  PaletteId,
  StudioItem,
  WebAddress,
} from "./types";

/**
 * The harness's stand-in for how the backend writes and reads dashboard files. A test runs it
 * on the files the backend's own tests use, so both know the same format.
 */

const FILE_FORMAT = "opendisplay-studio-dashboard";
const FILE_VERSION = 2;

/** What is installed in the harness, by widget type and by the file name of a font. */
export interface MockInstallation {
  widgets: string[];
  fonts: string[];
}

interface FileContent {
  format?: string;
  version?: number;
  dashboard?: DashboardDesign;
}

const refusal = (code: string, message: string): Error =>
  Object.assign(new Error(message), { code });

/** The file of a dashboard, as the backend writes it. */
export const exportedFile = (dashboard: Dashboard, exportedAt: string) => {
  const { name, mode, language, layout, items } = dashboard;
  // The device belongs to an installation; JSON leaves an undefined value out.
  const display = { ...dashboard.display, deviceId: undefined };
  return {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    exportedAt,
    dashboard: { name, mode, language, display, layout, items },
  };
};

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

const widgetTypes = (items: StudioItem[]): string[] =>
  items.flatMap((item) => {
    if (item.kind === "container") return widgetTypes(item.children);
    return item.kind === "widget" ? [item.widget.type] : [];
  });

const WEB_ADDRESS = /https?:\/\//;

/** The addresses an element uses; of a widget only the options that are a plain text. */
const addressesOf = (item: StudioItem): string[] => {
  if (item.kind === "widget") {
    return Object.values(item.widget.options).filter(
      (value): value is string =>
        typeof value === "string" && WEB_ADDRESS.test(value)
    );
  }
  if (item.kind !== "primitive" || item.primitive.type !== "dlimg") return [];
  const { url } = item.primitive;
  const template = item.expressions?.url;
  return [
    ...(template === undefined ? [] : [template]),
    ...(WEB_ADDRESS.test(url) ? [url] : []),
  ];
};

const webAddresses = (items: StudioItem[]): WebAddress[] => {
  const found = new Map<string, WebAddress>();
  for (const item of allItems(items)) {
    const users = item.kind === "widget" ? "widgets" : "images";
    for (const address of addressesOf(item)) {
      const entry = found.get(address) ?? {
        address,
        template: address.includes("{{"),
        images: [],
        widgets: [],
      };
      entry[users].push(item.name);
      found.set(address, entry);
    }
  }
  return [...found.values()];
};

const withoutAddresses = (
  items: StudioItem[],
  leaveOut: string[]
): StudioItem[] =>
  items.flatMap((item): StudioItem[] => {
    if (item.kind === "container") {
      const children = withoutAddresses(item.children, leaveOut);
      return [{ ...item, children }];
    }
    if (!addressesOf(item).some((address) => leaveOut.includes(address))) {
      return [item];
    }
    if (item.kind === "primitive") return [];
    const options = Object.fromEntries(
      Object.entries(item.widget.options).filter(
        ([, value]) => !leaveOut.includes(String(value))
      )
    );
    return [{ ...item, widget: { ...item.widget, options } }];
  });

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
): { design: DashboardDesign; gridLost: boolean } => {
  const file = raw as FileContent;
  if (file?.format !== FILE_FORMAT || !file.dashboard) {
    throw refusal("not_a_dashboard_file", "This is not a dashboard file");
  }
  if (file.version !== 1) return { design: file.dashboard, gridLost: false };
  const { name, display, items } = file.dashboard;
  const design = { name, mode: "advanced" as const, display, items };
  const gridLost = items.some(
    (item) => item.kind === "widget" && item.region !== undefined
  );
  return { design, gridLost };
};

/** What the backend makes of a file for a new dashboard. */
export const readNewDashboard = (
  file: unknown,
  installed: MockInstallation,
  choices: Partial<ImportChoices> = {}
): DashboardImport => {
  const { leaveOut = [] } = choices;
  const { design, gridLost } = readFile(file);
  const items = withoutAddresses(structuredClone(design.items), leaveOut);
  for (const item of items) {
    if (gridLost && item.kind === "widget") delete item.region;
  }
  const display = { ...design.display, deviceId: null };
  return {
    design: { ...design, display, items },
    report: reportOn(items, gridLost, installed),
  };
};

/** What the backend makes of a file for the open dashboard. */
export const preparedImport = (
  file: unknown,
  open: Pick<Dashboard, "mode" | "display">,
  choices: Partial<ImportChoices>,
  installed: MockInstallation
): ImportPlan => {
  const { colorMap = {}, leaveOut = [] } = choices;
  const { design, gridLost } = readFile(file);
  if (gridLost) throw refusal("grid_lost", "The file does not have its grid");
  if (design.mode !== open.mode && (file as FileContent).version === 1) {
    throw refusal("mode_unknown", "The file does not say its editor");
  }
  if (design.mode !== open.mode) {
    throw refusal(`file_is_${design.mode}`, "The file is for the other editor");
  }
  const { language, layout } = design;
  const placed = withRegionFrames({ ...design, display: open.display });
  const items = recolored(withoutAddresses(placed.items, leaveOut), colorMap);
  const palette: PaletteId = open.display.palette;
  const lacking = [...textsIn(design.items, COLOR_KEYS)].filter(
    (color) =>
      EVERY_COLOR.has(color) && !PALETTE_COLORS[palette].includes(color)
  );
  return {
    content: {
      ...(language === undefined ? {} : { language }),
      ...(layout === undefined ? {} : { layout }),
      items,
    },
    colorsToMap: lacking
      .filter((color) => !(color in colorMap))
      .map((source) => ({ source, suggestion: PALETTE_COLORS[palette][0] })),
    sourcePalette: design.display.palette,
    adjusted: false,
    report: reportOn(items, false, installed),
  };
};
