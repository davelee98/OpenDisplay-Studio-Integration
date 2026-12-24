import { expect, test, type Locator, type Page } from "@playwright/test";
import { lastCall, openGallery } from "./helpers";

declare global {
  interface Window {
    /** Whether the page had already taken the last key that was pressed. */
    __arrowTaken?: boolean;
  }
}

/** The ready-made layouts of the basic editor, in the new-dashboard dialog and the Layout tab. */

const openBasicDialog = async (page: Page): Promise<Locator> => {
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("radio", { name: /Basic/ }).click();
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Hall");
  return dialog;
};

const create = async (page: Page, dialog: Locator) => {
  await dialog.getByRole("button", { name: "Create dashboard" }).click();
  await expect(page.locator("ods-region-layer")).toBeVisible();
};

const openBasicDashboard = async (page: Page) =>
  create(page, await openBasicDialog(page));

const layouts = (parent: Locator) =>
  parent.getByRole("radiogroup", { name: "Ready-made layouts" });

const layout = (parent: Locator, name: string) =>
  layouts(parent).getByRole("radio", { name, exact: true });

const panel = (page: Page) => page.locator("ods-layout-panel");

const outlines = (page: Page) => page.locator("ods-region-layer .outline");

const addWidgets = async (page: Page, count: number) => {
  await page.getByRole("button", { name: "Widgets", exact: true }).click();
  const card = page
    .locator("ods-library .catalog-item")
    .filter({ hasText: "Sensor card" });
  for (let added = 0; added < count; added += 1) {
    await card.click();
  }
  await expect(page.locator("ods-region-layer .slot:not(.empty)")).toHaveCount(
    count
  );
};

const showLayoutTab = (page: Page) =>
  page.getByRole("button", { name: "Layout", exact: true }).click();

const canvasBox = (page: Page) =>
  page.locator("ods-region-layer").boundingBox();

test.beforeEach(async ({ page }) => {
  await openGallery(page);
});

test.describe("in the new-dashboard dialog", () => {
  test("two by two is chosen until another one is picked", async ({ page }) => {
    const dialog = await openBasicDialog(page);
    await expect(layout(dialog, "Two by two")).toBeChecked();

    await layout(dialog, "Large on top").click();

    await expect(layout(dialog, "Large on top")).toBeChecked();
    await expect(
      layouts(dialog).getByRole("radio", { checked: true })
    ).toHaveCount(1);
    await create(page, dialog);
    await expect(outlines(page)).toHaveCount(3);
    await expect(layout(panel(page), "Large on top")).toBeChecked();
    expect(
      await lastCall(page, "opendisplay_studio/create_dashboard")
    ).toMatchObject({
      dashboard: { mode: "basic", layout: { columns: 2, rows: 3, gap: 8 } },
    });
  });

  test("an advanced dashboard has none", async ({ page }) => {
    const dialog = await openBasicDialog(page);

    await dialog.getByRole("radio", { name: /Advanced/ }).click();

    await expect(layouts(dialog)).toHaveCount(0);
  });

  test("a layout that does not suit the turned display is replaced, and comes back with it", async ({
    page,
  }) => {
    const dialog = await openBasicDialog(page);
    await layout(dialog, "Three columns").click();

    await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();

    await expect(layout(dialog, "Three columns")).toHaveCount(0);
    await expect(layout(dialog, "Two by two")).toBeChecked();
    await dialog.getByRole("button", { name: "Turn 90° to the left" }).click();
    await expect(layout(dialog, "Three columns")).toBeChecked();
  });

  test("a click on the marked layout keeps it when the display is turned back", async ({
    page,
  }) => {
    const dialog = await openBasicDialog(page);
    await layout(dialog, "Three columns").click();
    await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();
    await expect(layout(dialog, "Two by two")).toBeChecked();

    await layout(dialog, "Two by two").click();
    await dialog.getByRole("button", { name: "Turn 90° to the left" }).click();

    await expect(layout(dialog, "Two by two")).toBeChecked();
  });

  test("a look at the advanced editor does not forget the picked layout", async ({
    page,
  }) => {
    const dialog = await openBasicDialog(page);
    await layout(dialog, "Three rows").click();

    await dialog.getByRole("radio", { name: /Advanced/ }).click();
    await dialog.getByRole("radio", { name: /Basic/ }).click();

    await expect(layout(dialog, "Three rows")).toBeChecked();
    await dialog.getByRole("radio", { name: /Advanced/ }).click();
    await dialog.getByRole("button", { name: "Create dashboard" }).click();
    await expect(page.locator("ods-structure")).toHaveCount(1);
    const created = await lastCall(page, "opendisplay_studio/create_dashboard");
    expect(created?.dashboard).not.toHaveProperty("layout");

    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    const next = await openBasicDialog(page);
    await expect(layout(next, "Two by two")).toBeChecked();
  });

  test("a small display is made with the layout that is marked", async ({
    page,
  }) => {
    const dialog = await openBasicDialog(page);
    await dialog.getByRole("spinbutton", { name: "Width" }).fill("100");
    await dialog.getByRole("spinbutton", { name: "Height" }).fill("100");

    await expect(layouts(dialog).getByRole("radio")).toHaveCount(1);
    await expect(layout(dialog, "One region")).toBeChecked();

    await create(page, dialog);
    await expect(outlines(page)).toHaveCount(1);
  });
});

test.describe("in the Layout tab", () => {
  test("picking one changes the regions, is one undo step and keeps the canvas in place", async ({
    page,
  }) => {
    await openBasicDashboard(page);
    const before = await canvasBox(page);

    await layout(panel(page), "Three rows").click();

    await expect(outlines(page)).toHaveCount(3);
    await expect(layout(panel(page), "Three rows")).toBeChecked();
    expect(await canvasBox(page)).toEqual(before);

    await page.getByRole("button", { name: /^Undo/ }).click();

    await expect(outlines(page)).toHaveCount(4);
    await expect(layout(panel(page), "Two by two")).toBeChecked();
    await expect(page.getByRole("button", { name: /^Undo/ })).toBeDisabled();
  });

  test("picking the current one is no change to undo", async ({ page }) => {
    await openBasicDashboard(page);

    await layout(panel(page), "Two by two").click();

    await expect(page.getByRole("button", { name: /^Undo/ })).toBeDisabled();
  });

  test("a grid of the user's own is none of them", async ({ page }) => {
    await openBasicDashboard(page);
    const columns = panel(page).getByRole("spinbutton", { name: "Columns" });

    await columns.fill("4");
    await columns.press("Enter");

    await expect(outlines(page)).toHaveCount(8);
    await expect(
      layouts(panel(page)).getByRole("radio", { checked: true })
    ).toHaveCount(0);
  });

  test("says that widgets can be removed, and undo brings them back", async ({
    page,
  }) => {
    await openBasicDashboard(page);
    const warning = panel(page).getByText("even if another region is empty");
    await expect(warning).toHaveCount(0);
    await addWidgets(page, 4);
    await showLayoutTab(page);
    await expect(warning).toBeVisible();

    await layout(panel(page), "Two columns").click();
    await page.getByRole("button", { name: "Widgets", exact: true }).click();

    const filled = page.locator("ods-region-layer .slot:not(.empty)");
    await expect(filled).toHaveCount(2);
    await page.getByRole("button", { name: /^Undo/ }).click();
    await expect(filled).toHaveCount(4);
  });

  test("the keyboard has one tab stop, and arrows move without changing anything", async ({
    page,
  }) => {
    await openBasicDashboard(page);
    const current = layout(panel(page), "Two by two");
    await expect(layouts(panel(page)).locator("[tabindex='0']")).toHaveCount(1);
    await layout(panel(page), "Two by two").focus();

    await page.keyboard.press("ArrowRight");

    const next = layout(panel(page), "Large on top");
    await expect(next).toBeFocused();
    await expect(current).toBeChecked();
    expect(
      await next.evaluate((button) => getComputedStyle(button).outlineStyle)
    ).toBe("solid");
    await page.keyboard.press("End");
    await expect(layout(panel(page), "Large on the right")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(layout(panel(page), "One region")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(layout(panel(page), "Two columns")).toBeChecked();
    await expect(layout(panel(page), "Two columns")).toBeFocused();

    // Tab leaves the list, and coming back it stops at the current layout.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Tab");
    await expect(
      panel(page).getByRole("spinbutton", { name: "Columns" })
    ).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(layout(panel(page), "Two columns")).toBeFocused();
  });

  test("Space picks the focused layout, as it presses any control", async ({
    page,
  }) => {
    await openBasicDashboard(page);
    await layout(panel(page), "Two by two").focus();
    await page.keyboard.press("ArrowRight");

    await page.keyboard.press("Space");

    await expect(layout(panel(page), "Large on top")).toBeChecked();
    await page.keyboard.press("Shift+Tab");
    await expect(
      page.getByRole("button", { name: "Widgets", exact: true })
    ).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.locator("ods-library")).toHaveCount(1);
  });

  test("Space picks a clicked layout again when the arrow keys return to it", async ({
    page,
  }) => {
    await openBasicDashboard(page);
    const clicked = layout(panel(page), "Three rows");
    await clicked.click();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");
    await expect(clicked).not.toBeChecked();

    await page.keyboard.press("ArrowLeft");
    await expect(clicked).toBeFocused();
    await page.keyboard.press("Space");

    await expect(clicked).toBeChecked();
  });

  test("Space and drag moves the view after a trip to the code view", async ({
    page,
  }) => {
    await openBasicDashboard(page);
    await page.getByRole("button", { name: "Code", exact: true }).click();
    await page.getByRole("button", { name: "Design", exact: true }).click();
    const viewport = page.locator(".canvas-viewport");
    const before = await viewport.getAttribute("style");
    const stage = await page.locator(".canvas-stage").boundingBox();
    if (!stage) throw new Error("The stage is not visible");
    const x = stage.x + stage.width / 2;
    const y = stage.y + stage.height / 2;

    await page.keyboard.down("Space");
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 50, y + 30, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up("Space");

    expect(await viewport.getAttribute("style")).not.toBe(before);
  });

  test("arrow keys with Alt, Ctrl or Meta are not for the list", async ({
    page,
  }) => {
    await openBasicDashboard(page);
    const current = layout(panel(page), "Two by two");
    await current.focus();
    // Chromium would go back in the history on Alt and an arrow key.
    await page.evaluate(() =>
      window.addEventListener("keydown", (event) => {
        window.__arrowTaken = event.defaultPrevented;
        event.preventDefault();
      })
    );

    for (const key of ["Alt+ArrowLeft", "Control+ArrowRight", "Meta+Home"]) {
      await page.keyboard.press(key);
      await expect(current).toBeFocused();
      expect(await page.evaluate(() => window.__arrowTaken)).toBe(false);
    }
  });

  const joinIsActive = (page: Page) =>
    page.locator("ods-region-layer .cell.corner");

  const cell = (page: Page, row: number, column: number) =>
    page.getByRole("button", {
      name: `Cell in row ${row} and column ${column}`,
    });

  test("a region that was begun is dropped when the grid changes", async ({
    page,
  }) => {
    await openBasicDashboard(page);
    await cell(page, 2, 2).click();
    await expect(joinIsActive(page)).toHaveCount(1);

    await layout(panel(page), "Two columns").click();

    await expect(joinIsActive(page)).toHaveCount(0);
    await cell(page, 1, 1).click();
    await expect(outlines(page)).toHaveCount(2);
    await expect(layout(panel(page), "Two columns")).toBeChecked();

    // The corner of the click above is dropped by an undo, a redo and a number too.
    await expect(joinIsActive(page)).toHaveCount(1);
    await page.getByRole("button", { name: /^Undo/ }).click();
    await expect(joinIsActive(page)).toHaveCount(0);
    await cell(page, 2, 1).click();
    await page.getByRole("button", { name: /^Redo/ }).click();
    await expect(joinIsActive(page)).toHaveCount(0);
    await cell(page, 1, 1).click();
    const rows = panel(page).getByRole("spinbutton", { name: "Rows" });
    await rows.fill("2");
    await rows.press("Enter");
    await expect(joinIsActive(page)).toHaveCount(0);
  });

  test("a phone shows the layouts and the canvas without scrolling sideways", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const dialog = await openBasicDialog(page);
    const fits = (locator: Locator) =>
      locator.evaluate((element) => element.scrollWidth <= element.clientWidth);
    expect(await fits(layouts(dialog))).toBe(true);
    await layout(dialog, "Large on the left").click();
    await create(page, dialog);

    expect(await fits(page.locator("html"))).toBe(true);
    expect(await fits(panel(page).locator(".toolbox"))).toBe(true);
    await expect(outlines(page).first()).toBeInViewport({ ratio: 1 });
    await layout(panel(page), "Large on the right").click();
    await expect(layout(panel(page), "Large on the right")).toBeChecked();
  });
});
