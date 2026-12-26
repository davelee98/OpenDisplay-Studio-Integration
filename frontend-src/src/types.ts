import type { LayoutChildRules, LayoutContainerRules } from "./layout-schema";

export type PaletteId =
  | "bw"
  | "bwr"
  | "bwy"
  | "bwry"
  | "spectra6"
  | "seven_color"
  | "grayscale4"
  | "grayscale16";
export type DashboardStatus = "draft" | "ready";

/** One colored range of a scale: where it starts (`null` for the lowest value) and its color. */
export type WidgetRange = { from: number | null; color: string };

export type WidgetValue = string | number | boolean | string[] | WidgetRange[];
/** An option left unset, as the text size is when it is automatic, is `null`. */
export type WidgetOptions = Record<string, WidgetValue | null>;

/** One thing the user picked for a source (an entity, a calendar), with its per-source fields. */
export interface WidgetPick {
  id: string;
  [field: string]: string | number | boolean;
}
export type WidgetSources = Record<string, WidgetPick[]>;

export interface ItemFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Templates beside an item's literal fields, keyed by field (or `visible`). */
export type ItemExpressions = Record<string, string>;

/** The value of an entity in a text. */
export interface EntityBinding {
  kind: "entity";
  entity: string;
  /** "auto" shows a number as the entity reports it. */
  decimals: "auto" | number;
  unit: "auto" | "none" | { text: string };
  before: string;
  after: string;
}
/** What a field shows without a template; the backend turns it into a plain value. */
export type Binding = EntityBinding;
/** Beside an item's literal fields too; a field has a template or a binding, never both. */
export type ItemBindings = Record<string, Binding>;

export interface ItemState {
  id: string;
  /** What the structure tree and dialogs call the item; unique in a dashboard. */
  name: string;
  locked: boolean;
  hidden: boolean;
  expressions?: ItemExpressions;
  bindings?: ItemBindings;
  /** What the item asks of the automatic container it is in; never a calculated frame. */
  layoutRules?: LayoutChildRules;
}

/** What an item stores for its widget, in the form that `version` of the package has. */
export interface WidgetConfig {
  type: string;
  version: string;
  fallbackSize?: WidgetDefinition["layout"]["defaultSize"];
  sources: WidgetSources;
  options: WidgetOptions;
}

export interface WidgetItem extends ItemState {
  kind: "widget";
  widget: WidgetConfig;
  frame: ItemFrame;
  layout: { padding: number };
  /** The region of a basic dashboard's layout the widget fills; its frame follows it. */
  region?: string;
}

/** What every primitive but the debug grid can be: turned clockwise about its middle. */
interface Turnable {
  /** Degrees, -360 … 360; `null` or absent leaves the renderer's own upright drawing. */
  rotation?: number | null;
}

/** How a text-like element is drawn: font, alignment and outline of the glyphs. */
interface TextStyle extends Turnable {
  font: string;
  align: "left" | "center" | "right";
  spacing: number;
  stroke_width: number;
  stroke_fill: string;
  parse_colors: boolean;
}
export interface TextPrimitive extends TextStyle {
  type: "text";
  value: string;
  x: number;
  y: number;
  size: number;
  color: string;
  /** Pillow anchor; `null` lets the renderer choose. */
  anchor: string | null;
  max_width: number | null;
  truncate: boolean;
}
export interface MultilinePrimitive extends TextStyle {
  type: "multiline";
  value: string;
  delimiter: string;
  x: number;
  y: number;
  offset_y: number;
  size: number;
  color: string;
  anchor: string;
}

/** A primitive given by two opposite corners. */
interface CornerBox {
  x_start: number;
  y_start: number;
  x_end: number;
  y_end: number;
}
/** Corner rounding shared by the rectangle and the rectangle pattern. */
interface Rounding {
  radius: number | null;
  corners: string | null;
}
interface Outlined {
  fill: string | null;
  outline: string;
  width: number;
}
export interface RectanglePrimitive
  extends CornerBox, Outlined, Rounding, Turnable {
  type: "rectangle";
}
export interface RectanglePatternPrimitive
  extends Outlined, Rounding, Turnable {
  type: "rectangle_pattern";
  x_start: number;
  y_start: number;
  x_size: number;
  y_size: number;
  x_offset: number;
  y_offset: number;
  x_repeat: number;
  y_repeat: number;
}
export interface LinePrimitive extends CornerBox, Turnable {
  type: "line";
  fill: string;
  width: number;
  dashed: boolean;
  dash_length: number;
  space_length: number;
}
export interface PolygonPrimitive extends Turnable {
  type: "polygon";
  points: [number, number][];
  fill: string | null;
  outline: string;
}
export interface CirclePrimitive extends Outlined, Turnable {
  type: "circle";
  x: number;
  y: number;
  radius: number;
}
export interface ArcPrimitive extends Outlined, Turnable {
  type: "arc";
  x: number;
  y: number;
  radius: number;
  start_angle: number;
  end_angle: number;
}
export interface EllipsePrimitive extends CornerBox, Outlined, Turnable {
  type: "ellipse";
}
interface IconStyle {
  size: number;
  fill: string;
  anchor: string;
  stroke_width: number;
  stroke_fill: string;
}
export interface IconPrimitive extends IconStyle, Turnable {
  type: "icon";
  value: string;
  x: number;
  y: number;
}
export interface IconSequencePrimitive extends IconStyle, Turnable {
  type: "icon_sequence";
  icons: string[];
  x: number;
  y: number;
  direction: "right" | "left" | "up" | "down";
  /** `null` leaves the gap to the renderer: a quarter of the icon size. */
  spacing: number | null;
}
export interface QrCodePrimitive extends Turnable {
  type: "qrcode";
  data: string;
  x: number;
  y: number;
  boxsize: number;
  border: number;
  color: string;
  bgcolor: string;
}
export interface DlimgPrimitive extends Turnable {
  type: "dlimg";
  url: string;
  x: number;
  y: number;
  xsize: number;
  ysize: number;
  resize_method: "stretch" | "cover" | "contain" | "crop";
  rotate: number;
}
export interface ProgressBarPrimitive extends CornerBox, Turnable {
  type: "progress_bar";
  progress: number;
  direction: "right" | "left" | "up" | "down";
  background: string;
  fill: string;
  outline: string;
  width: number;
  show_percentage: boolean;
  font_name: string;
}
/** A nested object of a plot (a series, an axis or a legend): plain values by key. */
export type PlotObject = Record<string, string | number | boolean | null>;
export interface PlotPrimitive extends CornerBox, Turnable {
  type: "plot";
  data: PlotObject[];
  duration: number;
  low: number | null;
  high: number | null;
  round_values: boolean;
  font: string;
  debug: boolean;
  ylegend: PlotObject | null;
  yaxis: PlotObject | null;
  xlegend: PlotObject | null;
  xaxis: PlotObject | null;
}
export interface DebugGridPrimitive {
  type: "debug_grid";
  spacing: number;
  line_color: string;
  dashed: boolean;
  dash_length: number;
  space_length: number;
  show_labels: boolean;
  label_step: number | null;
  label_color: string;
  label_font_size: number;
  font: string;
}

export type Primitive =
  | TextPrimitive
  | MultilinePrimitive
  | RectanglePrimitive
  | RectanglePatternPrimitive
  | LinePrimitive
  | PolygonPrimitive
  | CirclePrimitive
  | ArcPrimitive
  | EllipsePrimitive
  | IconPrimitive
  | IconSequencePrimitive
  | QrCodePrimitive
  | DlimgPrimitive
  | ProgressBarPrimitive
  | PlotPrimitive
  | DebugGridPrimitive;

export interface PrimitiveItem extends ItemState {
  kind: "primitive";
  primitive: Primitive;
}

export interface ContainerBackground {
  fill: string | null;
  outline: string;
  width: number;
  radius: number;
}

/**
 * A parent of other items (LVGL "Object"). Children store coordinates relative to its
 * top-left corner. A `grouped` container is a group: it has no background of its own.
 */
export interface ContainerItem extends ItemState {
  kind: "container";
  /** With a `display`, the container arranges its children; without one it is absolute. */
  layoutRules?: LayoutChildRules | (LayoutContainerRules & LayoutChildRules);
  x: number;
  y: number;
  width: number;
  height: number;
  /**
   * Its full width or height is that of the display inside its outer padding. Then `x` and
   * `width`, or `y` and `height`, follow the display (`display-fill.ts`). Only a container
   * directly on the display that is no group can have them.
   */
  fillsWidth?: boolean;
  fillsHeight?: boolean;
  grouped: boolean;
  background: ContainerBackground | null;
  /**
   * What a plain container looked like before it was made a group. Ungrouping gives it
   * back; a group made from a selection has none and is dissolved instead.
   */
  savedBackground?: ContainerBackground | null;
  children: StudioItem[];
}

/** An item that draws something itself, as opposed to holding other items. */
export type LeafItem = WidgetItem | PrimitiveItem;
export type StudioItem = LeafItem | ContainerItem;

/** How far, clockwise, the picture is turned before a display gets it. */
export type Rotation = 0 | 90 | 180 | 270;

/** How a dashboard is edited: by regions of a grid (basic) or by free placement (advanced). */
export type DashboardMode = "basic" | "advanced";

/** A rectangle of cells of the grid; every cell of the grid belongs to exactly one. */
export interface GridRegion {
  id: string;
  row: number;
  column: number;
  rowSpan: number;
  columnSpan: number;
}

/** What is cut into parts: `columns` are side by side, `rows` one above the other. */
export type CutDirection = "columns" | "rows";

/**
 * A region cut in two, without a line through the rest of the grid. `region` keeps the left or
 * top part. The other one is `newRegion`, which a later split can cut again.
 */
export interface RegionSplit {
  region: string;
  newRegion: string;
  direction: CutDirection;
  /** The shares of the two parts, as whole numbers. */
  sizes: [number, number];
}

export interface GridLayout {
  columns: number;
  rows: number;
  gap: number;
  /** The shares of the columns, as whole numbers; without them all are equal. */
  columnSizes?: number[];
  rowSizes?: number[];
  regions: GridRegion[];
  /** Done in this order. All regions are those above and the new one of each split. */
  splits?: RegionSplit[];
}

interface DividerPlace {
  /** What is beside the divider: columns to its left and right, or rows above and below. */
  direction: CutDirection;
  /** The first pixel that the sizes share out. */
  start: number;
  /** How many pixels they share out, without the gaps between them. */
  available: number;
  /** The gaps between regions. Where a merged region reaches over a line there is none. */
  pieces: ItemFrame[];
}

/** A line of the grid, before the column or row with the index `line`. */
export interface LineDivider extends DividerPlace {
  line: number;
}

/** The line between the two parts of the split that made `newRegion`. */
export interface SplitDivider extends DividerPlace {
  newRegion: string;
}

export type LayoutDivider = LineDivider | SplitDivider;

/** Where the parts of a layout are on the display, as the backend lays them. */
export interface LayoutFrames {
  cells: ItemFrame[];
  regions: Array<ItemFrame & { id: string }>;
  dividers: LayoutDivider[];
}

/** What the backend answered, together with the layout that it is about. */
export interface PlacedLayout extends LayoutFrames {
  layout: GridLayout;
}

/** What the backend accepts of a grid; the panel never declares these itself. */
export interface LayoutLimits {
  minLines: number;
  maxLines: number;
  defaultGap: number;
  maxGap: number;
  /** The largest share of a column, a row or a part of a split. */
  maxSize: number;
  maxSplits: number;
}

/** The words of `opendisplay.upload_image`. `const.py` has the same ones. */
export type DitherMode =
  | "none"
  | "burkes"
  | "ordered"
  | "floyd_steinberg"
  | "atkinson"
  | "stucki"
  | "sierra"
  | "sierra_lite"
  | "jarvis_judice_ninke"
  | "dizzy";

export type RefreshMode = "full" | "fast" | "partial";

/** The values the installed OpenDisplay offers; a newer one can have some Studio lacks. */
export interface OfferedSettings {
  ditherMode: string[];
  refreshMode: string[];
}

export interface Dashboard {
  id: string;
  schemaVersion: 1;
  name: string;
  /** Chosen when the dashboard is created and never changed afterwards. */
  mode: DashboardMode;
  /** The grid of a basic dashboard; an advanced one has none. */
  layout?: GridLayout;
  status: DashboardStatus;
  language: string;
  timeFormat?: "12" | "24";
  display: {
    profileId: string | null;
    width: number;
    height: number;
    palette: PaletteId;
    background: string;
    padding: number;
    snapSize: number;
    /** What elements snap to instead of the snap size, if the user chose columns. */
    columnGrid?: ColumnGrid;
    rotation: Rotation;
    /** The OpenDisplay device the dashboard is made for, which it can be sent to. */
    deviceId: string | null;
    /**
     * The Media Source gives the picture as it is designed, not turned for the display.
     * What is sent to a device from the editor is turned for it either way.
     */
    mediaAsDesigned: boolean;
    /** How OpenDisplay dithers the picture that Studio sends; absent means its default. */
    ditherMode?: DitherMode;
    /** How the display refreshes when Studio sends; absent means OpenDisplay's default. */
    refreshMode?: RefreshMode;
  };
  items: StudioItem[];
  createdAt: string;
  updatedAt: string;
}

/** Columns and rows that divide the working area for the editor. No picture shows them. */
export interface ColumnGrid {
  columns: number;
  rows: number;
  /** The pixels around all fields. */
  margin: number;
  /** The pixels between two fields. */
  gap: number;
}

/** What a dashboard is drawn for: a device, a predefined display or a size of its own. */
export type Display = Dashboard["display"];

export interface DisplayProfile {
  id: string;
  manufacturer: string;
  name: string;
  width: number;
  height: number;
  palettes: PaletteId[];
  defaultPalette: PaletteId;
}

/** An OpenDisplay device the integration has set up, with the display it drives. */
export interface DisplayDevice {
  id: string;
  name: string;
  manufacturer: string | null;
  model: string | null;
  width: number;
  height: number;
  palette: PaletteId;
  colors: string[];
}

/** The displays of OpenDisplay, and how a dashboard can be sent to them. */
export interface DisplayList {
  devices: DisplayDevice[];
  /** The names of those that are set up and cannot be reached now. */
  unavailable: string[];
  uploadSettings: OfferedSettings;
}

export interface WidgetFieldDefinition {
  key: string;
  label: string;
  selector: Record<string, unknown>;
  default?: WidgetValue | null;
  /** An optional option may be left unset, which means automatic. */
  optional?: boolean;
  /** The one option that this one depends on, with the values it is shown for. */
  showWhen?: Record<string, WidgetValue[]>;
  /** The data provider that reads what a source or a field of a pick holds. */
  data?: string;
}
export interface WidgetSourceDefinition extends WidgetFieldDefinition {
  required: boolean;
  max: number;
  perSource: WidgetFieldDefinition[];
}
export interface WidgetOptionSection {
  section: string;
  fields: WidgetFieldDefinition[];
}
/** Who brings a widget package. Only one from `user` can be removed. */
export interface WidgetOrigin {
  /** `builtin`, `user`, or the domain of the integration it comes with. */
  origin: string;
  /** The name of that integration; missing for the other two. */
  originName?: string;
}
export interface WidgetDefinition extends WidgetOrigin {
  id: string;
  version: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  author: string;
  /** Whether Studio ships it, which is the same as the origin `builtin`. */
  builtin: boolean;
  /** The widget's `preview.png` as a data URL, for the list of widgets; null if it has none. */
  preview: string | null;
  layout: {
    defaultSize: { width: number; height: number };
    minSize: { width: number; height: number };
  };
  sources: WidgetSourceDefinition[];
  options: WidgetOptionSection[];
}
/** A widget package that could not be loaded, and why. */
export interface WidgetLoadError extends WidgetOrigin {
  /** For all packages of an integration at once, its domain. */
  folder: string;
  message: string;
}

/** What an upload is, compared with what is installed. */
export type PackageChange =
  "newer" | "older" | "same" | "identical" | "unknown";

/** What an upload would take the place of. */
export interface PackageReplaced {
  /** Null when nobody can read it. */
  version: string | null;
  author: string;
  change: PackageChange;
  /** Another one after each change of the files. */
  fingerprint: string;
  /** Its folder has a `.git`, so it is not replaced. */
  isCheckout: boolean;
  usedBy: Array<{ id: string; name: string }>;
}

/** What an uploaded package says about itself. Nothing of it ran. */
export interface PackageReview {
  /** Names exactly this file. */
  digest: string;
  id: string;
  name: string;
  version: string;
  /** Empty when the package has none, as is `description`. */
  author: string;
  description: string;
  preview: string | null;
  replaces: PackageReplaced | null;
}
export type FieldShape =
  | "number"
  | "coordinate"
  | "boolean"
  | "enum"
  | "flags"
  | "color"
  | "string"
  | "entity"
  | "text"
  | "font"
  | "icon"
  | "image"
  | "points"
  | "icons"
  | "object"
  | "objects"
  | "ranges";

/** A number limit: a fixed value, or one taken from the display size. */
export type FieldLimit =
  number | "display_width" | "display_height" | "display_shorter_side";

/** Anything a primitive field can hold, as JSON. */
export type PrimitiveValue =
  | string
  | number
  | boolean
  | null
  | PrimitiveValue[]
  | { [key: string]: PrimitiveValue };

export interface PrimitiveField {
  key: string;
  label: string;
  shape: FieldShape;
  section: "layout" | "appearance";
  required?: boolean;
  default?: PrimitiveValue;
  /** A colour that may be "no colour" (stored as null, shown as transparent). */
  nullable?: boolean;
  /** What an unset colour is called, where "None" would be wrong, such as "Auto". */
  emptyLabel?: string;
  /** Rarely needed: listed under `Advanced`, closed until asked for. */
  advanced?: boolean;
  /** A number that may have a fraction, such as a multiplier. */
  decimal?: boolean;
  /** Left unset (`null`) when the user has not chosen a value; the renderer decides. */
  optional?: boolean;
  /** Shown in an unset number: what it is then, such as "Auto". */
  placeholder?: string;
  /** The field can show the value of an entity. */
  entityValue?: boolean;
  /** The kinds of entity a field is for. */
  domains?: string[];
  /** The fields of an `object`, or of each entry of `objects`. */
  nested?: PrimitiveField[];
  axis?: "x" | "y";
  min?: FieldLimit;
  max?: FieldLimit;
  unit?: string;
  options?: string[];
  /** What to call each option, where it is not the value itself. */
  optionLabels?: Record<string, string>;
  /** Values the field used to offer, each with the option the backend stores instead. */
  aliases?: Record<string, string>;
  maxLength?: number;
  maxBytes?: number;
  /** False for fields the backend fixes and the panel never shows. */
  visible?: boolean;
}

/** One ODL primitive, exactly as the backend's `primitives/<type>.yml` declares it. */
export interface PrimitiveDefinition {
  type: Primitive["type"];
  order: number;
  name: string;
  description: string;
  icon: string;
  category: string;
  geometry:
    | "point"
    | "box"
    | "line"
    | "radial"
    | "points"
    | "pattern"
    | "image"
    | "canvas";
  /** Whether an automatic container can place this type without an absolute wrapper. */
  automaticPlacement: boolean;
  /** How far a new box or line reaches from where it is dropped. */
  extent?: { x: number; y: number };
  fields: PrimitiveField[];
}
export interface PreviewDependencies {
  entities: string[];
  domains: string[];
  allStates: boolean;
  usesTime: boolean;
}

export interface ItemBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** A preview and the dashboard it was rendered from, which has since been edited. */
export interface PreviewState extends ComposePreviewResponse {
  composedFrom: Dashboard;
}

/**
 * What a dashboard file holds, checked by the backend; a new dashboard is made from it. Files
 * of version 1 have no language, and only a basic dashboard has a layout.
 */
export type DashboardDesign = Pick<
  Dashboard,
  "name" | "mode" | "display" | "items"
> &
  Partial<Pick<Dashboard, "language" | "timeFormat" | "layout">>;

/** A web address a dashboard file would load. */
export interface WebAddress {
  /** Stands for the address, which can be very long, when it is chosen. */
  id: string;
  address: string;
  /** The servers it contacts, as the backend looks them up, so always in ASCII. */
  servers: string[];
  /** It can contact a server that is not in `servers`. */
  serverUnknown: boolean;
  /** Home Assistant fills in values when it is loaded; the address is as it is written. */
  template: boolean;
  /**
   * What it is used for: by an Image, as a template, or in which setting of which widget. The
   * same text can load something only in another use.
   */
  uses: string[];
  /** The names of the Images and of the widgets that use it. */
  images: string[];
  widgets: string[];
}

/** What the user has to know before a dashboard file is imported. */
export interface ImportReport {
  /** The types of the widgets that are not installed; they are drawn as placeholders. */
  missingWidgets: string[];
  /** The fonts that are not installed; text is drawn with another one. */
  missingFonts: string[];
  webAddresses: WebAddress[];
  /** The file has the widgets of a grid but not the grid itself. */
  gridLost: boolean;
}

/** An element that uses an entity or a template. Names need not be unique. */
export interface ElementUse {
  name: string;
  /** The ids of the web addresses the element is not imported without. */
  leftOutWith: string[];
}

/** An entity of a dashboard file, which the user can replace with one of their own. */
export interface EntityQuestion {
  id: string;
  /** Whether this Home Assistant has it too. */
  exists: boolean;
  usedBy: ElementUse[];
  /** Which of the lists in `offers` an entity must be in; without any, every one fits. */
  fits: number[];
  /** Nobody can tell what fits, because a filter of a widget is not known here. */
  unknownFilter: boolean;
}

/** Sources of widgets the maker of a file left open, which the user fills with one answer. */
export interface SlotQuestion {
  id: string;
  label: string;
  max: number;
  /** The names of the widgets. */
  usedBy: string[];
  fits: number[];
  unknownFilter: boolean;
}

/** A template of a file that names an entity, or may do so. */
export interface TemplateNote {
  template: string;
  usedBy: ElementUse[];
  /** The entities that are replaced in it. */
  entities: string[];
  /** It may use something of a home that Studio does not see; the user has to look at it. */
  unclear: boolean;
}

/** What to ask about the entities of a dashboard file. */
export interface EntityQuestions {
  entities: EntityQuestion[];
  slots: SlotQuestion[];
  templates: TemplateNote[];
  /** The entities each selector offers. */
  offers: string[][];
  /** The names of the widgets with a device, an area or the like of the maker's home. */
  unclearWidgets: string[];
  /** There are more than anyone can be asked for, so nothing is asked. */
  tooMany: boolean;
}

/** What the user chose in the import dialog; the backend applies it to the file. */
export interface ImportChoices {
  /** The color of the dashboard's palette each color of the file becomes. */
  colorMap: Record<string, string>;
  /** The ids of the web addresses the dashboard must not load. */
  leaveOut: string[];
  /** The user's entity for each entity of the file that is replaced. */
  entities: Record<string, string>;
  /** The user's entities for each slot that is not skipped. */
  slots: Record<string, string[]>;
}

/** What the backend makes of a dashboard file for a new dashboard. */
export interface DashboardImport {
  design: DashboardDesign;
  report: ImportReport;
  entities: EntityQuestions;
}

/** What the starters are asked for: the display and language of the new dashboard. */
export type StarterRequest = Pick<
  Display,
  "width" | "height" | "padding" | "palette"
> &
  Pick<Dashboard, "language">;

/** A ready-made dashboard to begin with, for the display it was asked for. */
export interface Starter {
  id: string;
  icon: string;
  name: string;
  /** What it shows, and for some where it belongs. */
  description: string;
  mode: DashboardMode;
  /** The address of its picture with example data. */
  picture: string | null;
  /** A dashboard file, of which the panel reads only what it was made for. */
  file: {
    dashboard: {
      language: string;
      display: Omit<StarterRequest, "language">;
    };
  };
}

/** What the user has to know and to choose before a file comes into the open dashboard. */
export interface FileReview {
  /** The colors the file uses that the palette lacks, each with the nearest color. */
  colorsToMap: Array<{ source: string; suggestion: string }>;
  sourcePalette: string | null;
  /** Elements were made smaller or moved nearer so that they fit this display. */
  adjusted: boolean;
  report: ImportReport;
  entities: EntityQuestions;
}

/** What the backend makes of a dashboard file for the dashboard that is open. */
export interface ImportPlan extends FileReview {
  /** What replaces the same parts of the open dashboard, all at once. */
  content: Pick<
    DashboardDesign,
    "language" | "timeFormat" | "layout" | "items"
  >;
}

/** What the backend makes of the file of a group for the dashboard that is open. */
export interface GroupPlan extends FileReview {
  /** A group or a container with its place on the display. */
  group: ContainerItem;
  /** The names of the elements with a place or size from an expression, which stays. */
  templated: string[];
  /** The names of the elements that cannot get as small as the rest of the group. */
  minimum: string[];
}

/** A group that the user saved, as the library lists it. A broken one has an `error`. */
export interface GroupTemplate {
  id: string;
  name: string;
  width?: number;
  height?: number;
  error?: string;
}

export interface GroupTemplatesNews {
  templates: GroupTemplate[];
  /** The file with the templates could not be read. */
  error?: string;
}

/** Something the user has to know before going on. */
export interface Note {
  title: string;
  help: string;
  /** The names it is about, such as the fonts that are missing. */
  names: string[];
}

/** What the backend makes of a dashboard for another display. */
export interface DisplayChange {
  content: Pick<Dashboard, "items">;
  /** The colors its elements use that the palette lacks, each with the nearest color. */
  colorsToMap: Array<{ source: string; suggestion: string }>;
  /** The names of the elements that were made smaller or moved nearer. */
  moved: string[];
}

/** What the backend makes of an automatic container that becomes absolute. */
export interface FreedContainer {
  /** Its elements store the place they have. It still has its layout rules. */
  container: ContainerItem;
  /** The ids of the elements that cannot look the same. */
  changed: string[];
}

interface AboutItem {
  itemId: string;
  itemName: string;
}

export type LayoutAxis = "width" | "height";

/** Something of an item needs more pixels than it has. */
export interface SizeWarning extends AboutItem {
  code: "content_overflow" | "below_minimum_size" | "text_overflow";
  axis: LayoutAxis;
  available: number;
  required: number;
  excess: number;
  /** Elements are missing in the picture because of it. */
  partsDropped?: boolean;
}

/** What the backend tells about a render; `render_warnings.py` lists the same codes. */
export type RenderWarning =
  | SizeWarning
  | (AboutItem & { code: "elements_dropped" })
  | (AboutItem & { code: "frame_empty"; axis: LayoutAxis })
  | (AboutItem & { code: "widget_not_installed"; widget: string })
  | (AboutItem & { code: "widget_slow"; budget: number })
  | (AboutItem & { code: "widget_failed" | "element_failed"; message: string })
  | (AboutItem & {
      code: "font_not_installed";
      font: string;
      replacement: string;
    })
  | (AboutItem & { code: "expression_failed"; field: string; message: string })
  | (AboutItem & { code: "entity_missing"; field: string; entity: string })
  | {
      code: "source_failed";
      source: string;
      message: string;
      /** Seconds since the data that is shown was read; without it there is none. */
      age?: number;
    }
  | { code: "image_failed"; url: string; message: string }
  | { code: "recorder_not_running" }
  | { code: "history_empty"; entities: string }
  | { code: "history_failed"; message: string };

/** The place of a dashboard that was made smaller, in pixels of the display. */
export interface PictureFit {
  scale: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ComposePreviewResponse {
  imageUrl: string;
  /** Pixels the picture shows beyond each edge of the display, where elements hang out. */
  margin?: number;
  /** Where the dashboard is on the display, if its frame hides something. */
  fit?: PictureFit;
  /** What the frame hides, at the edges of the dashboard. It comes with `fit`. */
  hidden?: Margins;
  /** Set if the picture has the mark that says that the battery of its display is low. */
  batteryMark?: true;
  yaml: string;
  exampleItems: string[];
  itemBounds: Record<string, ItemBounds>;
  /** Where the renderer turns each rotated primitive; one not listed turns about its middle. */
  itemPivots?: Record<string, { x: number; y: number }>;
  warnings: RenderWarning[];
  /** What the preview's expressions read; a change in any of it makes the preview stale. */
  dependencies: PreviewDependencies;
  timings: {
    queue: number;
    data: number;
    compile: number;
    render: number;
    encode: number;
    pipeline: number;
  };
}
/** What a display would get now, upright and without example data. */
export interface SendingPreview {
  imageUrl: string;
  /** The names of the widgets that ask for a source in the picture. */
  sourcePrompts: string[];
}

/** A dashboard that uses a font. */
export interface FontUse {
  id: string;
  name: string;
}

/** A font the renderer can draw with, as the panel lists it. */
export interface FontInfo {
  /** The file name: what a dashboard stores. */
  name: string;
  family: string;
  style: string;
  /** Comes with the renderer: it cannot be removed. */
  bundled: boolean;
  /** Bytes. */
  size: number;
  /** Changes when the file does; part of the address the panel loads the font from. */
  version: number;
  usedBy: FontUse[];
}

/**
 * A stored dashboard that no longer validates. The backend keeps its record unchanged and
 * says why it cannot be used; `name` is empty when the record has none.
 */
export interface BrokenDashboard {
  id: string;
  name: string;
  updatedAt: string;
  error: string;
}

/** The stored version of one dashboard, or what is wrong with it. */
export type StoredDashboard =
  { dashboard: Dashboard } | { brokenDashboard: BrokenDashboard };

/** What a save stored. */
export interface SavedDashboard {
  dashboard: Dashboard;
  /** The replaced version could not be stored, so it is not in the earlier versions. */
  versionLost: boolean;
}

/** What makes a picture suit a display. */
export type PictureShape = Pick<Display, "width" | "height" | "rotation">;

/** The small picture of a saved dashboard, if the backend has one. */
export interface DashboardPicture {
  /** A `data:` address. */
  picture: string | null;
  /** The display it was drawn for, which another panel may have changed meanwhile. */
  display: PictureShape | null;
  /** Whether it shows the saved version with data of the last minutes. */
  isCurrent: boolean;
}

/** An earlier version of a dashboard, which its `updatedAt` identifies. */
export interface DashboardVersion {
  updatedAt: string;
  name: string;
  /** What the version says; one that cannot be used may say anything. */
  status: string;
  /** Why it cannot be used any more, or an empty string. */
  error: string;
}

/** The installed widgets, and the dashboards that depend on them. */
export interface WidgetCatalog {
  /** Another one after each reload, as `WidgetsNews` tells it. */
  widgetsRevision: string;
  dashboards: Dashboard[];
  brokenDashboards: BrokenDashboard[];
  widgets: WidgetDefinition[];
  widgetErrors: WidgetLoadError[];
}

/** The answer to an installation, with the ID of the widget that was installed. */
export interface InstalledCatalog extends WidgetCatalog {
  id: string;
}

/** What `subscribe_widgets` tells, at first and after each reload. */
export type WidgetsNews = Pick<WidgetCatalog, "widgetsRevision">;

export interface BootstrapResponse extends WidgetCatalog {
  version: string;
  primitives: PrimitiveDefinition[];
  fonts: FontInfo[];
  layoutLimits: LayoutLimits;
  dashboardLanguages: string[];
}

/** A widget in the form of its installed version, or as it was and why it stays so. */
export interface MigratedWidget {
  widget: WidgetConfig;
  error?: string;
}
/** The icons the renderer can draw and the character of each in its icon font. */
export interface IconCatalog {
  names: string[];
  glyphs: Record<string, string>;
}

/** Why a picture that waited never reached the display. */
export type DropReason = "expired" | "not_delivered" | "replaced" | "lost";

/** What is known about a picture that Studio sent to a display. */
export interface Delivery {
  /** Counts the uploads to one display, and starts again when Home Assistant does. */
  uploadId: number;
  /** Both are empty for a picture that is not of a dashboard. */
  dashboardId: string;
  dashboardName: string;
  status:
    "sending" | "delivered" | "queued" | "unconfirmed" | "dropped" | "failed";
  reason?: DropReason;
  /** Until when OpenDisplay keeps it for a display that is asleep. */
  expiresAt?: string;
  settledAt?: string;
}
/** What the backend tells about the pictures for a display, at first and at each change. */
export interface DeliveryNews {
  latest: Delivery | null;
  /** Those that can still arrive, also when a newer one got through before. */
  waiting: Delivery[];
  /** The one whose wait ended just now; this is told only once. */
  ended: Delivery | null;
}
/** The answer to a send: the widgets that ask for sources, and what became of the picture. */
export interface SentDashboard {
  sourcePrompts: string[];
  delivery: Delivery;
  /** A newer send had begun, so this one was left out and `delivery` is that of the newer. */
  isReplaced: boolean;
}

/** What became of the picture for one of several displays, or why it was not sent. */
export type DisplaySendResult =
  | {
      deviceId: string;
      delivery: Delivery;
      isReplaced: boolean;
      error?: undefined;
    }
  | {
      deviceId: string;
      delivery?: undefined;
      isReplaced?: undefined;
      error: string;
    };

/** The answer to a send to several displays, one result for each in the order asked. */
export interface SentToDisplays {
  results: DisplaySendResult[];
  sourcePrompts: string[];
}

/** The time of each day in which a display is not updated by itself, such as `22:00`. */
export interface QuietHours {
  from: string;
  to: string;
}

/** What a display shows by itself, and how often. `null` stands for the default. */
export interface DisplaySchedule {
  /** Its usual dashboard. Without one the dashboards in `list` take turns. */
  dashboardId: string | null;
  /** Beside a usual dashboard it is kept, but not used. */
  list?: ListEntry[];
  /** Whether Studio keeps the display up to date with its dashboard. */
  automatic: boolean;
  minimumMinutes: number | null;
  longestMinutes: number | null;
  quietHours: QuietHours | null;
}

/** One of the dashboards that take turns on a display. */
export interface ListEntry {
  /** The backend gives it one, because a dashboard can be there more than once. */
  id: string;
  dashboardId: string;
  /** How long it is shown. `null` if it stays until something moves on. */
  minutes: number | null;
}

/** Whose turn it is in the list of a display. */
export interface ListTurn {
  entryId: string;
  /** Unknown if it stays. */
  endsAt?: string;
}

/** Why a picture for a display does not go out yet. */
export type WaitingReason =
  | "minimum_interval"
  | "uploading"
  | "queued_picture"
  | "automation"
  | "quiet_hours"
  | "paused"
  | "other_display"
  | "retry"
  | "starting"
  | "display_unavailable"
  | "display_size"
  | "dashboard_missing"
  | "dashboard_draft"
  | "dashboard_broken";

/** Why the backend refuses to change what a display shows by itself. */
export type ScheduleErrorCode =
  | "display_unknown"
  | "display_unavailable"
  | "display_size"
  | "dashboard_unknown"
  | "dashboard_draft"
  | "dashboard_broken"
  | "invalid_schedule"
  | "turn_too_short"
  | "save_unconfirmed";

/** The dashboard that a display shows by itself, as it is stored now. */
export interface UsualDashboard {
  id: string;
  /** Unknown once it is deleted. */
  name: string | null;
  state: "ready" | "draft" | "broken" | "other_size" | "deleted";
}

/** A dashboard, `null` for the usual one, or a step in the list of the display. */
export type RuleTarget =
  | { dashboardId: string | null }
  /** Such a rule has no end. */
  | { move: "next" | "previous" };

/** When one of its triggers fires, a display shows a dashboard. */
export interface DisplayRule {
  id: string;
  name: string;
  enabled: boolean;
  /** As Home Assistant's picker gave them. */
  triggers: Record<string, unknown>[];
  show: RuleTarget;
  /** How long it is shown. Without both ends it stays. */
  forMinutes: number | null;
  /** A time of the day in Home Assistant, such as `09:00`. */
  until: string | null;
  /** Whether a rule without an end goes out before the shortest interval is over. */
  urgent: boolean;
}

/** Why a stored rule does not work now. */
export type RuleProblem =
  | "no_normal_dashboard"
  /** It moves the list, but no list is in use. */
  | "no_list"
  | "invalid_trigger"
  | "trigger_missing"
  | "dashboard_unknown"
  | "dashboard_draft"
  | "dashboard_broken"
  | "display_size"
  | "too_often";

/** A rule as it is stored. One that is damaged can only be deleted or replaced. */
export type StoredRule =
  | (DisplayRule & {
      problem?: RuleProblem;
      /** What Home Assistant says about an `invalid_trigger`, in its language. */
      problemText?: string;
      /** Until when a rule does nothing that changed its display `too_often`. */
      ignoredUntil?: string;
    })
  | { id: string; name: string | null; problem: "invalid_rule" };

/** What to do with the rules of a display. */
export type RuleChange =
  | { type: "store"; rule: DisplayRule }
  | { type: "delete"; id: string; name: string }
  /** Whatever rules run are over. */
  | { type: "end" };

/** Why the backend refuses to store or delete a rule. */
export type RuleErrorCode =
  | Exclude<ScheduleErrorCode, "invalid_schedule" | "turn_too_short">
  | "no_normal_dashboard"
  | "invalid_rule"
  | "invalid_trigger"
  | "rule_unknown"
  | "too_many_rules";

/** The first and the last number of minutes that can be chosen. */
export type MinuteRange = [first: number, last: number];

/** How many pixels are hidden at each edge of a picture. */
export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** The rule whose dashboard a display shows. Without `endsAt` it stays. */
export interface RunningRule {
  kind: "rule";
  ruleId: string;
  dashboardId: string;
  endsAt?: string;
}

/** While a display has one, only a person can send. It has no end if it is to be resumed. */
export interface Pause {
  until: string | null;
}

/** What to do with the pause of a display. */
export type PauseChange =
  | {
      type: "pause";
      /** Without them it lasts until it is resumed. */
      minutes: number | null;
      /** The pause that there was before, which tells whether the new one came. */
      replaces: Pause | null;
    }
  | { type: "resume" };

/** How full the battery of a display is. */
export interface DisplayBattery {
  /** In percent. Unknown while the display does not tell. */
  level: number | null;
  /** Also while the level is unknown, for a display that sleeps since. */
  isLow: boolean;
  /** Whether its pictures get a small mark while it is low. */
  isMarkShown: boolean;
}

/** What the backend tells about a display and about keeping it up to date. */
export interface ScheduledDisplay {
  deviceId: string;
  name: string;
  /** Also false for a display whose configuration is damaged. Nothing can be sent to it either. */
  isLoaded: boolean;
  /** Both are unknown while it is not loaded. */
  width: number | null;
  height: number | null;
  power: "battery" | "external" | "unknown";
  /** Unknown without a sensor for it, and on a cable there is none. */
  battery: DisplayBattery | null;
  schedule: DisplaySchedule | null;
  /** Why the stored schedule cannot be used; then there is none here. */
  error?: string;
  /** The usual one, or the one in the list whose turn it is. */
  dashboard: UsualDashboard | null;
  /** Only while the dashboards of a list take turns. */
  turn?: ListTurn;
  rules: StoredRule[];
  defaults: { minimumMinutes: number; longestMinutes: number };
  limits: {
    minimumMinutes: MinuteRange;
    longestMinutes: MinuteRange;
    /** More updates than this are many for a battery. */
    batteryMinutes: number;
    /** The share of a side that the frame can hide, both its edges together. */
    hiddenShare: number;
  };
  /** What the frame hides of a picture that is sent now, at the edges of that picture. */
  margins: Margins;
  /** Why the stored margins do not count, for the log and not for the user. */
  marginsError?: string;
  pending: {
    reason: WaitingReason;
    dashboardId: string;
    sendAt?: string;
  } | null;
  /** What takes the place of the usual dashboard now. */
  running: RunningRule | null;
  pause: Pause | null;
  /** When a picture of Studio last got there. */
  lastDeliveredAt?: string;
  /** Whose picture was sent last, if it got there and that is known. */
  lastDashboardId?: string;
}

/** All displays, told at first and at each change. */
export interface DisplaysNews {
  displays: ScheduledDisplay[];
  /** The stored schedules cannot be read, so none is known and none can be changed. */
  error?: "schedules_unreadable";
  /** The stored pauses cannot be read, so no display is paused and none can be. */
  pausesError?: "pauses_unreadable";
}

/** Why Studio sent something to a display. */
export type SendCause =
  | "person"
  | "orientation_card"
  | "automation"
  | "entity"
  | "content_time"
  | "longest_interval"
  | "saved"
  | "reloaded"
  | "battery_mark"
  | "start"
  | "chosen"
  | "returned"
  | "turn"
  | "next"
  | "previous"
  | "retry"
  | "margins"
  | "resent"
  | "rule"
  | "rule_ended";

/** What became of it. The first two are not final. */
export type SendResult =
  | "sending"
  | "queued"
  | "delivered"
  | "unconfirmed"
  | "unchanged"
  | "replaced"
  | "dropped"
  | "failed"
  | "cancelled"
  | "paused";

/** Why a send failed. */
export type SendFailure =
  | "dashboard_broken"
  | "dashboard_draft"
  | "dashboard_unknown"
  | "display_changed"
  | "display_failed"
  | "display_size"
  | "display_unavailable"
  | "home_assistant_stopped"
  | "not_loaded"
  | "picture_not_read"
  | "render_failed"
  | "upload_failed"
  | "upload_stopped";

/** Why the same picture was not sent, if the display does not show it yet. */
export type SendUnchangedReason = "already_waiting";

/** Whether the picture can be sent again. If not: it gave way to newer ones, or a restart. */
export type SentPictureState = "kept" | "no_room" | "restarted";

/** One send to a display, or several in a row that did not change it for the same reason. */
export interface LastSend {
  id: string;
  /** When it began, or the first of several. */
  at: string;
  /** When it ended, or the last of several. `null` as long as it can still change. */
  endedAt: string | null;
  /** Empty for a dashboard that was never saved, and for the card with the numbers. */
  dashboardId: string;
  /** The name as it was then. Empty for the card, and for one that was deleted meanwhile. */
  dashboardName: string;
  cause: SendCause;
  /**
   * The ID of the entity that changed, the time of a picture that was sent again, or the
   * name of a rule as it was then.
   */
  detail: string | null;
  result: SendResult;
  reason: SendFailure | DropReason | SendUnchangedReason | null;
  /** What OpenDisplay said about a failure, in its own language. */
  words: string | null;
  count: number;
  /** `null` if nothing was drawn, or not yet. */
  picture: SentPictureState | null;
}

/** A picture as the display got it, with all that is needed to send it again. */
export interface SentPicture {
  /** A `data:` address. */
  picture: string;
  /** How far the dashboard turned it clockwise. Whoever shows it turns it back. */
  rotation: number;
  /** Names it, because an entry of several failures gets the picture of the last one. */
  digest: string;
  /** When it was sent first. The entry can have begun before that. */
  at: string;
}

/** The last sends to one display, the newest first, told at first and at each change. */
export interface SendsNews {
  sends: LastSend[];
}

/** The last picture that got to a display. It may show another one since. */
export interface LastPicture {
  /** The picture itself is the answer of `sent_picture`. */
  sendId: string;
  /** When it arrived or was handed over. That can be long after it was sent. */
  at: string;
  /** Empty as in `LastSend`. The name is that of then. */
  dashboardId: string;
  dashboardName: string;
  /** `null` if Studio failed to keep it. */
  picture: SentPictureState | null;
  /** When something else than Studio sent to this display since, if that is known. */
  changedByOthersAt?: string;
}

/** The battery of a display. Low also with an unknown level, if it sleeps since. */
export interface DisplayBattery {
  /** In percent. */
  level: number | null;
  isLow: boolean;
}

/** What a display has. `null` is unknown. */
export interface DisplayCapabilities {
  width: number | null;
  height: number | null;
  colors: string[] | null;
  power: ScheduledDisplay["power"];
  buttons: number | null;
  hasTouch: boolean | null;
  hasLight: boolean | null;
  hasBuzzer: boolean | null;
  hasNfc: boolean | null;
  hasWifi: boolean | null;
  hasClimateSensor: boolean | null;
}

/** The condition of a display. `null` is unknown, or that there is none. */
export interface DisplayHealth {
  deviceId: string;
  battery: DisplayBattery | null;
  /** By Bluetooth only, like the signal in dBm and the last contact. */
  isReachable: boolean | null;
  signal: number | null;
  lastContactAt: string | null;
  firmware: string | null;
  model: string | null;
  /**
   * `null` while Home Assistant has not loaded the display. One with a damaged configuration can
   * have some, although `subscribe_displays` says that it is not loaded.
   */
  capabilities: DisplayCapabilities | null;
  /** Known to have arrived. Home Assistant's own OpenDisplay never says so of a new one. */
  lastConfirmed: LastPicture | null;
  /**
   * Handed over since, without a word about its arrival. Never call it confirmed. `null` after a
   * restart, until the next send.
   */
  lastHandedOver: LastPicture | null;
  /** The last send that failed or was dropped, unless the display got a picture since. */
  lastProblem: LastSend | null;
  /** What OpenDisplay keeps until the display wakes up. */
  waiting: LastSend | null;
}

/** The answers of `subscribe_display_health`, at first and at each change. */
export interface DisplayHealthNews {
  displays: DisplayHealth[];
  /** The names of displays that are set up, but that Home Assistant never reached. */
  neverReached: string[];
}

export interface HomeAssistant {
  callWS<T>(message: Record<string, unknown>): Promise<T>;
  connection: {
    /** With `resubscribe` Home Assistant renews it after the connection was lost. */
    subscribeMessage<T>(
      callback: (message: T) => void,
      message: Record<string, unknown>,
      options?: { resubscribe: boolean }
    ): Promise<() => Promise<void>>;
    addEventListener(
      event: "ready" | "disconnected",
      listener: () => void
    ): void;
    removeEventListener(
      event: "ready" | "disconnected",
      listener: () => void
    ): void;
  };
  /** Fetches an address of Home Assistant as the logged-in user. */
  fetchWithAuth?(path: string, init?: RequestInit): Promise<Response>;
  language: string;
  locale?: {
    language: string;
    time_format: "12" | "24" | "system" | "language";
    /** Whether times are those of the browser or of the server. */
    time_zone?: "local" | "server";
  };
  config?: { time_zone: string };
  states?: Record<
    string,
    { state: string; attributes?: Record<string, unknown> }
  >;
}
export interface HaFormSchema {
  name: string;
  label: string;
  required?: boolean;
  selector: Record<string, unknown>;
  /** What the selector is told about: its own name for it, and the key in the data. */
  context?: Record<string, string>;
}
export interface FormSectionSchema {
  name: string;
  type: "grid" | "expandable";
  flatten: true;
  title?: string;
  expanded?: boolean;
  schema: StudioFormSchema[];
}
export type StudioFormSchema = HaFormSchema | FormSectionSchema;
