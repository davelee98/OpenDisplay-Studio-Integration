import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { parse } from "yaml";

/** Helpers shared by the specs that open the editor on the Kitchen dashboard. */

export const openGallery = async (page: Page) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dashboards", exact: true })
  ).toBeVisible();
};

export const openDashboard = async (page: Page, name: string) => {
  await page.getByRole("button", { name: `Open dashboard ${name}` }).click();
  await expect(
    page.getByRole("button", { name: "Dashboards", exact: true })
  ).toBeVisible();
};

/** Opens the menu of a dashboard in the gallery; its button shows once it is pointed at. */
export const openDashboardMenu = async (page: Page, name: string) => {
  await page
    .getByRole("button", { name: `Open dashboard ${name}`, exact: true })
    .hover();
  const trigger = page.getByRole("button", {
    name: `Dashboard actions for ${name}`,
    exact: true,
  });
  await expect(trigger).toHaveCSS("opacity", "1");
  await trigger.click();
  const menu = page.getByRole("menu", {
    name: `Actions for ${name}`,
    exact: true,
  });
  await expect(menu).toBeVisible();
  return menu;
};

export const openKitchen = async (page: Page) => {
  await openGallery(page);
  await openDashboard(page, "Kitchen display");
  await expect(
    page.getByAltText("Authoritative rendered display preview")
  ).toBeVisible();
};

/** Make the editor use its own id generator, as Home Assistant's insecure contexts do. */
export const withoutRandomUuid = async (page: Page) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis.crypto, "randomUUID", {
      configurable: true,
      value: undefined,
    });
  });
};

export const lastCall = (page: Page, type: string) =>
  page.evaluate(
    (wanted) =>
      window.__ODS_E2E__.calls().findLast((call) => call.type === wanted),
    type
  );

export const callCount = (page: Page, type: string) =>
  page.evaluate(
    (wanted) =>
      window.__ODS_E2E__.calls().filter((call) => call.type === wanted).length,
    type
  );

/** A tile of the element library. Its name starts with an icon glyph, so match by text. */
export const libraryItem = (page: Page, name: string) =>
  page.locator("ods-library .catalog-item").filter({
    has: page.locator("strong", { hasText: new RegExp(`^${name}$`) }),
  });

/** The names of the nine anchors as the anchor picker titles them. */
const ANCHOR_NAMES: Record<string, string> = {
  lt: "Top left",
  mt: "Top center",
  rt: "Top right",
  lm: "Middle left",
  mm: "Center",
  rm: "Middle right",
  lb: "Bottom left",
  mb: "Bottom center",
  rb: "Bottom right",
};

/** Opens the anchor picker of the selected element and picks one of the nine places. */
export const chooseAnchor = async (page: Page, anchor: string) => {
  await page.getByRole("button", { name: "Anchor", exact: true }).click();
  await page
    .locator("ods-popover ods-anchor-picker")
    .getByRole("button", { name: ANCHOR_NAMES[anchor], exact: true })
    .click();
};

/** Exports the open dashboard; gives the name and the text of the file. */
export const exportAs = async (page: Page, format: "JSON" | "YAML") => {
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await page.getByRole("button", { name: `${format} file` }).click();
  const saved = await download;
  return {
    name: saved.suggestedFilename(),
    text: readFileSync(await saved.path(), "utf-8"),
  };
};

const BUILTIN_WIDGETS = path.join(
  import.meta.dirname,
  "../../custom_components/opendisplay_studio/widgets"
);

/** How many widgets the repository ships, which are the ones the dev harness offers. */
export const builtinWidgetCount = (): number =>
  globSync("*/widget.yml", { cwd: BUILTIN_WIDGETS }).length;

/** The version of a built-in widget, which a dashboard gets when it is opened or changed. */
export const widgetVersion = (type: string): string => {
  const folder = type.replaceAll("-", "_");
  const manifest = path.join(BUILTIN_WIDGETS, folder, "widget.yml");
  return parse(readFileSync(manifest, "utf-8")).version;
};

/** The text of a dashboard file that the tests of the backend use too. */
export const storedDashboardFile = (
  name: string,
  format: "json" | "yaml" = "json"
): string =>
  readFileSync(
    path.join(
      import.meta.dirname,
      "../../tests/fixtures/dashboard_files",
      `${name}.${format}`
    ),
    "utf-8"
  );

/**
 * Stands between the panel and the backend for one command, which fails or has to wait. The
 * connection breaks once with `drop`, before the backend gets the command, and with `lose`,
 * after the backend carried it out. With `late` the answer to the first one arrives after those
 * to the next, or fails then with `late-refusal`. A `code` is what the backend refuses with.
 */
export const onCommand = (
  page: Page,
  type: string,
  how:
    | "unconfirmed"
    | "refuse"
    | "wait"
    | "drop"
    | "lose"
    | "late"
    | "late-refusal"
    | { code: string; translation_placeholders?: Record<string, unknown> }
) =>
  page.evaluate(
    ([command, behaviour]) => {
      const panel = document.querySelector("ods-app") as HTMLElement & {
        hass: { callWS: (message: { type: string }) => Promise<unknown> };
      };
      const { hass } = panel;
      let lost = false;
      const answer = async (message: { type: string }): Promise<unknown> => {
        if (message.type !== command) return hass.callWS(message);
        if (behaviour === "unconfirmed") {
          if (lost) return hass.callWS(message);
          lost = true;
          throw { code: "save_unconfirmed", message: "save unconfirmed" };
        }
        if (typeof behaviour === "object") {
          throw { ...behaviour, message: "in the words of the backend" };
        }
        if (behaviour === "refuse") {
          throw {
            code: "invalid_dashboard",
            message: "dashboard limit reached",
          };
        }
        if (behaviour === "drop" || behaviour === "lose") {
          if (lost) return hass.callWS(message);
          lost = true;
          if (behaviour === "lose") await hass.callWS(message);
          throw { code: 3, message: "Connection lost" };
        }
        const finished = new Promise((resolve) =>
          window.addEventListener("finish-commands", function listen(event) {
            const { detail } = event as CustomEvent<string | undefined>;
            if (detail && detail !== command) return;
            window.removeEventListener("finish-commands", listen);
            resolve(undefined);
          })
        );
        if (behaviour === "late" || behaviour === "late-refusal") {
          if (lost) return hass.callWS(message);
          lost = true;
          const found = await hass.callWS(message);
          await finished;
          if (behaviour === "late") return found;
          throw { code: 3, message: "Connection lost" };
        }
        await finished;
        return hass.callWS(message);
      };
      panel.hass = { ...hass, callWS: answer };
    },
    [type, how] as const
  );

/** From now on a save cannot store the version it replaces, or can again. */
export const loseVersions = (page: Page, lost: boolean) =>
  page.evaluate((value) => window.__ODS_E2E__.loseVersions(value), lost);

/** Lets the commands that wait go on: all of them, or those of one type. */
export const finishCommands = (page: Page, type?: string) =>
  page.evaluate(
    (detail) =>
      window.dispatchEvent(new CustomEvent("finish-commands", { detail })),
    type
  );

/** The system takes the mouse away in the middle of a drag. */
export const cancelPointer = (page: Page) =>
  page.evaluate(
    // In Chromium the mouse is always pointer 1.
    () =>
      window.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1 }))
  );

/** Whether the focus is on an element of the page that is not in the dialog. */
const focusIsBehind = (page: Page, dialogTag: string) =>
  page.evaluate((tag) => {
    const path: string[] = [];
    let focused = document.activeElement;
    while (focused) {
      path.push(focused.localName);
      focused = focused.shadowRoot?.activeElement ?? null;
    }
    // The body has the focus while the browser's own controls have it.
    return path[0] !== "body" && !path.includes(tag);
  }, dialogTag);

/** Tab and Shift+Tab go round in a dialog and never reach the page behind it. */
export const expectFocusStaysIn = async (page: Page, dialogTag: string) => {
  const keys = ["Tab", "Shift+Tab"].flatMap((key) => Array(12).fill(key));
  for (const key of keys) {
    await page.keyboard.press(key);
    expect(await focusIsBehind(page, dialogTag)).toBe(false);
  }
};

export const PHOTO_ADDRESS = "https://photos.example/garden.png";
export const TEMPLATE_ADDRESS =
  "https://spy.example/?{{ states('alarm_control_panel.home') }}";

/** An advanced dashboard file with a photo, a photo whose address is a template and a text. */
export const fileWithAddresses = (): string => {
  const file = JSON.parse(storedDashboardFile("version-2-advanced"));
  const image = (id: string, url: string, expressions?: object) => ({
    id,
    name: id,
    hidden: false,
    locked: false,
    kind: "primitive",
    primitive: { type: "dlimg", url, x: 5, y: 5, xsize: 90, ysize: 60 },
    ...(expressions && { expressions }),
  });
  file.dashboard.items = [
    image("photo", PHOTO_ADDRESS),
    image("spy", "/local/a.png", { url: TEMPLATE_ADDRESS }),
    image("home", "/local/b.png"),
  ];
  return JSON.stringify(file);
};

/** The addresses of `.example` servers the page asks for from now on. */
export const watchRequests = (page: Page): string[] => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).hostname.endsWith(".example")) {
      requests.push(request.url());
    }
  });
  return requests;
};

/** Choose a JSON file in the editor; a dialog then asks about it. */
export const importFile = async (page: Page, content: string) => {
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: /^(Import|Importieren|Importuj)$/ })
    .click();
  await (
    await chooser
  ).setFiles({
    name: "dashboard.json",
    mimeType: "application/json",
    buffer: Buffer.from(content),
  });
};

/** Goes from what a file needs to its entities. */
export const showEntities = (page: Page) =>
  page
    .locator("ods-import-dialog")
    .getByRole("button", { name: "Next", exact: true })
    .click();

/** Imports with the entities of the file. */
export const skipEntities = (page: Page) =>
  page
    .locator("ods-import-dialog")
    .getByRole("button", { name: "Skip", exact: true })
    .click();

const HALL_TEMPLATE = "{{ states('sensor.hall') }}";

/** An advanced dashboard file whose widget, plot and template use the same entity. */
export const fileWithEntities = (): string => {
  const file = JSON.parse(storedDashboardFile("version-2-advanced"));
  const state = { hidden: false, locked: false };
  file.dashboard.items = [
    {
      ...state,
      id: "card",
      name: "Hall card",
      kind: "widget",
      widget: {
        type: "sensor-card",
        version: "1.0.0",
        sources: { entities: [{ id: "sensor.hall" }] },
        options: {},
      },
      frame: { x: 10, y: 10, width: 200, height: 100 },
    },
    {
      ...state,
      id: "history",
      name: "History",
      kind: "primitive",
      primitive: {
        type: "plot",
        x_start: 10,
        y_start: 120,
        x_end: 200,
        y_end: 200,
        data: [
          { entity: "sensor.hall", color: "black", width: 2 },
          { entity: "sensor.kitchen_power", color: "black", width: 2 },
        ],
      },
    },
    {
      ...state,
      id: "label",
      name: "Label",
      kind: "primitive",
      primitive: { type: "text", value: "-", x: 10, y: 210 },
      expressions: { value: HALL_TEMPLATE },
    },
  ];
  return JSON.stringify(file);
};

/** An advanced dashboard file with a slot for two widgets and one for a calendar. */
export const fileWithSlots = (): string => {
  const file = JSON.parse(storedDashboardFile("version-2-advanced"));
  const widget = (id: string, type: string) => ({
    id,
    name: id,
    hidden: false,
    locked: false,
    kind: "widget",
    widget: { type, version: "1.0.0", sources: {}, options: {} },
    frame: { x: 10, y: 10, width: 200, height: 100 },
  });
  file.dashboard.items = [
    widget("today", "weather"),
    widget("week", "weather"),
    widget("dates", "agenda"),
  ];
  file.slots = [
    {
      id: "weather",
      label: "Weather at home",
      fills: [
        { item: "today", source: "weather" },
        { item: "week", source: "weather" },
      ],
    },
    {
      id: "calendar",
      label: "Your calendar",
      fills: [{ item: "dates", source: "calendars" }],
    },
  ];
  return JSON.stringify(file);
};

/** The ids of the elements in the layers panel, from top to bottom. */
export const rowIds = (page: Page) =>
  page
    .locator(".layer-row")
    .evaluateAll((rows) =>
      rows.map((row) => (row as HTMLElement).dataset.itemId)
    );

const middleOfRow = async (page: Page, selector: string) => {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error("The row is not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Takes a row of the layers panel and holds it over the root row, without letting go. */
export const holdRowOverRoot = async (page: Page, itemId: string) => {
  const row = await middleOfRow(page, `.layer-row[data-item-id="${itemId}"]`);
  const root = await middleOfRow(page, ".root-row");
  await page.mouse.move(row.x, row.y);
  await page.mouse.down();
  await page.mouse.move(root.x, root.y, { steps: 5 });
  await expect(page.locator(".root-row.drop-inside")).toHaveCount(1);
};

/** Moves a little over the root row and lets go. */
export const letGoOverRoot = async (page: Page) => {
  const root = await middleOfRow(page, ".root-row");
  await page.mouse.move(root.x + 3, root.y, { steps: 2 });
  await expect(page.locator(".drop-inside, .dragging")).toHaveCount(0);
  await page.mouse.up();
};

/** Goes to a step of the Basic editor. */
export const showStep = (page: Page, step: "Layout" | "Widgets") =>
  page
    .locator("ods-basic-steps")
    .getByRole("button", { name: step, exact: true })
    .click();

/** A basic dashboard of two by two regions with a widget in the ones given by their letter. */
export const openWithWidgets = async (page: Page, letters: string) => {
  await openGallery(page);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("radio", { name: /Basic/ }).click();
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Hall");
  await dialog.getByRole("button", { name: "Create dashboard" }).click();
  await showStep(page, "Widgets");
  for (const letter of letters) {
    await page
      .getByRole("button", { name: `Region ${letter}`, exact: true })
      .click();
    await page
      .locator("ods-library .catalog-item")
      .filter({ hasText: "Sensor card" })
      .click();
  }
  await expect(page.locator("ods-region-layer .slot:not(.empty)")).toHaveCount(
    letters.length
  );
  await showStep(page, "Layout");
};

/** An empty dashboard as the backend has it stored, Ready for the display in the hallway. */
export const storedDashboard = (
  id: string,
  name: string,
  values: Record<string, unknown> = {}
) => ({
  id,
  schemaVersion: 1,
  name,
  mode: "advanced",
  status: "ready",
  language: "en",
  display: {
    profileId: "custom",
    width: 800,
    height: 480,
    palette: "bwr",
    background: "white",
    padding: 0,
    snapSize: 5,
    rotation: 0,
    deviceId: "hallway",
    mediaAsDesigned: false,
  },
  items: [],
  createdAt: "2026-09-18T10:00:00+00:00",
  updatedAt: "2026-09-22T09:15:00+00:00",
  ...values,
});

/** Opens Studio with these dashboards, and displays of the harness by their ids. */
export const openWithDashboards = async (
  page: Page,
  dashboards: Array<ReturnType<typeof storedDashboard>>,
  { devices = ["hallway"], address = "/" } = {}
) => {
  await page.addInitScript(
    ([list, ids]) => {
      window.__ODS_PROMO__ = {
        dashboards: list as unknown as Array<never>,
        devices: ids,
      };
    },
    [dashboards, devices] as const
  );
  await page.goto(address);
};

/** What the backend finds out about a display or its schedule, whoever changed it. */
export const changeDisplay = (
  page: Page,
  deviceId: string,
  changes: Record<string, unknown>
) =>
  page.evaluate(
    ([id, values]) =>
      window.__ODS_E2E__.displays.change(id, values as Record<string, never>),
    [deviceId, changes] as const
  );

/** The log of the last sends to a display, whoever sent. The newest comes first. */
export const setLastSends = (
  page: Page,
  deviceId: string,
  sends: Array<Record<string, unknown>>
) =>
  page.evaluate(
    ([id, entries]) => window.__ODS_E2E__.lastSends.set(id, entries),
    [deviceId, sends] as const
  );

export const SCHEDULE = {
  dashboardId: null,
  automatic: false,
  minimumMinutes: null,
  longestMinutes: null,
  quietHours: null,
};

/** A red rectangle that the display of the kitchen cuts, beside the Inklet it cuts. */
export const withRedRectangle = async (page: Page) => {
  await openKitchen(page);
  await page.evaluate(() => {
    const panel = document.querySelector("ods-app") as unknown as {
      current: { items: object[] };
    };
    const primitive = {
      type: "rectangle",
      x_start: 200,
      y_start: 20,
      x_end: 399,
      y_end: 60,
      fill: "red",
      outline: "black",
      width: 1,
    };
    const kept = { ...primitive, x_start: 10, x_end: 30, outline: "red" };
    const item = { kind: "primitive", locked: false, hidden: false };
    panel.current = {
      ...panel.current,
      items: [
        ...panel.current.items,
        { ...item, id: "bar", name: "Bar", primitive },
        { ...item, id: "kept", name: "Kept", primitive: kept },
      ],
    };
  });
};

/** A section of the settings of an element. */
export const settingsSection = (page: Page, name: RegExp) =>
  page.locator("details.inspector-section", {
    has: page.locator("summary", { hasText: name }),
  });

export const openSection = async (page: Page, name: RegExp) => {
  const section = settingsSection(page, name);
  await section.scrollIntoViewIfNeeded();
  if ((await section.getAttribute("open")) === null) {
    await section.locator("summary").click();
  }
};
