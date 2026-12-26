import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { libraryItem, openGallery, openWithWidgets, showStep } from "./helpers";

/**
 * Takes the README's pictures of the basic editor, the list of dashboards and the guide,
 * plain pictures of the panel as it is. It writes into `docs/images` and only runs when asked:
 * `CAPTURE_DOCS=1 WIDGET_PICTURES=<file> npx playwright test e2e/documentation-basic.spec.ts`
 * where the file holds the widgets and dashboards as the real renderer draws them, as data
 * URLs by widget id and by name.
 * `scripts/basic_pictures.py` writes that file and turns the pictures into WebP.
 */
test.skip(!process.env.CAPTURE_DOCS, "writes the pictures of the README");

const IMAGES = path.join(import.meta.dirname, "..", "..", "docs", "images");

const drawnPictures = (
  kind: "pictures" | "dashboards"
): Record<string, string> => {
  const file = process.env.WIDGET_PICTURES;
  if (!file) return {};
  return JSON.parse(readFileSync(file, "utf8"))[kind];
};

const picture = async (page: Page, name: string, area?: Locator) => {
  const target = path.join(IMAGES, `${name}.png`);
  if (!area) {
    await page.screenshot({ path: target });
    return;
  }
  const box = await area.boundingBox();
  if (!box) throw new Error(`${name}: nothing to take a picture of`);
  const margin = 12;
  await page.screenshot({
    path: target,
    clip: {
      x: Math.max(0, box.x - margin),
      y: Math.max(0, box.y - margin),
      width: box.width + 2 * margin,
      height: box.height + 2 * margin,
    },
  });
};

const cell = (page: Page, row: number, column: number) =>
  page.getByRole("button", {
    name: `Cell in row ${row} and column ${column}`,
  });

const setNumber = async (page: Page, label: string, value: string) => {
  const field = page
    .locator("ods-layout-panel")
    .getByRole("spinbutton", { name: label });
  await field.fill(value);
  await field.press("Enter");
};

/** Drags the first line between columns to a quarter of the display, without letting go. */
const holdLineAtQuarter = async (page: Page) => {
  const line = page.getByRole("separator", {
    name: "Line between columns 1 and 2",
  });
  const from = await line.locator(".piece").boundingBox();
  const display = await page.locator("ods-region-layer").boundingBox();
  if (!from || !display) throw new Error("The line is not visible");
  const y = from.y + from.height / 2;
  await page.mouse.move(from.x + from.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(display.x + display.width / 4, y, { steps: 8 });
  await expect(line.locator(".stop")).toHaveText("1/4");
};

const putWidgetInRegion = async (
  page: Page,
  region: number,
  widget: string
) => {
  await page.locator("ods-region-layer .slot").nth(region).click();
  await libraryItem(page, widget).click();
};

/** Drags the widget of a region over another one, without letting go of it. */
const holdWidgetOver = async (page: Page, from: number, to: number) => {
  const slots = page.locator("ods-region-layer .slot");
  const start = await slots.nth(from).boundingBox();
  const end = await slots.nth(to).boundingBox();
  if (!start || !end) throw new Error("The regions are not visible");
  await page.mouse.move(start.x + 200, start.y + 80);
  await page.mouse.down();
  await page.mouse.move(end.x + 90, end.y - 10, { steps: 6 });
  await page.mouse.move(end.x + 90, end.y + 10);
};

interface SampleDashboard {
  name: string;
  mode: "basic" | "advanced";
  status: "draft" | "ready";
  palette: string;
  background: string;
  size: [number, number];
  rotation?: number;
}

/** Every kind of color scheme there is, so the list shows each way a card can look. */
const SAMPLES: SampleDashboard[] = [
  {
    name: "Kitchen display",
    mode: "advanced",
    status: "ready",
    palette: "bwr",
    background: "white",
    size: [800, 480],
  },
  {
    name: "Living room",
    mode: "basic",
    status: "draft",
    palette: "spectra6",
    background: "white",
    size: [800, 480],
  },
  {
    name: "Night clock",
    mode: "advanced",
    status: "ready",
    palette: "bwr",
    background: "black",
    size: [800, 480],
  },
  {
    name: "Photo frame",
    mode: "basic",
    status: "draft",
    palette: "grayscale16",
    background: "white",
    size: [800, 480],
  },
  {
    name: "Door sign",
    mode: "advanced",
    status: "ready",
    palette: "bw",
    background: "white",
    size: [296, 128],
  },
  {
    name: "Hallway panel",
    mode: "advanced",
    status: "ready",
    palette: "bwr",
    background: "white",
    size: [480, 800],
    rotation: 90,
  },
  {
    name: "Desk plate",
    mode: "basic",
    status: "draft",
    palette: "bw",
    background: "white",
    size: [800, 480],
    rotation: 180,
  },
];

test.beforeEach(async ({ page }) => {
  const pictures = drawnPictures("pictures");
  await page.addInitScript((value) => {
    window.__ODS_PROMO__ = { widgetPictures: value };
  }, pictures);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openGallery(page);
});

test("the list of dashboards", async ({ page }) => {
  const drawn = drawnPictures("dashboards");
  const samplePictures = Object.fromEntries(
    SAMPLES.map(({ name }, index) => [`sample-${index}`, drawn[name]])
  );
  await page.addInitScript(
    ([samples, images]) => {
      const dashboards = samples.map((sample, index) => ({
        id: `sample-${index}`,
        schemaVersion: 1,
        name: sample.name,
        mode: sample.mode,
        status: sample.status,
        language: "en",
        display: {
          profileId: "custom",
          width: sample.size[0],
          height: sample.size[1],
          palette: sample.palette,
          background: sample.background,
          padding: 0,
          snapSize: 5,
          rotation: sample.rotation ?? 0,
          deviceId: null,
        },
        items: [],
        createdAt: "2026-09-20T10:00:00+00:00",
        updatedAt: `2026-09-${24 - index}T10:00:00+00:00`,
      }));
      window.__ODS_PROMO__ = { dashboards: dashboards as never, images };
    },
    [SAMPLES, samplePictures] as const
  );
  await page.reload();
  await expect(page.locator("ods-dashboard-card image")).toHaveCount(
    SAMPLES.length
  );

  await picture(page, "gallery");
});

test("the basic editor, step by step", async ({ page }) => {
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("radio", { name: /Basic/ }).click();
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog
    .getByRole("textbox", { name: "Dashboard name" })
    .fill("Living room");
  // High enough for the whole dialog with its buttons.
  await page.setViewportSize({ width: 1440, height: 1700 });
  await expect(dialog.locator("ods-starter-picker img")).toHaveCount(8);
  await picture(page, "basic-new-dashboard", dialog);
  await page.setViewportSize({ width: 1440, height: 900 });
  await dialog.getByRole("button", { name: "Create dashboard" }).click();
  await page.locator("ods-region-layer").waitFor();

  await setNumber(page, "Columns", "3");
  await setNumber(page, "Rows", "2");
  await picture(page, "basic-grid");

  await cell(page, 1, 1).click();
  await cell(page, 1, 2).hover();
  await picture(page, "basic-join");
  await cell(page, 1, 2).click();
  await cell(page, 2, 2).click();
  await cell(page, 2, 3).click();
  await cell(page, 1, 1).click();
  await page.keyboard.press("Escape");
  // Leave the keyboard focus ring and the pointer out of the picture.
  await page.locator(".canvas-stage").click({ position: { x: 20, y: 20 } });
  await page.mouse.move(5, 5);
  await picture(page, "basic-regions");
  await holdLineAtQuarter(page);
  await picture(page, "basic-divider");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await cell(page, 1, 3).click();
  await page.getByRole("button", { name: "One above the other" }).click();
  await expect(page.locator("ods-region-layer .outline")).toHaveCount(5);
  await page.mouse.move(5, 5);
  await picture(page, "basic-split");
  await page.keyboard.press("Control+z");
  await expect(page.locator("ods-region-layer .outline")).toHaveCount(4);

  await page.getByRole("button", { name: "Widgets", exact: true }).click();
  await picture(page, "basic-widgets-empty");
  await putWidgetInRegion(page, 0, "Weather");
  await putWidgetInRegion(page, 1, "Calendar");
  await putWidgetInRegion(page, 2, "Thermometer");
  await putWidgetInRegion(page, 3, "Gauge");
  await page.locator("ods-region-layer .slot").nth(0).click();
  await picture(page, "basic-widgets");
  await holdWidgetOver(page, 0, 1);
  await picture(page, "basic-move");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  // A click beside the regions lets go of the selection: what is left is the picture itself.
  await page.locator(".canvas-stage").click({ position: { x: 20, y: 20 } });
  await page.mouse.move(5, 5);
  await picture(page, "basic-result");
});

test("the editor on a phone, with the widgets in the sheet", async ({
  page,
}) => {
  // The real icons, which the page reads from its address.
  await page.addInitScript(() => history.replaceState(null, "", "/?icons"));
  await openWithWidgets(page, "");
  await setNumber(page, "Columns", "3");
  await cell(page, 1, 1).click();
  await cell(page, 1, 2).click();
  await cell(page, 2, 2).click();
  await cell(page, 2, 3).click();
  await showStep(page, "Widgets");
  await putWidgetInRegion(page, 0, "Weather");
  await putWidgetInRegion(page, 1, "Calendar");
  await putWidgetInRegion(page, 2, "Thermometer");
  await putWidgetInRegion(page, 3, "Gauge");
  // A click beside the regions lets go of the selection.
  await page.locator(".canvas-stage").click({ position: { x: 20, y: 20 } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("tab", { name: "Widgets" }).click();
  await page.locator(".zoom-readout").hover();

  await picture(page, "basic-phone");
});

/** The regions of a fine grid, as pairs of corner cells (row, column) joined in this order. */
const MANY_REGIONS: Array<[[number, number], [number, number]]> = [
  [
    [1, 1],
    [2, 2],
  ],
  [
    [1, 3],
    [1, 6],
  ],
  [
    [2, 3],
    [2, 4],
  ],
  [
    [2, 5],
    [4, 5],
  ],
  [
    [2, 6],
    [3, 6],
  ],
  [
    [3, 1],
    [3, 4],
  ],
  [
    [4, 1],
    [4, 2],
  ],
];

test("a grid with as many regions as you like", async ({ page }) => {
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("radio", { name: /Basic/ }).click();
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog
    .getByRole("textbox", { name: "Dashboard name" })
    .fill("Control room");
  await dialog.getByRole("button", { name: "Create dashboard" }).click();
  await page.locator("ods-region-layer").waitFor();

  await setNumber(page, "Columns", "6");
  await setNumber(page, "Rows", "4");
  for (const [from, to] of MANY_REGIONS) {
    await cell(page, ...from).click();
    await cell(page, ...to).click();
  }
  await page.getByRole("button", { name: "Widgets", exact: true }).click();
  await page.locator(".canvas-stage").click({ position: { x: 20, y: 20 } });
  await page.mouse.move(5, 5);
  await picture(page, "basic-many-regions");
});

test("the new dashboard dialog, with the display turned", async ({ page }) => {
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog
    .getByRole("textbox", { name: "Dashboard name" })
    .fill("Hallway panel");
  await page.setViewportSize({ width: 1440, height: 1500 });
  await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();
  await expect(dialog.locator("ods-starter-picker img")).toHaveCount(6);
  // Wait for the turn to settle: it leans back, swings round and comes to rest.
  await page.waitForTimeout(1200);
  await picture(page, "new-dashboard", dialog);
});

test("a dashboard that is tried on another display", async ({ page }) => {
  await openWithWidgets(page, "");
  await page.evaluate((image) => {
    const promo = window.__ODS_PROMO__;
    const [{ id }] = window.__ODS_E2E__
      .dashboards()
      .filter(({ name }) => name === "Hall");
    if (promo) promo.images = { [id]: image };
  }, drawnPictures("dashboards").Tried);
  await page
    .getByRole("button", { name: "Try another display", exact: true })
    .click();
  const trial = page.getByRole("dialog", { name: "Try on another display" });
  await trial.getByRole("radio", { name: /Predefined display/ }).click();
  await trial
    .getByRole("combobox", { name: "Display", exact: true })
    .selectOption("solum-4-2");
  await expect(trial.locator(".resolution")).toContainText("400 × 300 px");
  await expect(
    trial.locator("ods-display-picker").getByRole("status")
  ).toBeEmpty();
  await picture(page, "display-trial", trial.locator(".dialog"));
});

test("the pixels that the frame hides", async ({ page }) => {
  // All fields have to be on the screen for the picture.
  await page.setViewportSize({ width: 1200, height: 1400 });
  await page.goto("/?icons");
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.getByRole("tab", { name: "Displays" }).click();
  await page.locator("ods-display-overview").first().click();
  const details = page.locator("ods-display-details");
  await details.getByText("More", { exact: true }).click();
  const fields = details.locator("ods-display-margins");
  for (const [edge, pixels] of [
    ["Top", "24"],
    ["Left", "40"],
    ["Right", "12"],
  ]) {
    await fields.getByRole("spinbutton", { name: edge }).fill(pixels);
  }
  await fields.getByRole("spinbutton", { name: "Right" }).blur();
  await expect(fields.locator("ha-icon svg")).toHaveCount(2);
  await picture(page, "display-margins", fields);
});

test("the last step of the guide", async ({ page }) => {
  const drawn = drawnPictures("dashboards");
  await page.addInitScript((image) => {
    // A dashboard that is not stored has no id yet.
    window.__ODS_PROMO__ = { dashboards: [], images: { "": image } };
  }, drawn["My day"]);
  await page.reload();
  const guide = page.locator("ods-guide-dialog");
  const next = guide.getByRole("button", { name: "Next", exact: true });
  await next.click();
  await expect(next).toBeEnabled();
  await next.click();
  for (const entity of ["calendar.family", "weather.home"]) {
    const field = entity.startsWith("weather") ? "Weather" : "Your calendars";
    await guide
      .getByRole("group", { name: field, exact: true })
      .getByRole("button", { name: "Your entity", exact: true })
      .last()
      .click();
    await guide.getByRole("option", { name: entity, exact: true }).click();
  }
  await next.click();
  const send = guide.getByRole("button", { name: "Send to Hallway display" });
  await expect(send).toBeEnabled();
  await expect(guide.locator("ods-display-preview .picture")).toBeVisible();
  await picture(page, "guide", guide.locator(".dialog"));
});
