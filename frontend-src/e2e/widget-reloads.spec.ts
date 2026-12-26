import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  libraryItem,
  onCommand,
  openGallery,
  openKitchen,
} from "./helpers";
import {
  button,
  headline,
  install,
  message,
  MIGRATE,
  openNotices,
  openWithNotice,
  redo,
  reloadFromSettings,
  row,
  save,
  storedNotices,
  tab,
  undo,
  update,
  version2,
  yaml,
} from "./notice-helpers";

/** The widgets are loaded again in another window, while this one goes on with its work. */

const LIST = "opendisplay_studio/list_widgets";
const RELOAD = "opendisplay_studio/reload_widgets";
const PREVIEW = "opendisplay_studio/compose_preview";
/** Long enough for a panel to look again whether the user is done. */
const A_WHILE = 600;

const openElsewhere = async (page: Page) => {
  const other = await page.context().newPage();
  await openGallery(other);
  await page.bringToFront();
  return other;
};

/** Puts the new version of the notice in place in another window. */
const updateElsewhere = async (other: Page) => {
  await install(other, "notice-2");
  await reloadFromSettings(other);
};

const notices = (page: Page) => page.getByText(/^Widgets reloaded/);

test("every open panel gets the new widgets, and only one tells of them", async ({
  page,
}) => {
  await openKitchen(page);
  const other = await openElsewhere(page);
  await expect(libraryItem(page, "Hello world")).toHaveCount(0);
  await install(other, "hello");
  await install(other, "broken");

  await reloadFromSettings(other);

  await expect(libraryItem(page, "Hello world")).toBeVisible();
  await expect(notices(page)).toHaveCount(0);
  await expect(save(page)).toBeDisabled();
  expect(await callCount(page, LIST)).toBe(1);
  expect(await callCount(page, RELOAD)).toBe(0);
  // The window that did it has the answer already.
  await expect(notices(other)).toBeVisible();
  await other.waitForTimeout(A_WHILE);
  expect(await callCount(other, LIST)).toBe(0);
});

test("the window that reloads converts its dashboard once", async ({
  page,
}) => {
  await openWithNotice(page);
  const pictures = await callCount(page, PREVIEW);

  await update(page);
  await expect(headline(page)).toHaveValue("Door open");
  await page.waitForTimeout(A_WHILE);

  expect(await callCount(page, LIST)).toBe(0);
  expect(await callCount(page, MIGRATE)).toBe(1);
  // One for the new widgets, and one for the converted dashboard.
  expect(await callCount(page, PREVIEW)).toBe(pictures + 2);
});

test("unsaved changes, undo and what was copied go on in the new form", async ({
  page,
}) => {
  await openWithNotice(page);
  const other = await openElsewhere(page);
  await message(page).fill("Window open");
  await message(page).blur();
  await row(page, "Hall notice").click();
  await page.keyboard.press("ControlOrMeta+c");
  await message(page).fill("Garage open");
  await message(page).blur();

  await updateElsewhere(other);

  await expect(headline(page)).toHaveValue("Garage open");
  await expect(save(page)).toBeEnabled();
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Window open");
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Door open");
  await expect(undo(page)).toBeDisabled();
  await redo(page).click();
  await redo(page).click();
  await row(page, "Hall notice").click();
  await page.keyboard.press("ControlOrMeta+v");
  await expect
    .poll(() => openNotices(page))
    .toEqual([version2("Garage open"), version2("Window open")]);
  await save(page).click();
  await expect(save(page)).toBeDisabled();
  expect(await storedNotices(page)).toEqual([
    version2("Garage open"),
    version2("Window open"),
  ]);
});

test("a drag goes on, and the new widgets come after it", async ({ page }) => {
  await openWithNotice(page);
  const other = await openElsewhere(page);
  const item = page.locator('.selection[data-item-id="notice"]');
  const box = await item.boundingBox();
  if (!box) throw new Error("The widget is not on the canvas");
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 80, { steps: 4 });

  await updateElsewhere(other);
  await page.waitForTimeout(A_WHILE);
  expect(await callCount(page, LIST)).toBe(0);
  await page.mouse.move(box.x + 100, box.y + 100, { steps: 4 });
  await page.mouse.up();

  await expect(headline(page)).toHaveValue("Door open");
  const moved = await item.boundingBox();
  expect(moved?.x).toBeGreaterThan(box.x + 40);
  await undo(page).click();
  await expect(undo(page)).toBeDisabled();
  await expect(headline(page)).toHaveValue("Door open");
  expect((await item.boundingBox())?.x).toBeCloseTo(box.x, 0);
});

test("a text that is being typed is kept", async ({ page }) => {
  await openWithNotice(page);
  const other = await openElsewhere(page);
  await message(page).click();
  await message(page).press("End");
  await message(page).pressSequentially(" and");

  await updateElsewhere(other);
  await page.waitForTimeout(A_WHILE);
  await message(page).pressSequentially(" open");
  await expect(message(page)).toHaveValue("Door open and open");
  await message(page).blur();

  await expect(headline(page)).toHaveValue("Door open and open");
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Door open");
  await expect(undo(page)).toBeDisabled();
});

test("a search for a new widget finds it, and goes on", async ({ page }) => {
  await openKitchen(page);
  const other = await openElsewhere(page);
  const search = page.locator("ods-library").getByRole("searchbox");
  await search.click();
  await search.pressSequentially("Hexlo");
  await search.press("ArrowLeft");
  await search.press("ArrowLeft");
  await install(other, "hello");

  await reloadFromSettings(other);
  await expect.poll(() => callCount(page, LIST)).toBe(1);
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("Hexlo");
  // The cursor is still behind the wrong letter.
  await page.keyboard.press("Backspace");
  await page.keyboard.type("l");

  await expect(search).toHaveValue("Hello");
  await expect(libraryItem(page, "Hello world")).toBeVisible();
});

test("a field after Enter keeps the focus, and other widgets come at once", async ({
  page,
}) => {
  await openWithNotice(page);
  const other = await openElsewhere(page);
  await message(page).fill("Window");
  await message(page).press("Enter");
  await message(page).press("ArrowLeft");
  await install(other, "notice");
  await install(other, "hello");

  await reloadFromSettings(other);

  await expect(libraryItem(page, "Hello world")).toBeVisible();
  await expect(message(page)).toBeFocused();
  await page.keyboard.type("s");
  await expect(message(page)).toHaveValue("Windosw");
});

test("a field after Enter is not taken away by its own new version", async ({
  page,
}) => {
  await openWithNotice(page);
  const other = await openElsewhere(page);
  await message(page).fill("Window");
  await message(page).press("Enter");

  await updateElsewhere(other);
  await expect.poll(() => callCount(page, LIST)).toBe(1);
  await page.waitForTimeout(A_WHILE);
  await expect(message(page)).toBeFocused();
  // It is asked once for that field, and not again and again.
  expect(await callCount(page, LIST)).toBe(1);
  await page.keyboard.press("End");
  await page.keyboard.type(" open");
  await message(page).blur();

  await expect(headline(page)).toHaveValue("Window open");
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Window");
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Door open");
  await expect(undo(page)).toBeDisabled();
});

test("a change of a layout goes on when somebody else reloads", async ({
  page,
}) => {
  const FREE = "opendisplay_studio/free_container";
  await openWithNotice(page);
  const other = await openElsewhere(page);
  await row(page, "Box").click();
  const layout = page.getByRole("combobox", { name: "Layout", exact: true });
  await layout.selectOption("Row");
  await expect(layout).toHaveValue("row");
  await onCommand(page, FREE, "late");
  await layout.selectOption("Absolute");
  await expect.poll(() => callCount(page, FREE)).toBe(1);
  await layout.blur();

  await updateElsewhere(other);
  await expect.poll(() => openNotices(page)).toEqual([version2("Door open")]);
  await finishCommands(page, FREE);

  await expect(layout).toHaveValue("absolute");
  await expect.poll(() => openNotices(page)).toEqual([version2("Door open")]);
  await undo(page).click();
  await expect(layout).toHaveValue("row");
  await undo(page).click();
  await expect(layout).toHaveValue("absolute");
  await expect(undo(page)).toBeDisabled();
  await row(page, "Hall notice").click();
  await expect(headline(page)).toHaveValue("Door open");
});

test("an edited YAML stays as it was typed", async ({ page }) => {
  await openWithNotice(page);
  const other = await openElsewhere(page);
  await tab(page, "YAML").click();
  const text = (await yaml(page).inputValue()).replace("Door open", "Typed");
  await yaml(page).fill(text);
  await yaml(page).blur();

  await updateElsewhere(other);
  await expect.poll(() => callCount(page, LIST)).toBe(1);
  await page.waitForTimeout(100);

  await expect(yaml(page)).toHaveValue(text);
  await button(page, "Apply").click();
  await expect(headline(page)).toHaveValue("Typed");
});

const dialogs: Array<[string, (page: Page) => Promise<void>]> = [
  [
    "a question",
    async (page) => {
      await row(page, "Hall notice").click({ button: "right" });
      await page
        .getByRole("menuitem", { name: /^Convert to elements/ })
        .click();
    },
  ],
  [
    "the settings of the dashboard",
    (page) => page.getByRole("button", { name: /^Dashboard set/ }).click(),
  ],
];
for (const [name, open] of dialogs) {
  test(`${name} stays open until the user closes it`, async ({ page }) => {
    await openWithNotice(page);
    const other = await openElsewhere(page);
    await open(page);
    const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog"));
    await expect(dialog).toBeVisible();

    await updateElsewhere(other);
    await page.waitForTimeout(A_WHILE);
    await expect(dialog).toBeVisible();
    await expect(message(page)).toHaveCount(1);
    expect(await callCount(page, LIST)).toBe(0);
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await expect(headline(page)).toHaveValue("Door open");
    await expect(save(page)).toBeDisabled();
  });
}

test("a list of Home Assistant stays open too", async ({ page }) => {
  await openKitchen(page);
  const other = await openElsewhere(page);
  await libraryItem(page, "Sensor card").click();
  const picker = page.locator("ods-inspector ha-entity-picker").first();
  await picker.getByRole("button").first().click();
  const search = picker.getByRole("textbox", { name: "Search" });
  await expect(search).toBeVisible();

  await install(other, "hello");
  await reloadFromSettings(other);
  await page.waitForTimeout(A_WHILE);
  await expect(search).toBeVisible();
  expect(await callCount(page, LIST)).toBe(0);
  await page.keyboard.press("Escape");

  await expect(libraryItem(page, "Hello world")).toBeVisible();
});

test("a menu stays open too", async ({ page }) => {
  await openWithNotice(page);
  const other = await openElsewhere(page);
  await row(page, "Hall notice").click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();

  await updateElsewhere(other);
  await page.waitForTimeout(A_WHILE);
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(headline(page)).toHaveValue("Door open");
});

test("a reload while the connection was lost is noticed after it", async ({
  page,
}) => {
  await openWithNotice(page);
  const other = await openElsewhere(page);
  await page.evaluate(() => window.__ODS_E2E__.connection.lose());

  await updateElsewhere(other);
  await page.waitForTimeout(A_WHILE);
  await expect(message(page)).toHaveValue("Door open");
  await page.evaluate(() => window.__ODS_E2E__.connection.restore());

  await expect(headline(page)).toHaveValue("Door open");
  expect(await callCount(page, LIST)).toBe(1);
  // Nothing happens when the connection was lost and nobody reloaded.
  await page.evaluate(() => {
    window.__ODS_E2E__.connection.lose();
    window.__ODS_E2E__.connection.restore();
  });
  await page.waitForTimeout(A_WHILE);
  expect(await callCount(page, LIST)).toBe(1);
});

test("a reload that Studio gave up is told in the words of the panel", async ({
  page,
}) => {
  await openKitchen(page);
  await onCommand(page, RELOAD, { code: "reload_failed" });

  await button(page, "Reload widgets").click();

  await expect(page.getByText("Could not reload the widgets")).toBeVisible();
});

test("a package that hangs is named", async ({ page }) => {
  await openKitchen(page);
  await onCommand(page, RELOAD, {
    code: "reload_failed",
    translation_placeholders: { folder: "my_widget", seconds: "60" },
  });

  await button(page, "Reload widgets").click();

  await expect(
    page.getByText(
      "The package “my_widget” did not finish loading within 60 seconds."
    )
  ).toBeVisible();
});

test("the settings tell how a reload ended", async ({ page }) => {
  await openGallery(page);
  await button(page, "Open settings").click();
  await page.getByRole("tab", { name: "Widgets" }).click();
  await button(page, "Reload widgets").click();
  await expect(notices(page)).toBeVisible();

  await onCommand(page, RELOAD, { code: "reload_failed" });
  await button(page, "Reload widgets").click();

  await expect(page.getByText("Could not reload the widgets")).toBeVisible();
});

test("the settings show only how the last reload ended", async ({ page }) => {
  await openGallery(page);
  await button(page, "Open settings").click();
  await page.getByRole("tab", { name: "Widgets" }).click();
  const failure = page.locator("ods-app .guide-news");

  for (const folder of ["slow_one", "slow_two"]) {
    await onCommand(page, RELOAD, {
      code: "reload_failed",
      translation_placeholders: { folder, seconds: "60" },
    });
    await button(page, "Reload widgets").click();
    // The package has no card to remove it with.
    await expect(failure.last()).toContainText(
      `/config/opendisplay_studio/widgets/${folder}`
    );
  }

  await expect(failure).toHaveCount(1);
});
