import {
  designPolicy,
  fieldEdit,
  ruleEdit,
  type DesignPolicy,
} from "./design-policy";
import {
  askForPlaces,
  insertAt,
  groupRefusal,
  ungroupRefusal,
  insertionRefusal,
  isInLayout,
  moveInTree,
  moveNeedsPlaces,
  moveRefusal,
  needPlaces,
  newArrival,
  refusalText,
  rulesLostBy,
  rulesLostIn,
  settleDrop,
  type Places,
  type Refusal,
  type TreeMove,
} from "./automatic-children";
import { primitiveFields } from "./item-fields";
import { VISIBLE_KEY } from "./expressions";
import { loadHomeAssistantElements } from "./home-assistant-elements";
import { applyLanguage } from "./i18n";
import { backgroundFromForm } from "./container-fields";
import {
  besideOthers,
  copyItems,
  duplicateItems,
  pasteIntoLayout,
  pasteItems,
  pasteNeedsPlaces,
  pasteTarget,
  withPlaces,
  COPY_OFFSET,
  type ClipboardData,
  type PastePlacement,
  type PasteTarget,
} from "./clipboard";
import { columnLines } from "./column-grid";
import { nudgeItems, snappedStep } from "./nudge";
import { pullToColumns, selectableIds } from "./selection-gesture";
import { itemLocks } from "./locks";
import { bringToFront, sendToBack, stepItems } from "./tree";
import { zoomStep } from "./viewport";
import {
  canGroup,
  canUngroup,
  createContainerItem,
  groupItems,
  insertOnDisplay,
  setContainerBackground,
  ungroupItem,
} from "./container-ops";
import {
  allItems,
  ancestors,
  replaceItem,
  containerAt,
  findItem,
  isAutomatic,
  isContainer,
  isDebugGrid,
  isGroup,
  listPosition,
  locate,
  slotBeside,
  type Offset,
  withOffsets,
} from "./tree";
import {
  conversionFailure,
  conversionQuestion,
  replaceWithGroup,
} from "./widget-conversion";
import { isAwaitingSource, optionsFromForm } from "./widget-fields";
import {
  CLOCK_REFRESH_MS,
  PREVIEW_DELAY_MS,
  STATE_REFRESH_DELAY_MS,
  dependenciesChanged,
} from "./preview-refresh";
import {
  css,
  html,
  LitElement,
  nothing,
  type PropertyValues,
  type TemplateResult,
} from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styleMap } from "lit/directives/style-map.js";
import {
  catalogCascadePosition,
  changeLayout,
  changeLayoutRule,
  makeAbsolute,
  createPrimitiveItem,
  renameItem,
  createWidgetItem,
  removeItem,
  setDisplayBackground,
  setColumnGrid,
  setDisplayNumber,
  setFullSide,
  setItemExpression,
  setItemNumber,
  setWidgetOptions,
  setWidgetPicks,
  toggleItemState,
  resetPrimitiveFields,
  setPrimitiveField,
  updatePrimitiveFields,
} from "./dashboard-ops";
import {
  commandById,
  CANVAS_MENU,
  EMPTY_CANVAS_MENU,
  TREE_MENU,
  commandForKey,
  isCommandId,
  menuEntries,
  type CommandActions,
  type CommandContext,
  type CommandId,
  type MenuEntry,
  type MenuLayout,
  TEMPLATE_MENU,
} from "./commands";
import {
  copyName,
  draftCopy,
  freeName,
  dashboardFromFile,
  dashboardFromForm,
  freshDashboard,
  profileTimeFormat,
  hasSameCanvas,
  hasSameContent,
  isPictureOf,
  versionTime,
  takesSameElements,
} from "./dashboards";
import { firstDisplay, misfitDevice } from "./display-choice";
import {
  chooseFile,
  downloadFile,
  fieldInUse,
  focusedElement,
  focusPanelOf,
  focusOnce,
  hasTypedSince,
  isFilledSearch,
  isInPopup,
  isInside,
  isMacPlatform,
  isTypingTarget,
  usesEnter,
} from "./dom";
import {
  DASHBOARD_FILE_ACCEPT,
  dashboardFile,
  exportFileName,
  importFailure,
  readDashboardFile,
  type DashboardFileFormat,
} from "./dashboard-file";
import {
  codeFrom,
  isSaveUnconfirmed,
  isUnanswered,
  MaybeStoredError,
  messageFrom,
} from "./error-message";
import { isPartOpen } from "./floating-part";
import { rememberFonts } from "./font-catalog";
import {
  type BasicStep,
  type DashboardDialog,
  type DashboardReference,
  type EditorTab,
  type EditorView,
  type GalleryFailure,
  type OdsEvent,
  type PanelTabId,
} from "./events";
import {
  applyReadyMade,
  breakUpRegionIn,
  mergeRegionsIn,
  splitRegionIn,
  moveWidget,
  placeWidget,
  regionForNewWidget,
  resizeGridIn,
  setGapIn,
  widgetInRegion,
  widgetsOf,
  withMode,
} from "./basic-ops";
import { regionAt, regionIdAtPoint, letterOfRegion } from "./grid-layout";
import {
  neighbourOf,
  regionIdsOf,
  regionInPlaceOf,
  type Direction,
} from "./region-splits";
import { matchingLayout, withFittingLayout } from "./ready-made-layouts";
import { keepInReach, snapToGrid, workingArea } from "./geometry";
import { canvasFrames } from "./canvas-frames";
import { CatalogWatch } from "./catalog-watch";
import {
  movedBy,
  moveOutOfLayout,
  moveToSlot,
  type DropPlace,
} from "./drop-place";
import type { InsertionSlot } from "./insertion-slot";
import { dashboardFromStarter, isMadeFor, starterFailure } from "./starters";
import { DashboardPictures } from "./dashboard-pictures";
import { NOTICE_MS } from "./delivery-watch";
import { isDialogOpen } from "./modal-dialog";
import { gesturesEnded } from "./pointer-gesture";
import { DisplayDeliveries, type DeliveryLine } from "./display-deliveries";
import {
  planLayoutChange,
  type ContainerLayout,
  type LayoutChoice,
  type LayoutPlan,
} from "./layout-controls";
import { FocusSource } from "./focus-source";
import { GuideSession, wasGuideClosed, type GuideNews } from "./guide-session";
import { History } from "./history";
import { removeMisplacedRules } from "./misplaced-rules";
import { fillDisplay } from "./display-fill";
import {
  splitRefusal,
  type SplitChoice,
  type SplitRefusal,
} from "./split-room";
import {
  templateFailure,
  templateIdOf,
  templateName,
  templateReview,
  templateStandIn,
} from "./group-templates";
import { TemplateLibrary, type TemplateQuestion } from "./template-library";
import "./ods-template-dialog";
import { strings } from "./strings";
import { warningKey, warningText } from "./warning-text";
import { alignInParent } from "./align";
import {
  applyMoves,
  planAlign,
  planDistribute,
  type AlignEdge,
  type AlignTarget,
  type ArrangeOptions,
  type DistributeAxis,
  type Move,
} from "./align-selection";
import { hasEntityQuestions } from "./entity-questions";
import { settledChange, type DisplayReview } from "./display-review";
import { hasGroupReport, hasSomethingToTell } from "./import-notes";
import { MAX_ITEMS } from "./stored-limits";
import {
  afterConflict,
  asVersion,
  conflictFrom,
  renewedDraft,
  saveFailure,
  withNameSaved,
  withStored,
  type DashboardLists,
  type SaveConflict,
} from "./save-conflict";
import * as api from "./studio-api";
import { clamp } from "./math";
import {
  sizeMatching,
  type MatchedSide,
  type SizeMatching,
} from "./match-size";
import { baseStyles, chromeStyles, hintStyles } from "./studio-styles";
import { DEFAULT_VIEWPORT, type Viewport } from "./viewport";
import type {
  PreviewState,
  BrokenDashboard,
  DashboardVersion,
  ComposePreviewResponse,
  ContainerItem,
  CutDirection,
  Dashboard,
  DashboardDesign,
  DashboardPicture,
  Display,
  DisplayDevice,
  DisplayList,
  OfferedSettings,
  HomeAssistant,
  ImportChoices,
  EntityQuestions,
  GroupPlan,
  GroupTemplate,
  ImportPlan,
  ImportReport,
  WebAddress,
  GridLayout,
  ItemBounds,
  LayoutLimits,
  PlacedLayout,
  PrimitiveDefinition,
  RenderWarning,
  Starter,
  StudioItem,
  WidgetLoadError,
  WidgetCatalog,
  WidgetConfig,
  WidgetDefinition,
  WidgetItem,
} from "./types";
import {
  applyDesign,
  changesNothing,
  dashboardContent,
  dashboardYaml,
  onlyAddresses,
  unknownAddresses,
  yamlFile,
  yamlProblem,
  type YamlDraft,
  type YamlProblem,
} from "./yaml-draft";
import { sortedJson } from "./sorted-json";
import { UserActivity } from "./user-activity";
import { WidgetVersions } from "./widget-versions";
import type { OdsCanvas } from "./ods-canvas";
import type { OdsGallery } from "./ods-gallery";
import type { OdsHeader } from "./ods-header";
import { PackageWork } from "./package-work";
import { basicStepOf, panelTabs, type PanelTab } from "./panel-tabs";
import { StudioWidth } from "./studio-width";
import "./ods-canvas";
import "./ods-display-trial";
import "./ods-code-view";
import "./ods-yaml-view";
import "./ods-confirm-dialog";
import "./ods-dashboard-settings";
import "./ods-delivery-lines";
import "./ods-delivery-status";
import "./ods-conflict-dialog";
import "./ods-versions-dialog";
import "./ods-import-dialog";
import "./ods-context-menu";
import "./ods-shortcuts-dialog";
import "./ods-basic-steps";
import "./ods-gallery";
import "./ods-guide-dialog";
import "./ods-update-offer";
import "./ods-layout-panel";
import type { OdsSettings } from "./ods-settings";
import "./ods-settings";
import "./ods-header";
import type { InspectorPart, OdsInspector } from "./ods-inspector";
import "./ods-inspector";
import type { OdsLibrary } from "./ods-library";
import "./ods-library";
import type { OdsPanelSheet } from "./ods-panel-sheet";
import "./ods-panel-sheet";
import type { OdsSelectionBar } from "./ods-selection-bar";
import "./ods-selection-bar";
import type { SheetHeight } from "./sheet-heights";
import {
  BAR_GAP,
  selectionBarPlace,
  type SelectionBarPlace,
} from "./canvas-bars";
import { shownArea } from "./framed-picture";
import { hintPlace, type CanvasRoom, type HintPlace } from "./hint-place";
import "./ods-new-dashboard-dialog";

const ancestorIds = (dashboard: Dashboard, id: string): string[] =>
  ancestors(dashboard.items, id).map((container) => container.id);

const CLIPBOARD_KEY = "opendisplay_studio.clipboard";
const MENU_WIDTH = 228;
const MENU_ROW = 36;
const MENU_SEPARATOR = 9;
const MENU_MARGIN = 8;

/** A menu opened by a right click, where it is on the panel and what it offers. */
interface OpenMenu {
  x: number;
  y: number;
  label: string;
  entries: MenuEntry[];
  /** The element the menu is about, if it was opened on one. */
  itemId?: string;
  /** The display pixel under the pointer, for Paste Here. */
  point?: { x: number; y: number };
  /** The template of the library that the menu is about. */
  template?: GroupTemplate;
}

const readClipboard = (): ClipboardData | undefined => {
  try {
    const text = window.localStorage.getItem(CLIPBOARD_KEY);
    const parsed: unknown = text ? JSON.parse(text) : undefined;
    return isClipboard(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

const isClipboard = (value: unknown): value is ClipboardData =>
  typeof value === "object" &&
  value !== null &&
  "items" in value &&
  Array.isArray(value.items);

const writeClipboard = (data: ClipboardData): void => {
  try {
    window.localStorage.setItem(CLIPBOARD_KEY, JSON.stringify(data));
  } catch {
    // The clipboard still works in memory when storage is not available.
  }
};

/** Where a group starts when its middle is at a point. */
const centredAt = (
  { x, y }: Offset,
  { width, height }: ContainerItem
): Offset => ({
  x: Math.round(x - width / 2),
  y: Math.round(y - height / 2),
});

const NUDGE_BURST_MS = 300;
/** The user is told of work that takes longer than this. */
const LONG_WORK_MS = 1000;
const DEBUG_GRID_TYPE = "debug_grid";
/** What the file of a group is called when its name has no letter for a file name. */
const GROUP_FILE_NAME = "group";

/** The move a nudge makes: `step` pixels in a direction. */
const nudgeVector = (
  direction: Direction,
  step: number
): { dx: number; dy: number } => {
  if (direction === "left") return { dx: -step, dy: 0 };
  if (direction === "right") return { dx: step, dy: 0 };
  if (direction === "up") return { dx: 0, dy: -step };
  return { dx: 0, dy: step };
};

/** After a change of these, the open dashboard can have widgets of an older version. */
const CONVERSION_TRIGGERS: PropertyKey[] = ["current", "widgets"];

/** A dashboard file for a new dashboard, whose report the user has to see first. */
interface NewImport {
  into: "new";
  file: unknown;
  report: ImportReport;
  entities: EntityQuestions;
}

/** A dashboard file that replaces the content of the open dashboard. */
interface ReplacingImport {
  into: "open";
  file: unknown;
  plan: ImportPlan;
}

/** An edited YAML with web addresses the user has to see before anything loads them. */
interface YamlReview {
  into: "yaml";
  report: ImportReport;
  /** What to do once it is applied. */
  next: () => void;
}

/** A starter whose sources are asked for, over the dialog of the new dashboard. */
interface StarterImport {
  into: "starter";
  starter: Starter;
  report: ImportReport;
  entities: EntityQuestions;
}

/** Where a template goes. Without a center it keeps the place it had on the display. */
interface TemplateSpot {
  target: PasteTarget;
  center?: Offset;
}

/** A group that comes into the open dashboard: from a file, or as a template with its spot. */
interface GroupSource {
  file: unknown;
  spot?: TemplateSpot;
}

interface GroupImport extends GroupSource {
  into: "group";
  plan: GroupPlan;
}

type PendingImport =
  StarterImport | NewImport | ReplacingImport | YamlReview | GroupImport;

/** What must not have changed while the user waits for the group of a file. */
interface GroupMoment {
  dashboard: Dashboard;
  openingRound: number;
  restoreRound: number;
  typedBefore: ReturnType<typeof fieldInUse>;
}

/** The dialog with the settings of the open dashboard; another object after every answer. */
interface SettingsDialog {
  busy: boolean;
  error: string;
  review?: DisplayReview;
}

/** A change of the layout of a basic dashboard, which returns the widgets it leaves out. */
interface LayoutChange {
  change: (dashboard: Dashboard) => WidgetItem[];
  /** The region that is selected afterwards; without it the selection stays. */
  select?: (before: GridLayout, after: GridLayout) => string | undefined;
}

/** What a dragged divider would make of the layout of a dashboard. */
interface LayoutDraft {
  layout: GridLayout;
  of: Dashboard;
  /** What was on the canvas before. */
  placed?: PlacedLayout;
}

/** Whether the dashboard still has the layout and the display that a draft began with. */
const isDraftOf = ({ of }: LayoutDraft, dashboard: Dashboard): boolean =>
  of === dashboard ||
  JSON.stringify([of.layout, of.display]) ===
    JSON.stringify([dashboard.layout, dashboard.display]);

/** The same while the user is asked about the widgets that it leaves out. */
interface PendingLayout extends LayoutChange {
  leftOut: WidgetItem[];
}

/** What elements could not keep outside of a layout. The user closes this hint. */
interface LayoutNote {
  /** The names of the elements that look different now. */
  names: string[];
  /** Whether the change that it is about is still in the dashboard. */
  isCurrent: (items: StudioItem[]) => boolean;
}

/** A move or a paste, while asked about the settings from YAML that it would drop. */
interface SettingsQuestion {
  heading: string;
  body: string;
  confirmLabel: string;
  discarded: LayoutPlan["discarded"];
  /** What the user is told when the dashboard has changed under the question. */
  failure: string;
  asked: AskedAbout;
  goOn: () => void;
}

/** The clipboard with places, for a container that does not arrange its elements. */
interface PlacedClipboard {
  data: ClipboardData;
  /** Where the layouts around that container have put things. */
  bounds?: Places["bounds"];
  /** The ids on the clipboard of elements that look different outside of their layout. */
  changed: Set<string>;
}

/** The dashboard that something was asked about, and the round of changes it was in. */
interface AskedAbout {
  dashboard: Dashboard;
  round: number;
}

/** The group that an Inklet becomes, while the user is asked about it. */
interface ConversionQuestion {
  group: ContainerItem;
  asked: AskedAbout;
}

/** The layout the user chose for a container of an advanced dashboard. */
interface LayoutQuestion {
  itemId: string;
  choice: ContainerLayout;
}

/**
 * The panel shell. It owns the dashboards, the open dashboard, the selection and the history;
 * every child element reports intent through events and this element applies it.
 */
@customElement("ods-app")
export class OdsApp extends LitElement {
  static styles = [
    baseStyles,
    chromeStyles,
    hintStyles,
    css`
      :host {
        --studio-accent: var(--primary-color, #03a9f4);
        --studio-accent-soft: color-mix(
          in srgb,
          var(--studio-accent) 14%,
          transparent
        );
        --studio-border: var(--divider-color, #d5dadd);
        --studio-surface: var(--card-background-color, #fff);
        --studio-text: var(--primary-text-color, #202124);
        --studio-muted: var(--secondary-text-color, #68727a);
        --panel-bar-height: calc(49px + var(--safe-area-inset-bottom, 0px));
        display: block;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        max-height: 100vh;
        max-height: 100dvh;
        min-height: 0;
        color: var(--studio-text);
        background: var(--primary-background-color, #f5f7f8);
        font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif);
        overflow: hidden;
        overflow-anchor: none;
        contain: size layout paint;
      }
      .menu-scrim {
        position: absolute;
        inset: 0;
        z-index: 40;
      }
      .menu-layer {
        position: absolute;
        z-index: 41;
      }
      .shell {
        height: 100%;
        max-height: 100%;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        overflow-anchor: none;
        outline-offset: -2px;
      }
      /* The toolbars of the canvas, and what a sheet leaves of a narrow canvas with them. */
      .layout {
        --toolbars: 82px;
        --least-canvas: var(--toolbars);
        /* The height a sheet opens with; ods-panel-sheet needs it in dvh. */
        --half-sheet: 40dvh;
        flex: 1;
      }
      .layout.basic {
        --toolbars: 42px;
      }
      /* A phone held sideways has room for a sheet and the first toolbar, with Undo. */
      @media (max-height: 500px) {
        .layout {
          --least-canvas: 42px;
          --half-sheet: 100dvh;
        }
      }
      .basic-left {
        min-width: 0;
        min-height: 0;
        display: grid;
        grid-template-rows: auto minmax(0, 1fr);
      }
      /* The bar has the steps, so only the tools of one are left. */
      .basic-left.in-sheet {
        grid-template-rows: minmax(0, 1fr);
      }
      .dashboard-empty {
        position: relative;
        height: 100%;
        display: grid;
        place-items: center;
        padding: 24px;
        background:
          radial-gradient(
            circle at 50% 30%,
            color-mix(in srgb, var(--studio-accent) 12%, transparent),
            transparent 42%
          ),
          var(--primary-background-color, #f5f7f8);
      }
      /* Over the canvas, so that a hint that comes or goes does not move it. */
      .hints {
        position: absolute;
        z-index: 30;
        inset-inline: calc(var(--toolbox-width) + 8px)
          calc(var(--inspector-width) + 8px);
        bottom: 56px;
        display: grid;
        gap: 8px;
        pointer-events: none;
      }
      .hints > ha-alert {
        justify-self: center;
      }
      .hints.narrow {
        inset-inline: 8px;
        overflow-y: auto;
      }
      .hints.over-bar {
        bottom: calc(56px + var(--panel-bar-height));
      }
    `,
  ];

  @property({ attribute: false }) public hass?: HomeAssistant;

  @state() private dashboards: Dashboard[] = [];
  /** Stored dashboards that no longer validate; they can only be exported or deleted. */
  @state() private brokenDashboards: BrokenDashboard[] = [];
  @state() private view: EditorView = "dashboards";
  /** The hints over the canvas that the user closed, until they go away. */
  @state() private closedWarnings: string[] = [];
  /** Until the next preview: its hints are about other items, so none of them is closed. */
  private itemsReplaced = false;
  @state() private widgets: WidgetDefinition[] = [];
  @state() private widgetErrors: WidgetLoadError[] = [];
  @state() private notice = "";
  @state() private sending = false;
  /** What was sent last from the editor, where to, and whether it was saved and Ready. */
  @state() private sent?: {
    dashboard: Dashboard;
    deviceIds: string[];
    isSavedReady: boolean;
  };
  /** The dashboard that several displays got last. It outlives the offer about them. */
  @state() private severalGotId = "";
  /** The displays the user ticked to send to, for the open dashboard with that display. */
  @state() private sendChoice?: {
    ownId: string | null;
    deviceIds: string[];
  };
  /** A dashboard file waiting for the user to confirm its import. */
  @state() private importing?: PendingImport;
  /** The edited YAML of the open dashboard, until it is applied or discarded. */
  @state() private yamlDraft?: YamlDraft;
  @state() private yamlProblem?: YamlProblem;
  @state() private applyingYaml = false;
  /** Where the user wants to go, while asked what to do with the edited YAML. */
  @state() private leavingYaml?: () => void;
  /** Counts the attempts to apply; the answer to one that was given up is void. */
  private yamlRound = 0;
  private yamlCache?: { dashboard: Dashboard; text: string };
  /** Counts the files chosen in the gallery and the views; an import from before is void. */
  private importRound = 0;
  /** Which file of a group is waited for; an import into the dashboard goes on beside it. */
  private groupRound = 0;
  private noticeTimer?: number;
  @state() private primitives: PrimitiveDefinition[] = [];
  @state() private current?: Dashboard;
  /** The selected items, in the order they were selected; the last one is the main one. */
  @state() private selection: string[] = [];
  /** The group whose children can be selected one by one, if one was entered. */
  @state() private enteredGroupId = "";
  @state() private menu?: OpenMenu;
  @state() private shortcutsOpen = false;
  /** The element whose name the tree should start editing. */
  @state() private renameRequestId = "";
  /** What Copy and Cut took; it also survives in local storage for other dashboards. */
  private clipboard = readClipboard();
  @state() private preview?: PreviewState;
  @state() private loading = true;
  @state() private saving = false;
  /** Save was asked for while a save was on its way. */
  private saveAgain = false;
  @state() private dirty = false;
  /** Why the open dashboard could not be saved, until the user chose what to do. */
  @state() private conflict?: SaveConflict;
  @state() private conflictError = "";
  @state() private error = "";
  /** Kept apart from `error`, which composing the preview sets and clears by itself. */
  @state() private galleryFailure?: GalleryFailure;
  @state() private draggingCatalog = false;
  @state() private undoCount = 0;
  @state() private redoCount = 0;
  @state() private pendingDeleteIds: string[] = [];
  /** A change of the layout that waits, because it has no region for some widgets. */
  @state() private pendingLayout?: PendingLayout;
  /** Another layout for a container, while asked about the settings it would drop. */
  @state() private pendingLayoutChoice?: LayoutQuestion;
  /** Elements on their way to another container, while asked the same about their settings. */
  @state() private pendingSettings?: SettingsQuestion;
  /** An Inklet that can become elements, while asked whether it may. */
  @state() private pendingConversion?: ConversionQuestion;
  /** The Inklet whose elements the backend looks up, before there is a question. */
  private conversion?: { name: string };
  private conversionTimer?: number;
  @state() private isConversionSlow = false;
  /** Why elements did not get where the user wanted them, until the user does something else. */
  @state() private refusal = "";
  /** Counts what ends a layout change that still waits for its answer. */
  private layoutRound = 0;
  /** Counts undo and redo, which end a paste that still waits. */
  private restoreRound = 0;
  /** What pastes that wait or ask are about. One that lands does not end the others. */
  private pasteAsked?: AskedAbout;
  /** The picture that was shown when the widgets were loaded again, drawn by the old ones. */
  private previewBeforeReload?: ComposePreviewResponse;
  @state() private layoutNote?: LayoutNote;
  @state() private leftCollapsed = false;
  @state() private rightCollapsed = false;
  @state() private inspectorWidth = 350;
  @state() private snapEnabled = true;
  @state() private alignTo: AlignTarget = "selection";
  @state() private viewport: Viewport = DEFAULT_VIEWPORT;
  private readonly focusSource = new FocusSource(this);
  private readonly templates = new TemplateLibrary(this);
  private readonly activity = new UserActivity(this);
  /** Reloads that this panel asked for and that are not answered yet, also by a package. */
  private reloadsAsked = 0;
  private readonly packages = new PackageWork({
    hass: () => this.hass,
    load: (ask) => this.loadPackages(ask),
    lists: () => {
      const { brokenDashboards, widgetErrors } = this;
      return { brokenDashboards, widgetErrors };
    },
    isLooking: () => this.isAtPackages,
    tell: (news) => this.tellNews(news),
    withdraw: (news) => this.withdrawNews(news),
    changed: () => this.requestUpdate(),
  });
  /** How the last reload failed, if that was told in the settings. */
  private reloadNews?: GuideNews;
  private readonly catalog = new CatalogWatch(this, {
    isBusy: () =>
      this.reloadsAsked > 0 || this.hasDialog || this.activity.isUnderWay,
    take: (catalog) => this.takeCatalog(catalog),
  });
  private readonly studioWidth = new StudioWidth(this, (isNarrow) =>
    this.onNarrowChange(isNarrow)
  );
  /** The panel that a narrow Studio shows in the sheet. The wide editor has all of them. */
  @state() private openPanel?: PanelTabId;
  /** How high the sheet is, for all panels until Studio is closed. */
  @state() private sheetHeight: SheetHeight = "half";
  /** What the sheet leaves of a narrow canvas, as soon as it is measured. */
  @state() private canvasRoom?: CanvasRoom;
  private hadSelectionBar = false;
  @state() private newDashboardOpen = false;
  @state() private newDashboard = freshDashboard("en");
  /** What the new dashboard begins with; without one it is empty. */
  @state() private newStarter?: Starter;
  /** The last request for the sources of a starter, until its answer is there. */
  private sourcesAsked?: { starter: Starter };
  /** The layout of the new dashboard, kept while the user looks at the advanced editor. */
  private newDashboardLayout?: GridLayout;
  @state() private settingsDialog?: SettingsDialog;
  /** The dashboard as it was when the user asked to try it on another display. */
  @state() private triedDashboard?: Dashboard;
  /**
   * Counts the times a dialog with the devices was asked for, or the settings were closed.
   * An opening from before that is void. The view and the elements cannot be replaced
   * without closing them, so a paste that waits is void too.
   */
  private openingRound = 0;
  @state() private displayDevices: DisplayDevice[] = [];
  /** The names of the displays that are set up and cannot be reached. */
  @state() private unavailableDisplays: string[] = [];
  /** What the installed OpenDisplay offers for sending; `undefined` if it is not known. */
  @state() private uploadSettings?: OfferedSettings;
  /** The last list that was read, to send to. One that cannot be read does not empty it. */
  @state() private knownDisplays: Omit<DisplayList, "uploadSettings"> = {
    devices: [],
    unavailable: [],
  };
  /** What became of dashboards whose guide is closed. It stays until the user has read it. */
  @state() private guideNews: GuideNews[] = [];
  /** How often the devices were asked for, and which of the answers is shown. */
  private devicesAsked = 0;
  private devicesShown = 0;
  @state() private dashboardDialog?: DashboardDialog;
  @state() private dashboardDraft?: Dashboard;
  @state() private deleting?: DashboardReference;
  /** The dashboard whose earlier versions are shown, and how the last choice went. */
  @state() private versionsOf = "";
  @state() private versionsNotice = "";
  /** The names, by id, of the dashboards that lost a version, until the user closes the hint. */
  @state() private versionsLostOf: ReadonlyMap<string, string> = new Map();
  @state() private versionsError = "";
  @state() private dashboardLanguages: string[] = [];
  @state() private layoutLimits?: LayoutLimits;
  /** Where the cells and regions of the open basic dashboard are on its display. */
  @state() private layoutFrames?: PlacedLayout;
  /** A layout to look at while a divider is dragged; the dashboard has its own until then. */
  @state() private layoutDraft?: LayoutDraft;
  /** While a draft is with the backend the next one waits, and only the latest is asked. */
  private asksForDraft = false;
  @state() private basicStep: BasicStep = "layout";
  @state() private selectedRegionId = "";
  /** Where the widget moved last went, for a screen reader. */
  @state() private moveMessage = "";

  @query("ods-canvas") private canvas?: OdsCanvas;
  @query("ods-gallery") private gallery?: OdsGallery;
  @query("ods-header") private header?: OdsHeader;
  @query(".shell") private editor?: HTMLElement;
  @query("ods-inspector") private inspector?: OdsInspector;
  @query("ods-library") private library?: OdsLibrary;
  @query("ods-panel-sheet") private panelSheet?: OdsPanelSheet;
  @query("ods-settings") private settings?: OdsSettings;
  @query("ods-selection-bar") private selectionBar?: OdsSelectionBar;
  @query("[slot=start]") private startPanel?: HTMLElement;

  private previewTimer?: number;
  private stateTimer?: number;
  private clockTimer?: number;
  private previewRequest = 0;
  /** Whether the last picture could not be drawn, so that waiting for it does not help. */
  private hasPreviewFailed = false;
  /** The display that the view of the canvas was made for, by its size. */
  private viewedDisplay?: Dashboard["display"];
  private layoutRequest = 0;
  private layoutArea = "";
  private layoutKey = "";
  /** The dashboard whose layout got no answer; only a change of it asks again. */
  private layoutFailedFor?: Dashboard;
  private bootstrapStarted = false;
  private readonly history = new History<Dashboard>();
  private readonly widgetVersions = new WidgetVersions();
  /** The open dashboard as it was sent to be saved, while the save is on its way. */
  private beingSaved?: Dashboard;
  private readonly pictures = new DashboardPictures(
    (dashboardId, draw) => this.askForPicture(dashboardId, draw),
    () => this.requestUpdate()
  );
  private readonly deliveries = new DisplayDeliveries(() =>
    this.requestUpdate()
  );
  private readonly guide = new GuideSession({
    hass: () => this.hass,
    dashboards: () => this.dashboards,
    devices: () => this.displayDevices,
    loadDevices: () => this.loadDisplayDevices(),
    freshDashboard: () => this.dashboardFromProfileSettings(),
    store: (dashboard) => this.addNew(dashboard),
    edit: (dashboard) => this.openDashboard(dashboard),
    startEmpty: (display) => void this.openNewDashboard(display),
    tell: (news) => this.tellNews(news),
    closed: () => void this.keepFocus(),
    changed: () => this.requestUpdate(),
  });

  /** Says in the page what became of something once its own place is gone. */
  private readonly tellNews = (news: GuideNews): void => {
    this.guideNews = [...this.guideNews, news];
  };

  private withdrawNews(old: GuideNews): void {
    this.guideNews = this.guideNews.filter((news) => news !== old);
  }

  private get selectedItemId(): string {
    return this.selection.at(-1) ?? "";
  }

  private get language(): string {
    return this.hass?.language || "en";
  }

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("keydown", this.onKeyDown);
    this.guardYamlDraft();
    // Home Assistant puts the same panel back after a while; it then listens again.
    this.requestUpdate();
  }
  protected firstUpdated(): void {
    this.ensureBootstrap();
    void loadHomeAssistantElements(customElements, (name) =>
      document.createElement(name)
    );
  }
  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has("hass") && this.hass) applyLanguage(this.hass.language);
    if ([...changed.keys()].some((key) => CONVERSION_TRIGGERS.includes(key))) {
      void this.convertWidgets();
    }
    this.pictures.update(this.dashboards);
    this.followDeliveries();
    this.hadSelectionBar =
      Boolean(this.selectionBar) && focusedElement() !== document.body;
  }
  /** Nobody sees the news in the list of dashboards or in the settings. */
  private followDeliveries(): void {
    const isEditor = this.view !== "dashboards" && this.view !== "settings";
    if (this.isConnected && isEditor) {
      this.deliveries.follow(this.hass, this.current);
    } else {
      this.deliveries.pause();
    }
  }
  protected updated(changed: PropertyValues<this>): void {
    if (changed.has("hass")) {
      this.ensureBootstrap();
      this.refreshOnStateChange(changed.get("hass"));
    }
    this.guardYamlDraft();
    this.fitNewCanvas();
    void this.refreshLayoutFrames();
    if (this.hadSelectionBar && !this.selectionBar) {
      void this.keepFocusOfSelectionBar();
    }
  }
  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.previewTimer) window.clearTimeout(this.previewTimer);
    if (this.stateTimer) window.clearTimeout(this.stateTimer);
    if (this.clockTimer) window.clearTimeout(this.clockTimer);
    if (this.noticeTimer) window.clearTimeout(this.noticeTimer);
    this.endConversion();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("beforeunload", this.onBeforeUnload);
    this.pictures.leave();
    this.deliveries.pause();
  }

  // --- loading -------------------------------------------------------------------------------

  private ensureBootstrap(): void {
    if (!this.hass || this.bootstrapStarted) return;
    this.bootstrapStarted = true;
    void this.bootstrap();
  }
  private async bootstrap(): Promise<void> {
    const hass = this.hass;
    if (!hass) return;
    this.loading = true;
    this.error = "";
    try {
      const data = await api.bootstrap(hass);
      this.useCatalog(data);
      this.primitives = data.primitives;
      rememberFonts(data.fonts);
      this.layoutLimits = data.layoutLimits;
      this.dashboardLanguages = data.dashboardLanguages;
      this.current = undefined;
      this.preview = undefined;
      this.show("dashboards");
      this.clearHistory();
      this.newDashboard = this.dashboardFromProfileSettings();
      this.offerGuide();
    } catch (error) {
      this.error = messageFrom(error, strings.app.loadFailed);
    } finally {
      this.loading = false;
    }
  }

  private async askForPicture(
    dashboardId: string,
    draw: boolean
  ): Promise<DashboardPicture> {
    if (!this.hass) {
      return { picture: null, display: null, isCurrent: false };
    }
    return api.dashboardPicture(this.hass, dashboardId, draw);
  }

  // --- dashboards (gallery) --------------------------------------------------------------------

  private dashboardFromProfileSettings(): Dashboard {
    return freshDashboard(
      this.language,
      "custom",
      profileTimeFormat(this.hass?.locale)
    );
  }

  /** The devices come first, so the dialog opens with a display that fits what there is. */
  private async openNewDashboard(chosen?: Display): Promise<void> {
    if (!(await this.readyToOpen())) return;
    this.newDashboard = this.dashboardFromProfileSettings();
    this.newDashboardLayout = undefined;
    this.newStarter = undefined;
    this.clearErrors();
    this.newDashboardOpen = true;
    const { display } = this.newDashboard;
    this.newDashboard.display =
      chosen ?? firstDisplay(display, this.displayDevices);
  }

  // --- narrow Studio ---------------------------------------------------------------------------

  /**
   * A drag ends as with Escape, because what it is about moves away from the pointer. A panel
   * in which the user is typing or choosing something stays in view.
   */
  private onNarrowChange(isNarrow: boolean): void {
    this.canvas?.cancelDrag();
    this.inspector?.cancelDrag();
    this.library?.cancelDrag();
    const focused = focusedElement();
    const panel = focused && this.panelOf(focused);
    if (isNarrow) {
      const isInUse =
        focused?.matches("input, textarea, select") || isPartOpen();
      this.showPanelAgain(isInUse ? panel : undefined);
    }
    if (focused && panel) void this.keepPanelFocus(focused, panel);
  }

  /** Opens the panel in use, or the one from before, in the step that Basic is in now. */
  private showPanelAgain(inUse: PanelTabId | undefined): void {
    if (inUse) {
      this.showPanel(inUse);
    } else if (this.openPanel && this.isBasic) {
      const isInStep = basicStepOf(this.openPanel) === this.basicStep;
      this.openPanel = isInStep ? this.openPanel : this.basicStep;
    }
  }

  /** The panel that an element is in, or the one of its tab. */
  private panelOf(element: Element): PanelTabId | undefined {
    const { inspector, startPanel } = this;
    if (startPanel && isInside(startPanel, element)) {
      return this.isBasic ? this.basicStep : "add";
    }
    if (inspector && isInside(inspector, element)) {
      return inspector.isInTree(element) ? "elements" : "properties";
    }
    return this.panelSheet?.panelOf(element);
  }

  /** What had the focus may be hidden or gone. The focus then goes to its panel or its tab. */
  private async keepPanelFocus(
    focused: HTMLElement,
    panel: PanelTabId
  ): Promise<void> {
    await this.updateComplete;
    await this.panelSheet?.updateComplete;
    const isShown = focused.isConnected && focused.getClientRects().length > 0;
    if (isShown) return;
    if (this.studioWidth.isNarrow) this.panelSheet?.focusPanel(panel);
    else this.focusWidePanel(panel);
  }

  private focusWidePanel(panel: PanelTabId): void {
    if (panel === "elements" || panel === "properties") {
      this.inspector?.focusPart(panel);
    } else if (this.startPanel) {
      focusPanelOf(this.startPanel);
    }
  }

  private get panelTabs(): PanelTab[] {
    const count = this.preview?.warnings.length ?? 0;
    const hint = count > 0 ? strings.warnings.count(count) : undefined;
    return panelTabs(this.isBasic ? "basic" : "advanced").map((tab) => ({
      ...tab,
      isStep: this.isBasic && tab.id === this.basicStep,
      hint: tab.id === "properties" ? hint : undefined,
    }));
  }

  private onPanelOpen(event: OdsEvent<"panel-open">): void {
    this.showPanel(event.detail.panel);
  }

  private showPanel(panel: PanelTabId | undefined): void {
    this.openPanel = panel;
    if (panel && this.isBasic) this.basicStep = basicStepOf(panel);
  }

  private onPanelHeightChange(event: OdsEvent<"panel-height-change">): void {
    this.sheetHeight = event.detail.height;
  }

  private onCanvasRoomChange(event: OdsEvent<"canvas-room-change">): void {
    this.canvasRoom = event.detail;
  }

  /** A narrow canvas has a bar for what is selected, as long as no panel is open. */
  private get canHaveSelectionBar(): boolean {
    if (!this.studioWidth.isNarrow || this.openPanel) return false;
    // In Layout the regions themselves are changed, with the tools of its panel.
    return !this.isBasic || this.basicStep === "widgets";
  }

  private get hasSelectionBar(): boolean {
    if (!this.canHaveSelectionBar || this.view !== "design") return false;
    return this.isBasic
      ? this.selectedRegionId !== ""
      : this.selection.length > 0;
  }

  /** What was pressed in the bar, or asked for there, is gone together with the bar. */
  private async keepFocusOfSelectionBar(): Promise<void> {
    const panel = this.openPanel;
    await this.panelSheet?.updateComplete;
    if (focusedElement() !== document.body) return;
    if (panel) this.panelSheet?.focusPanel(panel);
    else if (this.editor) focusOnce(this.editor);
  }

  /** Escape closes the sheet first, and only the next one is about the selection. */
  private closesSheet(event: KeyboardEvent): boolean {
    return (
      event.key === "Escape" &&
      this.studioWidth.isNarrow &&
      this.view === "design" &&
      this.openPanel !== undefined &&
      !this.settingsDialog &&
      !isInPopup(event) &&
      !isFilledSearch(event)
    );
  }

  /** Somebody who has no dashboard yet is guided to the first one, but only once. */
  private offerGuide(): void {
    const isEmpty = this.dashboards.length + this.brokenDashboards.length === 0;
    if (isEmpty && !wasGuideClosed()) void this.openGuide();
  }

  private async openGuide(chosen?: Display): Promise<void> {
    if (!(await this.readyToOpen())) return;
    this.closeNewDashboard();
    this.clearErrors();
    this.guideNews = this.guideNews.filter((news) => !news.isUntilGuideOpens);
    this.guide.open(chosen);
  }

  private closeGuide(): void {
    this.guide.close();
  }

  /** The focus goes back to where it was before the guide, or to the list if that is gone. */
  private async keepFocus(): Promise<void> {
    await this.updateComplete;
    if (focusedElement() === document.body) this.gallery?.focus();
  }

  /** Reads the devices for a dialog. Says whether it is still the one to open after that. */
  private async readyToOpen(): Promise<boolean> {
    this.openingRound += 1;
    const round = this.openingRound;
    await this.loadDisplayDevices();
    // A question that has opened meanwhile stays the only one.
    return round === this.openingRound && !this.pendingConversion;
  }

  /** Only an answer that is newer than the one shown counts; they can arrive in any order. */
  private async loadDisplayDevices(): Promise<void> {
    if (!this.hass) return;
    this.devicesAsked += 1;
    const round = this.devicesAsked;
    let list: DisplayList | undefined;
    try {
      list = await api.listDevices(this.hass);
    } catch {
      // Without the OpenDisplay integration there are the other ways to choose a display.
    }
    if (round < this.devicesShown) return;
    this.devicesShown = round;
    this.displayDevices = list?.devices ?? [];
    this.unavailableDisplays = list?.unavailable ?? [];
    this.uploadSettings = list?.uploadSettings;
    if (list) this.knownDisplays = list;
  }

  private onDashboardCreate(): void {
    if (this.newStarter) void this.askForSources(this.newStarter);
    else void this.createDashboard();
  }

  /**
   * Asks which entities a starter shows; its file has none of its own. The button stays as it
   * is until the answer, so that it gets the focus back when the user returns to it.
   */
  private async askForSources(starter: Starter): Promise<void> {
    // A second press asks nothing again.
    if (this.sourcesAsked?.starter === starter) return;
    if (!this.hass || this.saving) return;
    const request = { starter };
    const isWanted = (): boolean =>
      this.sourcesAsked === request && this.beginsWith(starter);
    this.sourcesAsked = request;
    this.error = "";
    try {
      const { report, entities } = await api.readDashboardFile(
        this.hass,
        starter.file
      );
      if (!isWanted()) return;
      this.importing = { into: "starter", starter, report, entities };
    } catch (error) {
      if (isWanted()) this.error = starterFailure(error);
    } finally {
      if (this.sourcesAsked === request) this.sourcesAsked = undefined;
    }
  }

  /** Whether the new dashboard still begins with a starter, whose file is for its display. */
  private beginsWith(starter: Starter): boolean {
    return (
      this.newDashboardOpen &&
      this.newStarter?.id === starter.id &&
      isMadeFor(starter, this.newDashboard)
    );
  }

  /**
   * Stores a starter with its sources as a draft; a failure keeps the dialog as it is. When
   * the starter does not fit any more, the user goes back to the dialog that says so.
   */
  private async createFromStarter(
    starter: Starter,
    choices: ImportChoices
  ): Promise<void> {
    if (!this.hass || this.saving) return;
    this.saving = true;
    this.error = "";
    try {
      const dashboard = await dashboardFromStarter(
        this.hass,
        starter,
        choices,
        this.newDashboard,
        this.dashboards
      );
      if (!this.beginsWith(starter)) {
        this.importing = undefined;
        return;
      }
      await this.createAndEdit(dashboard);
    } catch (error) {
      this.error = starterFailure(error);
      return;
    } finally {
      this.saving = false;
    }
    this.importing = undefined;
    this.closeNewDashboard();
  }

  private async createDashboard(): Promise<void> {
    if (!this.hass || this.saving) return;
    this.saving = true;
    this.error = "";
    try {
      const created = await this.addNew(withFittingLayout(this.newDashboard));
      this.current = structuredClone(created);
      this.viewedDisplay = undefined;
      this.clearSelection();
      this.dirty = false;
      this.newDashboardOpen = false;
      this.show("design");
      this.basicStep = "layout";
      this.openPanel = undefined;
      this.clearHistory();
    } catch (error) {
      this.error = messageFrom(error, strings.app.createFailed);
      return;
    } finally {
      this.saving = false;
    }
    // It can be changed and saved while its first preview is drawn.
    await this.composePreview();
  }
  private async saveDashboard(): Promise<void> {
    if (!this.current) return;
    if (this.saving) {
      this.saveAgain = true;
      return;
    }
    this.saveAgain = false;
    this.error = "";
    await this.storeChanges(this.current.updatedAt);
    // Only what was changed after the first save is left to save.
    if (this.saveAgain && this.dirty && !this.conflict) {
      await this.saveDashboard();
    }
  }

  /** Saves the open dashboard in place of the stored version the user knows about. */
  private async storeChanges(
    version: string,
    overwrite = false
  ): Promise<void> {
    const { hass, current: sent } = this;
    if (!hass || !sent) return;
    this.saving = true;
    this.beingSaved = sent;
    try {
      const { dashboard: saved, versionLost } = await api.updateDashboard(
        hass,
        { ...sent, updatedAt: version },
        overwrite
      );
      if (versionLost) this.noteLostVersion(saved);
      this.renewOpenDraft(saved);
      this.showLists(withStored(this.lists, saved));
      this.takeSaved(saved);
      this.closeConflict();
    } catch (error) {
      await this.failToStore(hass, sent.id, error);
    } finally {
      this.beingSaved = undefined;
      this.saving = false;
    }
  }

  /** A dialog over the list may have been opened while the save was on its way. */
  private renewOpenDraft(saved: Dashboard): void {
    const before = this.dashboards.find(({ id }) => id === saved.id);
    const draft = this.dashboardDraft;
    if (!before || draft?.id !== saved.id) return;
    this.dashboardDraft = renewedDraft(draft, before, saved);
  }

  /** What was changed while the save was on its way stays, as unsaved changes. */
  private takeSaved(saved: Dashboard): void {
    const { current } = this;
    if (current?.id !== saved.id) return;
    if (this.beingSaved && hasSameContent(current, this.beingSaved)) {
      this.current = structuredClone(saved);
      this.dirty = false;
      return;
    }
    this.current = asVersion(current, saved);
    // A drag that went back to where it began meanwhile took itself for unchanged.
    this.dirty = true;
  }

  private async failToStore(
    hass: HomeAssistant,
    dashboardId: string,
    error: unknown
  ): Promise<void> {
    const overwriting = this.conflict !== undefined;
    let failure = error;
    try {
      const conflict = await conflictFrom(hass, dashboardId, error);
      if (conflict) {
        const isLater = overwriting && conflict.kind !== "deleted";
        this.conflict = conflict;
        this.conflictError = isLater ? strings.conflict.changedAgain : "";
        return;
      }
    } catch (reason) {
      failure = reason;
    }
    const message = saveFailure(failure, strings.app.saveFailed);
    if (overwriting) {
      this.conflictError = message;
    } else {
      this.error = message;
    }
  }

  private get lists(): DashboardLists {
    const { dashboards, brokenDashboards } = this;
    return { dashboards, brokenDashboards };
  }

  private showLists({ dashboards, brokenDashboards }: DashboardLists): void {
    this.dashboards = dashboards;
    this.brokenDashboards = brokenDashboards;
  }

  /** Back to the unsaved changes; the next save asks again. */
  private closeConflict(): void {
    this.conflict = undefined;
    this.conflictError = "";
  }

  private onConflictChoose(event: OdsEvent<"conflict-choose">): void {
    const { conflict } = this;
    const { choice } = event.detail;
    if (!conflict || this.saving) return;
    if (choice === "copy") {
      void this.saveAsCopy(conflict);
      return;
    }
    if (conflict.kind === "deleted") return;
    if (choice === "overwrite") {
      void this.storeChanges(conflict.dashboard.updatedAt, true);
    } else if (conflict.kind === "newer") {
      this.openNewer(conflict.dashboard);
    }
  }

  private openNewer(dashboard: Dashboard): void {
    this.closeConflict();
    this.showLists(withStored(this.lists, dashboard));
    this.loadDashboard(dashboard);
    if (this.view !== "code") this.show("design");
  }

  /** Makes a dashboard of the user's version, which stays open; a failure changes nothing. */
  private async saveAsCopy(conflict: SaveConflict): Promise<void> {
    const { hass, current } = this;
    if (!hass || !current) return;
    const lists = afterConflict(this.lists, current.id, conflict);
    const others = [...lists.dashboards, ...lists.brokenDashboards];
    const name = freeName(current, others, this.language);
    // They are about the dashboard that gives way to the copy.
    this.dropSettings();
    this.saving = true;
    this.conflictError = "";
    try {
      const created = await api.createDashboard(hass, draftCopy(current, name));
      this.showLists(withStored(lists, created));
      this.current = structuredClone(created);
      this.dirty = false;
      this.clearHistory();
      this.closeConflict();
      this.showNotice(strings.conflict.savedAsCopy(created.name));
    } catch (error) {
      this.conflictError = messageFrom(error, strings.app.saveFailed);
    } finally {
      this.saving = false;
    }
  }
  /** Tries the design as it is, saved or not, on the device the dashboard is made for. */
  private async exportDashboard(
    event: OdsEvent<"dashboard-export">
  ): Promise<void> {
    if (!this.hass || !this.current) return;
    this.error = "";
    try {
      const file = await api.exportDashboard(this.hass, this.current);
      this.download(this.current.name, file, event.detail.format);
    } catch (error) {
      this.error = messageFrom(error, strings.app.exportFailed);
    }
  }

  private download(
    name: string,
    content: unknown,
    format: DashboardFileFormat,
    fallbackName?: string
  ): void {
    const { text, type } = dashboardFile(content, format);
    downloadFile(exportFileName(name, format, fallbackName), text, type);
  }

  /** Says why an action on a stored dashboard failed; the dashboard may be gone by now. */
  private failInGallery(
    dashboardId: string,
    error: unknown,
    fallback: string
  ): void {
    const message =
      codeFrom(error) === "not_found"
        ? strings.app.dashboardChanged
        : messageFrom(error, fallback);
    this.galleryFailure = { dashboardId, message };
  }

  /** An old failure has nothing to do with the action or dialog that starts now. */
  private clearErrors(): void {
    this.error = "";
    this.galleryFailure = undefined;
  }

  /** Downloads the record of a broken dashboard as it is stored. */
  private async exportBroken(
    event: OdsEvent<"broken-dashboard-export">
  ): Promise<void> {
    if (!this.hass) return;
    const { id, name } = event.detail.dashboard;
    this.clearErrors();
    try {
      const record = await api.exportBrokenDashboard(this.hass, id);
      this.download(name, record, "json");
    } catch (error) {
      this.failInGallery(id, error, strings.app.exportFailed);
    }
  }

  /**
   * Makes a new draft from a dashboard file, after asking when there is something the user
   * has to know. More than one file chooser can be open, and one may never answer: the first
   * file chosen counts.
   */
  private async importNewDashboard(): Promise<void> {
    if (!this.hass || this.saving) return;
    const round = this.importRound;
    const chosen = await chooseFile(DASHBOARD_FILE_ACCEPT);
    if (!chosen || this.saving || round !== this.importRound) return;
    this.importRound += 1;
    this.saving = true;
    this.clearErrors();
    try {
      const file = await readDashboardFile(chosen);
      const { design, report, entities } = await api.readDashboardFile(
        this.hass,
        file
      );
      if (hasSomethingToTell(report) || hasEntityQuestions(entities)) {
        this.importing = { into: "new", file, report, entities };
      } else {
        await this.createImported(design);
      }
    } catch (error) {
      this.galleryFailure = { message: importFailure(error) };
    } finally {
      this.saving = false;
    }
  }

  private async createImported(design: DashboardDesign): Promise<void> {
    await this.createAndEdit(
      dashboardFromFile(design, this.dashboards, this.language)
    );
  }

  private async createAndEdit(dashboard: Dashboard): Promise<void> {
    this.editDashboard(await this.addNew(dashboard));
  }

  /** Stores a new dashboard and shows it in the list. */
  private async addNew(dashboard: Dashboard): Promise<Dashboard> {
    if (!this.hass) throw new Error(strings.app.createFailed);
    const created = await this.storeNew(this.hass, dashboard);
    this.dashboards = [...this.dashboards, created];
    return created;
  }

  /**
   * Stores a new dashboard. Without an answer it may be stored or not, and a second try could
   * make it twice. So the list is loaded again, for the user to look there first.
   */
  private async storeNew(
    hass: HomeAssistant,
    dashboard: Dashboard
  ): Promise<Dashboard> {
    try {
      return await api.createDashboard(hass, dashboard);
    } catch (error) {
      if (!isUnanswered(error)) throw error;
    }
    try {
      this.showLists(await api.bootstrap(hass));
      this.gallery?.clearSearch();
    } catch {
      throw new MaybeStoredError(true);
    }
    throw new MaybeStoredError(false);
  }

  /** Makes the dashboard of a file whose report the user has seen; a failure makes nothing. */
  private async confirmNewImport(
    file: unknown,
    choices: ImportChoices
  ): Promise<void> {
    if (!this.hass || this.saving) return;
    this.saving = true;
    this.clearErrors();
    try {
      const { design } = await api.readDashboardFile(this.hass, file, choices);
      await this.createImported(design);
    } catch (error) {
      if (isSaveUnconfirmed(error)) {
        this.error = strings.app.saveUnconfirmed;
        return;
      }
      this.galleryFailure = { message: importFailure(error) };
    } finally {
      this.saving = false;
    }
    this.importing = undefined;
  }

  /** Reads a dashboard file and, if the backend accepts it, asks the user to confirm. */
  private async chooseImport(): Promise<void> {
    const open = this.current;
    if (!this.hass || !open) return;
    const round = this.importRound;
    // In another view the answer would come over what the user does there.
    const isWanted = (): boolean =>
      round === this.importRound && this.isBeingEdited(open.id);
    const chosen = await chooseFile(DASHBOARD_FILE_ACCEPT);
    // The user may have changed the display settings or left while the file was chosen.
    const { current } = this;
    if (!chosen || !current || !isWanted()) return;
    this.clearErrors();
    try {
      const file = await readDashboardFile(chosen);
      const plan = await api.prepareImport(this.hass, file, current);
      if (!isWanted()) return;
      // The review of a group that was asked for later has come first.
      if (this.importing) this.error = strings.app.importStopped;
      else this.importing = { into: "open", file, plan };
    } catch (error) {
      if (isWanted()) this.error = importFailure(error);
    }
  }

  private isBeingEdited(dashboardId: string): boolean {
    const inEditor = this.view !== "dashboards" && this.view !== "settings";
    return inEditor && this.current?.id === dashboardId;
  }

  private cancelImport(): void {
    const into = this.importing?.into;
    // The new dashboard is already being made.
    if (into === "new" || into === "starter") {
      if (this.saving) return;
      this.error = "";
    }
    this.importing = undefined;
  }

  private onImportConfirm(event: OdsEvent<"import-confirm">): void {
    const { importing } = this;
    const { choices } = event.detail;
    if (importing?.into === "starter") {
      void this.createFromStarter(importing.starter, choices);
    }
    if (importing?.into === "new") {
      void this.confirmNewImport(importing.file, choices);
    }
    if (importing?.into === "open") {
      void this.replaceContent(importing, choices);
    }
    if (importing?.into === "group") {
      const { alsoTemplate = false } = event.detail;
      void this.confirmGroup(importing, choices, alsoTemplate);
    }
    if (importing?.into === "yaml") {
      this.importing = undefined;
      void this.applyYaml(importing.next, choices);
    }
  }

  /** Replaces the content with that of the file: one undo step, nothing saved. */
  private async replaceContent(
    importing: ReplacingImport,
    choices: ImportChoices
  ): Promise<void> {
    const { hass, current } = this;
    if (!hass || !current) return;
    // It may be cancelled, confirmed twice or left while the backend answers.
    const isWanted = (): boolean =>
      this.importing === importing && this.isBeingEdited(current.id);
    try {
      const { content } = await api.prepareImport(
        hass,
        importing.file,
        current,
        choices
      );
      if (!isWanted()) return;
      this.leaveCurrentItems();
      this.mutate((next) => Object.assign(next, content));
      this.showNotice(strings.app.imported(content.items.length));
    } catch (error) {
      if (!isWanted()) return;
      this.error = importFailure(error);
    }
    this.importing = undefined;
  }

  // --- a group as a file --------------------------------------------------------

  /**
   * A copy of a group or a container where its container has put it. There is none when nobody
   * knows that place.
   */
  private async placedGroup(
    current: Dashboard,
    itemId: string
  ): Promise<ContainerItem | undefined> {
    const placed = await this.placedForPaste(copyItems(current, [itemId]), {});
    const group = placed?.data.items[0];
    if (group?.kind !== "container") return undefined;
    // What it asked of the container around it means nothing in another dashboard.
    removeMisplacedRules([group]);
    keepInReach(group, current.display, this.primitives);
    return group;
  }

  /** Downloads a group or a container. */
  private async exportGroup(itemId: string): Promise<void> {
    const { hass, current } = this;
    const name = current && findItem(current.items, itemId)?.name;
    if (!hass || !current || name === undefined) return;
    this.clearErrors();
    this.refusal = "";
    const group = await this.placedGroup(current, itemId);
    if (!group) {
      this.refusal = strings.groupFile.placeUnknown(name);
      return;
    }
    try {
      const file = await api.exportGroup(hass, group, current.display);
      this.download(name, file, "json", GROUP_FILE_NAME);
    } catch (error) {
      this.error = messageFrom(error, strings.groupFile.exportFailed(name));
    }
  }

  /** Reads the file of a group that the user chooses, and brings the group in. */
  private async insertGroup(): Promise<void> {
    const { hass, current } = this;
    if (!hass || !current) return;
    const round = this.groupRound;
    const moment = this.groupMoment(current);
    const chosen = await chooseFile(DASHBOARD_FILE_ACCEPT);
    // Of several file choosers that are open, the first file counts.
    if (!chosen || round !== this.groupRound) return;
    if (!this.isBeingEdited(current.id)) return;
    this.groupRound += 1;
    this.clearErrors();
    this.refusal = "";
    try {
      const file = await readDashboardFile(chosen);
      await this.bringGroup(hass, { file }, moment);
    } catch (error) {
      if (this.isBeingEdited(current.id)) this.error = importFailure(error);
    }
  }

  /** Asks what there is to ask about a group, and puts it in. */
  private async bringGroup(
    hass: HomeAssistant,
    source: GroupSource,
    moment: GroupMoment
  ): Promise<void> {
    const { file, spot } = source;
    const { display } = moment.dashboard;
    const prepared = await api.prepareGroup(hass, file, display);
    if (!(await this.isStillWaiting(moment, spot))) return;
    const plan = spot ? templateReview(prepared) : prepared;
    if (this.isGroupRefused(plan.group, spot)) return;
    if (hasGroupReport(plan) || hasEntityQuestions(plan.entities)) {
      this.importing = { into: "group", ...source, plan };
    } else {
      this.putGroup(plan.group, spot);
    }
  }

  /** Puts in the group of a file that the user has seen the review of. */
  private async confirmGroup(
    importing: GroupImport,
    choices: ImportChoices,
    alsoTemplate: boolean
  ): Promise<void> {
    const { hass, current } = this;
    if (!hass || !current) return;
    const { file, spot } = importing;
    const moment = this.groupMoment(current);
    // It may be cancelled, confirmed twice or left while the backend answers.
    const isWanted = (): boolean =>
      this.importing === importing && this.isBeingEdited(current.id);
    try {
      const { group } = await api.prepareGroup(
        hass,
        file,
        current.display,
        choices
      );
      if (!isWanted()) return;
      this.importing = undefined;
      if (!(await this.isStillWaiting(moment, spot))) return;
      if (this.isGroupRefused(group, spot)) return;
      this.putGroup(group, spot);
      if (alsoTemplate) await this.keepAsTemplate(group.name, file, choices);
    } catch (error) {
      if (!isWanted()) return;
      this.importing = undefined;
      this.error = importFailure(error);
    }
  }

  private groupMoment(dashboard: Dashboard): GroupMoment {
    const { openingRound, restoreRound } = this;
    return {
      dashboard,
      openingRound,
      restoreRound,
      typedBefore: fieldInUse(),
    };
  }

  /** Whether a group may come now; it says so when the user went on with something else. */
  private async isStillWaiting(
    moment: GroupMoment,
    spot: TemplateSpot | undefined
  ): Promise<boolean> {
    const { dashboard, openingRound, typedBefore } = moment;
    const isFree = await this.isFreeToAsk(openingRound, typedBefore);
    // Nobody waits for a group in a dashboard that was left.
    if (!this.current || !this.isBeingEdited(dashboard.id)) return false;
    const isSame =
      moment.restoreRound === this.restoreRound &&
      takesSameElements(dashboard.display, this.current.display);
    if (isFree && isSame) return true;
    const { groupFile, templates } = strings;
    this.refusal = spot ? templates.stopped : groupFile.stopped;
    return false;
  }

  /** Whether the dashboard has no place for a group, and says why. */
  private isGroupRefused(
    group: ContainerItem,
    spot: TemplateSpot | undefined
  ): boolean {
    if (!this.current) return true;
    const count = allItems([group]).length;
    const room = MAX_ITEMS - allItems(this.current.items).length;
    if (count > room) {
      this.refusal = strings.conversion.tooMany(
        group.name,
        String(count),
        String(Math.max(0, room))
      );
      return true;
    }
    const target = spot?.target ?? pasteTarget(this.current, this.selection);
    return this.isRefused([group], target.parentId);
  }

  /** Puts a group in the dashboard as a paste does: a template in its spot, one step to undo. */
  private putGroup(group: ContainerItem, spot: TemplateSpot | undefined): void {
    if (!this.current) return;
    // The sheet of a narrow Studio would hide it.
    if (this.studioWidth.isNarrow) this.showPanel(undefined);
    const data = { items: [group], keepsNames: true };
    if (!spot) {
      this.pasteWith({ delta: { x: 0, y: 0 } }, { data });
      return;
    }
    const placement = spot.center
      ? { anchor: this.droppedAt(spot.center, group, spot.target) }
      : { delta: besideOthers(this.current, group) };
    this.pasteWith(placement, { data, forcedTarget: spot.target });
  }

  /** Where a template starts that was let go there. On the display, columns attract it. */
  private droppedAt(
    center: Offset,
    group: ContainerItem,
    { parentId }: PasteTarget
  ): Offset {
    const placed = { ...group, ...centredAt(center, group) };
    if (this.current && !parentId && this.snapEnabled) {
      pullToColumns(placed, this.current);
    }
    return { x: placed.x, y: placed.y };
  }

  // --- group templates ----------------------------------------------------------

  /** Puts in a copy of a template: in the spot where it was let go, or as a click does. */
  private async insertTemplate(id: string, spot: TemplateSpot): Promise<void> {
    const { hass, current } = this;
    if (!hass || !current) return;
    const moment = this.groupMoment(current);
    this.clearErrors();
    this.refusal = "";
    try {
      const { file } = await api.getGroupTemplate(hass, id);
      await this.bringGroup(hass, { file, spot }, moment);
    } catch (error) {
      if (this.isBeingEdited(current.id)) this.error = templateFailure(error);
    }
  }

  /** As for every entry of the library: into the selected layout, else on the display. */
  private clickedSpot(dashboard: Dashboard): TemplateSpot {
    const target = pasteTarget(dashboard, this.selection);
    const parent = findItem(dashboard.items, target.parentId ?? "");
    return { target: parent && isAutomatic(parent) ? target : {} };
  }

  private droppedSpot(
    dashboard: Dashboard,
    place: Exclude<DropPlace, { kind: "refused" }>,
    center: Offset
  ): TemplateSpot {
    const { containerId: parentId } = place;
    const container = findItem(dashboard.items, parentId ?? "");
    if (!container || !isAutomatic(container)) {
      return { target: { parentId }, center };
    }
    const beside = place.kind === "layout" ? place.slot.beside : undefined;
    if (!beside) return { target: { parentId } };
    return {
      target:
        beside.edge === "before"
          ? { parentId, beforeId: beside.id }
          : { parentId, afterId: beside.id },
    };
  }

  private askSaveTemplate(itemId: string): void {
    const item = this.current && findItem(this.current.items, itemId);
    if (!item) return;
    const name = freeName(item, this.templates.all, this.language);
    this.templates.ask({ kind: "save", itemId, name });
  }

  private async saveTemplate(itemId: string, name: string): Promise<void> {
    const { hass, current } = this;
    if (!hass || !current) return;
    const group = await this.placedGroup(current, itemId);
    if (!group) throw new Error(strings.templates.placeUnknown);
    const file = await api.exportGroup(hass, group, current.display);
    await api.saveGroupTemplate(hass, name, file);
    this.showNotice(strings.templates.saved(name));
  }

  /** Keeps the group of a file, which is in the dashboard already, as a template too. */
  private async keepAsTemplate(
    groupName: string,
    file: unknown,
    choices: ImportChoices
  ): Promise<void> {
    if (!this.hass) return;
    const { all } = this.templates;
    const name = freeName({ name: groupName }, all, this.language);
    try {
      await api.saveGroupTemplate(this.hass, name, file, choices);
      this.showNotice(strings.templates.saved(name));
    } catch (error) {
      this.error = strings.templates.alsoFailed(templateFailure(error));
    }
  }

  private async exportTemplate(template: GroupTemplate): Promise<void> {
    if (!this.hass) return;
    this.clearErrors();
    try {
      const answer = await api.getGroupTemplate(this.hass, template.id);
      const content = answer.file ?? answer.record;
      this.download(templateName(template), content, "json", GROUP_FILE_NAME);
    } catch (error) {
      this.error = templateFailure(error);
    }
  }

  private onTemplateConfirm(event: OdsEvent<"template-dialog-confirm">): void {
    const { hass } = this;
    const { question } = this.templates;
    const { name } = event.detail;
    if (!hass || !question) return;
    void this.templates.answer(async () => {
      if (question.kind === "save") {
        await this.saveTemplate(question.itemId, name);
      } else {
        await api.renameGroupTemplate(hass, question.template.id, name);
      }
    });
  }

  private async deleteTemplate(): Promise<void> {
    const { hass, templates } = this;
    const { question } = templates;
    if (!hass || question?.kind !== "delete") return;
    const { id } = question.template;
    await templates.answer(() => api.deleteGroupTemplate(hass, id));
    if (!templates.question) await this.focusAfterTemplate(question);
  }

  private closeTemplateQuestion(): void {
    const { question } = this.templates;
    this.templates.close();
    if (question && !this.templates.question) {
      void this.focusAfterTemplate(question);
    }
  }

  /** The focus went back to the template of a question, unless that is gone by now. */
  private async focusAfterTemplate(question: TemplateQuestion): Promise<void> {
    if (question.kind === "save") return;
    await this.updateComplete;
    if (this.templates.find(question.template.id)) return;
    await this.library?.focusTemplate(question.followers);
  }

  private onTemplateExplain(event: OdsEvent<"template-explain">): void {
    const template = this.templates.find(event.detail.templateId);
    if (!template) return;
    // The sheet of a narrow Studio would hide the reason.
    if (this.studioWidth.isNarrow) this.showPanel(undefined);
    this.refusal = strings.templates.broken(
      templateName(template),
      template.error ?? ""
    );
  }

  private onTemplateMenu(event: OdsEvent<"template-menu">): void {
    const { templateId, clientX, clientY } = event.detail;
    const template = this.templates.find(templateId);
    if (!template) return;
    const context = { ...this.commandContext(), template };
    const entries = menuEntries(TEMPLATE_MENU, context, isMacPlatform());
    this.menu = {
      ...this.menuPosition(clientX, clientY, entries),
      label: strings.templates.actionsFor(templateName(template)),
      entries,
      template,
    };
  }

  private renderTemplateDialog(): TemplateResult | typeof nothing {
    const { question, error, isBusy } = this.templates;
    if (!question) return nothing;
    if (question.kind === "delete") {
      const text = strings.templates;
      return html`
        <ods-confirm-dialog
          .eyebrow=${text.title}
          .heading=${text.delete.heading(templateName(question.template))}
          .body=${text.delete.body}
          .confirmLabel=${text.delete.confirm}
          .error=${error}
          .busy=${isBusy}
          @confirm-cancel=${this.closeTemplateQuestion}
          @confirm-accept=${this.deleteTemplate}
        ></ods-confirm-dialog>
      `;
    }
    return html`
      <ods-template-dialog
        .question=${question}
        .error=${error}
        .busy=${isBusy}
        @template-dialog-confirm=${this.onTemplateConfirm}
        @template-dialog-close=${this.closeTemplateQuestion}
      ></ods-template-dialog>
    `;
  }

  private async sendToDevice(): Promise<void> {
    const deviceId = this.current?.display.deviceId;
    await this.sendCurrent(
      () => this.deliveries.beginSend(),
      api.sendToDevice,
      ({ isReplaced }) => (deviceId && !isReplaced ? [deviceId] : [])
    );
  }
  private async sendToDisplays(
    event: OdsEvent<"send-to-displays">
  ): Promise<void> {
    const { targets } = event.detail;
    const deviceIds = targets.map(({ id }) => id);
    await this.sendCurrent(
      () => this.deliveries.beginSendTo(targets),
      (hass, dashboard) => api.sendToDisplays(hass, dashboard, deviceIds),
      ({ results }) =>
        results
          .filter(({ delivery, isReplaced }) => delivery && !isReplaced)
          .map(({ deviceId }) => deviceId)
    );
  }
  /** Sends the open dashboard as it is now, saved or not; `sentTo` says where it went. */
  private async sendCurrent<Answer>(
    begin: () => {
      isWanted: () => boolean;
      answer: (answer: Answer) => void;
    },
    ask: (hass: HomeAssistant, dashboard: Dashboard) => Promise<Answer>,
    sentTo: (answer: Answer) => string[]
  ): Promise<void> {
    const { hass, current: dashboard } = this;
    // A second press can come before the button is disabled.
    if (!hass || !dashboard || this.sending) return;
    const isSavedReady = !this.dirty && dashboard.status === "ready";
    this.sending = true;
    this.sent = undefined;
    this.severalGotId = "";
    this.error = "";
    const send = begin();
    try {
      const answer = await ask(hass, dashboard);
      send.answer(answer);
      const deviceIds = sentTo(answer);
      if (send.isWanted() && deviceIds.length > 0) {
        this.sent = { dashboard, deviceIds, isSavedReady };
        this.severalGotId = deviceIds.length > 1 ? dashboard.id : "";
      }
    } catch (error) {
      this.deliveries.giveUpSend();
      if (!send.isWanted()) return;
      this.error = messageFrom(error, strings.app.sendFailed);
    } finally {
      this.sending = false;
    }
  }
  /** Says whether the dashboard is open now; the one that is open may have to stay. */
  private openDashboard(dashboard: Dashboard): boolean {
    // A save that is on its way may still need the open dashboard, if it fails.
    return !this.saving && this.editDashboard(dashboard);
  }
  /** Shows a dashboard in the editor, unless the user keeps the one with changes. */
  private editDashboard(dashboard: Dashboard): boolean {
    const { current } = this;
    const isOpen = current?.id === dashboard.id;
    // The list has a newer version once a rename met somebody else's save.
    if (isOpen && (this.dirty || current.updatedAt === dashboard.updatedAt)) {
      this.show("design");
      this.checkDisplay();
      if (!this.preview) void this.composePreview();
      return true;
    }
    if (this.dirty && !window.confirm(strings.app.discardChanges)) return false;
    this.show("design");
    this.loadDashboard(dashboard);
    return true;
  }
  /** Puts a stored dashboard in the editor, in place of what is there. */
  private loadDashboard(dashboard: Dashboard): void {
    this.leaveCurrentItems();
    this.current = structuredClone(dashboard);
    this.sendChoice = undefined;
    this.basicStep = widgetsOf(dashboard).length > 0 ? "widgets" : "layout";
    this.openPanel = undefined;
    this.dirty = false;
    this.clearHistory();
    this.viewedDisplay = undefined;
    this.checkDisplay();
    void this.composePreview();
  }
  /**
   * Its display may have another size since the dashboard was made for it, and there may be
   * others that it can be sent to.
   */
  private checkDisplay(): void {
    void this.loadDisplayDevices();
  }
  /**
   * Before other items take their place: a drag ends and puts back what it moved, and an open
   * question and the selection go, because they are about the items that are there now.
   */
  private leaveCurrentItems(): void {
    this.previewRequest++;
    this.preview = undefined;
    this.canvas?.cancelDrag();
    this.inspector?.cancelDrag();
    this.pendingLayout = undefined;
    this.pendingLayoutChoice = undefined;
    this.pendingSettings = undefined;
    this.pendingConversion = undefined;
    this.templates.close();
    this.dropLayoutChange();
    this.pendingDeleteIds = [];
    this.dropSettings();
    this.itemsReplaced = true;
    this.clearSelection();
  }
  private openAction(dashboard: Dashboard, action: DashboardDialog): void {
    this.clearErrors();
    this.dashboardDraft = structuredClone(dashboard);
    this.dashboardDialog = action;
  }
  private askDelete({ id, name }: DashboardReference): void {
    this.clearErrors();
    this.deleting = { id, name };
    this.dashboardDialog = "delete";
  }
  private openVersions({ id }: DashboardReference): void {
    this.clearErrors();
    this.versionsNotice = "";
    this.versionsError = "";
    this.versionsOf = id;
  }
  private closeVersions(): void {
    const dashboardId = this.versionsOf;
    this.versionsOf = "";
    void this.returnToCard(dashboardId);
  }
  /** After a dialog, because the menu or the dialog it was opened from is gone by then. */
  private async returnToCard(dashboardId: string): Promise<void> {
    await this.updateComplete;
    await this.gallery?.focusCard(dashboardId);
  }
  /** What is known about the dashboard whose versions are shown, broken or not. */
  private get versionsDashboard(): Dashboard | BrokenDashboard | undefined {
    return [...this.dashboards, ...this.brokenDashboards].find(
      ({ id }) => id === this.versionsOf
    );
  }
  /** Going back is a save like any other, so it meets the saves of other people too. */
  private async restoreVersion(version: DashboardVersion): Promise<void> {
    const { hass, versionsDashboard: dashboard } = this;
    if (!hass || !dashboard || this.saving) return;
    const isOpen = this.current?.id === dashboard.id;
    const losesChanges = isOpen && this.dirty;
    if (losesChanges && !window.confirm(strings.versions.discardChanges)) {
      return;
    }
    this.saving = true;
    this.versionsNotice = "";
    this.versionsError = "";
    try {
      const saved = await api.restoreVersion(
        hass,
        dashboard,
        version.updatedAt
      );
      this.showLists(withStored(this.lists, saved));
      if (isOpen) this.loadDashboard(saved);
      const time = versionTime(version, this.language);
      this.versionsNotice = hasSameContent(dashboard, saved)
        ? strings.versions.sameAlready(time)
        : strings.versions.restored(time);
    } catch (error) {
      await this.failToRestore(hass, dashboard.id, error);
    } finally {
      this.saving = false;
    }
  }
  private async failToRestore(
    hass: HomeAssistant,
    dashboardId: string,
    error: unknown
  ): Promise<void> {
    let failure = error;
    try {
      const conflict = await conflictFrom(hass, dashboardId, error);
      if (conflict?.kind === "deleted") {
        this.closeVersions();
        this.failInGallery(
          dashboardId,
          undefined,
          strings.app.dashboardChanged
        );
        return;
      }
      if (conflict) {
        this.showLists(afterConflict(this.lists, dashboardId, conflict));
        this.versionsError = strings.versions.changedMeanwhile;
        return;
      }
    } catch (reason) {
      failure = reason;
    }
    this.versionsError = saveFailure(failure, strings.versions.restoreFailed);
  }
  private closeAction(): void {
    const subject = this.deleting ?? this.dashboardDraft;
    // The name is edited in the card itself, and a click elsewhere ends that too.
    if (subject && this.dashboardDialog !== "rename") {
      void this.returnToCard(subject.id);
    }
    this.dashboardDialog = undefined;
    this.dashboardDraft = undefined;
    this.deleting = undefined;
  }
  private async updateFromGallery(
    dashboard: Dashboard,
    fallback: string
  ): Promise<Dashboard | undefined> {
    const { hass } = this;
    if (!hass || this.saving) return undefined;
    const before = this.dashboards.find(({ id }) => id === dashboard.id);
    this.saving = true;
    this.clearErrors();
    try {
      const { dashboard: saved, versionLost } = await api.updateDashboard(
        hass,
        dashboard
      );
      if (versionLost) this.noteLostVersion(saved);
      this.showLists(withStored(this.lists, saved));
      this.takeSettings(before ?? saved, saved);
      return saved;
    } catch (error) {
      await this.failToUpdate(hass, dashboard, error, fallback);
      return undefined;
    } finally {
      this.saving = false;
    }
  }
  /** The dashboard saved from the gallery may be open, with or without unsaved changes. */
  private takeSettings(before: Dashboard, saved: Dashboard): void {
    const { current } = this;
    if (current?.id !== saved.id) return;
    const isSameVersion = current.updatedAt === before.updatedAt;
    this.preview = undefined;
    if (isSameVersion) {
      // Undo is for the editor and must not take back what was saved from the list.
      this.history.update((step) => withNameSaved(step, before, saved));
    }
    if (!this.dirty) {
      this.current = structuredClone(saved);
      if (!isSameVersion) this.clearHistory();
      this.keepExistingSelection(saved);
    } else if (isSameVersion) {
      this.current = withNameSaved(current, before, saved);
    }
    // Unsaved changes of an older version stay as they are, and saving them asks the user.
  }
  /** Shows the newest version when somebody else saved the dashboard in the meantime. */
  private async failToUpdate(
    hass: HomeAssistant,
    sent: Dashboard,
    error: unknown,
    fallback: string
  ): Promise<void> {
    let conflict: SaveConflict | undefined;
    try {
      conflict = await conflictFrom(hass, sent.id, error);
    } catch (reason) {
      this.failInGallery(sent.id, reason, fallback);
      return;
    }
    if (!conflict) {
      this.failInGallery(sent.id, error, fallback);
      return;
    }
    if (conflict.kind === "deleted") {
      this.failInGallery(sent.id, undefined, strings.app.dashboardChanged);
      return;
    }
    this.showLists(afterConflict(this.lists, sent.id, conflict));
    if (conflict.kind === "broken") {
      this.closeAction();
      this.failInGallery(sent.id, undefined, strings.app.newerIsBroken);
      return;
    }
    this.renewDraft(sent, conflict.dashboard);
    this.failInGallery(sent.id, undefined, strings.app.newerLoaded);
  }
  /** Renaming goes on with the newer version and keeps the typed name. */
  private renewDraft(sent: Dashboard, newer: Dashboard): void {
    if (this.dashboardDraft?.id !== sent.id) return;
    this.dashboardDraft = { ...structuredClone(newer), name: sent.name };
  }
  private async saveRename(): Promise<void> {
    if (
      this.dashboardDialog !== "rename" ||
      !this.dashboardDraft ||
      this.saving
    ) {
      return;
    }
    const dashboard = structuredClone(this.dashboardDraft);
    dashboard.name = dashboard.name.trim();
    if (!dashboard.name) {
      this.failInGallery(dashboard.id, undefined, strings.app.renameEmpty);
      return;
    }
    if (
      this.dashboards.find((candidate) => candidate.id === dashboard.id)
        ?.name === dashboard.name
    ) {
      this.closeAction();
      return;
    }
    if (await this.updateFromGallery(dashboard, strings.app.renameFailed)) {
      this.closeAction();
    }
  }
  /** Copies the saved dashboard; unsaved changes of an open one stay where they are. */
  private async copyDashboard(
    dashboard: Dashboard,
    create: typeof api.createDashboard,
    fallback: string
  ): Promise<void> {
    if (!this.hass || this.saving) return;
    this.saving = true;
    this.clearErrors();
    const name = copyName(dashboard, this.dashboards, this.language);
    try {
      const created = await create(this.hass, draftCopy(dashboard, name));
      this.dashboards = [...this.dashboards, created];
    } catch (error) {
      this.failInGallery(dashboard.id, error, fallback);
    } finally {
      this.saving = false;
    }
  }
  private async confirmDeleteDashboard(): Promise<void> {
    if (
      this.dashboardDialog !== "delete" ||
      !this.deleting ||
      !this.hass ||
      this.saving
    ) {
      return;
    }
    const id = this.deleting.id;
    this.saving = true;
    this.clearErrors();
    try {
      await api.deleteDashboard(this.hass, id);
      this.dashboards = this.dashboards.filter(
        (dashboard) => dashboard.id !== id
      );
      this.brokenDashboards = this.brokenDashboards.filter(
        (dashboard) => dashboard.id !== id
      );
      if (this.current?.id === id) {
        this.current = undefined;
        this.clearSelection();
        this.preview = undefined;
        this.dirty = false;
        this.clearHistory();
      }
      this.closeAction();
    } catch (error) {
      this.failInGallery(id, error, strings.app.deleteFailed);
    } finally {
      this.saving = false;
    }
  }

  // --- the settings of the open dashboard ------------------------------------

  /** An edited YAML has to be settled first, because it has the same settings. */
  private openDashboardSettings(): void {
    this.leaveYaml(() => void this.showDashboardSettings());
  }

  private async showDashboardSettings(): Promise<void> {
    // The user may have left or gone on with the YAML while the devices were read.
    if (!(await this.readyToOpen()) || this.yamlDraft) return;
    this.settingsDialog = { busy: false, error: "" };
  }

  /** The settings go, asked for or open, because they are about what was there before. */
  private dropSettings(): void {
    this.openingRound += 1;
    this.settingsDialog = undefined;
    this.triedDashboard = undefined;
  }

  private async closeDashboardSettings(): Promise<void> {
    if (!this.settingsDialog) return;
    this.dropSettings();
    await this.updateComplete;
    this.header?.focusSettings();
  }

  /** Nothing is ever taken back from the dialog, which gets a copy of the dashboard. */
  private async openDisplayTrial(): Promise<void> {
    if (!(await this.readyToOpen()) || !this.current) return;
    this.triedDashboard = structuredClone(this.current);
  }

  private readonly drawForTrial = async (
    dashboard: Dashboard
  ): Promise<ComposePreviewResponse | undefined> =>
    this.hass && this.pictureOf(this.hass, dashboard);

  private closeDisplayTrial(): void {
    this.triedDashboard = undefined;
  }

  /** The picture of a dashboard as it is now; `undefined` when it cannot be drawn. */
  private async pictureOf(
    hass: HomeAssistant,
    dashboard: Dashboard
  ): Promise<ComposePreviewResponse | undefined> {
    const { preview } = this;
    const isUsable = preview !== this.previewBeforeReload;
    if (preview && isUsable && isPictureOf(preview.composedFrom, dashboard)) {
      return preview;
    }
    try {
      return await api.composePreview(hass, dashboard);
    } catch {
      return undefined;
    }
  }

  /** Changes the dashboard as it is now, in one undo step; a refusal changes nothing. */
  private async applySettings(
    event: OdsEvent<"dashboard-settings-apply">
  ): Promise<void> {
    const { settings, agreed } = event.detail;
    const { hass, current } = this;
    if (!hass || !current || !this.settingsDialog) return;
    if (this.settingsDialog.busy) return;
    const { review } = this.settingsDialog;
    const dialog: SettingsDialog = { busy: true, error: "", review };
    this.settingsDialog = dialog;
    try {
      const isWanted = (): boolean =>
        this.settingsDialog === dialog && this.isBeingEdited(current.id);
      const change = await settledChange(hass, settings, {
        now: () => (isWanted() ? this.current : undefined),
        draw: (dashboard) => this.pictureOf(hass, dashboard),
        agreed,
      });
      if (!change) return;
      if (change.review) {
        this.settingsDialog = { busy: false, error: "", review: change.review };
        return;
      }
      this.changeDocument((next) =>
        Object.assign(next, settings, change.content)
      );
      void this.closeDashboardSettings();
    } catch (error) {
      if (this.settingsDialog !== dialog) return;
      this.settingsDialog = {
        busy: false,
        error: messageFrom(error, strings.app.settingsFailed),
        review,
      };
    }
  }

  private renderSettingsDialog(): TemplateResult | typeof nothing {
    const { settingsDialog: dialog, current } = this;
    if (!dialog || !current) return nothing;
    return html`
      <ods-dashboard-settings
        .hass=${this.hass}
        .dashboard=${current}
        .devices=${this.displayDevices}
        .uploadSettings=${this.uploadSettings}
        .languages=${this.dashboardLanguages}
        .busy=${dialog.busy}
        .error=${dialog.error}
        .review=${dialog.review}
        @dashboard-settings-apply=${this.applySettings}
        @dashboard-settings-close=${this.closeDashboardSettings}
      ></ods-dashboard-settings>
    `;
  }

  private renderDisplayTrial(): TemplateResult | typeof nothing {
    const { hass, triedDashboard } = this;
    if (!hass || !triedDashboard) return nothing;
    return html`
      <ods-display-trial
        .hass=${hass}
        .dashboard=${triedDashboard}
        .devices=${this.displayDevices}
        .draw=${this.drawForTrial}
        @display-trial-close=${this.closeDisplayTrial}
      ></ods-display-trial>
    `;
  }

  /** Studio changes nothing by itself when the display was turned or replaced. */
  private renderMisfit(dashboard: Dashboard): TemplateResult | typeof nothing {
    if (!misfitDevice(dashboard.display, this.displayDevices)) return nothing;
    return html`
      <ha-alert alert-type="warning">
        ${strings.displayPicker.misfit}
        <ha-button
          slot="action"
          appearance="plain"
          @click=${this.openDashboardSettings}
        >
          ${strings.displayPicker.change}
        </ha-button>
      </ha-alert>
    `;
  }

  /** What the user ticked, unless the dashboard has another display since. */
  private get chosenDisplays(): string[] | undefined {
    const { sendChoice, current } = this;
    return sendChoice?.ownId === current?.display.deviceId
      ? sendChoice?.deviceIds
      : undefined;
  }

  private onSendChoice(event: OdsEvent<"send-choice-change">): void {
    const ownId = this.current?.display.deviceId ?? null;
    this.sendChoice = { ownId, deviceIds: event.detail.deviceIds };
  }

  private get deviceName(): string {
    return this.nameOf(this.current);
  }

  /** The display that the picture was drawn for. The dashboard may have another one by now. */
  private get pictureDeviceName(): string {
    return this.nameOf(this.preview?.composedFrom);
  }

  /** The name of the display of a dashboard, if it is known. */
  private nameOf(dashboard: Dashboard | undefined): string {
    const deviceId = dashboard?.display.deviceId;
    const { devices } = this.knownDisplays;
    return devices.find(({ id }) => id === deviceId)?.name ?? "";
  }

  // --- the open dashboard: document, history, preview ------------------------

  private mutate(
    mutator: (dashboard: Dashboard) => void,
    preview = true,
    history = true
  ): void {
    if (!this.current) return;
    const before = structuredClone(this.current);
    const next = structuredClone(this.current);
    mutator(next);
    removeMisplacedRules(next.items);
    fillDisplay(next);
    if (JSON.stringify(next) === JSON.stringify(before)) return;
    if (history) this.recordHistory(before);
    this.current = next;
    this.layoutRound += 1;
    this.refusal = "";
    this.dirty = true;
    if (preview) this.schedulePreview();
  }
  /** One undo step that may give the dashboard another size, which the view then fits. */
  private changeDocument(mutator: (dashboard: Dashboard) => void): void {
    const before = this.current;
    this.mutate(mutator, false);
    const { current } = this;
    if (!before || !current || current === before) return;
    this.keepExistingSelection(current);
    if (hasSameCanvas(before.display, current.display)) {
      void this.composePreview();
    } else {
      this.showNewCanvas();
    }
  }
  private recordHistory(dashboard: Dashboard): void {
    // What a drag began with can be from before the conversion.
    this.history.record(this.widgetVersions.convert(dashboard));
    this.syncHistory();
  }
  private clearHistory(): void {
    this.history.clear();
    this.syncHistory();
  }
  private syncHistory(): void {
    this.undoCount = this.history.undoCount;
    this.redoCount = this.history.redoCount;
  }
  private restore(snapshot: Dashboard | undefined): void {
    if (!snapshot || !this.current) return;
    const before = this.current.display;
    // Undo takes back what the user did, not that the dashboard was saved since then.
    this.current = asVersion(snapshot, this.current);
    this.layoutRound += 1;
    this.restoreRound += 1;
    this.refusal = "";
    this.dropPassedNote(this.current);
    this.dirty = true;
    this.keepExistingSelection(snapshot);
    this.syncHistory();
    if (hasSameCanvas(before, snapshot.display)) this.schedulePreview();
    else this.showNewCanvas();
  }
  /** Undo has passed the change that the hint is about, which redo does not bring back. */
  private dropPassedNote({ items }: Dashboard): void {
    if (!this.layoutNote?.isCurrent(items)) this.layoutNote = undefined;
  }
  private undo = (): void => this.travel("undo");
  private redo = (): void => this.travel("redo");
  /** During a drag there is no step to go back yet, so this only ends the drag. */
  private travel(direction: "undo" | "redo"): void {
    if (this.canvas?.cancelDrag() || !this.current) return;
    this.restore(this.history[direction](this.current));
  }
  // --- commands ----------------------------------------------------------------

  private readonly commandActions: CommandActions = {
    undo: () => this.undo(),
    redo: () => this.redo(),
    requestDelete: (itemIds) => {
      this.pendingDeleteIds = itemIds;
    },
    toggleFlag: (itemIds, flag) =>
      this.mutate((next) => {
        for (const itemId of itemIds) toggleItemState(next, itemId, flag);
      }),
    group: (itemIds) => this.groupSelection(itemIds),
    ungroup: (itemId) => this.ungroup(itemId),
    enterGroup: (itemId) => this.enterGroup(itemId),
    exitGroup: () => this.exitGroup(),
    convertWidget: (itemId) => void this.askAboutElements(itemId),
    saveTemplate: (itemId) => this.askSaveTemplate(itemId),
    renameTemplate: (template) => this.templates.askAbout("rename", template),
    exportTemplate: (template) => void this.exportTemplate(template),
    deleteTemplate: (template) => this.templates.askAbout("delete", template),
    exportGroup: (itemId) => void this.exportGroup(itemId),
    insertGroup: () => void this.insertGroup(),
    deselect: () => this.clearSelection(),
    selectAll: () => this.setSelection(this.selectableIds),
    copy: (itemIds) => this.copy(itemIds),
    cut: (itemIds) => this.cut(itemIds),
    paste: () => this.paste(),
    pasteHere: () => this.pasteHere(),
    duplicate: (itemIds) => this.duplicate(itemIds),
    arrange: (itemIds, how) => this.arrange(itemIds, how),
    align: (itemIds, edge) => this.align(itemIds, edge),
    distribute: (itemIds, direction) => this.distribute(itemIds, direction),
    matchSize: (itemIds, side) => this.matchSize(itemIds, side),
    rename: (itemId) => {
      this.renameRequestId = itemId;
      if (this.studioWidth.isNarrow) this.showPanel("elements");
    },
    save: () => void this.saveDashboard(),
    toggleCode: () => this.changeTab(this.view === "code" ? "design" : "code"),
    tryDisplay: () => void this.openDisplayTrial(),
    zoom: (how) => this.zoom(how),
    nudge: (itemIds, direction, snapped) =>
      this.nudge(itemIds, direction, snapped),
    split: (direction) => this.splitSelectedRegion(direction),
    showShortcuts: () => {
      this.shortcutsOpen = true;
    },
  };

  private policyCache?: {
    dashboard: Dashboard;
    preview?: PreviewState;
    policy: DesignPolicy;
  };

  /** Share one tree walk between the canvas, properties and command handlers. */
  private get policy(): DesignPolicy {
    const { current, preview } = this;
    if (!current) return designPolicy([]);
    if (
      current !== this.policyCache?.dashboard ||
      preview !== this.policyCache.preview
    ) {
      // Renaming and changing Draft/Ready do not request a new preview.
      const matchesPreview = (): boolean =>
        preview !== undefined && isPictureOf(preview.composedFrom, current);
      const policy = designPolicy(
        current.items,
        preview?.itemBounds,
        matchesPreview
      );
      this.policyCache = { dashboard: current, preview, policy };
    }
    return this.policyCache.policy;
  }

  private containerUnder({ x, y }: Offset): string | undefined {
    const { current, preview } = this;
    if (!current) return undefined;
    const frames = canvasFrames(current.items, preview?.itemBounds ?? {});
    const entered = this.enteredGroupId || undefined;
    return containerAt(current.items, x, y, [], entered, ({ id }) => frames[id])
      ?.id;
  }

  private commandContext(
    item?: StudioItem,
    targets?: StudioItem[]
  ): CommandContext {
    const dashboard = this.current;
    const chosen = targets ?? (item ? [item] : this.selectedItems);
    const ids = chosen.map((target) => target.id);
    const primary = item ?? chosen.at(-1);
    return {
      policy: this.policy,
      canUndo: this.undoCount > 0,
      canRedo: this.redoCount > 0,
      item: primary,
      targets: chosen,
      alignTo: this.alignTo,
      canGroup: dashboard ? canGroup(dashboard, ids) : false,
      canUngroup:
        dashboard && primary ? canUngroup(dashboard, primary.id) : false,
      canEnter: primary ? isGroup(primary) : false,
      entered: this.enteredGroupId !== "",
      canConvert: primary?.kind === "widget" && this.showsValues(primary),
      matching: this.matchingOf(ids),
      canSelectAll: this.selectableIds.length > 0,
      canPaste: (this.clipboard?.items.length ?? 0) > 0,
      dirty: this.dirty,
      basic: this.isBasic,
      fillingRegions: this.basicStep === "widgets",
      splitting: this.splitting,
    };
  }

  /** Whether an Inklet draws the user's own values: no message, no example data, not hidden. */
  private showsValues(item: WidgetItem): boolean {
    const placed = withOffsets(this.current?.items ?? []);
    if (placed.find((one) => one.item.id === item.id)?.concealed) return false;
    const definition = this.widgets.find(({ id }) => id === item.widget.type);
    return definition !== undefined && !isAwaitingSource(item, definition);
  }

  private get selectedItems(): StudioItem[] {
    const items = this.current?.items ?? [];
    return this.selection.flatMap((id) => findItem(items, id) ?? []);
  }

  private get selectedItem(): StudioItem | undefined {
    return this.selectedItems.at(-1);
  }

  private get selectedDefinition(): WidgetDefinition | undefined {
    const item = this.selectedItem;
    return item?.kind === "widget"
      ? this.widgetVersions.definitionOf(item.widget)
      : undefined;
  }

  private runCommand(id: CommandId, item?: StudioItem): void {
    const command = commandById(id);
    const context = this.commandContext(item);
    if (command.isEnabled(context)) {
      command.run(context, this.commandActions);
    }
  }

  private onCommand(event: OdsEvent<"command">): void {
    const { id, itemId } = event.detail;
    const item = itemId
      ? findItem(this.current?.items ?? [], itemId)
      : undefined;
    this.runCommand(id, item);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    if (this.closesSheet(event)) {
      event.preventDefault();
      this.showPanel(undefined);
      return;
    }
    if (
      // Its focus can get lost, and the editor behind the dialog must not take the keys.
      this.settingsDialog ||
      isTypingTarget(event) ||
      isInPopup(event) ||
      usesEnter(event, this.focusSource.isPointer) ||
      this.view === "dashboards" ||
      this.view === "settings"
    ) {
      return;
    }
    const command = commandForKey(event, this.commandContext());
    if (!command) this.keepFromBrowser(event);
    if (!command || (this.view !== "design" && !command.anywhere)) return;
    event.preventDefault();
    if (event.repeat && command.ignoresRepeat?.(this.commandContext())) return;
    this.runCommand(command.id);
  };

  /** With nothing to select, Ctrl+A would otherwise mark the texts of the page. */
  private keepFromBrowser(event: KeyboardEvent): void {
    if (this.view !== "design" || this.isBasic) return;
    if (commandForKey(event)?.keepsKey) event.preventDefault();
  }

  // --- clipboard, order, nudging, zoom ------------------------------------------

  private copy(itemIds: string[]): void {
    const dashboard = this.current;
    if (!dashboard) return;
    this.clipboard = copyItems(dashboard, itemIds);
    writeClipboard(this.clipboard);
  }

  /** Cut is a copy and a delete, and one undo step. */
  private cut(itemIds: string[]): void {
    this.copy(itemIds);
    this.mutate((next) => {
      for (const itemId of itemIds) removeItem(next, itemId);
    });
    this.setSelection(this.selection.filter((id) => !itemIds.includes(id)));
  }

  private paste(): void {
    this.pasteWith({ delta: { x: COPY_OFFSET, y: COPY_OFFSET } });
  }

  /** Paste Here puts the copies at the pointer, in the container under it. */
  private pasteHere(): void {
    const point = this.menu?.point;
    const dashboard = this.current;
    if (!point || !dashboard) return;
    const forcedTarget = { parentId: this.containerUnder(point) };
    this.pasteWith({ anchor: point }, { forcedTarget });
  }

  private pasteWith(
    placement: PastePlacement,
    {
      forcedTarget,
      data = this.clipboard ?? readClipboard(),
    }: { forcedTarget?: PasteTarget; data?: ClipboardData } = {}
  ): void {
    const dashboard = this.current;
    if (!dashboard || !data) return;
    const target = forcedTarget ?? pasteTarget(dashboard, this.selection);
    if (this.isRefused(data.items, target.parentId)) return;
    const { parentId } = target;
    const parent = parentId ? findItem(dashboard.items, parentId) : undefined;
    const text = strings.structure;
    this.askAboutSettings({
      heading: text.pasteTitle,
      body: text.pasteBody,
      confirmLabel: strings.commands.paste,
      discarded: rulesLostIn(data.items, parent, data.source?.items),
      failure: text.pasteFailed,
      asked: this.askAboutPaste(dashboard),
      goOn: () => this.pasteAt(dashboard, data, target, placement),
    });
  }

  private pasteAt(
    dashboard: Dashboard,
    data: ClipboardData,
    target: PasteTarget,
    placement: PastePlacement
  ): void {
    if (
      this.widgetVersions.outdated([data]).length > 0 ||
      pasteNeedsPlaces(dashboard, data, target)
    ) {
      void this.pasteLater(dashboard, data, target, placement);
      return;
    }
    this.insert(this.widgetVersions.convert(data), target, placement);
  }

  /** Puts the elements in the dashboard, selects them and returns their ids. */
  private insert(
    data: ClipboardData,
    target: PasteTarget,
    placement: PastePlacement,
    bounds?: Record<string, ItemBounds>
  ): string[] {
    if (!this.current || this.isRefused(data.items, target.parentId)) return [];
    const waiting = this.askAboutPaste(this.current);
    let created: string[] = [];
    this.mutate((next) => {
      const parent = findItem(next.items, target.parentId ?? "");
      created =
        parent && isAutomatic(parent)
          ? pasteIntoLayout(next, data, target, this.primitives)
          : pasteItems(next, data, target, placement, this.primitives, bounds);
    });
    waiting.dashboard = this.current;
    waiting.round = this.layoutRound;
    if (created.length > 0) this.setSelection(created);
    return created;
  }

  /** Whether a container does not take the elements, and says why. */
  private isRefused(
    items: StudioItem[],
    containerId: string | undefined,
    isNew = false
  ): boolean {
    if (!this.current) return true;
    return this.refuse(
      insertionRefusal(this.current, items, containerId, this.primitives),
      isNew
    );
  }

  private refuse(refusal: Refusal | undefined, isNew = false): boolean {
    this.refusal = refusal ? refusalText(refusal, isNew) : "";
    return refusal !== undefined;
  }

  /** Where the layouts of a dashboard have put elements; `undefined` if nobody knows. */
  private async placesOf(
    hass: HomeAssistant,
    dashboard: Dashboard,
    itemIds: string[]
  ): Promise<Places | undefined> {
    try {
      return await askForPlaces(
        dashboard,
        itemIds,
        () => this.pictureOf(hass, dashboard),
        (containerId) => api.freeContainer(hass, dashboard, containerId)
      );
    } catch {
      return undefined;
    }
  }

  /**
   * Waits until the pointer is let go, and says whether nothing has opened or changed the view
   * since `openingRound`.
   */
  private async isEditorFree(openingRound: number): Promise<boolean> {
    // The undo step of a drag, and Escape, go back to where the drag began.
    await gesturesEnded();
    // A dialog that was asked for before that can have opened since then.
    const isBehindDialog = Boolean(this.settingsDialog ?? this.triedDashboard);
    return openingRound === this.openingRound && !isBehindDialog;
  }

  /**
   * Pastes what the backend has to look at first: what older versions of widgets made, if all
   * of it can be converted, and what an automatic layout has placed.
   */
  private async pasteLater(
    dashboard: Dashboard,
    data: ClipboardData,
    target: PasteTarget,
    placement: PastePlacement
  ): Promise<void> {
    const { openingRound: round, widgetVersions: versions } = this;
    const { restoreRound: restores } = this;
    const asked = this.askAboutPaste(dashboard);
    const needsPlaces = pasteNeedsPlaces(dashboard, data, target);
    const outdated = versions.outdated([data]);
    if (outdated.length > 0 && !(await this.askToConvert(outdated))) {
      this.error = strings.library.conversionFailed;
    }
    const placed = await this.placedForPaste(data, target);
    if (!(await this.isEditorFree(round))) {
      // Nobody waits for a paste in a dashboard that was left.
      const isSameEditing = asked.round === this.layoutRound;
      if (isSameEditing && this.isBeingEdited(dashboard.id)) {
        this.refusal = strings.structure.pasteFailed;
      }
      return;
    }
    if (versions.outdated([data]).length > 0) {
      this.error = versions.failure(data) ?? strings.library.conversionFailed;
      return;
    }
    // Places are about the dashboard as it was. A converted widget only must not follow an undo.
    const isWanted = needsPlaces
      ? this.isStillAsked(asked.dashboard, asked.round)
      : restores === this.restoreRound;
    if (!placed || !isWanted) {
      this.refusal = strings.structure.pasteFailed;
      return;
    }
    const created = this.insert(
      versions.convert(placed.data),
      target,
      placement,
      placed.bounds
    );
    this.noteDifferent(
      created.filter((_id, index) => placed.changed.has(data.items[index].id))
    );
  }

  /** What a paste is about: the same as those that wait or ask, unless something else changed. */
  private askAboutPaste(dashboard: Dashboard): AskedAbout {
    const { pasteAsked: before } = this;
    if (before && this.isStillAsked(before.dashboard, before.round)) {
      return before;
    }
    const asked = { dashboard, round: this.layoutRound };
    this.pasteAsked = asked;
    return asked;
  }

  /** Names the pasted elements that look different now than they did in their layout. */
  private noteDifferent(ids: string[]): void {
    if (ids.length === 0) return;
    const nameOf = (id: string): string[] => {
      const item = findItem(this.current?.items ?? [], id);
      return item ? [item.name] : [];
    };
    this.layoutNote = {
      names: ids.flatMap(nameOf),
      isCurrent: (items) => ids.some((id) => findItem(items, id)),
    };
  }

  /** The clipboard as an absolute container takes it, and where the layouts around that are. */
  private async placedForPaste(
    data: ClipboardData,
    target: PasteTarget
  ): Promise<PlacedClipboard | undefined> {
    const { hass, current } = this;
    if (!hass || !current) return undefined;
    if (!pasteNeedsPlaces(current, data, target)) {
      return { data, changed: new Set() };
    }
    const { source } = data;
    const ids = data.items.map(({ id }) => id);
    const [taken, around] = await Promise.all([
      source && this.placesOf(hass, source, ids),
      target.parentId ? this.placesOf(hass, current, []) : undefined,
    ]);
    if ((source && !taken) || (target.parentId && !around)) return undefined;
    return {
      data: taken ? withPlaces(data, taken) : data,
      bounds: around?.bounds,
      changed: new Set(taken?.freed.flatMap(({ changed }) => changed)),
    };
  }

  private duplicate(itemIds: string[]): void {
    const { items } = this.current ?? { items: [] };
    for (const id of itemIds) {
      const found = locate(items, id);
      if (found && this.isRefused([found.item], found.parent?.id)) return;
    }
    let created: string[] = [];
    this.mutate((next) => {
      created = duplicateItems(next, itemIds, this.primitives);
    });
    if (created.length > 0) this.setSelection(created);
  }

  private arrange(
    itemIds: string[],
    how: "front" | "back" | "up" | "down"
  ): void {
    if (how === "up" || how === "down") {
      this.step(itemIds, how);
      return;
    }
    this.mutate((next) => {
      if (how === "front") bringToFront(next, itemIds);
      if (how === "back") sendToBack(next, itemIds);
    });
  }

  /** Moves elements one place in the list of elements, and says where the last one is. */
  private step(itemIds: string[], direction: "up" | "down"): void {
    this.mutateInBurst(`step ${itemIds}`, (next) =>
      stepItems(next, itemIds, direction)
    );
    this.announcePlace(itemIds.at(-1) ?? "");
  }

  /** Says which place an element has in the list of elements, for a screen reader. */
  private announcePlace(id: string): void {
    const items = this.current?.items ?? [];
    const position = listPosition(items, id);
    const name = findItem(items, id)?.name;
    if (!position || name === undefined) return;
    const { place, count } = position;
    this.moveMessage = strings.structure.position(name, place, count);
  }

  /** What the backend measured for an item in the last render. */
  private measured = (item: StudioItem): ItemBounds | undefined =>
    this.preview?.itemBounds[item.id];

  private get arrangeOptions(): ArrangeOptions {
    return {
      target: this.alignTo,
      measure: this.measured,
      movable: (item) => itemLocks(item, this.primitives).position.length === 0,
    };
  }

  /** One undo step for the moves, unless there is nothing to move. */
  private applyArrangement(moves: Move[]): void {
    if (moves.length === 0) return;
    this.mutate((next) => applyMoves(next, moves, this.primitives));
  }

  private align(itemIds: string[], edge: AlignEdge): void {
    if (!this.current) return;
    this.applyArrangement(
      planAlign(this.current, itemIds, edge, this.arrangeOptions)
    );
  }

  private distribute(itemIds: string[], direction: DistributeAxis): void {
    if (!this.current) return;
    this.applyArrangement(
      planDistribute(this.current, itemIds, direction, this.arrangeOptions)
    );
  }

  /** What a selection can be matched to in size: the element that was selected first. */
  private matchingOf(itemIds: string[]): SizeMatching | undefined {
    const { current: dashboard, preview, widgets, primitives, policy } = this;
    if (!dashboard) return undefined;
    return sizeMatching(
      { dashboard, preview, widgets, primitives, policy },
      itemIds
    );
  }

  private matchSize(itemIds: string[], side: MatchedSide): void {
    const resized = this.matchingOf(itemIds)?.plan(side) ?? [];
    this.mutate((next) => {
      for (const item of resized) replaceItem(next, item);
    });
  }

  /** Everything that can be selected together where the user edits. */
  private get selectableIds(): string[] {
    if (!this.current) return [];
    return selectableIds(this.current, this.enteredGroupId || undefined);
  }

  private onAlignTargetChange(event: OdsEvent<"align-target-change">): void {
    this.alignTo = event.detail.target;
  }

  /** The last change of a burst of key presses, and the dashboard that it left. */
  private burst?: { name: string; at: number; left: Dashboard };

  /**
   * A burst of key presses is one undo step: only its first change is recorded. A key that is
   * held down is one burst, although it waits a moment before it repeats.
   */
  private mutateInBurst(
    name: string,
    mutator: (dashboard: Dashboard) => void,
    isHeld = false
  ): void {
    const { burst, current: before } = this;
    const isGoingOn =
      burst?.name === name &&
      burst.left === before &&
      (isHeld || Date.now() - burst.at <= NUDGE_BURST_MS);
    this.mutate(mutator, true, !isGoingOn);
    const { current: left } = this;
    if (left && left !== before) this.burst = { name, at: Date.now(), left };
  }

  private nudge(
    itemIds: string[],
    direction: Direction,
    snapped: boolean
  ): void {
    const dashboard = this.current;
    if (!dashboard) return;
    if (dashboard.layout) {
      this.moveToNeighbour(itemIds[0], dashboard.layout, direction);
      return;
    }
    if (itemIds.every((id) => this.policy.isInOrder(id))) {
      const isEarlier = direction === "left" || direction === "up";
      this.step(itemIds, isEarlier ? "up" : "down");
      return;
    }
    const step = snapped ? this.snappedStep(dashboard, itemIds, direction) : 1;
    const { dx, dy } = nudgeVector(direction, step);
    this.mutateInBurst(`nudge ${itemIds}`, (next) => {
      nudgeItems(
        next,
        itemIds,
        dx,
        dy,
        workingArea(next),
        this.isMovable,
        this.primitives
      );
    });
  }

  private readonly isMovable = (item: StudioItem): boolean =>
    itemLocks(item, this.primitives).position.length === 0;

  /** Shift and an arrow go to the next column, unless snapping is off. */
  private snappedStep(
    dashboard: Dashboard,
    itemIds: string[],
    direction: Direction
  ): number {
    if (!this.snapEnabled) return dashboard.display.snapSize;
    return snappedStep(
      dashboard,
      itemIds,
      direction,
      ({ id }) => this.preview?.itemBounds[id],
      this.isMovable
    );
  }

  private zoom(how: "in" | "out" | "reset"): void {
    if (how === "reset") {
      this.canvas?.resetView();
      return;
    }
    this.viewport = zoomStep(this.viewport, how === "in" ? 1 : -1);
  }

  // --- context menus -------------------------------------------------------------

  private closeMenu(): void {
    this.menu = undefined;
  }

  private menuLayout(source: "canvas" | "tree" | "empty"): MenuLayout {
    if (source === "empty") return EMPTY_CANVAS_MENU;
    return source === "tree" ? TREE_MENU : CANVAS_MENU;
  }

  private onContextMenu(event: OdsEvent<"context-menu">): void {
    const { source, itemId, clientX, clientY, point } = event.detail;
    const dashboard = this.current;
    if (!dashboard) return;
    if (itemId && !this.selection.includes(itemId)) this.selectItem(itemId);
    if (!itemId && source === "empty") this.clearSelection();
    const item = itemId ? findItem(dashboard.items, itemId) : undefined;
    const targets = item ? this.targetsForMenu(item) : [];
    const context = this.commandContext(item, targets);
    const entries = menuEntries(
      this.menuLayout(source),
      context,
      isMacPlatform()
    );
    if (entries.length === 0) return;
    this.menu = {
      ...this.menuPosition(clientX, clientY, entries),
      label: item?.name ?? strings.canvas.menuLabel,
      entries,
      itemId,
      point,
    };
  }

  /** A menu opened on a selected element acts on the whole selection. */
  private targetsForMenu(item: StudioItem): StudioItem[] {
    return this.selection.includes(item.id) ? this.selectedItems : [item];
  }

  /** Puts a menu at the pointer, moved back inside the panel when it would overflow. */
  private menuPosition(
    clientX: number,
    clientY: number,
    entries: MenuEntry[]
  ): { x: number; y: number } {
    const host = this.getBoundingClientRect();
    const height =
      entries.length * MENU_ROW +
      entries.filter((entry) => entry.separatorBefore).length * MENU_SEPARATOR +
      MENU_MARGIN * 2;
    const x = clientX - host.left;
    const y = clientY - host.top;
    return {
      x:
        x + MENU_WIDTH + MENU_MARGIN > host.width
          ? Math.max(MENU_MARGIN, x - MENU_WIDTH)
          : x,
      y:
        y + height + MENU_MARGIN > host.height
          ? Math.max(MENU_MARGIN, host.height - height - MENU_MARGIN)
          : y,
    };
  }

  private onMenuSelect(event: OdsEvent<"menu-select">): void {
    const menu = this.menu;
    this.closeMenu();
    if (!menu || !this.current) return;
    const item = menu.itemId
      ? findItem(this.current.items, menu.itemId)
      : undefined;
    if (!isCommandId(event.detail.id)) return;
    const command = commandById(event.detail.id);
    const context = {
      ...this.commandContext(item, item ? this.targetsForMenu(item) : []),
      template: menu.template,
    };
    if (!command.isEnabled(context)) return;
    // Paste Here reads the pointer position the menu was opened at.
    this.menu = menu;
    command.run(context, this.commandActions);
    this.menu = undefined;
  }

  private renderMenu(): TemplateResult | typeof nothing {
    const menu = this.menu;
    if (!menu) return nothing;
    return html`
      <div
        class="menu-scrim"
        @pointerdown=${this.closeMenu}
        @contextmenu=${this.dismissMenu}
      ></div>
      <div
        class="menu-layer"
        style=${styleMap({ left: `${menu.x}px`, top: `${menu.y}px` })}
      >
        <ods-context-menu
          .entries=${menu.entries}
          .label=${menu.label}
          @menu-select=${this.onMenuSelect}
          @menu-close=${this.closeMenu}
        ></ods-context-menu>
      </div>
    `;
  }

  private dismissMenu(event: Event): void {
    event.preventDefault();
    this.closeMenu();
  }

  private renderShortcutsDialog(): TemplateResult | typeof nothing {
    if (!this.shortcutsOpen) return nothing;
    return html`
      <ods-shortcuts-dialog
        .basic=${this.isBasic}
        @shortcuts-close=${() => {
          this.shortcutsOpen = false;
        }}
      ></ods-shortcuts-dialog>
    `;
  }

  private schedulePreview(): void {
    if (this.previewTimer) window.clearTimeout(this.previewTimer);
    this.previewTimer = window.setTimeout(
      () => void this.composePreview(),
      PREVIEW_DELAY_MS
    );
  }

  /** Compose again, a moment later, when a state the expressions read has changed. */
  private refreshOnStateChange(previous: HomeAssistant | undefined): void {
    const dependencies = this.preview?.dependencies;
    if (
      !dependencies ||
      !dependenciesChanged(dependencies, previous?.states, this.hass?.states)
    ) {
      return;
    }
    if (this.stateTimer) window.clearTimeout(this.stateTimer);
    this.stateTimer = window.setTimeout(
      () => void this.composePreview(),
      STATE_REFRESH_DELAY_MS
    );
  }

  /** A preview that reads the clock is composed again every minute. */
  private scheduleClockRefresh(): void {
    if (this.clockTimer) window.clearTimeout(this.clockTimer);
    if (!this.preview?.dependencies.usesTime) return;
    this.clockTimer = window.setTimeout(
      () => void this.composePreview(),
      CLOCK_REFRESH_MS
    );
  }

  private async composePreview(): Promise<void> {
    if (!this.hass || !this.current) return;
    this.error = "";
    this.hasPreviewFailed = false;
    const request = ++this.previewRequest;
    const composedFrom = structuredClone(this.current);
    try {
      const result = await api.composePreview(this.hass, composedFrom);
      if (request === this.previewRequest) {
        this.keepClosedWarnings(composedFrom.id, result.warnings);
        this.preview = { ...result, composedFrom };
        this.scheduleClockRefresh();
      }
    } catch (error) {
      this.error = messageFrom(error, strings.app.previewFailed);
      if (request === this.previewRequest) this.hasPreviewFailed = true;
    }
  }
  /** The open dashboard gets a new picture. Nothing in it changes, so it stays saved. */
  private readonly drawAgainFor = (deviceId: string): void => {
    if (this.current?.display.deviceId === deviceId) void this.composePreview();
  };
  private changeTab(tab: EditorTab): void {
    if (tab === this.view) return;
    this.leaveYaml(() => this.setEditorView(tab));
  }
  private setEditorView(view: EditorTab): void {
    this.show(view);
    if (view === "code" && !this.preview) void this.composePreview();
  }
  private selectItem(itemId: string): void {
    if (!itemId) {
      this.clearSelection();
      return;
    }
    this.setSelection([itemId]);
  }
  /** Nothing is selected: no element, and no region of a basic dashboard either. */
  private clearSelection(): void {
    this.setSelection([]);
    this.selectedRegionId = "";
    this.moveMessage = "";
  }
  private setSelection(ids: string[]): void {
    const same =
      ids.length === this.selection.length &&
      ids.every((id, index) => id === this.selection[index]);
    if (!same) {
      this.selection = ids;
      this.refusal = "";
    }
    const main = ids.at(-1);
    const dashboard = this.current;
    if (this.enteredGroupId && main && dashboard) {
      const stillInside =
        locate(dashboard.items, main) && this.isInsideEntered(dashboard, main);
      if (!stillInside) this.enteredGroupId = "";
    }
  }
  private keepExistingSelection(dashboard: Dashboard): void {
    const kept = this.selection.filter((id) => findItem(dashboard.items, id));
    if (kept.length !== this.selection.length) this.selection = kept;
    if (dashboard.mode === "basic") this.keepSelectedRegion(dashboard);
    if (
      this.enteredGroupId &&
      !findItem(dashboard.items, this.enteredGroupId)
    ) {
      this.enteredGroupId = "";
    }
  }
  /** Whether an item is the entered group or lies in it (or is that group's ancestor). */
  private isInsideEntered(dashboard: Dashboard, id: string): boolean {
    const entered = this.enteredGroupId;
    if (!entered) return true;
    const chain = [id, ...ancestorIds(dashboard, id)];
    return (
      chain.includes(entered) || ancestorIds(dashboard, entered).includes(id)
    );
  }
  /** The old picture does not fit a display of another size. */
  private showNewCanvas(): void {
    this.preview = undefined;
    void this.composePreview();
  }
  /** Shows the whole display once its canvas is there, when the view is for another size. */
  private fitNewCanvas(): void {
    const { canvas, current, viewedDisplay: viewed } = this;
    if (!canvas || !current) return;
    if (viewed && hasSameCanvas(viewed, current.display)) return;
    this.viewedDisplay = current.display;
    canvas.resetView();
    requestAnimationFrame(() => this.canvas?.fitView());
  }

  // --- the YAML tab ----------------------------------------------------------

  /** The YAML of the dashboard as it is now, which a big one takes a moment to write. */
  private get appliedYaml(): string {
    const { current } = this;
    if (!current) return "";
    if (this.yamlCache?.dashboard !== current) {
      this.yamlCache = { dashboard: current, text: dashboardYaml(current) };
    }
    return this.yamlCache.text;
  }

  private onYamlChange(event: OdsEvent<"yaml-change">): void {
    const { text } = event.detail;
    if (!this.current) return;
    const name = this.yamlDraft?.name ?? this.current.name;
    const isChanged = text !== this.appliedYaml;
    this.yamlProblem = undefined;
    this.yamlDraft = isChanged ? { text, name } : undefined;
  }

  /** Lets the browser ask before a reload loses the edited YAML, and only then. */
  private guardYamlDraft(): void {
    // An answer can still come after the panel is gone.
    if (this.yamlDraft && this.isConnected) {
      window.addEventListener("beforeunload", this.onBeforeUnload);
    } else {
      window.removeEventListener("beforeunload", this.onBeforeUnload);
    }
  }

  private onBeforeUnload = (event: BeforeUnloadEvent): void => {
    event.preventDefault();
  };

  /** Forgets the edited YAML, and an attempt to apply it that is on its way. */
  private closeYaml(): void {
    this.yamlRound += 1;
    this.yamlDraft = undefined;
    this.yamlProblem = undefined;
    this.applyingYaml = false;
    this.leavingYaml = undefined;
  }

  /** Goes on with `next`, after asking what to do with YAML that is not applied yet. */
  private leaveYaml(next: () => void): void {
    if (this.applyingYaml) return;
    if (this.yamlDraft) this.leavingYaml = next;
    else next();
  }

  private stayInYaml(): void {
    this.leavingYaml = undefined;
  }

  private leaveWithoutYaml(): void {
    const next = this.leavingYaml;
    this.closeYaml();
    next?.();
  }

  private leaveWithYaml(): void {
    const next = this.leavingYaml;
    this.leavingYaml = undefined;
    if (next) void this.applyYaml(next);
  }

  private showDesign(): void {
    this.setEditorView("design");
    void this.focusPage();
  }

  private onYamlApply(): void {
    void this.applyYaml(() => this.showDesign());
  }

  /** Checks the edited YAML and puts it in the dashboard; a failure changes nothing. */
  private async applyYaml(
    next: () => void,
    choices?: ImportChoices
  ): Promise<void> {
    const { hass, current, yamlDraft: draft } = this;
    if (!hass || !current || !draft || this.applyingYaml) return;
    this.yamlRound += 1;
    const round = this.yamlRound;
    const isWanted = (): boolean => round === this.yamlRound;
    this.applyingYaml = true;
    this.yamlProblem = undefined;
    try {
      const file = await readDashboardFile(yamlFile(draft.text));
      const { design, report } = await api.readDashboardFile(
        hass,
        file,
        choices,
        current.mode
      );
      const addresses = choices
        ? []
        : await this.addressesToReview(hass, current, report.webAddresses);
      if (!isWanted()) return;
      if (addresses.length > 0) {
        this.importing = {
          into: "yaml",
          report: onlyAddresses(addresses),
          next,
        };
      } else {
        this.closeYaml();
        if (!changesNothing(file, current, draft.name)) {
          this.takeYaml(design, draft);
        }
        next();
      }
    } catch (error) {
      if (isWanted()) this.yamlProblem = yamlProblem(error);
    } finally {
      if (isWanted()) this.applyingYaml = false;
    }
  }

  /** The user knows the addresses the dashboard has: its picture loads them already. */
  private async addressesToReview(
    hass: HomeAssistant,
    current: Dashboard,
    addresses: WebAddress[]
  ): Promise<WebAddress[]> {
    if (addresses.length === 0) return [];
    try {
      const content = dashboardContent(current);
      const { report } = await api.readDashboardFile(hass, content);
      return unknownAddresses(addresses, report.webAddresses);
    } catch {
      return addresses;
    }
  }

  /** One undo step, like any other change; nothing is saved. */
  private takeYaml(design: DashboardDesign, draft: YamlDraft): void {
    const before = this.current?.display;
    this.changeDocument((next) => applyDesign(next, design, draft.name));
    if (before?.deviceId && !this.current?.display.deviceId) {
      this.showNotice(strings.yaml.displayUnlinked);
    }
  }

  private renderLeaveYamlDialog(): TemplateResult | typeof nothing {
    if (!this.leavingYaml) return nothing;
    const text = strings.yaml;
    return html`
      <ods-confirm-dialog
        eyebrow=${text.title}
        heading=${text.leaveTitle}
        body=${text.leaveBody}
        cancelLabel=${strings.conflict.keepEditing}
        discardLabel=${text.discard}
        confirmLabel=${strings.common.apply}
        @confirm-accept=${this.leaveWithYaml}
        @confirm-discard=${this.leaveWithoutYaml}
        @confirm-cancel=${this.stayInYaml}
      ></ods-confirm-dialog>
    `;
  }

  private renderYaml(): TemplateResult {
    return html`
      <ods-yaml-view
        .text=${this.yamlDraft?.text ?? this.appliedYaml}
        .pending=${this.yamlDraft !== undefined}
        .busy=${this.applyingYaml}
        .problem=${this.yamlProblem}
        @yaml-change=${this.onYamlChange}
        @yaml-apply=${this.onYamlApply}
        @yaml-cancel=${this.showDesign}
      ></ods-yaml-view>
      ${this.renderLeaveYamlDialog()}
    `;
  }

  // --- adding elements -------------------------------------------------------

  /** An element of the library centred on a display point, if this version knows it. */
  private newItem(
    value: string,
    x: number,
    y: number,
    dashboard: Dashboard
  ): StudioItem | undefined {
    const template = this.templates.find(templateIdOf(value) ?? "");
    if (template) return templateStandIn(dashboard, template, { x, y });
    const [kind, type] = value.split(":");
    if (!type) return undefined;
    if (kind === "container") return createContainerItem(dashboard, x, y);
    if (kind === "widget") {
      const definition = this.widgets.find((widget) => widget.id === type);
      return definition
        ? createWidgetItem(definition, x, y, dashboard)
        : undefined;
    }
    return createPrimitiveItem(this.primitives, type, x, y, dashboard);
  }

  private createFromCatalog(
    value: string,
    x: number,
    y: number,
    dashboard: Dashboard
  ): StudioItem | undefined {
    const [kind, type] = value.split(":");
    if (type === DEBUG_GRID_TYPE && this.selectExistingGrid(dashboard)) {
      return undefined;
    }
    const item = this.newItem(value, x, y, dashboard);
    if (!item && kind === "primitive" && type) {
      this.error = strings.app.unsupportedPrimitive(type);
    }
    return item;
  }

  /** A dashboard has one debug grid: adding another selects the one it has. */
  private selectExistingGrid(dashboard: Dashboard): boolean {
    const grid = allItems(dashboard.items).find(isDebugGrid);
    if (!grid) return false;
    this.selectItem(grid.id);
    return true;
  }

  /** Adds a catalog item centred on a display point, inside `parentId` when given. */
  private addAt(value: string, x: number, y: number, parentId?: string): void {
    const dashboard = this.current;
    if (!dashboard) return;
    const added = this.createFromCatalog(value, x, y, dashboard);
    if (!added) return;
    if (!parentId && this.snapEnabled) pullToColumns(added, dashboard);
    const { itemBounds: pictured = {} } = this.preview ?? {};
    const bounds = canvasFrames(dashboard.items, pictured);
    this.mutate((next) =>
      insertOnDisplay(next, added, parentId, this.primitives, bounds)
    );
    this.selectItem(added.id);
    this.announcePlace(added.id);
    // The new element has no measured size yet; ask for it now, not after the usual delay,
    // so resizing it right away works from the real size.
    void this.composePreview();
  }
  private addFromCatalog(value: string): void {
    if (!this.current) return;
    if (this.isBasic) {
      this.addToRegion(value, this.selectedRegionId);
      return;
    }
    const templateId = templateIdOf(value);
    if (templateId !== undefined) {
      void this.insertTemplate(templateId, this.clickedSpot(this.current));
      return;
    }
    const { x, y } = catalogCascadePosition(this.current, this.usesSnapSize);
    const { parentId, afterId } = pasteTarget(this.current, this.selection);
    const parent = findItem(this.current.items, parentId ?? "");
    // A debug grid covers the display, so it does not belong in a container.
    const isDebugGrid = value === `primitive:${DEBUG_GRID_TYPE}`;
    if (parent && isAutomatic(parent) && !isDebugGrid) {
      const added = this.createFromCatalog(value, x, y, this.current);
      if (added) {
        this.addToLayout(
          added,
          parent.id,
          afterId ? { id: afterId, edge: "after" } : undefined
        );
      }
      return;
    }
    this.addAt(value, x, y);
  }

  /** Adds a new element to a container that arranges its elements, the last one by default. */
  private addToLayout(
    added: StudioItem,
    containerId: string,
    beside?: InsertionSlot["beside"]
  ): void {
    if (this.isRefused([added], containerId, true)) return;
    const arrival = newArrival(added, this.widgets);
    this.mutate((next) => {
      const index =
        beside && slotBeside(next.items, beside.id, beside.edge)?.index;
      insertAt(next, [arrival], containerId, index, this.primitives);
    });
    this.selectItem(added.id);
    this.announcePlace(added.id);
    void this.composePreview();
  }
  private dropFromCatalog(
    value: string,
    clientX: number,
    clientY: number
  ): void {
    const dashboard = this.current;
    const point = this.canvas?.displayPointAt(clientX, clientY);
    if (!dashboard || !point) return;
    if (this.isBasic) {
      this.addToRegion(value, this.regionAtPoint(point));
      return;
    }
    const place = this.catalogPlace(
      value,
      this.catalogPoint(dashboard, point, this.snapEnabled)
    );
    if (!place) return;
    if (place.kind === "refused") {
      this.refuse(place.refusal, true);
      return;
    }
    const { containerId } = place;
    const isRounded = containerId ? this.snapEnabled : this.usesSnapSize;
    const { x, y } = this.catalogPoint(dashboard, point, isRounded);
    const templateId = templateIdOf(value);
    if (templateId !== undefined) {
      const spot = this.droppedSpot(dashboard, place, { x, y });
      void this.insertTemplate(templateId, spot);
      return;
    }
    const container = findItem(dashboard.items, containerId ?? "");
    if (!containerId || !container || !isAutomatic(container)) {
      this.addAt(value, x, y, containerId);
      return;
    }
    const added = this.createFromCatalog(value, x, y, dashboard);
    // Without a picture of the layout nobody knows a better place than the end.
    const beside = place.kind === "layout" ? place.slot.beside : undefined;
    if (added) this.addToLayout(added, containerId, beside);
  }

  /** Whether elements directly on the display snap to pixels, and not to columns. */
  private get usesSnapSize(): boolean {
    const { current, snapEnabled } = this;
    return snapEnabled && !(current && columnLines(current.display));
  }

  /** Where on the display an element of the library goes when it is let go at a point. */
  private catalogPoint(
    dashboard: Dashboard,
    point: Offset,
    isRounded: boolean
  ): Offset {
    const area = workingArea(dashboard);
    return {
      x: clamp(
        snapToGrid(point.x, dashboard, isRounded),
        area.x,
        area.x + area.width - 1
      ),
      y: clamp(
        snapToGrid(point.y, dashboard, isRounded),
        area.y,
        area.y + area.height - 1
      ),
    };
  }

  /** What letting go of an element of the library does at a point of the display. */
  private catalogPlace(value: string, point: Offset): DropPlace | undefined {
    const { current, canvas } = this;
    const item = current && this.newItem(value, point.x, point.y, current);
    if (!item || !canvas) return undefined;
    const place = canvas.dropPlaceAt(item, point);
    // A debug grid covers the display, so it does not belong in a layout.
    const isDebugGrid = value === `primitive:${DEBUG_GRID_TYPE}`;
    return isDebugGrid && place.kind !== "absolute"
      ? { kind: "absolute" }
      : place;
  }

  // --- the basic editor --------------------------------------------------------

  private get isBasic(): boolean {
    return this.current?.mode === "basic";
  }

  private regionAtPoint(point: { x: number; y: number }): string {
    if (!this.layoutFrames) return "";
    return regionIdAtPoint(this.layoutFrames, point) ?? "";
  }

  /** Asks the backend where the cells and regions are, whenever the grid or display changes. */
  private async refreshLayoutFrames(): Promise<void> {
    const dashboard = this.current;
    const own = dashboard?.layout;
    if (!this.hass || !dashboard || !own) {
      this.layoutFrames = undefined;
      this.layoutKey = "";
      return;
    }
    const { width, height, padding } = dashboard.display;
    if (this.layoutDraft && !isDraftOf(this.layoutDraft, dashboard)) {
      this.layoutDraft = undefined;
    }
    const draft = this.layoutDraft?.layout;
    if (draft && this.asksForDraft) return;
    const layout = draft ?? own;
    const key = JSON.stringify([width, height, padding, layout]);
    if (key === this.layoutKey || dashboard === this.layoutFailedFor) return;
    this.asksForDraft = draft !== undefined;
    this.layoutKey = key;
    this.layoutFailedFor = undefined;
    const request = (this.layoutRequest += 1);
    // The regions stay until the new ones come, but not on a display of another size.
    const area = [width, height, padding].join();
    if (area !== this.layoutArea) this.layoutFrames = undefined;
    this.layoutArea = area;
    try {
      const frames = await api.layoutFrames(
        this.hass,
        dashboard.display,
        layout
      );
      if (request === this.layoutRequest) {
        this.layoutFrames = { ...frames, layout };
      }
    } catch (error) {
      if (request !== this.layoutRequest) return;
      this.layoutKey = "";
      // The drag goes on with the regions as they were. What is dropped is asked for again.
      if (this.layoutDraft) return;
      this.layoutFrames = undefined;
      this.layoutFailedFor = this.current;
      this.error = messageFrom(error, strings.app.previewFailed);
    } finally {
      if (draft) {
        this.asksForDraft = false;
        if (this.layoutDraft?.layout !== draft) void this.refreshLayoutFrames();
      }
    }
  }

  private onDividerDrag(event: OdsEvent<"divider-drag">): void {
    const { layout } = event.detail;
    const { layoutDraft: before, current } = this;
    if (layout && current) {
      const placed = before ? before.placed : this.layoutFrames;
      if (!before) this.endDraftWithPress();
      this.layoutDraft = { layout, of: current, placed };
      return;
    }
    this.dropLayoutDraft();
  }

  private dropLayoutDraft(): void {
    if (!this.layoutDraft) return;
    this.layoutFrames = this.layoutDraft.placed;
    this.layoutDraft = undefined;
  }

  /** Also when the dividers left the page during the drag, so that nobody hears them. */
  private endDraftWithPress(): void {
    const press = new AbortController();
    const end = (): void => {
      press.abort();
      this.dropLayoutDraft();
    };
    for (const type of ["pointerup", "pointercancel"]) {
      window.addEventListener(type, end, { signal: press.signal });
    }
  }

  /** The regions stay as the last draft had them until the backend has placed the new layout. */
  private onDividerMove(event: OdsEvent<"divider-move">): void {
    const { layout, press } = event.detail;
    this.layoutDraft = undefined;
    const change = (next: Dashboard): void => {
      next.layout = layout;
    };
    if (press) {
      this.mutateInBurst(`divider ${press.divider}`, change, press.isHeld);
    } else {
      this.mutate(change);
    }
  }

  /** The widget goes to the chosen region, or to the first free one. */
  private addToRegion(value: string, chosenRegionId: string): void {
    const dashboard = this.current;
    const layout = dashboard?.layout;
    const [kind, type] = value.split(":");
    const definition = this.widgets.find((widget) => widget.id === type);
    if (!dashboard || !layout || kind !== "widget" || !definition) return;
    const regionId = regionForNewWidget(dashboard, layout, chosenRegionId);
    if (!regionId) {
      this.showNotice(strings.basic.noEmptyRegion);
      return;
    }
    const frame = this.layoutFrames?.regions.find(({ id }) => id === regionId);
    this.mutate((next) => placeWidget(next, definition, regionId, frame));
    this.selectRegion(regionId);
    void this.composePreview();
  }

  private selectRegion(regionId: string): void {
    const widget = this.current && widgetInRegion(this.current, regionId);
    this.setSelection(widget ? [widget.id] : []);
    this.selectedRegionId = regionId;
    this.moveMessage = "";
  }

  private onRegionMove(event: OdsEvent<"region-move">): void {
    this.moveToRegion(event.detail.itemId, event.detail.regionId);
  }

  private moveToNeighbour(
    itemId: string,
    layout: GridLayout,
    direction: Direction
  ): void {
    const widget =
      this.current && widgetsOf(this.current).find(({ id }) => id === itemId);
    const from = widget?.region;
    const neighbour = from && neighbourOf(layout, from, direction);
    if (neighbour) this.moveToRegion(itemId, neighbour);
  }

  /** Puts a widget into another region, where it stays selected, and says what moved. */
  private moveToRegion(itemId: string, regionId: string): void {
    const before = this.current;
    if (!before?.layout) return;
    this.mutate((next) => moveWidget(next, itemId, regionId));
    if (this.current === before) return;
    this.selectRegion(regionId);
    this.moveMessage = this.describeMove(before, itemId, regionId);
    void this.composePreview();
  }

  private describeMove(
    before: Dashboard,
    itemId: string,
    regionId: string
  ): string {
    const widget = widgetsOf(before).find(({ id }) => id === itemId);
    if (!before.layout || !widget) return "";
    const to = letterOfRegion(before.layout, regionId);
    const other = widgetInRegion(before, regionId);
    if (!other) return strings.basic.movedTo(widget.name, to);
    const from = letterOfRegion(before.layout, widget.region);
    return strings.basic.swapped(widget.name, to, other.name, from);
  }

  private onBasicStepChange(event: OdsEvent<"basic-step-change">): void {
    this.basicStep = event.detail.step;
  }

  private onRegionSelect(event: OdsEvent<"region-select">): void {
    this.selectRegion(event.detail.regionId);
  }

  /** Changes the layout, after asking when it has no region for some of the widgets. */
  private changeLayout(change: LayoutChange): void {
    if (!this.current) return;
    const leftOut = change.change(structuredClone(this.current));
    if (leftOut.length > 0) {
      this.pendingLayout = { ...change, leftOut };
      return;
    }
    this.applyLayoutChange(change);
  }

  private applyLayoutChange({ change, select }: LayoutChange): void {
    const before = this.current?.layout;
    this.mutate(change);
    const layout = this.current?.layout;
    if (!this.current || !layout || !before) return;
    if (select) {
      this.selectRegion(select(before, layout) ?? "");
    } else {
      this.keepExistingSelection(this.current);
    }
    void this.composePreview();
  }

  private confirmLayoutChange(): void {
    const pending = this.pendingLayout;
    this.pendingLayout = undefined;
    if (pending) this.applyLayoutChange(pending);
  }

  private cancelLayoutChange(): void {
    this.pendingLayout = undefined;
  }

  /** After the layout changed, the selected region is the one the selected widget is in. */
  private keepSelectedRegion(dashboard: Dashboard): void {
    const selected = widgetsOf(dashboard).find(
      (widget) => widget.id === this.selectedItemId
    );
    const regionId = selected?.region ?? this.selectedRegionId;
    const { layout } = dashboard;
    const remains = layout && regionIdsOf(layout).includes(regionId);
    this.selectRegion(remains ? regionId : "");
  }

  private onRegionsMerge(event: OdsEvent<"regions-merge">): void {
    const { rectangle } = event.detail;
    this.changeLayout({
      change: (next) => mergeRegionsIn(next, rectangle),
      select: (_before, after) => regionAt(after, rectangle)?.id,
    });
  }

  private onRegionBreakUp(event: OdsEvent<"region-break-up">): void {
    const { regionId } = event.detail;
    this.changeLayout({
      change: (next) => breakUpRegionIn(next, regionId),
      select: (before, after) => regionInPlaceOf(before, after, regionId),
    });
  }

  /** The region that the Layout tab offers to split, once the backend has placed it. */
  private get splitting(): SplitChoice | undefined {
    const { current, layoutFrames, layoutLimits, selectedRegionId } = this;
    const { layout, display } = current ?? {};
    if (!layout || !display || !layoutFrames || !layoutLimits) return undefined;
    if (this.basicStep !== "layout" || !selectedRegionId) return undefined;
    const { maxSplits } = layoutLimits;
    const refusalOf = (direction: CutDirection): SplitRefusal | undefined =>
      splitRefusal(
        layoutFrames,
        display,
        maxSplits,
        selectedRegionId,
        direction
      );
    return {
      letter: letterOfRegion(layout, selectedRegionId),
      refusals: { columns: refusalOf("columns"), rows: refusalOf("rows") },
    };
  }

  private splitSelectedRegion(direction: CutDirection): void {
    const { current, layoutFrames, selectedRegionId } = this;
    // The room is that of the layout before, until the backend has placed this one.
    const placed = JSON.stringify(layoutFrames?.layout);
    if (placed !== JSON.stringify(current?.layout)) return;
    this.changeLayout({
      change: (next) => {
        splitRegionIn(next, selectedRegionId, direction);
        return [];
      },
    });
  }

  private onGridChange(event: OdsEvent<"grid-change">): void {
    const { columns, rows, gap } = event.detail;
    const change = (next: Dashboard): WidgetItem[] => {
      const layout = next.layout;
      if (!layout) return [];
      if (gap !== undefined) setGapIn(next, gap);
      return resizeGridIn(next, {
        columns: columns ?? layout.columns,
        rows: rows ?? layout.rows,
      });
    };
    this.changeLayout({ change });
  }

  private onReadyMadePick(event: OdsEvent<"ready-made-pick">): void {
    const { layout } = event.detail;
    const current = this.current?.layout;
    if (!current || matchingLayout(current) === layout) return;
    this.changeLayout({ change: (next) => applyReadyMade(next, layout) });
  }

  // --- groups ----------------------------------------------------------------

  private groupSelection(itemIds: string[]): void {
    if (!this.current) return;
    const refusal = groupRefusal(
      this.current,
      itemIds,
      this.primitives,
      this.measured
    );
    if (this.refuse(refusal)) return;
    let groupId: string | undefined;
    this.mutate((next) => {
      groupId = groupItems(next, itemIds, this.measured);
    });
    if (groupId) this.selectItem(groupId);
  }

  private ungroup(itemId: string): void {
    if (!this.current) return;
    const refusal = ungroupRefusal(this.current, itemId, this.primitives);
    if (this.refuse(refusal)) return;
    let freed: string[] = [];
    this.mutate((next) => {
      freed = ungroupItem(next, itemId);
    });
    if (this.enteredGroupId === itemId) this.enteredGroupId = "";
    this.setSelection(freed);
  }

  private enterGroup(itemId: string): void {
    this.enteredGroupId = itemId;
    this.setSelection([itemId]);
  }

  private exitGroup(): void {
    const groupId = this.enteredGroupId;
    this.enteredGroupId = "";
    if (groupId) this.selectItem(groupId);
  }

  private confirmDeleteItem(): void {
    const itemIds = this.pendingDeleteIds;
    if (itemIds.length === 0) return;
    this.pendingDeleteIds = [];
    this.mutate((next) => {
      for (const itemId of itemIds) removeItem(next, itemId);
    });
    this.setSelection(this.selection.filter((id) => !itemIds.includes(id)));
  }

  // --- events from the elements ---------------------------------------------

  private onDashboardOpen(event: OdsEvent<"dashboard-open">): void {
    this.openDashboard(event.detail.dashboard);
  }

  private onDashboardMenuAction(
    event: OdsEvent<"dashboard-menu-action">
  ): void {
    const { dashboard, action } = event.detail;
    if (action === "duplicate") {
      void this.copyDashboard(
        dashboard,
        api.createDashboard,
        strings.app.duplicateFailed
      );
      return;
    }
    if (action === "copy-as-advanced") {
      void this.copyDashboard(
        dashboard,
        api.createAsAdvanced,
        strings.app.copyAsAdvancedFailed
      );
      return;
    }
    if (action === "versions") {
      this.openVersions(dashboard);
      return;
    }
    if (action === "delete") {
      this.askDelete(dashboard);
      return;
    }
    if (action === "settings") {
      if (this.openDashboard(dashboard)) this.openDashboardSettings();
      return;
    }
    this.openAction(dashboard, action);
  }

  private onBrokenVersions(event: OdsEvent<"broken-dashboard-versions">): void {
    this.openVersions(event.detail.dashboard);
  }

  private onVersionRestore(event: OdsEvent<"version-restore">): void {
    void this.restoreVersion(event.detail.version);
  }

  private onBrokenDelete(event: OdsEvent<"broken-dashboard-delete">): void {
    this.askDelete(event.detail.dashboard);
  }

  private onRenameInput(event: OdsEvent<"dashboard-rename-input">): void {
    if (this.dashboardDraft) {
      this.dashboardDraft = { ...this.dashboardDraft, name: event.detail.name };
    }
  }

  private onNewDashboardChange(event: OdsEvent<"new-dashboard-change">): void {
    this.newDashboard = dashboardFromForm(
      this.newDashboard,
      event.detail.value
    );
  }

  private onNewDashboardMode(event: OdsEvent<"new-dashboard-mode">): void {
    const gap = this.layoutLimits?.defaultGap ?? 8;
    this.newDashboardLayout =
      this.newDashboard.layout ?? this.newDashboardLayout;
    this.newDashboard = withMode(
      this.newDashboard,
      event.detail.mode,
      gap,
      this.newDashboardLayout
    );
  }

  private onNewDashboardLayout(event: OdsEvent<"ready-made-pick">): void {
    const next = structuredClone(this.newDashboard);
    applyReadyMade(next, event.detail.layout);
    this.newDashboard = next;
  }

  private onNewDashboardDisplay(event: OdsEvent<"display-change">): void {
    this.newDashboard = {
      ...this.newDashboard,
      display: event.detail.display,
    };
  }

  private onStarterPick(event: OdsEvent<"starter-pick">): void {
    const { starter } = event.detail;
    this.newStarter = starter;
    const { importing } = this;
    if (importing?.into !== "starter" || this.saving) return;
    if (starter?.id !== importing.starter.id) this.importing = undefined;
  }

  private onDashboardNew(): void {
    void this.openNewDashboard();
  }

  private onGuideOpen(): void {
    void this.openGuide();
  }

  /** From the dialog of a new dashboard, with the display that is chosen there. */
  private onGuideInstead(): void {
    void this.openGuide(this.newDashboard.display);
  }

  private onGuideAction(event: OdsEvent<"guide-action">): void {
    this.guide.act(event.detail.action);
  }

  private onGuideDisplay(event: OdsEvent<"display-change">): void {
    this.guide.useDisplay(event.detail.display);
  }

  private onGuideStarter(event: OdsEvent<"starter-pick">): void {
    this.guide.useStarter(event.detail.starter);
  }

  private onGuideEntity(event: OdsEvent<"import-entity-choose">): void {
    this.guide.chooseEntity(event.detail);
  }

  private onGuideSlot(event: OdsEvent<"import-slot-choose">): void {
    this.guide.chooseForSlot(event.detail);
  }

  private closeNewDashboard(): void {
    this.newDashboardOpen = false;
    this.newStarter = undefined;
    this.sourcesAsked = undefined;
    this.error = "";
  }

  private onRenameHandled(): void {
    this.renameRequestId = "";
  }

  /** Shows a view. An import that waits for an answer was meant for the one before it. */
  private show(view: EditorView): void {
    // The canvas goes away, and could not put back any more what a drag has moved.
    if (this.view === "design" && view !== "design") this.canvas?.cancelDrag();
    this.packages.forgetResult();
    this.importing = undefined;
    this.importRound += 1;
    this.closeYaml();
    this.dropSettings();
    this.pictures.leave();
    if (view === "dashboards" || view === "settings") {
      this.dropLayoutChange();
      this.sent = undefined;
    }
    this.view = view;
    this.leaveConversion(view);
  }

  private showGallery(): void {
    this.leaveYaml(() => {
      this.galleryFailure = undefined;
      this.show("dashboards");
    });
  }

  /** The list can still report its cards while the editor takes its place. */
  private onDashboardsSeen(event: OdsEvent<"dashboards-seen">): void {
    if (this.view !== "dashboards") return;
    this.pictures.see(event.detail.dashboardIds);
  }

  private openSettings(): void {
    this.show("settings");
  }

  private onNameChange(event: OdsEvent<"dashboard-name-change">): void {
    this.mutate((next) => {
      next.name = event.detail.name;
    }, false);
  }

  private onViewChange(event: OdsEvent<"view-change">): void {
    this.changeTab(event.detail.view);
  }

  /** A file replaces what Design shows, so an edited YAML has to be settled first. */
  private onImport(): void {
    this.leaveYaml(() => {
      if (this.view === "yaml") this.setEditorView("design");
      void this.chooseImport();
    });
  }

  private toggleReady(): void {
    this.mutate((next) => {
      next.status = next.status === "ready" ? "draft" : "ready";
    }, false);
  }

  private onItemSelect(event: OdsEvent<"item-select">): void {
    const { itemId, additive } = event.detail;
    if (!additive || !itemId) {
      this.selectItem(itemId);
      return;
    }
    const without = this.selection.filter((id) => id !== itemId);
    const toggledOff = without.length !== this.selection.length;
    this.setSelection(toggledOff ? without : [...this.selection, itemId]);
  }

  private onSelectionChange(event: OdsEvent<"selection-change">): void {
    this.setSelection(event.detail.itemIds);
  }

  private onGroupEnter(event: OdsEvent<"group-enter">): void {
    this.enterGroup(event.detail.groupId);
  }

  private onItemRename(event: OdsEvent<"item-rename">): void {
    const { itemId, name } = event.detail;
    this.mutate((next) => renameItem(next, itemId, name));
  }

  private cancelDeleteItem(): void {
    this.pendingDeleteIds = [];
  }

  private onLibraryCollapse(event: OdsEvent<"library-collapse">): void {
    this.leftCollapsed = event.detail.collapsed;
  }

  /** The sheet goes on to the settings, because most Inklets need a source next. */
  private onCatalogAdd(event: OdsEvent<"catalog-add">): void {
    const before = this.current;
    this.addFromCatalog(event.detail.value);
    const isAdded = this.current !== before;
    if (isAdded && this.studioWidth.isNarrow) this.showPanel("properties");
  }

  private onCatalogDrag(event: OdsEvent<"catalog-drag">): void {
    const { detail } = event;
    this.draggingCatalog = detail.active;
    this.canvas?.showDropPlace(
      detail.active
        ? this.layoutPlaceAt(detail.value, detail.clientX, detail.clientY)
        : undefined
    );
  }

  /** The place in a layout that an element of the library gets when it is let go there. */
  private layoutPlaceAt(
    value: string,
    clientX: number,
    clientY: number
  ): DropPlace | undefined {
    const { current } = this;
    const point = this.canvas?.displayPointAt(clientX, clientY);
    if (!current || !point || this.isBasic) return undefined;
    const place = this.catalogPlace(
      value,
      this.catalogPoint(current, point, this.snapEnabled)
    );
    return place?.kind === "layout" ? place : undefined;
  }

  private onCatalogDrop(event: OdsEvent<"catalog-drop">): void {
    const { value, clientX, clientY } = event.detail;
    this.dropFromCatalog(value, clientX, clientY);
  }

  private onViewportChange(event: OdsEvent<"viewport-change">): void {
    this.viewport = event.detail;
  }

  private dirtyBeforeGesture?: boolean;

  /** A live move or resize: replaces the items without a history step or preview. */
  private onItemsTransform(event: OdsEvent<"items-transform">): void {
    const { items } = event.detail;
    // What is stored for an element of a layout does not say where it is.
    if (items.some(({ id }) => this.policy.isArranged(id))) return;
    this.dirtyBeforeGesture ??= this.dirty;
    this.mutate(
      (next) => {
        for (const item of items) replaceItem(next, item);
      },
      false,
      false
    );
  }

  /** Escape during a drag or resize puts the dashboard back, without an undo step. */
  private onGestureCancel(event: OdsEvent<"gesture-cancel">): void {
    // A press that moved nothing has changed nothing.
    if (this.dirtyBeforeGesture === undefined) return;
    this.restoreGesture(event.detail.before);
  }

  private restoreGesture(before: Dashboard): void {
    if (!this.current) return;
    this.dirty = this.dirtyBeforeGesture ?? this.dirty;
    this.dirtyBeforeGesture = undefined;
    // A save during the drag stored what Escape takes back.
    if (before.updatedAt !== this.current.updatedAt) this.dirty = true;
    this.current = asVersion(before, this.current);
    this.schedulePreview();
  }

  private onItemTransformEnd(event: OdsEvent<"item-transform-end">): void {
    const { before, drop } = event.detail;
    if (!this.current || this.dirtyBeforeGesture === undefined) return;
    if (drop) {
      const { itemId, place } = drop;
      if (!this.isPlainDrop(place)) {
        // A layout decides on the whole move, so it starts from where the drag began.
        const by = movedBy(before.items, this.current.items, itemId);
        this.restoreGesture(before);
        this.dropElement(itemId, place, by);
        return;
      }
      this.mutate(
        (next) => settleDrop(next, itemId, place.containerId, this.primitives),
        false,
        false
      );
    }
    if (hasSameContent(before, this.current)) {
      // It came back to where it was, or the display decides where it is.
      this.restoreGesture(before);
      return;
    }
    this.dirtyBeforeGesture = undefined;
    this.recordHistory(before);
    this.schedulePreview();
  }

  /** Whether an element just stays where it was let go, with nothing arranged on the way. */
  private isPlainDrop(
    place: DropPlace
  ): place is Extract<DropPlace, { kind: "absolute" }> {
    if (!this.current || place.kind !== "absolute") return false;
    const { containerId } = place;
    return !containerId || !needPlaces(this.current.items, [containerId]);
  }

  private onItemDrop(event: OdsEvent<"item-drop">): void {
    const { itemId, place, by } = event.detail;
    this.dropElement(itemId, place, by);
  }

  private onLayoutResize(event: OdsEvent<"layout-resize">): void {
    const { itemId, size } = event.detail;
    if (!this.policy.allows("resize", [itemId])) return;
    if (!size) {
      this.explainUnknownPlace();
      return;
    }
    this.mutate((next) => changeLayoutRule(next, itemId, size.key, size.value));
  }

  /** Takes an element to where it was let go on the canvas, `by` pixels from where it was. */
  private dropElement(itemId: string, place: DropPlace, by: Offset): void {
    if (!this.current || place.kind === "nothing") return;
    if (place.kind === "refused") {
      this.refuse(place.refusal);
      return;
    }
    if (place.kind === "unknown") {
      this.explainUnknownPlace();
      return;
    }
    const { items } = this.current;
    const { containerId } = place;
    this.moveElement(
      place.kind === "layout"
        ? moveToSlot(itemId, place.containerId, place.slot)
        : moveOutOfLayout(items, itemId, containerId, by)
    );
  }

  /** Says why a drop did nothing. A picture that failed is asked for again. */
  private explainUnknownPlace(): void {
    const { pictureLate, pictureMissing } = strings.structure;
    this.refusal = this.hasPreviewFailed ? pictureMissing : pictureLate;
    if (this.hasPreviewFailed) this.schedulePreview();
  }

  private toggleSnap(): void {
    this.snapEnabled = !this.snapEnabled;
  }

  private onInspectorCollapse(event: OdsEvent<"inspector-collapse">): void {
    this.rightCollapsed = event.detail.collapsed;
  }

  private onInspectorResize(event: OdsEvent<"inspector-resize">): void {
    this.inspectorWidth = event.detail.width;
  }

  private onLayersReorder(event: OdsEvent<"layers-reorder">): void {
    this.moveElement(event.detail);
  }

  /** Moves an element in the tree or on the canvas; both decide and ask the same way. */
  private moveElement(move: TreeMove): void {
    const { current } = this;
    if (!current || !this.policy.allows("structure", [move.itemId])) return;
    if (this.refuse(moveRefusal(current, move, this.primitives))) return;
    // Only the last move counts, whichever answer comes first.
    this.layoutRound += 1;
    const text = strings.structure;
    this.askAboutSettings({
      heading: text.moveTitle(findItem(current.items, move.itemId)?.name ?? ""),
      body: text.moveBody,
      confirmLabel: text.move,
      discarded: rulesLostBy(current.items, move),
      failure: text.moveFailed,
      asked: { dashboard: current, round: this.layoutRound },
      goOn: () => this.applyMove(move),
    });
  }

  /** Asks first when a move or a paste drops settings that only YAML can give back. */
  private askAboutSettings(question: SettingsQuestion): void {
    if (question.discarded.length > 0) this.pendingSettings = question;
    else question.goOn();
  }

  private applyMove(move: TreeMove): void {
    const { hass, current } = this;
    if (!hass || !current) return;
    if (moveNeedsPlaces(current.items, move)) {
      void this.moveToPlace(hass, current, move);
      return;
    }
    this.mutate((next) => moveInTree(next, move, this.primitives));
    this.announcePlace(move.itemId);
  }

  /** Takes an element out of a layout, or past one, once the backend has said where it is. */
  private async moveToPlace(
    hass: HomeAssistant,
    asked: Dashboard,
    move: TreeMove
  ): Promise<void> {
    const { itemId } = move;
    const round = this.layoutRound;
    const places = await this.placesOf(hass, asked, [itemId]);
    if (!this.isStillAsked(asked, round)) return;
    if (!places) {
      this.refusal = strings.structure.moveFailed;
      return;
    }
    const mutator = (next: Dashboard): void =>
      moveInTree(next, move, this.primitives, places);
    const item = findItem(asked.items, itemId);
    const looksDifferent = places.freed.some(({ changed }) =>
      changed.includes(itemId)
    );
    if (item && looksDifferent) {
      this.setContainerLayout(mutator, {
        names: [item.name],
        isCurrent: (items) =>
          findItem(items, itemId) !== undefined && !isInLayout(items, itemId),
      });
    } else {
      this.mutate(mutator);
      this.announcePlace(itemId);
    }
  }

  private acceptLostSettings(): void {
    const question = this.pendingSettings;
    this.pendingSettings = undefined;
    if (!question) return;
    const { asked, goOn, failure } = question;
    if (this.isStillAsked(asked.dashboard, asked.round)) goOn();
    else this.refusal = failure;
  }

  private cancelLostSettings(): void {
    this.pendingSettings = undefined;
  }

  private canEditFields(keys: string[]): boolean {
    const item = this.selectedItem;
    if (!item) return false;
    const appearance =
      item.kind === "primitive"
        ? primitiveFields(item, this.primitives, "appearance")
        : [];
    return keys.every(
      (key) =>
        key === VISIBLE_KEY ||
        this.policy.allows(fieldEdit(key), this.selection) ||
        appearance.some((field) => field.key === key)
    );
  }

  private onItemNumberChange(event: OdsEvent<"item-number-change">): void {
    const { key, value } = event.detail;
    if (!this.policy.allows(fieldEdit(key), this.selection)) return;
    this.mutate((next) =>
      setItemNumber(next, this.selectedItemId, key, value, this.primitives)
    );
  }

  private onLayoutRuleChange(event: OdsEvent<"layout-rule-change">): void {
    const { key, value } = event.detail;
    if (!this.policy.allows(ruleEdit(key), this.selection)) return;
    this.mutate((next) =>
      changeLayoutRule(next, this.selectedItemId, key, value)
    );
  }

  /** Asks first when the change drops settings that only YAML can give back. */
  private onLayoutChoose(event: OdsEvent<"layout-choose">): void {
    const item = this.selectedItem;
    if (!item || !isContainer(item)) return;
    // Only the last choice counts, whichever answer comes first.
    this.layoutRound += 1;
    const { choice } = event.detail;
    const question = { itemId: item.id, choice };
    if (planLayoutChange(item, choice).discarded.length > 0) {
      this.pendingLayoutChoice = question;
    } else {
      this.applyLayoutChoice(question);
    }
  }

  private applyLayoutChoice({ itemId, choice }: LayoutQuestion): void {
    const { hass, current } = this;
    if (!hass || !current || !this.policy.allows("rules", [itemId])) return;
    this.layoutRound += 1;
    const container = findItem(current.items, itemId);
    if (choice === "absolute") {
      void this.freeContainer(hass, current, itemId);
    } else if (container && isAutomatic(container)) {
      this.setContainerLayout((next) =>
        changeLayout(next, itemId, choice, this.primitives)
      );
    } else {
      void this.arrangeContainer(hass, current, itemId, choice);
    }
  }

  /** Changes a layout. What the hint says is about the change before it. */
  private setContainerLayout(
    mutator: (dashboard: Dashboard) => void,
    note?: LayoutNote
  ): void {
    this.mutate(mutator);
    this.layoutNote = note;
  }

  /** Forgets a layout change that waits for its answer, and what the last one left. */
  private dropLayoutChange(): void {
    this.layoutRound += 1;
    this.layoutNote = undefined;
  }

  /** Whether an answer still counts: not once the user has done something else since. */
  private isStillAsked(asked: Dashboard, round: number): boolean {
    // The user did not do it when widgets were converted meanwhile, and nothing moves.
    const now = this.widgetVersions.convert(asked);
    return (
      round === this.layoutRound &&
      this.isBeingEdited(asked.id) &&
      !this.yamlDraft &&
      this.current !== undefined &&
      isPictureOf(now, this.current)
    );
  }

  /** Makes a container arrange its elements, from where the picture of them has them. */
  private async arrangeContainer(
    hass: HomeAssistant,
    asked: Dashboard,
    itemId: string,
    choice: LayoutChoice
  ): Promise<void> {
    this.error = "";
    const round = this.layoutRound;
    const picture = await this.pictureOf(hass, asked);
    if (!this.isStillAsked(asked, round)) return;
    if (!picture) {
      this.error = strings.layoutRules.changeFailed;
      return;
    }
    this.setContainerLayout((next) =>
      changeLayout(next, itemId, choice, this.primitives, picture.itemBounds)
    );
  }

  /** Makes a container absolute once the backend has said where its elements are. */
  private async freeContainer(
    hass: HomeAssistant,
    asked: Dashboard,
    itemId: string
  ): Promise<void> {
    this.error = "";
    const round = this.layoutRound;
    try {
      const freed = await api.freeContainer(hass, asked, itemId);
      if (!this.isStillAsked(asked, round)) return;
      const names = allItems(asked.items)
        .filter(({ id }) => freed.changed.includes(id))
        .map(({ name }) => name);
      const isCurrent = (items: StudioItem[]): boolean => {
        const container = findItem(items, itemId);
        return container !== undefined && !isAutomatic(container);
      };
      this.setContainerLayout(
        (next) => makeAbsolute(next, freed.container),
        names.length > 0 ? { names, isCurrent } : undefined
      );
    } catch (error) {
      if (!this.isStillAsked(asked, round)) return;
      this.error = messageFrom(error, strings.layoutRules.changeFailed);
    }
  }

  /** Asks about the elements of an Inklet once the backend has said what they are. */
  private async askAboutElements(itemId: string): Promise<void> {
    const { hass, current } = this;
    const item = findItem(current?.items ?? [], itemId);
    if (!hass || !current || !item) return;
    this.endConversion();
    // Only the last question counts, whichever answer comes first.
    this.layoutRound += 1;
    this.refusal = "";
    const { openingRound, layoutRound: round } = this;
    const typedBefore = fieldInUse();
    const conversion = { name: item.name };
    this.conversion = conversion;
    this.conversionTimer = window.setTimeout(() => {
      this.isConversionSlow = true;
    }, LONG_WORK_MS);
    const { group, failure } = await this.elementsOf(hass, current, item);
    const isFree = await this.isFreeToAsk(openingRound, typedBefore);
    if (this.conversion !== conversion) return;
    this.endConversion();
    if (!this.isBeingEdited(current.id)) return;
    const isSame = this.isStillAsked(current, round);
    if (isSame && group && isFree) {
      this.pendingConversion = {
        group,
        asked: { dashboard: current, round },
      };
      return;
    }
    const text = strings.conversion;
    const ended = isFree ? text.changed(item.name) : text.stopped(item.name);
    this.refusal = (isSame && failure) || ended;
  }

  /** The group that an Inklet can become, or why there is none. */
  private async elementsOf(
    hass: HomeAssistant,
    dashboard: Dashboard,
    { id, name }: StudioItem
  ): Promise<{ group?: ContainerItem; failure?: string }> {
    try {
      return { group: await api.convertWidget(hass, dashboard, id) };
    } catch (error) {
      return { failure: conversionFailure(error, name, this.primitives) };
    }
  }

  /** Whether a question may open: not over something else that the user does by now. */
  private async isFreeToAsk(
    openingRound: number,
    typedBefore: ReturnType<typeof fieldInUse>
  ): Promise<boolean> {
    const isFree = await this.isEditorFree(openingRound);
    // A menu that was closed, or a dialog that was opened just now, is drawn first.
    await this.updateComplete;
    return (
      isFree &&
      this.view === "design" &&
      !isDialogOpen() &&
      !isPartOpen() &&
      !hasTypedSince(typedBefore)
    );
  }

  /** Nobody waits any more for the elements of an Inklet. */
  private endConversion(): void {
    window.clearTimeout(this.conversionTimer);
    this.conversion = undefined;
    this.isConversionSlow = false;
    this.pendingConversion = undefined;
  }

  /** Another view has no place for the question, which is about the canvas. */
  private leaveConversion(view: EditorView): void {
    const { conversion } = this;
    if (view === "design") return;
    this.templates.close();
    this.endConversion();
    const isInEditor = view === "yaml" || view === "code";
    if (conversion && isInEditor) {
      this.refusal = strings.conversion.stopped(conversion.name);
    }
  }

  private acceptConversion(): void {
    const question = this.pendingConversion;
    this.pendingConversion = undefined;
    if (!question) return;
    const { group, asked } = question;
    if (!this.isStillAsked(asked.dashboard, asked.round)) {
      this.refusal = strings.conversion.changed(group.name);
      return;
    }
    this.mutate((next) => replaceWithGroup(next.items, group));
    this.selectItem(group.id);
  }

  private cancelConversion(): void {
    this.pendingConversion = undefined;
  }

  private acceptLayoutChoice(): void {
    const question = this.pendingLayoutChoice;
    this.pendingLayoutChoice = undefined;
    if (question) this.applyLayoutChoice(question);
  }

  private cancelLayoutChoice(): void {
    this.pendingLayoutChoice = undefined;
  }

  private onExpressionChange(event: OdsEvent<"expression-change">): void {
    if (!this.canEditFields([event.detail.key])) return;
    const { key, template } = event.detail;
    this.mutate((next) =>
      setItemExpression(next, this.selectedItemId, key, template)
    );
  }

  private onDisplayNumberChange(
    event: OdsEvent<"display-number-change">
  ): void {
    const { key, value } = event.detail;
    this.mutate((next) => setDisplayNumber(next, key, value, this.primitives));
  }

  private onColumnGridChange(event: OdsEvent<"column-grid-change">): void {
    this.mutate((next) => setColumnGrid(next, event.detail.grid));
  }

  private onDisplayBackgroundChange(
    event: OdsEvent<"display-background-change">
  ): void {
    this.mutate((next) => setDisplayBackground(next, event.detail.color));
  }

  private onWidgetOptionsChange(
    event: OdsEvent<"widget-options-change">
  ): void {
    const item = this.selectedItem;
    if (item?.kind !== "widget") return;
    const definition = this.widgetVersions.definitionOf(item.widget);
    if (!definition) return;
    const options = optionsFromForm(event.detail.value, definition);
    this.mutate((next) => setWidgetOptions(next, item.id, options));
  }

  private onWidgetPicksChange(event: OdsEvent<"widget-picks-change">): void {
    const { sourceKey, picks } = event.detail;
    this.mutate((next) =>
      setWidgetPicks(next, this.selectedItemId, sourceKey, picks)
    );
  }

  private async reloadWidgets(): Promise<void> {
    const { hass } = this;
    if (!hass) return;
    if (this.reloadNews) this.withdrawNews(this.reloadNews);
    this.reloadNews = undefined;
    try {
      const result = await this.askForReload(
        () => api.reloadWidgets(hass),
        (catalog) => this.takeReloaded(catalog)
      );
      this.showNotice(
        strings.library.widgetsReloaded(
          result.widgets.length,
          result.widgetErrors.length
        )
      );
    } catch (error) {
      const text = messageFrom(error, strings.library.reloadFailed);
      // The settings have no place of their own for an error.
      if (this.view === "settings") {
        this.reloadNews = { type: "error", text };
        this.tellNews(this.reloadNews);
      } else {
        this.error = text;
      }
    }
  }

  /** Meanwhile the panel does not ask by itself for the widgets that the answer brings. */
  private async askForReload<Answer extends WidgetCatalog>(
    ask: () => Promise<Answer>,
    take: (catalog: Answer) => void
  ): Promise<Answer> {
    this.reloadsAsked += 1;
    try {
      const answer = await ask();
      take(answer);
      return answer;
    } finally {
      this.reloadsAsked -= 1;
    }
  }

  private takeReloaded(catalog: WidgetCatalog): void {
    // What was asked before is about the widgets of before.
    this.layoutRound += 1;
    this.replaceCatalog(catalog);
  }

  /**
   * Installs or removes a package. That can take a while, and somebody who went on to a
   * dashboard may be in the middle of something. The panel then asks for the widgets as after
   * a reload in another window.
   */
  private loadPackages<Answer extends WidgetCatalog>(
    ask: () => Promise<Answer>
  ): Promise<Answer> {
    return this.askForReload(ask, (catalog) => {
      if (this.view === "settings") this.takeReloaded(catalog);
    });
  }

  private get isAtPackages(): boolean {
    return this.isConnected && this.settings?.tab === "widgets";
  }

  private onPackageAdd(event: OdsEvent<"package-add">): void {
    void this.packages.add(event.detail.files);
  }

  private onPackageRemove(event: OdsEvent<"package-remove">): void {
    this.packages.askToRemove(event.detail);
  }

  private onPackageConfirm(): void {
    void this.packages.confirm();
  }

  private onPackageClose(): void {
    this.packages.close();
  }

  private onPackageResultClose(): void {
    this.packages.forgetResult();
  }

  /**
   * Goes on with the packages that were loaded again, here or elsewhere. The open dashboard
   * and its undo steps are converted with the next update.
   */
  private replaceCatalog(catalog: WidgetCatalog): void {
    this.useCatalog(catalog);
    this.pictures.askAgain();
    this.previewBeforeReload = this.preview;
    void this.composePreview();
  }

  /** Shows the packages that were loaded elsewhere, unless a field in use would go with them. */
  private takeCatalog(catalog: WidgetCatalog): boolean {
    if (this.changesFieldInUse(catalog)) {
      this.activity.waitForField();
      return false;
    }
    this.replaceCatalog(catalog);
    return true;
  }

  /** Whether the user is in a field of a widget that has other ones in a new catalog. */
  private changesFieldInUse({ widgets }: WidgetCatalog): boolean {
    const { inspector, selectedItem } = this;
    const field = fieldInUse()?.field;
    if (selectedItem?.kind !== "widget" || !field || !inspector) return false;
    if (!isInside(inspector, field) || inspector.isInTree(field)) return false;
    const { type } = selectedItem.widget;
    const definitionIn = (catalog: WidgetDefinition[]): string | undefined =>
      sortedJson(catalog.find(({ id }) => id === type));
    return definitionIn(widgets) !== definitionIn(this.widgets);
  }

  /** Whether one of the dialogs is open that Home Assistant draws, and Studio does not know. */
  private get hasDialog(): boolean {
    const { newDashboardOpen, dashboardDialog, settingsDialog } = this;
    return newDashboardOpen || Boolean(dashboardDialog ?? settingsDialog);
  }

  private useCatalog(catalog: WidgetCatalog): void {
    this.catalog.has(catalog);
    this.widgetVersions.useCatalog(catalog.widgets);
    this.widgets = catalog.widgets;
    this.widgetErrors = catalog.widgetErrors;
    this.showLists(catalog);
  }

  /**
   * Returns whether everything was answered. What the backend answers is in the undo steps
   * too, before anybody goes back to them.
   */
  private async askToConvert(widgets: WidgetConfig[]): Promise<boolean> {
    const { hass, widgetVersions: versions } = this;
    if (!hass) return false;
    const isAnswered = await versions.ask(widgets, (part) =>
      api.migrateWidgets(hass, part)
    );
    this.history.update((step) => versions.convert(step));
    return isAnswered;
  }

  /**
   * Brings the open dashboard to the versions of the widgets that are installed. The user
   * did not do this, so it is no undo step and no unsaved change. It runs before each update
   * that shows other content, because a cancelled drag or a late answer can bring back an old
   * form. What is edited while the backend answers does not get that answer, and is asked
   * about again.
   */
  private async convertWidgets(): Promise<void> {
    const { hass, current, widgetVersions: versions } = this;
    if (!hass || !current) return;
    const converted = versions.convert(current);
    if (converted !== current) {
      this.current = converted;
      if (this.beingSaved === current) this.beingSaved = converted;
      // Without a picture of what is open now, an element with no place in it stays locked.
      void this.composePreview();
    }
    const unasked = versions.unasked([converted, ...this.history.steps]);
    if (unasked.length === 0) return;
    const isAnswered = await this.askToConvert(unasked);
    await this.convertWidgets();
    // After that, because a new picture clears the error of the last one.
    if (!isAnswered) this.error = strings.library.conversionFailed;
  }

  private showNotice(message: string): void {
    this.notice = message;
    if (this.noticeTimer) window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => {
      this.notice = "";
    }, NOTICE_MS);
  }

  private onFullSideChange(event: OdsEvent<"full-side-change">): void {
    const { side, isFull } = event.detail;
    this.mutate((next) => setFullSide(next, this.selectedItemId, side, isFull));
  }

  private onContainerBackgroundChange(
    event: OdsEvent<"container-background-change">
  ): void {
    const background = backgroundFromForm(event.detail.value);
    this.mutate((next) =>
      setContainerBackground(next, this.selectedItemId, background)
    );
  }

  private onAlignInParent(event: OdsEvent<"align-in-parent">): void {
    if (!this.policy.allows("align", this.selection)) return;
    const id = this.selectedItemId;
    const measured = this.preview?.itemBounds[id];
    this.mutate((next) =>
      alignInParent(next, id, event.detail.place, this.primitives, measured)
    );
  }

  private onPrimitiveFieldChange(
    event: OdsEvent<"primitive-field-change">
  ): void {
    if (!this.canEditFields([event.detail.key])) return;
    const { key, value } = event.detail;
    const id = this.selectedItemId;
    const measured = this.preview?.itemBounds[id];
    this.mutate((next) =>
      setPrimitiveField(next, id, key, value, this.primitives, measured)
    );
  }

  private onPrimitiveFieldsReset(
    event: OdsEvent<"primitive-fields-reset">
  ): void {
    if (!this.canEditFields(Object.keys(event.detail.values))) return;
    const { values } = event.detail;
    this.mutate((next) =>
      resetPrimitiveFields(next, this.selectedItemId, values)
    );
  }

  private onPrimitiveChange(event: OdsEvent<"primitive-change">): void {
    if (!this.canEditFields(Object.keys(event.detail.value))) return;
    const { value } = event.detail;
    this.mutate((next) =>
      updatePrimitiveFields(next, this.selectedItemId, value, this.primitives)
    );
  }

  // --- templates -------------------------------------------------------------

  private renderDeleteDialog(): TemplateResult | typeof nothing {
    const items = this.pendingDeleteIds.flatMap(
      (id) => findItem(this.current?.items ?? [], id) ?? []
    );
    const [first] = items;
    if (!first) {
      return nothing;
    }
    const holdsItems = items.some(
      (item) => isContainer(item) && item.children.length > 0
    );
    const heading =
      items.length === 1
        ? strings.app.deleteElementTitle(first.name)
        : strings.app.deleteElementsTitle(items.length);
    return html`
      <ods-confirm-dialog
        eyebrow=${strings.app.confirmRemoval}
        heading=${heading}
        body=${
          holdsItems
            ? strings.app.deleteContainerBody
            : strings.app.deleteElementBody
        }
        confirmLabel=${strings.app.deleteElement}
        @confirm-accept=${this.confirmDeleteItem}
        @confirm-cancel=${this.cancelDeleteItem}
      ></ods-confirm-dialog>
    `;
  }

  private renderLayoutChoiceDialog(): TemplateResult | typeof nothing {
    const { pendingLayoutChoice: question, current } = this;
    const item = question && findItem(current?.items ?? [], question.itemId);
    if (!item || !isContainer(item)) return nothing;
    const text = strings.layoutRules;
    const { discarded } = planLayoutChange(item, question.choice);
    return html`
      <ods-confirm-dialog
        eyebrow=${strings.inspector.layout}
        heading=${text.changeTitle(item.name)}
        body=${text.changeBody}
        .names=${this.discardedNames(discarded)}
        confirmLabel=${text.change}
        @confirm-accept=${this.acceptLayoutChoice}
        @confirm-cancel=${this.cancelLayoutChoice}
      ></ods-confirm-dialog>
    `;
  }

  private discardedNames(discarded: LayoutPlan["discarded"]): string[] {
    const text = strings.layoutRules;
    return discarded.map(({ item, rule }) =>
      text.discarded(item, text.rules[rule.key], rule.text)
    );
  }

  private renderSettingsQuestion(): TemplateResult | typeof nothing {
    const { pendingSettings: question } = this;
    if (!question) return nothing;
    return html`
      <ods-confirm-dialog
        eyebrow=${strings.inspector.layout}
        heading=${question.heading}
        body=${question.body}
        .names=${this.discardedNames(question.discarded)}
        confirmLabel=${question.confirmLabel}
        @confirm-accept=${this.acceptLostSettings}
        @confirm-cancel=${this.cancelLostSettings}
      ></ods-confirm-dialog>
    `;
  }

  private renderConversionQuestion(): TemplateResult | typeof nothing {
    const { pendingConversion: question } = this;
    if (!question) return nothing;
    const { heading, body } = conversionQuestion(question.group);
    return html`
      <ods-confirm-dialog
        eyebrow=${strings.inspector.kindWidget}
        heading=${heading}
        body=${body}
        confirmLabel=${strings.conversion.convert}
        @confirm-accept=${this.acceptConversion}
        @confirm-cancel=${this.cancelConversion}
      ></ods-confirm-dialog>
    `;
  }

  /** Names a widget with its region, which has the same letter on the canvas. */
  private nameWithRegion(widget: WidgetItem, layout: GridLayout): string {
    const letter = letterOfRegion(layout, widget.region);
    return `${widget.name} (${strings.basic.region(letter)})`;
  }

  /** Asks before a change of the layout takes widgets away. */
  private renderLayoutDialog(): TemplateResult | typeof nothing {
    const layout = this.current?.layout;
    if (!this.pendingLayout || !layout) return nothing;
    const { leftOut } = this.pendingLayout;
    const text = strings.basic;
    return html`
      <ods-confirm-dialog
        eyebrow=${strings.app.confirmRemoval}
        heading=${text.leftOutTitle(leftOut.length)}
        body=${text.leftOutBody(leftOut.length)}
        confirmLabel=${text.changeLayout}
        .names=${leftOut.map((widget) => this.nameWithRegion(widget, layout))}
        @confirm-accept=${this.confirmLayoutChange}
        @confirm-cancel=${this.cancelLayoutChange}
      ></ods-confirm-dialog>
    `;
  }

  private renderImportDialog(): TemplateResult | typeof nothing {
    const { importing, current } = this;
    if (!importing) return nothing;
    const isStarter = importing.into === "starter";
    if (isStarter || importing.into === "new") {
      return html`
        <ods-import-dialog
          .hass=${this.hass}
          .report=${importing.report}
          .entities=${importing.entities}
          .forStarter=${isStarter}
          .busy=${this.saving}
          @import-confirm=${this.onImportConfirm}
          @import-cancel=${this.cancelImport}
        >
          ${this.renderError()}
        </ods-import-dialog>
      `;
    }
    // Both others are about the dashboard that is open.
    if (!current) return nothing;
    if (importing.into === "yaml") {
      return html`
        <ods-import-dialog
          .hass=${this.hass}
          .report=${importing.report}
          .reviewsYaml=${true}
          @import-confirm=${this.onImportConfirm}
          @import-cancel=${this.cancelImport}
        ></ods-import-dialog>
      `;
    }
    const { colorsToMap, sourcePalette, adjusted, report, entities } =
      importing.plan;
    const group = importing.into === "group" ? importing.plan : undefined;
    const isTemplate =
      importing.into === "group" && importing.spot !== undefined;
    // A basic dashboard always has a grid to replace.
    const replaces =
      !group && (current.mode === "basic" || current.items.length > 0);
    return html`
      <ods-import-dialog
        .hass=${this.hass}
        .display=${current.display}
        .report=${report}
        .entities=${entities}
        .colors=${colorsToMap}
        .sourcePalette=${sourcePalette}
        .adjusted=${adjusted}
        .group=${group}
        .isTemplate=${isTemplate}
        .offersTemplate=${
          group !== undefined && !isTemplate && !this.templates.isUnreadable
        }
        .replaces=${replaces ? current.mode : undefined}
        @import-confirm=${this.onImportConfirm}
        @import-cancel=${this.cancelImport}
      ></ods-import-dialog>
    `;
  }

  private renderConflictDialog(): TemplateResult | typeof nothing {
    if (!this.conflict) return nothing;
    return html`
      <ods-conflict-dialog
        .conflict=${this.conflict}
        .language=${this.language}
        .error=${this.conflictError}
        .busy=${this.saving}
        @conflict-choose=${this.onConflictChoose}
        @conflict-cancel=${this.closeConflict}
      ></ods-conflict-dialog>
    `;
  }

  private renderVersionsDialog(): TemplateResult | typeof nothing {
    const dashboard = this.versionsDashboard;
    if (!dashboard) return nothing;
    return html`
      <ods-versions-dialog
        .hass=${this.hass}
        .dashboard=${dashboard}
        .language=${this.language}
        .notice=${this.versionsNotice}
        .error=${this.versionsError}
        .busy=${this.saving}
        @version-restore=${this.onVersionRestore}
        @versions-close=${this.closeVersions}
      ></ods-versions-dialog>
    `;
  }

  private renderNewDashboardDialog(): TemplateResult | typeof nothing {
    if (!this.newDashboardOpen) {
      return nothing;
    }
    return html`
      <ods-new-dashboard-dialog
        .hass=${this.hass}
        .dashboard=${withFittingLayout(this.newDashboard)}
        .dashboards=${this.dashboards}
        .devices=${this.displayDevices}
        .starter=${this.newStarter}
        .saving=${this.saving}
        @new-dashboard-change=${this.onNewDashboardChange}
        @display-change=${this.onNewDashboardDisplay}
        @new-dashboard-mode=${this.onNewDashboardMode}
        @ready-made-pick=${this.onNewDashboardLayout}
        @new-dashboard-close=${this.closeNewDashboard}
        @starter-pick=${this.onStarterPick}
        @dashboard-create=${this.onDashboardCreate}
        @guide-open=${this.onGuideInstead}
      >
        ${this.importing ? nothing : this.renderError()}
      </ods-new-dashboard-dialog>
    `;
  }

  private renderGuide(): TemplateResult | typeof nothing {
    const guide = this.guide.shown;
    if (!guide) return nothing;
    return html`
      <ods-guide-dialog
        .hass=${this.hass}
        .guide=${guide}
        .devices=${this.displayDevices}
        .unavailable=${this.unavailableDisplays}
        @guide-action=${this.onGuideAction}
        @guide-kept=${() => this.guide.noteKept()}
        @guide-close=${this.closeGuide}
        @display-change=${this.onGuideDisplay}
        @starter-pick=${this.onGuideStarter}
        @import-entity-choose=${this.onGuideEntity}
        @import-slot-choose=${this.onGuideSlot}
      ></ods-guide-dialog>
    `;
  }

  private renderGallery(): TemplateResult {
    return html`
      ${this.renderVersionLost()} ${this.renderNotice()}
      ${this.renderGuideNews()}
      <ods-gallery
        .dashboards=${this.dashboards}
        .brokenDashboards=${this.brokenDashboards}
        .pictures=${this.pictures.shown}
        .hass=${this.hass}
        .error=${this.newDashboardOpen || this.importing ? "" : this.error}
        .failure=${this.galleryFailure}
        .saving=${this.saving}
        .dialog=${this.dashboardDialog}
        .draft=${this.dashboardDraft}
        .deleting=${this.deleting}
        @dashboard-new=${this.onDashboardNew}
        @guide-open=${this.onGuideOpen}
        @dashboard-new-from-file=${this.importNewDashboard}
        @settings-open=${this.openSettings}
        @dashboard-open=${this.onDashboardOpen}
        @dashboards-seen=${this.onDashboardsSeen}
        @dashboard-menu-action=${this.onDashboardMenuAction}
        @dashboard-rename-input=${this.onRenameInput}
        @dashboard-rename-commit=${this.saveRename}
        @dashboard-rename-cancel=${this.closeAction}
        @dashboard-delete-confirm=${this.confirmDeleteDashboard}
        @dashboard-dialog-close=${this.closeAction}
        @broken-dashboard-open=${this.clearErrors}
        @broken-dashboard-export=${this.exportBroken}
        @broken-dashboard-versions=${this.onBrokenVersions}
        @broken-dashboard-delete=${this.onBrokenDelete}
      ></ods-gallery>
      ${this.renderNewDashboardDialog()} ${this.renderImportDialog()}
      ${this.renderVersionsDialog()} ${this.renderGuide()}
    `;
  }

  private renderSettings(): TemplateResult {
    return html`
      ${this.renderGuideNews()} ${this.renderNotice()}
      <ods-settings
        .hass=${this.hass}
        .dashboards=${this.dashboards}
        .tell=${this.tellNews}
        .picturesOutdated=${this.drawAgainFor}
        .widgets=${this.widgets}
        .widgetErrors=${this.widgetErrors}
        .packages=${this.packages.state}
        @settings-close=${this.showGallery}
        @widgets-reload=${this.reloadWidgets}
        @package-add=${this.onPackageAdd}
        @package-remove=${this.onPackageRemove}
        @package-confirm=${this.onPackageConfirm}
        @package-close=${this.onPackageClose}
        @package-result-close=${this.onPackageResultClose}
      ></ods-settings>
    `;
  }

  private get layoutSizes(): Record<string, string> {
    return {
      "--toolbox-width": this.leftCollapsed ? "48px" : "255px",
      "--inspector-width": this.rightCollapsed
        ? "48px"
        : `${this.inspectorWidth}px`,
    };
  }

  private renderLibrary(widgetsOnly: boolean): TemplateResult {
    return html`
      <ods-library
        slot=${widgetsOnly ? nothing : "start"}
        .widgets=${this.widgets}
        .widgetErrors=${this.widgetErrors}
        .primitives=${this.primitives}
        .templates=${this.templates.all}
        .templatesUnreadable=${this.templates.isUnreadable}
        .collapsed=${this.leftCollapsed && !this.studioWidth.isNarrow}
        .inSheet=${this.studioWidth.isNarrow}
        .widgetsOnly=${widgetsOnly}
        @widgets-reload=${this.reloadWidgets}
        @library-collapse=${this.onLibraryCollapse}
        @catalog-add=${this.onCatalogAdd}
        @catalog-drag=${this.onCatalogDrag}
        @catalog-drop=${this.onCatalogDrop}
        @template-menu=${this.onTemplateMenu}
        @template-explain=${this.onTemplateExplain}
      ></ods-library>
    `;
  }

  private renderCanvas(dashboard: Dashboard): TemplateResult {
    return html`
      <ods-canvas
        .dashboard=${dashboard}
        .displayName=${this.pictureDeviceName}
        .preview=${this.preview}
        .policy=${this.policy}
        .widgets=${this.widgets}
        .primitives=${this.primitives}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selection}
        .enteredGroupId=${this.enteredGroupId}
        .snapEnabled=${this.snapEnabled}
        .alignTo=${this.alignTo}
        .acceptingDrop=${this.draggingCatalog}
        .canUndo=${this.undoCount > 0}
        .canRedo=${this.redoCount > 0}
        .viewport=${this.viewport}
        .focusSource=${this.focusSource}
        .layoutFrames=${this.layoutFrames}
        .layoutLimits=${this.layoutLimits}
        .basicStep=${this.basicStep}
        .selectedRegionId=${this.selectedRegionId}
        .moveMessage=${this.moveMessage}
        .narrow=${this.studioWidth.isNarrow}
        .canHaveSelectionBar=${this.canHaveSelectionBar}
        .hasSelectionBar=${this.hasSelectionBar}
        .workMessage=${this.isConversionSlow ? strings.conversion.preparing : ""}
        @viewport-change=${this.onViewportChange}
        @items-transform=${this.onItemsTransform}
        @item-transform-end=${this.onItemTransformEnd}
        @item-drop=${this.onItemDrop}
        @layout-resize=${this.onLayoutResize}
        @gesture-cancel=${this.onGestureCancel}
        @primitive-field-change=${this.onPrimitiveFieldChange}
        @snap-toggle=${this.toggleSnap}
        @align-target-change=${this.onAlignTargetChange}
        @region-select=${this.onRegionSelect}
        @region-move=${this.onRegionMove}
        @regions-merge=${this.onRegionsMerge}
        @region-break-up=${this.onRegionBreakUp}
        @divider-drag=${this.onDividerDrag}
        @divider-move=${this.onDividerMove}
      ></ods-canvas>
    `;
  }

  /** The wide editor has the tree over the properties, and the sheet has one of them. */
  private get shownInspector(): InspectorPart {
    if (!this.studioWidth.isNarrow) return "all";
    return this.openPanel === "elements" ? "elements" : "properties";
  }

  private renderInspector(dashboard: Dashboard): TemplateResult {
    return html`
      <ods-inspector
        slot="end"
        .hass=${this.hass}
        .dashboard=${dashboard}
        .widgets=${this.widgets}
        .widgetDefinition=${this.selectedDefinition}
        .primitives=${this.primitives}
        .preview=${this.preview}
        .displayName=${this.pictureDeviceName}
        .policy=${this.policy}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selection}
        .enteredGroupId=${this.enteredGroupId}
        .focusSource=${this.focusSource}
        .renameRequestId=${this.renameRequestId}
        .collapsed=${this.rightCollapsed && !this.studioWidth.isNarrow}
        .shows=${this.shownInspector}
        .width=${this.inspectorWidth}
        @inspector-collapse=${this.onInspectorCollapse}
        @inspector-resize=${this.onInspectorResize}
        @layers-reorder=${this.onLayersReorder}
        @item-number-change=${this.onItemNumberChange}
        @layout-rule-change=${this.onLayoutRuleChange}
        @layout-choose=${this.onLayoutChoose}
        @display-number-change=${this.onDisplayNumberChange}
        @column-grid-change=${this.onColumnGridChange}
        @display-background-change=${this.onDisplayBackgroundChange}
        @widget-options-change=${this.onWidgetOptionsChange}
        @widget-picks-change=${this.onWidgetPicksChange}
        @widgets-reload=${this.reloadWidgets}
        @primitive-change=${this.onPrimitiveChange}
        @primitive-field-change=${this.onPrimitiveFieldChange}
        @primitive-fields-reset=${this.onPrimitiveFieldsReset}
        @align-in-parent=${this.onAlignInParent}
        @full-side-change=${this.onFullSideChange}
        @container-background-change=${this.onContainerBackgroundChange}
        @expression-change=${this.onExpressionChange}
      ></ods-inspector>
    `;
  }

  private get selectionLabel(): string {
    const { selectedItems: items, selectedItem: item, current } = this;
    if (items.length > 1) {
      return strings.inspector.selectedElements(items.length);
    }
    if (item) return item.name;
    if (!current?.layout) return "";
    const letter = letterOfRegion(current.layout, this.selectedRegionId);
    return strings.basic.region(letter);
  }

  /** Where the bar of the selection is, if there is one and the canvas is measured. */
  private get selectionBarPlace(): SelectionBarPlace | undefined {
    const { canvasRoom, current } = this;
    if (!this.hasSelectionBar || !canvasRoom || !current) return undefined;
    const area = shownArea(current.display, this.preview?.fit);
    return selectionBarPlace(canvasRoom, area);
  }

  private renderSelectionBar(): TemplateResult | typeof nothing {
    const place = this.selectionBarPlace;
    if (!place) return nothing;
    const style = styleMap({
      position: "absolute",
      left: `${BAR_GAP}px`,
      right: `${BAR_GAP}px`,
      bottom: `${place.bottom}px`,
      width: "fit-content",
      "max-width": `${place.maxWidth}px`,
      margin: place.isAtLeft ? "0 auto 0 0" : "0 auto",
    });
    const isEmptyRegion = this.selection.length === 0;
    return html`
      <ods-selection-bar
        slot="selection"
        style=${style}
        .label=${this.selectionLabel}
        .context=${this.commandContext()}
        .panel=${isEmptyRegion ? "widgets" : "properties"}
        .isEmptyRegion=${isEmptyRegion}
        @region-select=${this.onRegionSelect}
      ></ods-selection-bar>
    `;
  }

  private renderDialogs(): TemplateResult {
    return html`
      ${this.renderDeleteDialog()} ${this.renderLayoutDialog()}
      ${this.renderLayoutChoiceDialog()} ${this.renderSettingsQuestion()}
      ${this.renderConversionQuestion()} ${this.renderTemplateDialog()}
      ${this.renderMenu()}
    `;
  }

  private renderDesign(dashboard: Dashboard): TemplateResult {
    return html`
      <ods-panel-sheet
        class="layout"
        style=${styleMap(this.layoutSizes)}
        .narrow=${this.studioWidth.isNarrow}
        .tabs=${this.panelTabs}
        .open=${this.openPanel}
        .height=${this.sheetHeight}
        @panel-open=${this.onPanelOpen}
        @panel-height-change=${this.onPanelHeightChange}
        @canvas-room-change=${this.onCanvasRoomChange}
        @item-select=${this.onItemSelect}
        @selection-change=${this.onSelectionChange}
        @group-enter=${this.onGroupEnter}
        @item-rename=${this.onItemRename}
        @context-menu=${this.onContextMenu}
        @rename-handled=${this.onRenameHandled}
        @command=${this.onCommand}
      >
        ${this.renderLibrary(false)} ${this.renderCanvas(dashboard)}
        ${this.renderInspector(dashboard)} ${this.renderSelectionBar()}
      </ods-panel-sheet>
      ${this.renderDialogs()}
    `;
  }

  /** In a narrow Studio the bar with the tabs has the steps. */
  private renderBasicSteps(): TemplateResult | typeof nothing {
    if (this.studioWidth.isNarrow) return nothing;
    return html`
      <ods-basic-steps
        .step=${this.basicStep}
        @basic-step-change=${this.onBasicStepChange}
      ></ods-basic-steps>
    `;
  }

  /** The left panel of the basic editor: the tabs, and below them the tab's own tools. */
  private renderBasicLeft(dashboard: Dashboard): TemplateResult {
    const { isNarrow } = this.studioWidth;
    return html`
      <div class="basic-left ${isNarrow ? "in-sheet" : ""}" slot="start">
        ${this.renderBasicSteps()}
        ${
          this.basicStep === "layout"
            ? html`
                <ods-layout-panel
                  .layout=${dashboard.layout}
                  .limits=${this.layoutLimits}
                  .display=${dashboard.display}
                  .splitting=${this.splitting}
                  .showsRegions=${this.layoutFrames !== undefined}
                  .inSheet=${isNarrow}
                  @ready-made-pick=${this.onReadyMadePick}
                  @grid-change=${this.onGridChange}
                  @display-number-change=${this.onDisplayNumberChange}
                  @column-grid-change=${this.onColumnGridChange}
                ></ods-layout-panel>
              `
            : this.renderLibrary(true)
        }
      </div>
    `;
  }

  /**
   * The basic editor: the same canvas, properties and library as the advanced one, with
   * regions on the canvas, no structure tree and no arrange bar.
   */
  private renderBasicDesign(dashboard: Dashboard): TemplateResult {
    return html`
      <ods-panel-sheet
        class="layout basic"
        style=${styleMap(this.layoutSizes)}
        .narrow=${this.studioWidth.isNarrow}
        .tabs=${this.panelTabs}
        .open=${this.openPanel}
        .height=${this.sheetHeight}
        @panel-open=${this.onPanelOpen}
        @panel-height-change=${this.onPanelHeightChange}
        @canvas-room-change=${this.onCanvasRoomChange}
        @item-select=${this.onItemSelect}
        @selection-change=${this.onSelectionChange}
        @command=${this.onCommand}
      >
        ${this.renderBasicLeft(dashboard)} ${this.renderCanvas(dashboard)}
        ${this.renderInspector(dashboard)} ${this.renderSelectionBar()}
      </ods-panel-sheet>
      ${this.renderDialogs()}
    `;
  }

  private renderError(): TemplateResult | typeof nothing {
    if (!this.error) {
      return nothing;
    }
    return html`
      <ha-alert alert-type="error">${this.error}</ha-alert>
    `;
  }

  private closeRefusal(): void {
    this.refusal = "";
    void this.focusPage();
  }

  private renderRefusal(): TemplateResult | typeof nothing {
    if (!this.refusal) return nothing;
    return html`
      <ha-alert
        alert-type="warning"
        class="hint"
        dismissable
        @alert-dismissed-clicked=${this.closeRefusal}
      >
        ${this.refusal}
      </ha-alert>
    `;
  }

  private renderNotice(): TemplateResult | typeof nothing {
    if (!this.notice) {
      return nothing;
    }
    return html`
      <ha-alert alert-type="success" class="notice">${this.notice}</ha-alert>
    `;
  }

  private closeGuideNews(closed: GuideNews): void {
    this.withdrawNews(closed);
    void this.focusPage();
  }

  private renderGuideNews(): TemplateResult[] {
    return this.guideNews.map(
      (news) => html`
        <ha-alert
          class="guide-news"
          alert-type=${news.type}
          dismissable
          @alert-dismissed-clicked=${() => this.closeGuideNews(news)}
        >
          ${news.text}
        </ha-alert>
      `
    );
  }

  /** The same over the canvas, which does not move for it. */
  private renderGuideHint(news: GuideNews): TemplateResult {
    return html`
      <ha-alert
        class="guide-news hint"
        alert-type=${news.type}
        dismissable
        @alert-dismissed-clicked=${() => this.closeGuideNews(news)}
      >
        <div class="hint-text" role="group" tabindex="0">${news.text}</div>
      </ha-alert>
    `;
  }

  private closeDeliveryStatus(): void {
    this.deliveries.close();
    void this.focusPage();
  }

  private get deliveryLines(): DeliveryLine[] {
    return this.deliveries.lines(this.hass, this.deviceName);
  }

  /** After a send to others than its own display: what became of each picture. */
  private renderDeliveryLines(): TemplateResult | typeof nothing {
    const { deliveryLines: lines } = this;
    if (lines.length === 0) return nothing;
    return html`
      <ods-delivery-lines
        .hass=${this.hass}
        .lines=${lines}
        .sentId=${this.severalGotId}
        @delivery-status-close=${this.closeDeliveryStatus}
      ></ods-delivery-lines>
    `;
  }

  private closeUpdateOffer(): void {
    this.sent = undefined;
    void this.focusPage();
  }

  /** After a send: what the display shows from now on. */
  private renderUpdateOffer(): TemplateResult | typeof nothing {
    const { sent, current } = this;
    if (!sent || sent.dashboard.id !== current?.id) return nothing;
    return html`
      <ods-update-offer
        .hass=${this.hass}
        .sent=${sent.dashboard}
        .deviceIds=${sent.deviceIds}
        .thereIds=${sent.deviceIds.filter((id) => this.deliveries.isSentThere(id))}
        .hasLines=${this.deliveryLines.length > 0}
        .tell=${this.tellNews}
        .canKeep=${sent.isSavedReady && sent.dashboard === current}
        @update-offer-close=${this.closeUpdateOffer}
      ></ods-update-offer>
    `;
  }

  private closeLayoutNote(): void {
    this.layoutNote = undefined;
    void this.focusPage();
  }

  /** Names what looks different, as long as it is there. */
  private renderLayoutNote(): TemplateResult | typeof nothing {
    const { layoutNote: note, current } = this;
    if (!note?.isCurrent(current?.items ?? [])) return nothing;
    return html`
      <ha-alert alert-type="info" class="hint layout-note">
        <div class="hint-text" role="group" tabindex="0">
          ${strings.layoutRules.looksDifferent(note.names.join(", "))}
        </div>
        <ha-button slot="action" @click=${this.closeLayoutNote}>
          ${strings.common.close}
        </ha-button>
      </ha-alert>
    `;
  }

  private noteLostVersion({ id, name }: DashboardReference): void {
    this.versionsLostOf = new Map(this.versionsLostOf).set(id, name);
  }

  private closeVersionLost(): void {
    this.versionsLostOf = new Map();
    void this.focusPage();
  }

  /** After a hint is closed, because the button that closed it is gone by then. */
  private async focusPage(): Promise<void> {
    await this.updateComplete;
    this.gallery?.focus();
    if (this.editor) focusOnce(this.editor);
  }

  private renderVersionLost(): TemplateResult | typeof nothing {
    if (this.versionsLostOf.size === 0) {
      return nothing;
    }
    return html`
      <ha-alert
        class="version-lost"
        alert-type="warning"
        dismissable
        @alert-dismissed-clicked=${this.closeVersionLost}
      >
        ${strings.versions.lost([...this.versionsLostOf.values()])}
      </ha-alert>
    `;
  }

  /** A hint stays closed while it lasts, but not in another dashboard or new content. */
  private keepClosedWarnings(
    dashboardId: string,
    warnings: RenderWarning[]
  ): void {
    const isSameContent =
      !this.itemsReplaced && this.preview?.composedFrom.id === dashboardId;
    this.itemsReplaced = false;
    const current = isSameContent ? warnings.map(warningKey) : [];
    this.closedWarnings = this.closedWarnings.filter((key) =>
      current.includes(key)
    );
  }

  private closeWarnings(): void {
    this.closedWarnings = (this.preview?.warnings ?? []).map(warningKey);
    void this.focusPage();
  }

  /** In a narrow Studio the properties, which have the warnings, are not always in view. */
  private renderNarrowWarning(): TemplateResult | typeof nothing {
    if (this.view !== "design" || !this.studioWidth.isNarrow) return nothing;
    const warnings = (this.preview?.warnings ?? []).filter(
      (warning) => !this.closedWarnings.includes(warningKey(warning))
    );
    const [first] = warnings;
    // It would cover the panel in use. The bar says it too, and it comes back over the canvas.
    if (!first || this.hintPlace?.isOverSheet) {
      return nothing;
    }
    return html`
      <div class="hint narrow-warning">
        <ha-alert
          alert-type="warning"
          dismissable
          @alert-dismissed-clicked=${this.closeWarnings}
        >
          <div class="hint-text" role="group" tabindex="0">
            ${
              warnings.length === 1
                ? warningText(first)
                : strings.warnings.several(warnings.length)
            }
          </div>
        </ha-alert>
      </div>
    `;
  }

  /** Only over the canvas of a narrow Studio, once its room is measured. */
  private get hintPlace(): HintPlace | undefined {
    if (!this.studioWidth.isNarrow || this.view !== "design") return undefined;
    return (
      this.canvasRoom && hintPlace(this.canvasRoom, this.selectionBarPlace)
    );
  }

  private get hintPlaceStyle(): Record<string, string> {
    const place = this.hintPlace;
    if (!place) return {};
    const { left, bottom, maxHeight } = place;
    return {
      left: `${left}px`,
      bottom: `${bottom}px`,
      "max-height": `${maxHeight}px`,
    };
  }

  /** What lies over every tab of the editor, one below the other. */
  private renderHints(): TemplateResult {
    const { isNarrow } = this.studioWidth;
    const hasBar = isNarrow && this.view === "design";
    const classes = classMap({
      hints: true,
      narrow: isNarrow,
      "over-bar": hasBar,
    });
    const style = styleMap({
      ...this.layoutSizes,
      ...this.hintPlaceStyle,
    });
    return html`
      <div class=${classes} style=${style}>
        <ods-delivery-status
          .message=${this.deliveries.message(this.hass)}
          @delivery-status-close=${this.closeDeliveryStatus}
        ></ods-delivery-status>
        ${this.renderDeliveryLines()} ${this.renderUpdateOffer()}
        ${this.guideNews.map((news) => this.renderGuideHint(news))}
        ${this.renderRefusal()} ${this.renderLayoutNote()}
        ${this.renderNarrowWarning()}
      </div>
    `;
  }

  private renderEditorBody(dashboard: Dashboard): TemplateResult {
    return dashboard.mode === "basic"
      ? this.renderBasicDesign(dashboard)
      : this.renderDesign(dashboard);
  }

  private renderTab(dashboard: Dashboard): TemplateResult {
    if (this.view === "yaml") return this.renderYaml();
    if (this.view === "code") {
      return html`
        <ods-code-view
          .preview=${this.preview}
          .automatic=${allItems(dashboard.items).some(isAutomatic)}
        ></ods-code-view>
      `;
    }
    return this.renderEditorBody(dashboard);
  }

  private renderEditor(dashboard: Dashboard): TemplateResult {
    return html`
      <div class="shell">
        <ods-header
          .dashboard=${dashboard}
          .deviceName=${this.deviceName}
          .view=${this.view}
          .dirty=${this.dirty}
          .saving=${this.saving}
          .sending=${this.sending}
          .devices=${this.knownDisplays.devices}
          .unavailable=${this.knownDisplays.unavailable}
          .sendChoice=${this.chosenDisplays}
          .language=${this.language}
          @show-dashboards=${this.showGallery}
          @dashboard-name-change=${this.onNameChange}
          @dashboard-settings-open=${this.openDashboardSettings}
          @view-change=${this.onViewChange}
          @toggle-ready=${this.toggleReady}
          @dashboard-save=${this.saveDashboard}
          @send-to-device=${this.sendToDevice}
          @send-menu-open=${this.checkDisplay}
          @send-menu-gone=${this.focusPage}
          @send-choice-change=${this.onSendChoice}
          @send-to-displays=${this.sendToDisplays}
          @dashboard-export=${this.exportDashboard}
          @dashboard-import=${this.onImport}
          @help-open=${() => {
            this.shortcutsOpen = true;
          }}
        ></ods-header>
        ${this.renderError()} ${this.renderVersionLost()} ${this.renderNotice()}
        ${this.renderMisfit(dashboard)} ${this.renderTab(dashboard)}
        ${this.renderHints()} ${this.renderImportDialog()}
        ${this.renderShortcutsDialog()} ${this.renderSettingsDialog()}
        ${this.renderDisplayTrial()}
      </div>
    `;
  }

  protected render(): TemplateResult {
    return html`
      ${this.renderView()} ${this.renderConflictDialog()}
    `;
  }

  private renderView(): TemplateResult {
    if (this.loading) {
      return html`
        <div class="dashboard-empty">
          <p>${strings.app.loading}</p>
        </div>
      `;
    }
    if (this.view === "settings") return this.renderSettings();
    const dashboard = this.current;
    if (this.view === "dashboards" || !dashboard) {
      return this.renderGallery();
    }
    return this.renderEditor(dashboard);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ods-app": OdsApp;
  }
}
