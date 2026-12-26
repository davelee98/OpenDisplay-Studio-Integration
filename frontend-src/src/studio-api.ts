import type {
  BootstrapResponse,
  ComposePreviewResponse,
  ContainerItem,
  Dashboard,
  DashboardImport,
  DashboardPicture,
  DashboardVersion,
  DeliveryNews,
  DisplayChange,
  FreedContainer,
  DisplayList,
  DisplaySchedule,
  DisplaysNews,
  FontInfo,
  HomeAssistant,
  InstalledCatalog,
  Margins,
  PauseChange,
  RuleChange,
  SavedDashboard,
  SendingPreview,
  SendsNews,
  SentDashboard,
  SentPicture,
  SentToDisplays,
  IconCatalog,
  GridLayout,
  ImportChoices,
  GroupPlan,
  GroupTemplatesNews,
  ImportPlan,
  LayoutFrames,
  MigratedWidget,
  PackageReview,
  Starter,
  StarterRequest,
  StoredDashboard,
  WidgetConfig,
  WidgetCatalog,
  WidgetsNews,
} from "./types";

/** The `opendisplay_studio/*` WebSocket commands, one function each. */

export const bootstrap = (hass: HomeAssistant): Promise<BootstrapResponse> =>
  hass.callWS<BootstrapResponse>({
    type: "opendisplay_studio/bootstrap",
    language: hass.language,
  });

/** Where the cells and regions of a layout are on a display, laid out by the backend. */
export const layoutFrames = (
  hass: HomeAssistant,
  display: { width: number; height: number; padding: number },
  layout: GridLayout
): Promise<LayoutFrames> =>
  hass.callWS<LayoutFrames>({
    type: "opendisplay_studio/layout_frames",
    width: display.width,
    height: display.height,
    padding: display.padding,
    layout,
  });

/** Loads the widget packages again, without restarting Home Assistant. */
export const reloadWidgets = (hass: HomeAssistant): Promise<WidgetCatalog> =>
  hass.callWS<WidgetCatalog>({
    type: "opendisplay_studio/reload_widgets",
    language: hass.language,
  });

/** The same as the last reload has answered. Nothing is loaded. */
export const listWidgets = (hass: HomeAssistant): Promise<WidgetCatalog> =>
  hass.callWS<WidgetCatalog>({
    type: "opendisplay_studio/list_widgets",
    language: hass.language,
  });

/** Tells what a ZIP file in base64 holds and what it would replace. Nothing of it runs. */
export const reviewWidgetPackage = (
  hass: HomeAssistant,
  data: string
): Promise<PackageReview> =>
  hass.callWS<PackageReview>({
    type: "opendisplay_studio/review_widget_package",
    data,
  });

/** Installs exactly the file that was reviewed, and loads the widgets again. */
export const installWidgetPackage = (
  hass: HomeAssistant,
  confirmed: {
    data: string;
    digest: string;
    replaces: string | null;
    accept_broken: boolean;
  }
): Promise<InstalledCatalog> =>
  hass.callWS<InstalledCatalog>({
    type: "opendisplay_studio/install_widget_package",
    ...confirmed,
    language: hass.language,
  });

/** Removes a package of the user, and loads the widgets again. */
export const removeWidgetPackage = (
  hass: HomeAssistant,
  folder: string,
  force: boolean
): Promise<WidgetCatalog> =>
  hass.callWS<WidgetCatalog>({
    type: "opendisplay_studio/remove_widget_package",
    folder,
    force,
    language: hass.language,
  });

/** Tells which catalog there is, as `subscribeDelivery` does. */
export const subscribeWidgets = (
  connection: HomeAssistant["connection"],
  tell: (news: WidgetsNews) => void
): Promise<() => Promise<void>> =>
  connection.subscribeMessage<WidgetsNews>(
    tell,
    { type: "opendisplay_studio/subscribe_widgets" },
    { resubscribe: false }
  );

/**
 * What items store for their widgets, in the form of the versions installed now and in the
 * same order. Nothing is stored.
 */
export const migrateWidgets = async (
  hass: HomeAssistant,
  widgets: WidgetConfig[]
): Promise<MigratedWidget[]> => {
  const result = await hass.callWS<{ widgets: MigratedWidget[] }>({
    type: "opendisplay_studio/migrate_widgets",
    widgets,
  });
  return result.widgets;
};

export const createDashboard = async (
  hass: HomeAssistant,
  dashboard: Dashboard
): Promise<Dashboard> => {
  const result = await hass.callWS<{ dashboard: Dashboard }>({
    type: "opendisplay_studio/create_dashboard",
    dashboard,
  });
  return result.dashboard;
};

/** Stores a basic dashboard as an advanced one that looks the same. */
export const createAsAdvanced = async (
  hass: HomeAssistant,
  dashboard: Dashboard
): Promise<Dashboard> => {
  const result = await hass.callWS<{ dashboard: Dashboard }>({
    type: "opendisplay_studio/create_dashboard",
    dashboard,
    as_advanced: true,
  });
  return result.dashboard;
};

/** With `overwrite` nothing is saved unless the version that is replaced can be kept. */
export const updateDashboard = (
  hass: HomeAssistant,
  dashboard: Dashboard,
  overwrite = false
): Promise<SavedDashboard> =>
  hass.callWS<SavedDashboard>({
    type: "opendisplay_studio/update_dashboard",
    dashboard_id: dashboard.id,
    dashboard,
    overwrite,
  });

/** The elements of a dashboard for the display it has here; nothing is stored. */
export const changeDisplay = (
  hass: HomeAssistant,
  dashboard: Dashboard,
  colorMap?: Record<string, string>
): Promise<DisplayChange> =>
  hass.callWS<DisplayChange>({
    type: "opendisplay_studio/change_display",
    dashboard,
    display: dashboard.display,
    ...(colorMap && { colorMap }),
  });

/** An automatic container with its elements stored where they are now; nothing is saved. */
export const freeContainer = (
  hass: HomeAssistant,
  dashboard: Dashboard,
  containerId: string
): Promise<FreedContainer> =>
  hass.callWS<FreedContainer>({
    type: "opendisplay_studio/free_container",
    dashboard,
    container_id: containerId,
  });

/** The group of elements that looks like an Inklet does now; nothing is saved. */
export const convertWidget = async (
  hass: HomeAssistant,
  dashboard: Dashboard,
  itemId: string
): Promise<ContainerItem> => {
  const { container } = await hass.callWS<{ container: ContainerItem }>({
    type: "opendisplay_studio/convert_widget",
    dashboard,
    item_id: itemId,
    language: hass.language,
  });
  return container;
};

/** What is stored for a dashboard now, whatever the panel knows about it. */
export const getDashboard = (
  hass: HomeAssistant,
  dashboardId: string
): Promise<StoredDashboard> =>
  hass.callWS<StoredDashboard>({
    type: "opendisplay_studio/get_dashboard",
    dashboard_id: dashboardId,
  });

/** The earlier versions that are kept of a dashboard, newest first. */
export const listVersions = async (
  hass: HomeAssistant,
  dashboardId: string
): Promise<DashboardVersion[]> => {
  const result = await hass.callWS<{ versions: DashboardVersion[] }>({
    type: "opendisplay_studio/list_versions",
    dashboard_id: dashboardId,
  });
  return result.versions;
};

/** The address of a picture of an earlier version, drawn with the data of now. */
export const previewVersion = async (
  hass: HomeAssistant,
  dashboardId: string,
  version: string
): Promise<string> => {
  const result = await hass.callWS<{ imageUrl: string }>({
    type: "opendisplay_studio/preview_version",
    dashboard_id: dashboardId,
    version,
  });
  return result.imageUrl;
};

/** The picture of a saved dashboard for its card. Without `draw`, only one there is already. */
export const dashboardPicture = (
  hass: HomeAssistant,
  dashboardId: string,
  draw: boolean
): Promise<DashboardPicture> =>
  hass.callWS<DashboardPicture>({
    type: "opendisplay_studio/dashboard_picture",
    dashboard_id: dashboardId,
    draw,
  });

/** Saves an earlier version again, in place of the version the user knows about. */
export const restoreVersion = async (
  hass: HomeAssistant,
  dashboard: Pick<Dashboard, "id" | "updatedAt">,
  version: string
): Promise<Dashboard> => {
  const result = await hass.callWS<{ dashboard: Dashboard }>({
    type: "opendisplay_studio/restore_version",
    dashboard_id: dashboard.id,
    version,
    updated_at: dashboard.updatedAt,
  });
  return result.dashboard;
};

export const deleteDashboard = async (
  hass: HomeAssistant,
  dashboardId: string
): Promise<void> => {
  await hass.callWS({
    type: "opendisplay_studio/delete_dashboard",
    dashboard_id: dashboardId,
  });
};

/** Renders a dashboard on the backend; the canvas shows exactly this image. */
export const composePreview = (
  hass: HomeAssistant,
  dashboard: Dashboard
): Promise<ComposePreviewResponse> =>
  hass.callWS<ComposePreviewResponse>({
    type: "opendisplay_studio/compose_preview",
    dashboard: structuredClone(dashboard),
  });

/** Draws what a display would get now, of a dashboard that is stored or not. */
export const previewSending = (
  hass: HomeAssistant,
  dashboard: Dashboard
): Promise<SendingPreview> =>
  hass.callWS<SendingPreview>({
    type: "opendisplay_studio/preview_sending",
    dashboard: structuredClone(dashboard),
  });

/** The OpenDisplay devices a dashboard can be made for, and those out of reach. */
export const listDevices = (hass: HomeAssistant): Promise<DisplayList> =>
  hass.callWS<DisplayList>({ type: "opendisplay_studio/list_devices" });

/** Sends a card with a number in each corner to a display, to find out which way up it is. */
export const sendOrientationCard = async (
  hass: HomeAssistant,
  deviceId: string
): Promise<void> => {
  await hass.callWS({
    type: "opendisplay_studio/send_orientation_card",
    device_id: deviceId,
  });
};

/** Renders the dashboard as the device shows it and uploads it to the device. */
export const sendToDevice = (
  hass: HomeAssistant,
  dashboard: Dashboard
): Promise<SentDashboard> =>
  hass.callWS<SentDashboard>({
    type: "opendisplay_studio/send_to_device",
    dashboard: structuredClone(dashboard),
  });

/** Draws the dashboard once and uploads it to these displays, one after another. */
export const sendToDisplays = (
  hass: HomeAssistant,
  dashboard: Dashboard,
  deviceIds: string[]
): Promise<SentToDisplays> =>
  hass.callWS<SentToDisplays>({
    type: "opendisplay_studio/send_to_displays",
    dashboard: structuredClone(dashboard),
    device_ids: deviceIds,
  });

/**
 * Tells what became of the pictures for a display. Returns what ends this. The caller renews
 * it after the connection was lost, because Home Assistant does not say when that fails.
 */
export const subscribeDelivery = (
  connection: HomeAssistant["connection"],
  deviceId: string,
  tell: (news: DeliveryNews) => void
): Promise<() => Promise<void>> =>
  connection.subscribeMessage<DeliveryNews>(
    tell,
    { type: "opendisplay_studio/subscribe_delivery", device_id: deviceId },
    { resubscribe: false }
  );

/** Tells of all displays and of what they show by themselves, as `subscribeDelivery` does. */
export const subscribeDisplays = (
  connection: HomeAssistant["connection"],
  tell: (news: DisplaysNews) => void
): Promise<() => Promise<void>> =>
  connection.subscribeMessage<DisplaysNews>(
    tell,
    { type: "opendisplay_studio/subscribe_displays" },
    { resubscribe: false }
  );

/** Tells of the last sends to one display, as `subscribeDelivery` does. */
export const subscribeSends = (
  connection: HomeAssistant["connection"],
  deviceId: string,
  tell: (news: SendsNews) => void
): Promise<() => Promise<void>> =>
  connection.subscribeMessage<SendsNews>(
    tell,
    { type: "opendisplay_studio/subscribe_sends", device_id: deviceId },
    { resubscribe: false }
  );

/** The picture of one of the last sends to a display, as the display got it. */
export const sentPicture = (
  hass: HomeAssistant,
  deviceId: string,
  sendId: string
): Promise<SentPicture> =>
  hass.callWS<SentPicture>({
    type: "opendisplay_studio/sent_picture",
    device_id: deviceId,
    send_id: sendId,
  });

/** Sends that picture to the same display again. `digest` is that of the one on the screen. */
export const resendPicture = (
  hass: HomeAssistant,
  deviceId: string,
  sendId: string,
  digest: string
): Promise<Pick<SentDashboard, "delivery" | "isReplaced">> =>
  hass.callWS({
    type: "opendisplay_studio/resend_picture",
    device_id: deviceId,
    send_id: sendId,
    digest,
  });

/** Changes what a display shows by itself. What is left out stays as it is. */
export const setDisplaySchedule = async (
  hass: HomeAssistant,
  deviceId: string,
  changes: Partial<DisplaySchedule>
): Promise<void> => {
  await hass.callWS({
    type: "opendisplay_studio/set_display_schedule",
    device_id: deviceId,
    ...changes,
  });
};

/** Stores how many pixels the frame of a display hides at each edge of a picture. */
export const setDisplayMargins = async (
  hass: HomeAssistant,
  deviceId: string,
  margins: Margins
): Promise<void> => {
  await hass.callWS({
    type: "opendisplay_studio/set_display_margins",
    device_id: deviceId,
    margins,
  });
};

/** Chooses whether the pictures for a display show that its battery is low. */
export const setDisplayBatteryMark = async (
  hass: HomeAssistant,
  deviceId: string,
  shown: boolean
): Promise<void> => {
  await hass.callWS({
    type: "opendisplay_studio/set_display_battery_mark",
    device_id: deviceId,
    shown,
  });
};

/** Pauses a display or ends its pause. The backend counts the minutes with its own clock. */
export const changeDisplayPause = async (
  hass: HomeAssistant,
  deviceId: string,
  change: PauseChange
): Promise<void> => {
  await hass.callWS(
    change.type === "resume"
      ? { type: "opendisplay_studio/resume_display", device_id: deviceId }
      : {
          type: "opendisplay_studio/pause_display",
          device_id: deviceId,
          minutes: change.minutes,
        }
  );
};

/** Stores or deletes a rule of a display, or ends what runs. */
export const changeDisplayRules = async (
  hass: HomeAssistant,
  deviceId: string,
  change: RuleChange
): Promise<void> => {
  const target = { device_id: deviceId };
  if (change.type === "end") {
    await hass.callWS({
      type: "opendisplay_studio/end_display_rules",
      ...target,
    });
    return;
  }
  await hass.callWS(
    change.type === "delete"
      ? {
          type: "opendisplay_studio/delete_display_rule",
          ...target,
          rule_id: change.id,
        }
      : {
          type: "opendisplay_studio/set_display_rule",
          ...target,
          rule: change.rule,
        }
  );
};

/** The file for a dashboard as the panel has it, saved or not. */
export const exportDashboard = async (
  hass: HomeAssistant,
  dashboard: Dashboard
): Promise<unknown> => {
  const result = await hass.callWS<{ file: unknown }>({
    type: "opendisplay_studio/export_dashboard",
    dashboard: structuredClone(dashboard),
  });
  return result.file;
};

/** The record of a broken dashboard, exactly as it is stored. */
export const exportBrokenDashboard = async (
  hass: HomeAssistant,
  dashboardId: string
): Promise<unknown> => {
  const result = await hass.callWS<{ record: unknown }>({
    type: "opendisplay_studio/export_broken_dashboard",
    dashboard_id: dashboardId,
  });
  return result.record;
};

/**
 * Checks a dashboard file against the open dashboard and returns the content that replaces
 * its own, with the choices of the user applied. Nothing the file points to is loaded for it.
 */
export const prepareImport = (
  hass: HomeAssistant,
  file: unknown,
  open: Pick<Dashboard, "mode" | "display">,
  choices?: ImportChoices
): Promise<ImportPlan> =>
  hass.callWS<ImportPlan>({
    type: "opendisplay_studio/prepare_import",
    file,
    mode: open.mode,
    display: open.display,
    ...(choices && { choices }),
  });

/** The file for a group, which has its place on the display. Nothing is saved. */
export const exportGroup = async (
  hass: HomeAssistant,
  group: ContainerItem,
  display: Dashboard["display"]
): Promise<unknown> => {
  const result = await hass.callWS<{ file: unknown }>({
    type: "opendisplay_studio/export_group",
    group,
    display,
  });
  return result.file;
};

/**
 * Checks the file of a group and returns the group for the display of the open dashboard, with
 * the choices of the user applied. Nothing the file points to is loaded for it.
 */
export const prepareGroup = (
  hass: HomeAssistant,
  file: unknown,
  display: Dashboard["display"],
  choices?: ImportChoices
): Promise<GroupPlan> =>
  hass.callWS<GroupPlan>({
    type: "opendisplay_studio/prepare_group",
    file,
    display,
    ...(choices && { choices }),
  });

/** Tells of the group templates, as `subscribeDelivery` does. */
export const subscribeGroupTemplates = (
  connection: HomeAssistant["connection"],
  tell: (news: GroupTemplatesNews) => void
): Promise<() => Promise<void>> =>
  connection.subscribeMessage<GroupTemplatesNews>(
    tell,
    { type: "opendisplay_studio/subscribe_group_templates" },
    { resubscribe: false }
  );

/** Stores the group of a file as a template, with what was chosen when it was inserted. */
export const saveGroupTemplate = async (
  hass: HomeAssistant,
  name: string,
  file: unknown,
  choices?: ImportChoices
): Promise<void> => {
  await hass.callWS({
    type: "opendisplay_studio/save_group_template",
    name,
    file,
    // A template keeps the palette it was made for.
    ...(choices && { choices: choicesWithoutColors(choices) }),
  });
};

/** A template as the file of its group. A broken one has only the `record` that is stored. */
export const getGroupTemplate = (
  hass: HomeAssistant,
  templateId: string
): Promise<{ file?: unknown; record?: unknown }> =>
  hass.callWS<{ file?: unknown; record?: unknown }>({
    type: "opendisplay_studio/get_group_template",
    template_id: templateId,
  });

export const renameGroupTemplate = async (
  hass: HomeAssistant,
  templateId: string,
  name: string
): Promise<void> => {
  await hass.callWS({
    type: "opendisplay_studio/rename_group_template",
    template_id: templateId,
    name,
  });
};

export const deleteGroupTemplate = async (
  hass: HomeAssistant,
  templateId: string
): Promise<void> => {
  await hass.callWS({
    type: "opendisplay_studio/delete_group_template",
    template_id: templateId,
  });
};

const choicesWithoutColors = ({
  leaveOut,
  entities,
  slots,
}: ImportChoices): Omit<ImportChoices, "colorMap"> => ({
  leaveOut,
  entities,
  slots,
});

/**
 * Checks a dashboard file for a new dashboard and says what the user has to know first. With
 * `mode` it is the edited YAML of the open dashboard, which has to keep its mode.
 */
export const readDashboardFile = (
  hass: HomeAssistant,
  file: unknown,
  choices?: ImportChoices,
  mode?: Dashboard["mode"]
): Promise<DashboardImport> => {
  return hass.callWS<DashboardImport>({
    type: "opendisplay_studio/read_dashboard_file",
    file,
    ...(mode && { mode }),
    // A new dashboard keeps the palette of the file, so there are no colors to map.
    ...(choices && { choices: choicesWithoutColors(choices) }),
  });
};

/** The starters that fit a display, each with its file for that display and language. */
export const listStarters = async (
  hass: HomeAssistant,
  request: StarterRequest
): Promise<Starter[]> => {
  const result = await hass.callWS<{ starters: Starter[] }>({
    type: "opendisplay_studio/list_starters",
    ...request,
  });
  return result.starters;
};

let iconCatalog: Promise<IconCatalog> | undefined;

/** The icons the renderer can draw; asked for once, since the list is long and never changes. */
export const listIcons = (hass: HomeAssistant): Promise<IconCatalog> => {
  iconCatalog ??= hass
    .callWS<{ icons: string[]; glyphs: Record<string, number> }>({
      type: "opendisplay_studio/list_icons",
    })
    .then((result) => ({
      names: result.icons,
      glyphs: Object.fromEntries(
        Object.entries(result.glyphs).map(([name, code]) => [
          name,
          String.fromCodePoint(code),
        ])
      ),
    }));
  return iconCatalog;
};

/** Every font with a picture of it and the dashboards that use it. */
export const listFonts = async (hass: HomeAssistant): Promise<FontInfo[]> => {
  const result = await hass.callWS<{ fonts: FontInfo[] }>({
    type: "opendisplay_studio/list_fonts",
  });
  return result.fonts;
};

/** Installs a font file, given as base64, and returns the fonts there are now. */
export const installFont = async (
  hass: HomeAssistant,
  filename: string,
  data: string
): Promise<FontInfo[]> => {
  const result = await hass.callWS<{ fonts: FontInfo[] }>({
    type: "opendisplay_studio/install_font",
    filename,
    data,
  });
  return result.fonts;
};

/**
 * Removes an installed font and returns the fonts there are now. Without `force` the
 * backend keeps a font that dashboards still use and says so.
 */
export const deleteFont = async (
  hass: HomeAssistant,
  name: string,
  force: boolean
): Promise<FontInfo[]> => {
  const result = await hass.callWS<{ fonts: FontInfo[] }>({
    type: "opendisplay_studio/delete_font",
    name,
    force,
  });
  return result.fonts;
};
