import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  finishCommands,
  lastCall,
  libraryItem,
  onCommand,
  openDashboard,
  openGallery,
  openWithWidgets,
  PHOTO_ADDRESS,
  showStep,
  skipEntities,
} from "./helpers";
import {
  board,
  button,
  childrenOf,
  container,
  expectNothingChanged,
  items,
  outline,
  placeOf,
  row,
  text,
} from "./layout-helpers";
import {
  anySheet,
  PHONE,
  PHONE_HELD_SIDEWAYS,
  selectionBar,
  tab,
} from "./narrow-helpers";
import { dragWithFinger, tap, type Point } from "./touch-helpers";
import type { ContainerItem, Dashboard, StudioItem } from "../src/types";

/** Groups that are saved as templates, and added from the library. */

const SAVE = "opendisplay_studio/save_group_template";
const GET = "opendisplay_studio/get_group_template";
const DELETE = "opendisplay_studio/delete_group_template";

interface Stored {
  id: string;
  name: string;
  file: unknown;
  error?: string;
}

const block = container(
  "block",
  "Block",
  20,
  undefined,
  [text("label", "Label"), text("other", "Other")],
  { grouped: true }
);

const dashboards = [
  board("Source", [block]),
  board("Target", [text("own", "Own")]),
  board("Arranged", [
    container("row", "Row", 200, { display: "flex", gap: 8, padding: 0 }, [
      text("first", "First"),
      text("second", "Second"),
    ]),
  ]),
  board("Small", [], { width: 150, height: 100 }),
  board("Nested", [
    container(
      "outer",
      "Outer",
      40,
      undefined,
      [
        container("inner", "Inner", 10, undefined, [], {
          x: 10,
          width: 260,
          height: 180,
        }),
      ],
      { x: 60, width: 300, height: 220 }
    ),
  ]),
  board("Columns", [text("own", "Own")], {
    columnGrid: { columns: 6, rows: 4, margin: 10, gap: 10 },
  }),
];

const fileOf = (group: StudioItem): Record<string, unknown> => ({
  format: "opendisplay-studio-group",
  version: 1,
  exportedAt: "2026-12-01T08:00:00+00:00",
  display: { width: 400, height: 300, padding: 0, palette: "bw" },
  group,
});

const header: ContainerItem = {
  ...container("header", "Header", 60, undefined, [text("title", "Title")]),
  x: 100,
  width: 120,
  height: 40,
};

const HEADER: Stored = { id: "header", name: "Header", file: fileOf(header) };
const BROKEN: Stored = {
  id: "bad",
  name: "Old one",
  file: {},
  error: "the group is missing",
};

const store = (page: Page, templates: Stored[]) =>
  page.evaluate((all) => window.__ODS_E2E__.templates.set(all), templates);

const library = (page: Page) => page.locator("ods-library");
const tile = (page: Page, name = "Header") => libraryItem(page, name);
const actionsOf = (page: Page, name = "Header") =>
  library(page).getByRole("button", { name: `Actions for template “${name}”` });
const entry = (page: Page, name: string) =>
  page.getByRole("menuitem", { name, exact: true });
const question = (page: Page) => page.locator("ods-template-dialog");
const answer = (page: Page, name: string) =>
  question(page).getByRole("button", { name, exact: true });
const deletion = (page: Page) => page.locator("ods-confirm-dialog");
const confirmDeletion = (page: Page) =>
  deletion(page).getByRole("button", { name: "Delete", exact: true });
const nameField = (page: Page) =>
  question(page).getByRole("textbox", { name: "Name", exact: true });
const review = (page: Page) => page.locator("ods-import-dialog");
const rows = (page: Page) => page.locator("ods-structure .layer-row");
const undo = (page: Page) => button(page, "Undo");

const go = async (page: Page, name: string): Promise<void> => {
  await openGallery(page);
  await openDashboard(page, name);
};

/** Opens a dashboard when the template is in the library. */
const goWith = async (
  page: Page,
  name: string,
  templates: Stored[] = [HEADER]
): Promise<void> => {
  await go(page, name);
  await store(page, templates);
  await expect(tile(page, templates[0].name)).toBeVisible();
};

const askToSave = async (page: Page): Promise<void> => {
  await row(page, "block").click({ button: "right" });
  await entry(page, "Save as template…").click();
};

const choose = async (page: Page, action: string, name?: string) => {
  await actionsOf(page, name).click();
  await entry(page, action).click();
};

const middleOf = async (part: Locator): Promise<Point> => {
  const box = await part.boundingBox();
  if (!box) throw new Error("It is not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Where a point of the display is on the page. */
const onPage = async (page: Page, x: number, y: number): Promise<Point> => {
  const box = await page.locator("ods-canvas .canvas").boundingBox();
  if (!box) throw new Error("There is no canvas");
  return {
    x: box.x + (x * box.width) / 400,
    y: box.y + (y * box.height) / 300,
  };
};

const drag = async (page: Page, x: number, y: number): Promise<void> => {
  const from = await middleOf(tile(page));
  const to = await onPage(page, x, y);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 1100 });
  await page.addInitScript((stored: Dashboard[]) => {
    window.__ODS_PROMO__ = { dashboards: stored };
  }, dashboards);
});

test.describe("saving", () => {
  test("a group is kept under a name and added to another dashboard", async ({
    page,
  }) => {
    await go(page, "Source");
    await expect(library(page)).toContainText("No templates yet.");
    await askToSave(page);
    await expect(nameField(page)).toHaveValue("Block");
    await nameField(page).fill("  Top line ");
    await answer(page, "Save").click();

    await expect(question(page)).toHaveCount(0);
    await expect(page.getByText("Template “Top line” saved")).toBeVisible();
    await expect(tile(page, "Top line")).toContainText("300 × 60 px");
    await expectNothingChanged(page);

    expect(await lastCall(page, SAVE)).toMatchObject({ name: "Top line" });
    await button(page, "Dashboards").click();
    await openDashboard(page, "Target");
    await tile(page, "Top line").click();
    await expect(rows(page)).toHaveCount(4);
  });

  test("a name that exists already keeps the dialog and what was typed", async ({
    page,
  }) => {
    await go(page, "Source");
    await store(page, [{ ...HEADER, name: "Block" }]);
    await askToSave(page);
    await expect(nameField(page)).toHaveValue("Block copy");
    await nameField(page).fill("block");
    await nameField(page).press("Enter");

    await expect(question(page).getByRole("alert")).toHaveText(
      "There is already a template with this name. Choose another one."
    );
    await expect(nameField(page)).toHaveValue("block");
    await answer(page, "Cancel").click();
    await expect(question(page)).toHaveCount(0);
  });

  test("needs a name, and Escape ends it", async ({ page }) => {
    await go(page, "Source");
    await askToSave(page);
    await expect(nameField(page)).toBeFocused();
    await nameField(page).fill(" ");
    await nameField(page).press("Enter");
    await expect(nameField(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(question(page)).toHaveCount(0);
    expect(await lastCall(page, SAVE)).toBeUndefined();
  });

  test("the limit is told", async ({ page }) => {
    await go(page, "Source");
    await onCommand(page, SAVE, { code: "too_many_templates" });
    await askToSave(page);
    await answer(page, "Save").click();
    await expect(question(page).getByRole("alert")).toHaveText(
      "There can be at most 100 templates. Delete one first."
    );
  });
});

test.describe("adding", () => {
  test("a click puts a copy where the group was, as one step", async ({
    page,
  }) => {
    await goWith(page, "Target");
    await tile(page).click();
    await expect(rows(page)).toHaveCount(3);
    const [, added] = await items(page);
    expect(added).toMatchObject({ x: 100, y: 60, width: 120, height: 40 });
    expect(added.id).not.toBe("header");
    await expect(row(page, added.id)).toContainText("Header");
    await expect(outline(page, added.id)).toBeVisible();

    await undo(page).click();
    await expect(rows(page)).toHaveCount(1);
    await expect(undo(page)).toBeDisabled();
  });

  test("a second copy does not cover the first", async ({ page }) => {
    await goWith(page, "Target");
    await tile(page).click();
    await expect(rows(page)).toHaveCount(3);
    await tile(page).click();
    await expect(rows(page)).toHaveCount(5);
    const copies = (await items(page)).slice(1);
    expect(copies).toMatchObject([
      { name: "Header", x: 100, y: 60 },
      { name: "Header copy", x: 108, y: 68 },
    ]);
    await expect(row(page, copies[1].id)).toContainText("Header copy");
  });

  test("a drag puts its middle where it is let go", async ({ page }) => {
    await goWith(page, "Target");
    await drag(page, 200, 200);
    await expect(rows(page)).toHaveCount(3);
    const [, added] = await items(page);
    expect(await placeOf(outline(page, added.id))).toEqual([140, 180, 120, 40]);
    await undo(page).click();
    await expect(undo(page)).toBeDisabled();
  });

  test("a drag lines it up with the columns, and a click does not", async ({
    page,
  }) => {
    await goWith(page, "Columns");
    // Its left and top edge come 6 and 3 pixels beside a column and a row.
    await drag(page, 206, 178);
    await expect(rows(page)).toHaveCount(3);
    expect((await items(page))[1]).toMatchObject({ x: 140, y: 155 });
    await undo(page).click();
    await tile(page).click();
    await expect(rows(page)).toHaveCount(3);
    expect((await items(page))[1]).toMatchObject({ x: 100, y: 60 });
  });

  test("a drag goes past the columns when snapping is off", async ({
    page,
  }) => {
    await goWith(page, "Columns");
    await button(page, "Snap 6 × 4").click();
    await drag(page, 206, 178);
    await expect(rows(page)).toHaveCount(3);
    expect((await items(page))[1]).toMatchObject({ x: 146, y: 158 });
  });

  test("a drag puts it in a container inside another", async ({ page }) => {
    await goWith(page, "Nested");
    await drag(page, 200, 150);
    await expect(rows(page)).toHaveCount(4);
    const [added] = await childrenOf(page, "inner");
    expect(added).toMatchObject({ name: "Header", x: 70, y: 80 });
    expect(await placeOf(outline(page, added.id))).toEqual([140, 130, 120, 40]);
    await undo(page).click();
    await expect(undo(page)).toBeDisabled();
  });

  test("a drag puts it in a container that does not arrange", async ({
    page,
  }) => {
    await goWith(page, "Nested");
    // In the outer container, above and left of the inner one.
    await drag(page, 65, 45);
    await expect(rows(page)).toHaveCount(4);
    const inside = await childrenOf(page, "outer");
    expect(inside.map(({ name }) => name)).toEqual(["Inner", "Header"]);
    expect(await placeOf(outline(page, inside[1].id))).toEqual([
      5, 25, 120, 40,
    ]);
  });

  test("one that comes during a drag waits until it ends", async ({ page }) => {
    await goWith(page, "Target");
    await onCommand(page, GET, "wait");
    await tile(page).click();
    const { x, y } = await middleOf(outline(page, "own"));
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y + 100, { steps: 5 });
    await finishCommands(page);
    await page.waitForTimeout(300);
    await expect(rows(page)).toHaveCount(1);
    await page.mouse.up();
    await expect(rows(page)).toHaveCount(3);
    await undo(page).click();
    await expect(rows(page)).toHaveCount(1);
    await undo(page).click();
    await expect(undo(page)).toBeDisabled();
  });

  test("a drag into a row takes the place that is shown", async ({ page }) => {
    await goWith(page, "Arranged");
    await expect(outline(page, "second")).toBeAttached();
    const second = await outline(page, "second").boundingBox();
    if (!second) throw new Error("There is no second text");
    const from = await middleOf(tile(page));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(second.x + 1, second.y + second.height / 2, {
      steps: 5,
    });
    await expect(page.locator("ods-canvas .insertion-marker")).toBeVisible();
    await page.mouse.up();
    await expect(rows(page)).toHaveCount(5);
    const inside = await childrenOf(page, "row");
    expect(inside.map(({ kind }) => kind)).toEqual([
      "primitive",
      "container",
      "primitive",
    ]);
    await undo(page).click();
    await expect(undo(page)).toBeDisabled();
  });

  test("a click adds it to the selected row", async ({ page }) => {
    await goWith(page, "Arranged");
    await row(page, "row").click();
    await tile(page).click();
    await expect(rows(page)).toHaveCount(5);
    expect(await childrenOf(page, "row")).toHaveLength(3);
  });

  test("what does not fit is told first, in the words of a template", async ({
    page,
  }) => {
    await goWith(page, "Small");
    await tile(page).click();
    await expect(review(page)).toContainText("Templates");
    await expect(review(page)).toContainText("larger display");
    await expect(review(page).getByRole("checkbox")).toHaveCount(0);
    await review(page)
      .getByRole("button", { name: "Insert", exact: true })
      .click();
    await expect(rows(page)).toHaveCount(2);
  });

  test("a web address was chosen before it was saved", async ({ page }) => {
    const photo: StudioItem = {
      id: "photo",
      name: "Photo",
      kind: "primitive",
      locked: false,
      hidden: false,
      primitive: {
        type: "dlimg",
        url: PHOTO_ADDRESS,
        x: 0,
        y: 0,
        xsize: 20,
        ysize: 20,
      },
    };
    const file = fileOf({ ...header, children: [photo] });
    await goWith(page, "Target", [{ ...HEADER, file }]);
    await tile(page).click();
    await expect(rows(page)).toHaveCount(3);
    await expect(review(page)).toHaveCount(0);
  });

  test("it does not come over what the user went on with", async ({ page }) => {
    await goWith(page, "Target");
    await onCommand(page, GET, "wait");
    await tile(page).click();
    await row(page, "own").click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
    await finishCommands(page);
    await expect(
      page.getByText("The template was not inserted, because you went on")
    ).toBeVisible();
    await expect(rows(page)).toHaveCount(1);
  });

  test("one that is gone by now is told", async ({ page }) => {
    await goWith(page, "Target");
    await onCommand(page, GET, { code: "not_found" });
    await tile(page).click();
    await expect(
      page.getByText("This template no longer exists.")
    ).toBeVisible();
    await expectNothingChanged(page);
  });
});

test.describe("the menu of a template", () => {
  test("renames it", async ({ page }) => {
    await goWith(page, "Target");
    await choose(page, "Rename…");
    await expect(nameField(page)).toHaveValue("Header");
    await nameField(page).fill("Heading");
    await answer(page, "Rename").click();
    await expect(tile(page, "Heading")).toBeVisible();
    await expect(tile(page)).toHaveCount(0);
    await expectNothingChanged(page);
  });

  test("exports it as the file of a group", async ({ page }) => {
    await goWith(page, "Target");
    const download = page.waitForEvent("download");
    await choose(page, "Export as file");
    const file = await download;
    expect(file.suggestedFilename()).toBe("header.json");
    const content = await readFile(await file.path(), "utf-8");
    expect(JSON.parse(content)).toMatchObject({
      format: "opendisplay-studio-group",
      group: { name: "Header", width: 120 },
    });
  });

  test("deletes it after a question, and the copies stay", async ({ page }) => {
    await goWith(page, "Target");
    await tile(page).click();
    await expect(rows(page)).toHaveCount(3);
    await choose(page, "Delete…");
    await expect(deletion(page)).toContainText("Delete template “Header”?");
    await deletion(page).getByRole("button", { name: "Cancel" }).click();
    await expect(tile(page)).toBeVisible();
    await expect(actionsOf(page)).toBeFocused();
    await choose(page, "Delete…");
    await confirmDeletion(page).click();
    await expect(tile(page)).toHaveCount(0);
    await expect(rows(page)).toHaveCount(3);
  });

  test("a deletion that fails keeps the question", async ({ page }) => {
    await goWith(page, "Target");
    await onCommand(page, DELETE, { code: "not_found" });
    await choose(page, "Delete…");
    await confirmDeletion(page).click();
    await expect(deletion(page).getByRole("alert")).toHaveText(
      "This template no longer exists."
    );
  });

  test("a deletion on its way cannot be cancelled or asked for again", async ({
    page,
  }) => {
    await goWith(page, "Target");
    await onCommand(page, DELETE, "wait");
    await choose(page, "Delete…");
    await confirmDeletion(page).click();
    await expect(confirmDeletion(page)).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(confirmDeletion(page)).toBeVisible();
    await finishCommands(page);
    await expect(deletion(page)).toHaveCount(0);
  });

  test("the focus goes to the next template, then to the search", async ({
    page,
  }) => {
    const search = library(page).getByRole("searchbox");
    await goWith(page, "Target", [
      HEADER,
      { ...HEADER, id: "row", name: "Row" },
    ]);
    await choose(page, "Delete…");
    await confirmDeletion(page).click();
    await expect(actionsOf(page, "Row")).toBeFocused();
    await choose(page, "Delete…", "Row");
    await confirmDeletion(page).click();
    await expect(search).toBeFocused();
  });

  test("the focus is not lost when another window deletes it", async ({
    page,
  }) => {
    const others = ["Panel", "Row"].map((name) => ({
      ...HEADER,
      id: name,
      name,
    }));
    await goWith(page, "Target", [HEADER, ...others]);
    await choose(page, "Rename…");
    await store(page, [others[1]]);
    await page.keyboard.press("Escape");
    await expect(actionsOf(page, "Row")).toBeFocused();
    await choose(page, "Delete…", "Row");
    await store(page, []);
    await page.keyboard.press("Escape");
    await expect(library(page).getByRole("searchbox")).toBeFocused();
  });

  test("is opened and used with the keyboard", async ({ page }) => {
    await goWith(page, "Target");
    await actionsOf(page).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(entry(page, "Rename…")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(entry(page, "Rename…")).toHaveCount(0);
    await expect(actionsOf(page)).toBeFocused();
  });
});

test.describe("the list", () => {
  test("a broken template says why, and can be exported or deleted", async ({
    page,
  }) => {
    await goWith(page, "Target", [BROKEN]);
    await tile(page, "Old one").click();
    await expect(
      page.getByText("cannot be used: the group is missing.")
    ).toBeVisible();
    await expect(rows(page)).toHaveCount(1);
    await actionsOf(page, "Old one").click();
    await expect(page.getByRole("menuitem")).toHaveText([
      /Export as file/,
      /Delete…/,
    ]);
  });

  test("a file that cannot be read is told", async ({ page }) => {
    await go(page, "Source");
    await page.evaluate(() => window.__ODS_E2E__.templates.lose());
    await expect(library(page)).toContainText("The templates cannot be read.");
    await askToSave(page);
    await answer(page, "Save").click();
    await expect(question(page).getByRole("alert")).toContainText(
      "The templates cannot be read."
    );
  });

  test("another window changes it, and the search finds in it", async ({
    page,
  }) => {
    await goWith(page, "Target");
    await store(page, [HEADER, { ...HEADER, id: "two", name: "Footer" }]);
    await expect(tile(page, "Footer")).toBeVisible();
    await library(page).getByRole("searchbox").fill("foot");
    await expect(tile(page, "Footer")).toBeVisible();
    await expect(tile(page)).toHaveCount(0);
    await library(page).getByRole("searchbox").fill("zzz");
    await expect(library(page)).not.toContainText("Templates");
  });

  test("the panel stops listening when it is gone", async ({ page }) => {
    await go(page, "Target");
    const listening = () =>
      page.evaluate(() => window.__ODS_E2E__.templates.listening());
    expect(await listening()).toBe(1);
    await page.evaluate(() => document.querySelector("ods-app")?.remove());
    expect(await listening()).toBe(0);
  });

  test("Basic has neither the entry nor the section", async ({ page }) => {
    await openWithWidgets(page, "A");
    await store(page, [HEADER]);
    await showStep(page, "Widgets");
    await expect(library(page).getByRole("searchbox")).toBeVisible();
    await expect(tile(page)).toHaveCount(0);
    await expect(library(page)).not.toContainText("Templates");
  });
});

test.describe("the group of a file", () => {
  const insertFile = async (
    page: Page,
    content = JSON.stringify(HEADER.file)
  ): Promise<void> => {
    const chooser = page.waitForEvent("filechooser");
    await library(page)
      .getByRole("button", { name: "Insert from file…" })
      .click();
    await (
      await chooser
    ).setFiles({
      name: "group.json",
      mimeType: "application/json",
      buffer: Buffer.from(content),
    });
  };
  const insert = (page: Page) =>
    review(page).getByRole("button", { name: "Insert", exact: true });

  test("is saved as a template too when that is ticked", async ({ page }) => {
    await go(page, "Small");
    await insertFile(page);
    await review(page).getByLabel("Also save as template").check();
    await insert(page).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(tile(page)).toContainText("120 × 40 px");
  });

  test("is inserted also when the template fails", async ({ page }) => {
    await go(page, "Small");
    await onCommand(page, SAVE, { code: "too_many_templates" });
    await insertFile(page);
    await review(page).getByLabel("Also save as template").check();
    await insert(page).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(
      page.getByText("The group was inserted, but it was not saved")
    ).toBeVisible();
  });

  test("offers the tick where it is inserted, after the questions", async ({
    page,
  }) => {
    await go(page, "Target");
    const weather = path.join(
      import.meta.dirname,
      "../../tests/fixtures/group_files/version-1.json"
    );
    await insertFile(page, await readFile(weather, "utf-8"));
    const tick = review(page).getByLabel("Also save as template");
    await expect(review(page).getByRole("checkbox").first()).toBeVisible();
    await expect(tick).toHaveCount(0);
    await review(page).getByRole("button", { name: "Next" }).click();
    await tick.check();
    await skipEntities(page);
    await expect(library(page).locator(".template")).toHaveCount(1);
  });

  test("is no template without the tick", async ({ page }) => {
    await go(page, "Small");
    await insertFile(page);
    await insert(page).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).first()).toContainText("Header");
    await expect(tile(page)).toHaveCount(0);
  });
});

test.describe("on a phone", () => {
  test.use({ hasTouch: true });

  const openAdd = async (page: Page): Promise<void> => {
    await tap(page, await middleOf(tab(page, "Add")));
    await expect(tile(page)).toBeVisible();
    await tile(page).scrollIntoViewIfNeeded();
    // The view follows the new size of the stage a moment later.
    await page.waitForTimeout(300);
  };

  test.beforeEach(async ({ page }) => {
    await goWith(page, "Target");
    await page.setViewportSize(PHONE);
  });

  test("a tap adds a copy and shows it", async ({ page }) => {
    await openAdd(page);
    await tap(page, await middleOf(tile(page)));
    await expect(rows(page)).toHaveCount(3);
    await expect(page.locator("ods-panel-sheet .sheet")).toBeHidden();
  });

  test("a finger scrolls over the templates, and only a tap adds one", async ({
    page,
  }) => {
    const more = Array.from({ length: 12 }, (_, index) => ({
      ...HEADER,
      id: `more-${index}`,
      name: `More ${index}`,
    }));
    await store(page, [HEADER, ...more]);
    await openAdd(page);
    const list = library(page).locator(".catalog-scroll");
    const start = await list.evaluate((part) => part.scrollTop);
    const from = await middleOf(tile(page));
    await dragWithFinger(page, from, 0, -100);
    await expect
      .poll(() => list.evaluate((part) => part.scrollTop))
      .toBeGreaterThan(start + 40);
    // Sideways, and onto the display, it adds nothing either.
    const to = await onPage(page, 200, 150);
    await dragWithFinger(page, from, to.x - from.x, to.y - from.y);
    await page.waitForTimeout(500);
    await expect(library(page).locator(".catalog-drag-ghost")).toHaveCount(0);
    await expect(rows(page)).toHaveCount(1);
    await expect(undo(page)).toBeDisabled();

    await tile(page).scrollIntoViewIfNeeded();
    await tap(page, await middleOf(tile(page)));
    await expect(rows(page)).toHaveCount(3);
  });

  test("the reason of a broken one is not under the sheet", async ({
    page,
  }) => {
    await store(page, [{ ...BROKEN, name: "Header" }]);
    await openAdd(page);
    await tap(page, await middleOf(tile(page)));
    await expect(page.getByText("cannot be used: the group")).toBeInViewport();
  });

  for (const size of [PHONE, PHONE_HELD_SIDEWAYS]) {
    test(`a group is saved: ${size.width} x ${size.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await go(page, "Source");
      await tab(page, "Elements").click();
      await askToSave(page);
      await expect(answer(page, "Save")).toBeInViewport({ ratio: 1 });
      await tap(page, await middleOf(answer(page, "Save")));
      const notice = page.getByText("Template “Block” saved");
      await expect(notice).toBeInViewport({ ratio: 1 });
      // It takes a line at the top for a moment, and the tree is there again after it.
      await expect(notice).toHaveCount(0, { timeout: 10_000 });
      await expect(row(page, "block")).toBeInViewport({ ratio: 1 });
    });
  }

  for (const { name, size, isHigh } of [
    { name: "half", size: PHONE, isHigh: false },
    { name: "high", size: PHONE, isHigh: true },
    { name: "sideways", size: PHONE_HELD_SIDEWAYS, isHigh: false },
  ]) {
    test(`all of a template can be reached: ${name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await store(page, [HEADER, { ...HEADER, id: "row", name: "Row" }]);
      await openAdd(page);
      if (isHigh) {
        await page.getByRole("button", { name: "Panel height" }).click();
        await page.waitForTimeout(300);
      }
      const chooseWithTaps = async (template: string, action: string) => {
        await actionsOf(page, template).scrollIntoViewIfNeeded();
        await tap(page, await middleOf(actionsOf(page, template)));
        await expect(entry(page, action)).toBeInViewport({ ratio: 1 });
        await tap(page, await middleOf(entry(page, action)));
      };

      await chooseWithTaps("Header", "Rename…");
      await nameField(page).fill("Band");
      await expect(answer(page, "Rename")).toBeInViewport({ ratio: 1 });
      await tap(page, await middleOf(answer(page, "Rename")));
      await expect(tile(page, "Band")).toBeVisible();

      await chooseWithTaps("Band", "Delete…");
      await expect(confirmDeletion(page)).toBeInViewport({ ratio: 1 });
      await tap(page, await middleOf(confirmDeletion(page)));
      await expect(actionsOf(page, "Row")).toBeFocused();

      await tile(page, "Row").scrollIntoViewIfNeeded();
      await tap(page, await middleOf(tile(page, "Row")));
      await expect(rows(page)).toHaveCount(3);
      await expect(anySheet(page)).toBeHidden();
      await expect(selectionBar(page)).toContainText("Row");
      await expect(selectionBar(page)).toBeInViewport({ ratio: 1 });
    });
  }
});

for (const { language, open, title, save } of [
  {
    language: "de",
    open: "Dashboard Source öffnen",
    title: "Vorlagen",
    save: "Als Vorlage speichern…",
  },
  {
    language: "pl",
    open: "Otwórz dashboard Source",
    title: "Szablony",
    save: "Zapisz jako szablon…",
  },
]) {
  test(`speaks ${language}`, async ({ page }) => {
    await page.goto(`/?lang=${language}`);
    await page.getByRole("button", { name: open, exact: true }).click();
    await expect(library(page)).toContainText(title);
    await row(page, "block").click({ button: "right" });
    await expect(entry(page, save)).toBeVisible();
  });
}
