import { expect, test, type Locator, type Page } from "@playwright/test";
import { slots, undo, widgetsInRegions } from "./basic-helpers";
import {
  callCount,
  exportAs,
  importFile,
  lastCall,
  openGallery,
  openWithWidgets,
  showStep,
  skipEntities,
  storedDashboardFile,
} from "./helpers";

/** Moving the lines between the regions of a basic dashboard: by dragging and with the keys. */

const LAYOUT_FRAMES = "opendisplay_studio/layout_frames";
const PREVIEW = "opendisplay_studio/compose_preview";

const divider = (page: Page, name: string) =>
  page.getByRole("separator", { name });
const middleLine = (page: Page) =>
  divider(page, "Line between columns 1 and 2");

const sizes = (page: Page) =>
  page.locator("ods-region-layer .outline .size").allInnerTexts();

const reason = (page: Page) =>
  page.locator("ods-divider-layer").getByRole("status");

const stop = (page: Page) => page.locator("ods-divider-layer .stop");

const position = async (page: Page): Promise<number> =>
  Number(await middleLine(page).getAttribute("aria-valuenow"));

/** The layout that is stored in an exported file. */
const exportedLayout = async (page: Page) => {
  const { text } = await exportAs(page, "JSON");
  return JSON.parse(text).dashboard.layout;
};

/** How many screen pixels a pixel of the display has. */
const zoomOf = (page: Page): Promise<number> =>
  page
    .locator("ods-region-layer")
    .evaluate(
      (layer) =>
        layer.getBoundingClientRect().width / (layer as HTMLElement).offsetWidth
    );

/** Takes a line and moves the pointer by display pixels, without letting go. */
const hold = async (page: Page, name: string, dx: number, dy = 0) => {
  const box = await divider(page, name).locator(".piece").first().boundingBox();
  if (!box) throw new Error(`${name} is not visible`);
  // Not in the middle, where another line can cross it.
  const x = box.x + box.width / (dy === 0 ? 2 : 4);
  const y = box.y + box.height / (dy === 0 ? 4 : 2);
  const zoom = await zoomOf(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * zoom, y + dy * zoom, { steps: 8 });
};

const holdMiddleLine = (page: Page, dx: number) =>
  hold(page, "Line between columns 1 and 2", dx);

/** Two by two regions on 800 x 480 pixels, with nothing around them. */
const openGrid = async (page: Page, letters = "") => {
  await openWithWidgets(page, letters);
  const padding = page
    .locator("ods-layout-panel")
    .getByRole("spinbutton", { name: "padding" });
  await padding.fill("0");
  await padding.press("Enter");
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  // The picture is drawn a moment later, which is not to count for what a test does.
  await page.waitForTimeout(500);
};

test("a line is dragged with all regions beside it, in one undo step", async ({
  page,
}) => {
  await openGrid(page, "AD");
  await expect(page.locator("ods-region-layer .size").first()).toHaveText(
    "1×1 region"
  );
  await expect(undo(page)).toBeEnabled();
  const previews = await callCount(page, PREVIEW);

  await holdMiddleLine(page, -150);
  await expect
    .poll(() => sizes(page))
    .toEqual(["246×236 px", "546×236 px", "246×236 px", "546×236 px"]);
  // Only the regions follow; the dashboard and its picture wait for the drop.
  await page.waitForTimeout(400);
  expect(await callCount(page, PREVIEW)).toBe(previews);
  await page.mouse.up();

  await expect.poll(() => callCount(page, PREVIEW)).toBe(previews + 1);
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "246");
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "",
    "",
    "sensor-card_2",
  ]);

  await undo(page).click();
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  expect(await exportedLayout(page)).not.toHaveProperty("columnSizes");
});

test("a line stops at easy parts, which are saved and come back", async ({
  page,
}) => {
  await openGrid(page);

  await holdMiddleLine(page, -192);
  await expect(stop(page)).toHaveText("1/4");
  await expect(middleLine(page)).toHaveAttribute(
    "aria-valuetext",
    "Left 198 px, right 594 px"
  );
  await page.mouse.up();
  expect(await exportedLayout(page)).toHaveProperty("columnSizes", [1, 3]);

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Unsaved")).toHaveCount(0);
  await page.getByRole("button", { name: "Dashboards" }).click();
  await page
    .getByRole("button", { name: "Open dashboard Hall", exact: true })
    .click();
  await showStep(page, "Layout");
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "198");
});

test("a modifier key turns the pull of the stops off", async ({ page }) => {
  await openGrid(page);

  await holdMiddleLine(page, -192);
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "198");
  await page.keyboard.down("Alt");
  await holdStill(page);

  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "204");
  await page.mouse.up();
  await page.keyboard.up("Alt");
});

/** A move of no distance, which tells the page of a key that is held now. */
const holdStill = async (page: Page) => {
  const box = await middleLine(page).locator(".piece").first().boundingBox();
  if (!box) throw new Error("The line is not visible");
  const zoom = await zoomOf(page);
  // The line was pulled 6 pixels away from the pointer.
  await page.mouse.move(
    box.x + box.width / 2 + 6 * zoom,
    box.y + box.height / 4
  );
};

test("a line stops where a widget has just enough room, and says so", async ({
  page,
}) => {
  await openGrid(page, "A");

  await holdMiddleLine(page, -380);
  await expect(reason(page)).toHaveText("sensor-card_1 needs at least 120 px");
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "120");
  await holdStillAt(page, 390);
  await expect(reason(page)).toHaveText("Every part needs at least 24 px");
  await page.mouse.up();

  await expect(reason(page)).toHaveText("");
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "768");
});

/** Moves the held pointer to a place beside the middle of the display. */
const holdStillAt = async (page: Page, dx: number) => {
  const box = await page.locator("ods-region-layer").boundingBox();
  if (!box) throw new Error("The display is not visible");
  const zoom = await zoomOf(page);
  await page.mouse.move(box.x + (400 + dx) * zoom, box.y + 100, { steps: 5 });
};

test("the pieces beside a merged region are one line, which leaves it alone", async ({
  page,
}) => {
  await openGrid(page);
  await setRows(page, 3);
  for (const column of [1, 2]) {
    await page
      .getByRole("button", { name: `Cell in row 2 and column ${column}` })
      .click();
  }
  await expect(middleLine(page)).toHaveCount(1);
  await expect(middleLine(page).locator(".piece")).toHaveCount(2);

  await holdMiddleLine(page, -96);
  await page.mouse.up();

  await expect
    .poll(async () => (await sizes(page)).sort())
    .toEqual([
      "300×155 px",
      "300×155 px",
      "492×155 px",
      "492×155 px",
      "800×154 px",
    ]);
});

test("Escape, a canceled pointer and a drop where it began change nothing", async ({
  page,
}) => {
  await openGrid(page, "A");
  const before = await exportedLayout(page);
  const previews = await callCount(page, PREVIEW);
  const undoStep = await undo(page).getAttribute("title");

  await holdMiddleLine(page, -100);
  await expect.poll(() => sizes(page)).toContain("296×236 px");
  // The regions are back at once, without an answer.
  await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());
  await page.keyboard.press("Escape");
  await expect.poll(() => sizes(page)).toContain("396×236 px");
  await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  await page.mouse.up();

  await holdMiddleLine(page, -100);
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "296");
  await page.evaluate(() =>
    window.dispatchEvent(new PointerEvent("pointercancel"))
  );
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  await page.mouse.up();

  await holdMiddleLine(page, -100);
  await holdStillAt(page, 0);
  await page.mouse.up();

  await expect(page.locator("ods-region-layer .outline").first()).toBeVisible();
  await expect.poll(() => sizes(page)).toContain("396×236 px");
  expect(await exportedLayout(page)).toEqual(before);
  expect(await callCount(page, PREVIEW)).toBe(previews);
  expect(await undo(page).getAttribute("title")).toBe(undoStep);
});

test("another tab or undo ends a drag", async ({ page }) => {
  await openGrid(page, "A");
  await holdMiddleLine(page, -100);
  await page
    .locator("ods-basic-steps")
    .getByRole("button", { name: "Widgets" })
    .press("Enter");
  await expect(slots(page)).toHaveCount(4);
  await page.mouse.up();
  await showStep(page, "Layout");
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");

  await holdMiddleLine(page, 60);
  await page.mouse.up();
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "456");
  await holdMiddleLine(page, 60);
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "516");
  await page.keyboard.press("Control+z");

  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  await page.mouse.up();
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
});

test("the line does not jump back when answers are late", async ({ page }) => {
  await openGrid(page);
  await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());
  const asked = await callCount(page, LAYOUT_FRAMES);

  await holdMiddleLine(page, -100);
  await holdStillAt(page, -140);
  // One question is on its way, and the others wait for its answer.
  expect(await callCount(page, LAYOUT_FRAMES)).toBe(asked + 1);
  await page.mouse.up();
  const dropped = await position(page);
  expect(dropped).toBeLessThan(300);
  const held = await middleLine(page).locator(".piece").first().boundingBox();

  await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());
  await middleLine(page).focus();
  await expect.poll(() => sizes(page)).toContain(`${dropped}×236 px`);
  const placed = await middleLine(page).locator(".piece").first().boundingBox();
  expect(placed?.x).toBeCloseTo(held?.x ?? 0, 1);
  expect((await lastCall(page, LAYOUT_FRAMES))?.layout).toEqual(
    await exportedLayout(page)
  );
});

test("the arrow keys move a line, and a held key is one undo step", async ({
  page,
}) => {
  await openGrid(page);
  const line = middleLine(page);
  await line.focus();
  await expect(line).toHaveAttribute("aria-orientation", "vertical");
  await expect(stop(page)).toHaveText("1/2");
  expect(await sizes(page)).toContain("396×236 px");

  await page.keyboard.press("ArrowRight");
  await expect(line).toHaveAttribute(
    "aria-valuetext",
    "Left 397 px, right 395 px"
  );
  await expect(stop(page)).toHaveCount(0);
  // The other keys belong to the lines between rows.
  await page.keyboard.press("ArrowDown");
  await expect(line).toHaveAttribute("aria-valuenow", "397");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(stop(page)).toHaveText("2/3");
  await expect(line).toBeFocused();
  await page.waitForTimeout(400);

  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(400);
  for (let press = 0; press < 20; press += 1) {
    await page.keyboard.down("ArrowLeft");
  }
  await page.keyboard.up("ArrowLeft");
  await expect(line).toHaveAttribute("aria-valuenow", "507");
  await expect.poll(() => sizes(page)).toContain("507×236 px");

  await undo(page).click();
  await expect(line).toHaveAttribute("aria-valuenow", "528");
});

test("keys go on while the regions are still on their way", async ({
  page,
}) => {
  await openGrid(page, "A");
  const rows = divider(page, "Line between rows 1 and 2");
  await rows.focus();
  await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());

  for (let press = 0; press < 5; press += 1) {
    await page.keyboard.press("ArrowUp");
  }
  await expect(rows).toHaveAttribute(
    "aria-valuetext",
    "Above 231 px, below 241 px"
  );
  await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());

  await expect.poll(() => sizes(page)).toContain("396×231 px");
  await expect(rows).toHaveAttribute("aria-valuenow", "231");
});

test("the line of a split region moves its parts only", async ({ page }) => {
  await openGallery(page);
  await importFile(page, storedDashboardFile("version-2-moved-and-split"));
  await skipEntities(page);
  await showStep(page, "Layout");
  const before = await exportedLayout(page);

  await divider(page, "Line between regions E and F").focus();
  const wide = await sizes(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  await expect.poll(() => sizes(page)).not.toEqual(wide);
  const now = await sizes(page);
  expect(now.slice(0, 4)).toEqual(wide.slice(0, 4));
  const after = await exportedLayout(page);
  expect({ ...after, splits: before.splits }).toEqual(before);
  expect(after.splits[0]).toEqual(before.splits[0]);
  expect(after.splits[1].sizes).not.toEqual(before.splits[1].sizes);
});

test("a line follows the pointer at another zoom, and gives way to the view", async ({
  page,
}) => {
  await openGrid(page);
  await page.keyboard.press("Control+-");
  await page.keyboard.press("Control+-");
  await holdMiddleLine(page, 60);
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "456");
  await page.mouse.up();

  await page.mouse.move(5, 5);
  await page.keyboard.down("Space");
  await holdMiddleLine(page, 60);
  await page.mouse.up();
  await page.keyboard.up("Space");
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "456");
});

test("there are no lines while a second cell is chosen, or in Widgets", async ({
  page,
}) => {
  await openGrid(page);
  await expect(page.locator("ods-divider-layer .divider")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Cell in row 1 and column 1" })
    .click();
  await expect(page.locator("ods-divider-layer")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("ods-divider-layer")).toHaveCount(1);

  await showStep(page, "Widgets");
  await expect(page.locator("ods-divider-layer")).toHaveCount(0);
});

const setRows = async (page: Page, count: number) => {
  const rows = page
    .locator("ods-layout-panel")
    .getByRole("spinbutton", { name: "Rows" });
  await rows.fill(String(count));
  await rows.press("Enter");
};

test("undo ends a press that is not a drag yet", async ({ page }) => {
  await openGrid(page, "ABCD");
  const before = await exportedLayout(page);
  await setRows(page, 1);
  await page.getByRole("button", { name: "Change layout" }).click();
  await expect.poll(() => sizes(page)).toHaveLength(2);

  await holdMiddleLine(page, 0);
  await page.keyboard.press("Control+z");
  await expect.poll(() => sizes(page)).toHaveLength(4);
  await holdStillAt(page, -100);
  await page.mouse.up();

  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  expect(await exportedLayout(page)).toEqual(before);
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "sensor-card_3",
    "sensor-card_4",
  ]);
  await holdMiddleLine(page, -100);
  await page.mouse.up();
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "296");
});

test("another layout ends a press that is not a drag yet", async ({ page }) => {
  await openGrid(page, "A");
  await holdMiddleLine(page, 0);
  await setRows(page, 1);
  await expect.poll(() => sizes(page)).toHaveLength(2);
  await holdStillAt(page, -100);
  await page.mouse.up();

  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  const layout = await exportedLayout(page);
  expect(layout).toMatchObject({ columns: 2, rows: 1 });
  expect(layout).not.toHaveProperty("columnSizes");
});

test("choosing a cell with the keyboard ends a drag", async ({ page }) => {
  await openGrid(page);
  const before = await exportedLayout(page);
  await holdMiddleLine(page, -100);
  await expect.poll(() => sizes(page)).toContain("296×236 px");

  await page
    .getByRole("button", { name: "Cell in row 1 and column 1" })
    .press("Enter");
  await expect(page.locator("ods-divider-layer")).toHaveCount(0);
  await expect.poll(() => sizes(page)).toContain("1×1 region");
  // The regions are back at once, not only when the button is released.
  await expect(page.locator("ods-region-layer .outline").first()).toHaveCSS(
    "width",
    "396px"
  );
  await page.mouse.up();
  await page.keyboard.press("Escape");

  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  expect(await exportedLayout(page)).toEqual(before);
  await middleLine(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => sizes(page)).toContain("397×236 px");
});

test("regions of a drag that nobody ended go back with the press", async ({
  page,
}) => {
  await openGrid(page);
  const layout = { ...(await exportedLayout(page)), columnSizes: [1, 3] };
  await middleLine(page).evaluate((line, dragged) => {
    line.dispatchEvent(
      new CustomEvent("divider-drag", {
        detail: { layout: dragged },
        bubbles: true,
        composed: true,
      })
    );
  }, layout);
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "198");

  await page.mouse.move(5, 5);
  await page.mouse.down();
  await page.mouse.up();

  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
});

test("a drag that ends in the code view leaves nothing behind", async ({
  page,
}) => {
  await openGrid(page);
  await holdMiddleLine(page, -100);
  await expect.poll(() => sizes(page)).toContain("296×236 px");
  await page.getByRole("button", { name: "ODL", exact: true }).press("Enter");
  await expect(page.locator("ods-region-layer")).toHaveCount(0);
  await page.mouse.up();

  await page.getByRole("button", { name: "Design", exact: true }).click();
  await showStep(page, "Layout");
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");
  await middleLine(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => sizes(page)).toContain("397×236 px");
});

test("sizes in pixels go away with the last line", async ({ page }) => {
  await openGrid(page);
  await page.getByRole("radio", { name: "One region" }).check();
  await expect.poll(() => sizes(page)).toEqual(["1×1 region"]);
  await undo(page).click();
  await middleLine(page).focus();
  await expect.poll(() => sizes(page)).toContain("396×236 px");
  await page.keyboard.press("Control+Shift+z");

  await expect.poll(() => sizes(page)).toEqual(["1×1 region"]);
});

const boxOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("It is not visible");
  return {
    left: box.x,
    top: box.y,
    right: box.x + box.width,
    bottom: box.y + box.height,
  };
};

type Edges = Awaited<ReturnType<typeof boxOf>>;

const overlap = (first: Edges, second: Edges): boolean =>
  first.left < second.right &&
  second.left < first.right &&
  first.top < second.bottom &&
  second.top < first.bottom;

const contains = (outer: Edges, inner: Edges): boolean =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;

for (const [language, importName, skipName, step] of [
  ["de", "Importieren", "Überspringen", "Layout"],
  ["pl", "Importuj", "Pomiń", "Układ"],
] as const) {
  test(`on a phone nothing covers why a line stops: ${language}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/?lang=${language}`);
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: importName, exact: true }).click();
    await (
      await chooser
    ).setFiles({
      name: "dashboard.json",
      mimeType: "application/json",
      buffer: Buffer.from(storedDashboardFile("version-2-basic")),
    });
    await page
      .locator("ods-import-dialog")
      .getByRole("button", { name: skipName, exact: true })
      .click();
    await page
      .locator("ods-basic-steps")
      .getByRole("button", { name: step })
      .click();
    const line = page.locator("ods-divider-layer .divider.columns").first();
    const piece = await boxOf(line.locator(".piece").first());
    const x = (piece.left + piece.right) / 2;
    const y = piece.top + (piece.bottom - piece.top) / 8;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(5, y, { steps: 5 });

    await expect(reason(page)).toContainText("px");
    const message = await boxOf(reason(page));
    expect(contains(await boxOf(page.locator(".canvas-stage")), message)).toBe(
      true
    );
    const covers = [
      page.locator("ods-zoom-bar .zoom-controls"),
      ...(await page.locator("ods-example-badge").all()),
    ];
    expect(covers.length).toBeGreaterThan(1);
    for (const cover of covers) {
      expect(overlap(message, await boxOf(cover))).toBe(false);
    }
    await page.mouse.up();
  });
}

test("the size of the smallest region stays inside it, on one line", async ({
  page,
}) => {
  await openGrid(page);
  const outline = page.locator("ods-region-layer .outline").first();
  const size = outline.locator(".size");

  await holdMiddleLine(page, -390);
  await expect(size).toHaveText("24×236 px");
  expect(contains(await boxOf(outline), await boxOf(size))).toBe(true);
  await page.mouse.up();
  await undo(page).click();
  await expect(middleLine(page)).toHaveAttribute("aria-valuenow", "396");

  await hold(page, "Line between rows 1 and 2", 0, -230);
  await expect(size).toHaveText("396×24 px");
  expect(contains(await boxOf(outline), await boxOf(size))).toBe(true);
  await page.mouse.up();
});
