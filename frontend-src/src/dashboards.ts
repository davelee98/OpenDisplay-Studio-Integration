import {
  DISPLAY_PROFILES,
  isPaletteId,
  PALETTE_COLORS,
  PALETTE_LABELS,
  profileById,
} from "./display-profiles";
import { ACCENT, colorLabel } from "./palettes";
import {
  sendingFormData,
  sendingHelp,
  withSendingSettings,
  type SendingFormData,
} from "./sending-settings";
import { isNameTooLong, MAX_NAME_LENGTH, shortName } from "./stored-limits";
import { strings } from "./strings";
import type {
  BrokenDashboard,
  Dashboard,
  DashboardDesign,
  Display,
  DisplayProfile,
  HomeAssistant,
  PaletteId,
  Rotation,
  StudioFormSchema,
} from "./types";

/** Where a new dashboard takes its display from. */
export type DashboardSource = "device" | "preset" | "custom";

export const ROTATIONS: Rotation[] = [0, 90, 180, 270];

/**
 * The rotation of a display that was turned a quarter to the right (1) or to the left (-1).
 * Its picture is turned the other way, clockwise, so that it stays upright.
 */
export const turnedRotation = (
  rotation: Rotation,
  direction: 1 | -1
): Rotation => {
  const index = ROTATIONS.indexOf(rotation);
  return ROTATIONS[(index - direction + ROTATIONS.length) % ROTATIONS.length];
};

/** The numbers on the orientation card, clockwise from the top left. */
export const CARD_NUMBERS = [1, 2, 3, 4] as const;
export type CardNumber = (typeof CARD_NUMBERS)[number];

/** The rotation for a display that has this number of the orientation card at its top left. */
export const rotationForNumber = (number: CardNumber): Rotation =>
  ROTATIONS[number - 1];

export const isRotation = (value: number): value is Rotation =>
  ROTATIONS.some((rotation) => rotation === value);

/** A quarter turn swaps the width and the height of the picture. */
export const isQuarterTurn = (rotation: Rotation): boolean =>
  rotation === 90 || rotation === 270;

/** The canvas of a display of the given own size, for the way the picture is turned. */
export const canvasSize = (
  size: { width: number; height: number },
  rotation: Rotation
): { width: number; height: number } =>
  isQuarterTurn(rotation)
    ? { width: size.height, height: size.width }
    : { width: size.width, height: size.height };

export const hasSameCanvas = (
  first: { width: number; height: number },
  second: { width: number; height: number }
): boolean => first.width === second.width && first.height === second.height;

/** Whether elements prepared for one display fit the other as they are. */
export const takesSameElements = (first: Display, second: Display): boolean =>
  hasSameCanvas(first, second) &&
  first.padding === second.padding &&
  first.palette === second.palette;

/** The canvas after the picture is turned from one rotation to another. */
export const turnedCanvas = (
  size: { width: number; height: number },
  from: Rotation,
  to: Rotation
): { width: number; height: number } =>
  isQuarterTurn(from) === isQuarterTurn(to)
    ? size
    : { width: size.height, height: size.width };

/** The columns become rows when the display gets the size it has turned by a quarter. */
export const withTurnedColumns = (before: Display, after: Display): Display => {
  const { columnGrid } = after;
  const { width, height } = before;
  const isTurned =
    width !== height && hasSameCanvas({ width: height, height: width }, after);
  if (!columnGrid || !isTurned) return after;
  const { columns, rows } = columnGrid;
  return {
    ...after,
    columnGrid: { ...columnGrid, columns: rows, rows: columns },
  };
};

const rotationFrom = (value: string, current: Rotation): Rotation => {
  const rotation = Number(value);
  return isRotation(rotation) ? rotation : current;
};

export type DashboardSort = "updated" | "name";

/** The fields of the forms about the display of a dashboard. */
export interface DisplayFormData extends SendingFormData {
  width: number;
  height: number;
  palette: PaletteId;
  background: string;
  rotation: string;
  padding: number;
  snapSize: number;
  mediaAsDesigned: boolean;
}

/** The fields the forms of a new dashboard and of the dashboard settings edit. */
export interface DashboardFormData extends DisplayFormData {
  language: string;
  timeFormat?: Dashboard["timeFormat"];
  name: string;
}

/** What the user sets for a dashboard as a whole, apart from its elements. */
export type DashboardSettings = Pick<
  Dashboard,
  "name" | "language" | "timeFormat" | "display"
>;

/** Match the clock selected in the Home Assistant profile. */
export const profileTimeFormat = (
  locale: HomeAssistant["locale"]
): NonNullable<Dashboard["timeFormat"]> => {
  if (!locale) return "24";
  if (locale.time_format === "12" || locale.time_format === "24") {
    return locale.time_format;
  }
  const language =
    locale.time_format === "language" ? locale.language : undefined;
  return new Intl.DateTimeFormat(language, {
    hour: "numeric",
  }).resolvedOptions().hour12
    ? "12"
    : "24";
};

/** The time zone of the Home Assistant profile; `undefined` is that of the browser. */
export const profileTimeZone = (hass: HomeAssistant): string | undefined =>
  hass.locale?.time_zone === "server" ? hass.config?.time_zone : undefined;

export const freshDashboard = (
  language: string,
  profileId = "custom",
  timeFormat?: Dashboard["timeFormat"]
): Dashboard => {
  const profile = profileById(profileId);
  return {
    id: "",
    schemaVersion: 1,
    name: "",
    mode: "advanced",
    status: "draft",
    language: language || "en",
    ...(timeFormat ? { timeFormat } : {}),
    display: {
      profileId: profile.id,
      width: profile.width,
      height: profile.height,
      palette: profile.defaultPalette,
      background: "white",
      padding: 0,
      snapSize: 5,
      rotation: 0,
      deviceId: null,
      mediaAsDesigned: false,
    },
    items: [],
    createdAt: "",
    updatedAt: "",
  };
};

export const displayFormData = (display: Display): DisplayFormData => ({
  width: display.width,
  height: display.height,
  palette: display.palette,
  background: display.background,
  rotation: String(display.rotation),
  padding: display.padding,
  snapSize: display.snapSize,
  mediaAsDesigned: display.mediaAsDesigned,
  ...sendingFormData(display),
});

export const dashboardFormData = (
  settings: DashboardSettings
): DashboardFormData => ({
  name: settings.name,
  language: settings.language,
  timeFormat: settings.timeFormat,
  ...displayFormData(settings.display),
});

/** The background, or white when the palette does not have it. Each has an accent color. */
export const backgroundIn = (palette: PaletteId, background: string): string =>
  background === ACCENT || PALETTE_COLORS[palette].includes(background)
    ? background
    : "white";

/** Apply form edits to a copy of the display; a new size makes it "custom". */
export const displayFromForm = (
  display: Display,
  partial: Partial<DisplayFormData>
): Display => {
  const value = { ...displayFormData(display), ...partial };
  const typed = {
    width: Math.round(Number(value.width) || 0),
    height: Math.round(Number(value.height) || 0),
  };
  const isResized = !hasSameCanvas(typed, display);
  const rotation = rotationFrom(value.rotation, display.rotation);
  // A new size is the user's own; a new rotation keeps the display and turns its canvas.
  const canvas = isResized
    ? typed
    : turnedCanvas(typed, display.rotation, rotation);
  const palette = value.palette in PALETTE_LABELS ? value.palette : "bw";
  const areColorsKept =
    palette === display.palette && value.background === display.background;
  return withTurnedColumns(display, {
    ...withSendingSettings(display, value),
    ...(isResized ? { profileId: "custom", deviceId: null } : {}),
    ...canvas,
    rotation,
    palette,
    // A YAML may have given it a color that the palette lacks, which is not a mistake.
    background: areColorsKept
      ? display.background
      : backgroundIn(palette, value.background),
    padding: Math.round(Number(value.padding) || 0),
    snapSize: Math.round(Number(value.snapSize) || 0),
    mediaAsDesigned: value.mediaAsDesigned === true,
  });
};

/** Apply form edits to a copy of the dashboard, or of its settings alone. */
export const dashboardFromForm = <Settings extends DashboardSettings>(
  settings: Settings,
  partial: Partial<DashboardFormData>
): Settings => {
  const value = { ...dashboardFormData(settings), ...partial };
  const next = structuredClone(settings);
  next.name = String(value.name);
  if (value.language) next.language = value.language;
  if (value.timeFormat === "12" || value.timeFormat === "24") {
    next.timeFormat = value.timeFormat;
  }
  next.display = displayFromForm(settings.display, partial);
  return next;
};

/** The settings of a dashboard, without its elements and everything else it has. */
export const settingsOf = (dashboard: Dashboard): DashboardSettings => {
  const { name, language, timeFormat, display } = dashboard;
  return {
    name,
    language,
    // An older dashboard has none, and gets none until the user chooses one.
    ...(timeFormat ? { timeFormat } : {}),
    display,
  };
};

export const leavesWorkingArea = (
  { width, height }: { width: number; height: number },
  padding: number
): boolean => padding * 2 < Math.min(width, height);

/** The largest outer padding that leaves room for elements on a display of this size. */
export const largestPadding = ({
  width,
  height,
}: {
  width: number;
  height: number;
}): number => Math.ceil(Math.min(width, height) / 2) - 1;

export const displayIsValid = (display: Display): boolean => {
  const { width, height, padding, snapSize } = display;
  return (
    width >= 64 &&
    width <= 4096 &&
    height >= 64 &&
    height <= 4096 &&
    padding >= 0 &&
    leavesWorkingArea(display, padding) &&
    snapSize >= 1 &&
    snapSize <= 256
  );
};

/** What to say when the outer padding leaves no room on the display, and nothing otherwise. */
export const paddingProblem = (display: Display): string => {
  const largest = largestPadding(display);
  if (largest < 0 || leavesWorkingArea(display, display.padding)) return "";
  return strings.dashboardSettings.paddingTooLarge(largest);
};

/** Whether only the padding or the grid is wrong, not a size that is still being typed. */
export const advancedIsWrong = (display: Display): boolean =>
  !displayIsValid(display) &&
  displayIsValid({ ...display, padding: 0, snapSize: 1 });

export const dashboardIsValid = (
  settings: Pick<Dashboard, "name" | "display">
): boolean =>
  Boolean(settings.name.trim()) &&
  !isNameTooLong(settings.name) &&
  displayIsValid(settings.display);

/** What to say about a name that cannot be saved, and nothing about any other. */
export const nameProblem = (name: string): string =>
  isNameTooLong(name) ? strings.common.nameTooLong(MAX_NAME_LENGTH) : "";

/** The gallery list: filtered by name, then sorted; the input array is left alone. */
export const listDashboards = <
  Entry extends Pick<Dashboard, "name" | "updatedAt">,
>(
  dashboards: Entry[],
  query: string,
  sort: DashboardSort,
  language: string
): Entry[] => {
  const needle = query.trim().toLocaleLowerCase(language);
  return dashboards
    .filter(
      (dashboard) =>
        !needle || dashboard.name.toLocaleLowerCase(language).includes(needle)
    )
    .sort((left, right) =>
      sort === "name"
        ? left.name.localeCompare(right.name, language)
        : right.updatedAt.localeCompare(left.updatedAt) ||
          left.name.localeCompare(right.name, language)
    );
};

type Named = Pick<Dashboard, "name">;

const namesInUse = (all: Named[], language: string): Set<string> =>
  new Set(all.map(({ name }) => name.toLocaleLowerCase(language)));

/** The name with the suffix; a long name is shortened so that both fit, whole letters only. */
const nameWithSuffix = (name: string, suffix: string): string => {
  const shortened = shortName(name, MAX_NAME_LENGTH - suffix.length);
  return `${shortened.trimEnd()}${suffix}`;
};

/** "<name> copy", then "<name> copy 2", … until no dashboard has that name. */
export const copyName = (
  dashboard: Named,
  all: Named[],
  language: string
): string => {
  const names = namesInUse(all, language);
  let candidate = nameWithSuffix(dashboard.name, " copy");
  let suffix = 2;
  while (names.has(candidate.toLocaleLowerCase(language))) {
    candidate = nameWithSuffix(dashboard.name, ` copy ${suffix++}`);
  }
  return candidate;
};

/** The name of the dashboard, or that of a copy when it is in use. */
export const freeName = (
  dashboard: Named,
  all: Named[],
  language: string
): string =>
  namesInUse(all, language).has(dashboard.name.toLocaleLowerCase(language))
    ? copyName(dashboard, all, language)
    : dashboard.name;

/** A new draft with everything that is in the dashboard, not stored yet. */
export const draftCopy = (dashboard: Dashboard, name: string): Dashboard => ({
  ...structuredClone(dashboard),
  id: "",
  name,
  status: "draft",
  createdAt: "",
  updatedAt: "",
});

/**
 * Whether a save changed nothing that the user made, so that no earlier version was kept.
 * A broken dashboard is known only by its name, so it always differs from a saved one.
 */
export const hasSameContent = (
  before: Dashboard | BrokenDashboard,
  after: Dashboard
): boolean =>
  JSON.stringify({ ...before, updatedAt: "" }) ===
  JSON.stringify({ ...after, updatedAt: "" });

/** Whether a picture shows a dashboard as it is now; its name and status are not in it. */
export const isPictureOf = (
  composedFrom: Dashboard,
  dashboard: Dashboard
): boolean => {
  const { name, status } = dashboard;
  return hasSameContent({ ...composedFrom, name, status }, dashboard);
};

/** A new draft with the design of a file; it is named as a copy when its name is in use. */
export const dashboardFromFile = (
  design: DashboardDesign,
  all: Dashboard[],
  language: string
): Dashboard => ({
  ...freshDashboard(language),
  ...design,
  name: freeName(design, all, language),
});

export const ALL_PALETTES: PaletteId[] =
  Object.keys(PALETTE_LABELS).filter(isPaletteId);

/** The predefined displays; `custom` is the size the user types. */
export const PRESET_PROFILES: DisplayProfile[] = DISPLAY_PROFILES.filter(
  (profile) => profile.id !== "custom"
);

/** Keep imported language codes selectable, even when Intl does not know them. */
export const languageChoices = (languages: string[], current: string) =>
  [...new Set([...languages, current])].map((value) => {
    try {
      const label = new Intl.DisplayNames([value], { type: "language" }).of(
        value
      );
      return { value, label: label ?? value };
    } catch {
      return { value, label: value };
    }
  });

const pixelField = (name: string, label: string): StudioFormSchema => ({
  name,
  label,
  required: true,
  selector: {
    number: { mode: "box", min: 64, max: 4096, unit_of_measurement: "px" },
  },
});

export const sizeFields = (): StudioFormSchema[] => [
  {
    name: "dimensions",
    type: "grid",
    flatten: true,
    schema: [
      pixelField("width", strings.fields.width),
      pixelField("height", strings.fields.height),
    ],
  },
];

export const paletteFields = (palettes: PaletteId[]): StudioFormSchema[] => [
  {
    name: "palette",
    label: strings.fields.palette,
    required: true,
    selector: {
      select: {
        mode: "dropdown",
        options: palettes.map((value) => ({
          value,
          label: PALETTE_LABELS[value],
        })),
      },
    },
  },
];

const backgroundFields = (colors: string[]): StudioFormSchema[] => [
  {
    name: "background",
    label: strings.fields.background,
    required: true,
    selector: {
      select: {
        mode: "dropdown",
        options: colors.map((color) => ({
          value: color,
          label: colorLabel(color),
        })),
      },
    },
  },
];

export const MEDIA_AS_DESIGNED = "mediaAsDesigned";

const mediaFields = (): StudioFormSchema[] => [
  {
    name: MEDIA_AS_DESIGNED,
    label: strings.fields.mediaAsDesigned,
    selector: { boolean: {} },
  },
];

/** Help for settings whose effect depends on the dashboard. */
export const dashboardFormHelper =
  (rotation: Rotation, timeFormat?: Dashboard["timeFormat"]) =>
  (entry: StudioFormSchema): string => {
    if (entry.name === "timeFormat" && !timeFormat) {
      return strings.fields.timeFormatHelp;
    }
    return entry.name === MEDIA_AS_DESIGNED
      ? strings.fields.mediaAsDesignedHelp(rotation)
      : sendingHelp(entry.name);
  };

/** `expanded` shows the fields at once, for a mistake in one of them. */
export const advancedFields = (expanded = false): StudioFormSchema[] => [
  {
    name: "advanced",
    type: "expandable",
    flatten: true,
    title: strings.fields.advanced,
    expanded,
    schema: [
      {
        name: "padding",
        label: strings.fields.padding,
        selector: {
          number: { mode: "box", min: 0, max: 1024, unit_of_measurement: "px" },
        },
      },
      {
        name: "snapSize",
        label: strings.fields.snapSize,
        selector: {
          number: { mode: "box", min: 1, max: 256, unit_of_measurement: "px" },
        },
      },
    ],
  },
];

export const nameFields = (required = true): StudioFormSchema[] => [
  {
    name: "name",
    label: strings.fields.name,
    required,
    selector: { text: {} },
  },
];

const localeFields = (
  options: { label: string; value: string }[]
): StudioFormSchema[] => [
  {
    name: "language",
    label: strings.fields.language,
    required: true,
    selector: { select: { mode: "dropdown", options } },
  },
  {
    name: "timeFormat",
    label: strings.fields.timeFormat,
    selector: {
      select: {
        mode: "dropdown",
        options: [
          { value: "24", label: strings.fields.hours24 },
          { value: "12", label: strings.fields.hours12 },
        ],
      },
    },
  },
];

/** The settings of a dashboard that have nothing to do with its display. */
export const generalFields = (
  languages: string[],
  current: string
): StudioFormSchema[] => [
  ...nameFields(),
  ...localeFields(languageChoices(languages, current)),
];

/** The settings about a display that do not say which one it is. */
export const drawingFields = (display: Display): StudioFormSchema[] => [
  ...backgroundFields(PALETTE_COLORS[display.palette]),
  ...mediaFields(),
  ...advancedFields(!leavesWorkingArea(display, display.padding)),
];

export const dashboardFormLabel = (entry: StudioFormSchema): string =>
  "label" in entry ? entry.label : (entry.title ?? "");

const ACCENTS: Partial<Record<PaletteId, string>> = {
  bwr: "#d32f2f",
  bwry: "#d32f2f",
  bwy: "#d6a800",
  spectra6: "#246bfd",
  seven_color: "#ff8000",
};

/** The colour a gallery miniature uses for its accent mark. */
export const dashboardAccent = (palette: PaletteId): string =>
  ACCENTS[palette] ?? "#202124";

const formatUpdate = (
  dashboard: Pick<Dashboard, "updatedAt">,
  language: string,
  style: Intl.DateTimeFormatOptions
): string => {
  const date = new Date(dashboard.updatedAt);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat(language, style).format(date);
};

/** Medium-style date of the last update, or an empty string when the stored value is not a date. */
export const dashboardDate = (
  dashboard: Pick<Dashboard, "updatedAt">,
  language: string
): string => formatUpdate(dashboard, language, { dateStyle: "medium" });

/** The date and the time of the last update, or an empty string. */
export const dashboardTime = (
  dashboard: Pick<Dashboard, "updatedAt">,
  language: string
): string =>
  formatUpdate(dashboard, language, {
    dateStyle: "medium",
    timeStyle: "short",
  });

/** The time of a version, with seconds, because two saves can follow each other quickly. */
export const versionTime = (
  version: Pick<Dashboard, "updatedAt">,
  language: string
): string =>
  formatUpdate(version, language, {
    dateStyle: "medium",
    timeStyle: "medium",
  }) || strings.versions.noTime;
