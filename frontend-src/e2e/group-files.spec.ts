import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { parse } from "yaml";
import {
  exportAs,
  finishCommands,
  importFile,
  lastCall,
  onCommand,
  openDashboard,
  openGallery,
  openWithWidgets,
  showStep,
  skipEntities,
  storedDashboardFile,
  watchRequests,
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
  boxOf,
  expectApart,
  PHONE,
  PHONE_HELD_SIDEWAYS,
  selectionBar,
  settle,
  tab,
} from "./narrow-helpers";
import type { ContainerItem, Dashboard, StudioItem } from "../src/types";

/** A group or a container is exported as a file and inserted in another dashboard. */

const EXPORT = "opendisplay_studio/export_group";
const PREPARE = "opendisplay_studio/prepare_group";

interface GroupFile {
  format: string;
  version: number;
  display: Record<string, unknown>;
  group: ContainerItem;
}

const block = container(
  "block",
  "Block",
  20,
  undefined,
  [text("label", "Label"), text("other", "Other")],
  { grouped: true }
);

const packed: StudioItem = {
  ...container("packed", "Packed", 0, { display: "flex", gap: 4 }, [
    text("inner", "Inner"),
  ]),
  layoutRules: { display: "flex", gap: 4, w: 120, h: 40, grow: 1 },
};

const full = Array.from({ length: 254 }, (_entry, index) =>
  text(`text-${index}`, `Text ${index}`)
);

const COLUMN_GRID = { columns: 6, rows: 4, margin: 10, gap: 10 };
const dashboards = [
  board("Source", [
    block,
    container("row", "Row", 200, { display: "flex", gap: 8, padding: 0 }, [
      text("first", "First"),
      packed,
    ]),
  ]),
  board("Target", [text("own", "Own")]),
  board("Arranged", [
    container("row", "Row", 200, { display: "flex", gap: 8, padding: 0 }, [
      text("first", "First"),
    ]),
  ]),
  board("Columns", [text("own", "Own")], { columnGrid: COLUMN_GRID }),
  board("Full", full),
  board("Small", [], { width: 150, height: 100 }),
];

const weather = async (): Promise<string> =>
  readFile(
    path.join(
      import.meta.dirname,
      "../../tests/fixtures/group_files/version-1.json"
    ),
    "utf-8"
  );

const fileOf = (group: StudioItem, version = 1): string =>
  JSON.stringify({
    format: "opendisplay-studio-group",
    version,
    exportedAt: "2026-12-01T08:00:00+00:00",
    display: { width: 400, height: 300, padding: 0, palette: "bw" },
    group,
  });

const menuEntry = (page: Page, name = "Export as file") =>
  page.getByRole("menuitem", { name, exact: true });
const insertButton = (page: Page) =>
  page
    .locator("ods-library")
    .getByRole("button", { name: "Insert from file…" });
const dialog = (page: Page) => page.locator("ods-import-dialog");
const confirm = (page: Page) =>
  dialog(page).getByRole("button", { name: "Insert", exact: true });
/** The elements in the list; asking the harness for a file would open something here. */
const rows = (page: Page) => page.locator("ods-structure .layer-row");
const stopped = (page: Page) =>
  page.getByText("The group was not inserted, because you went on");

const go = async (page: Page, name: string): Promise<void> => {
  await openGallery(page);
  await openDashboard(page, name);
};

const exported = async (page: Page, id: string) => {
  const download = page.waitForEvent("download");
  await row(page, id).click({ button: "right" });
  await menuEntry(page).click();
  const file = await download;
  const content = await readFile(await file.path(), "utf-8");
  return {
    name: file.suggestedFilename(),
    content,
    file: JSON.parse(content) as GroupFile,
  };
};

const insert = async (page: Page, content: string): Promise<void> => {
  const chooser = page.waitForEvent("filechooser");
  await insertButton(page).click();
  await (
    await chooser
  ).setFiles({
    name: "group.json",
    mimeType: "application/json",
    buffer: Buffer.from(content),
  });
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 1100 });
  await page.addInitScript((stored: Dashboard[]) => {
    window.__ODS_PROMO__ = { dashboards: stored };
  }, dashboards);
});

test.describe("export", () => {
  test("a group becomes a file without anything of the installation", async ({
    page,
  }) => {
    await go(page, "Source");
    const { name, file } = await exported(page, "block");

    expect(name).toBe("block.json");
    expect(file).toMatchObject({
      format: "opendisplay-studio-group",
      version: 1,
    });
    expect(file.display).toEqual({
      width: 400,
      height: 300,
      padding: 0,
      palette: "bw",
    });
    expect(file.group).toMatchObject({ x: 40, y: 20, width: 300, height: 60 });
    await expectNothingChanged(page);
  });

  test("the menu on the canvas has it too, but not for other elements", async ({
    page,
  }) => {
    await go(page, "Source");
    await outline(page, "block").click({ button: "right" });
    await expect(menuEntry(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await row(page, "first").click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
    await expect(menuEntry(page)).toHaveCount(0);
  });

  test("a container in a row gets the place it has there, and no rules of the row", async ({
    page,
  }) => {
    await go(page, "Source");
    const place = await placeOf(outline(page, "packed"));
    const { file } = await exported(page, "packed");

    expect(file.group.layoutRules).toEqual({ display: "flex", gap: 4 });
    const { x, y, width, height } = file.group;
    expect(y).toBeGreaterThanOrEqual(200);
    expect(x).toBeGreaterThan(40);
    expect(width / height).toBeCloseTo(place[2] / place[3], 1);
  });

  test("says why it did not work", async ({ page }) => {
    await go(page, "Source");
    await onCommand(page, EXPORT, "refuse");
    await row(page, "block").click({ button: "right" });
    await menuEntry(page).click();
    await expect(page.locator("ods-app").getByRole("alert")).toBeVisible();
  });
});

test.describe("insert", () => {
  test("a group comes to its place, selected, in one step and with new ids", async ({
    page,
  }) => {
    await go(page, "Source");
    const { content } = await exported(page, "block");
    await go(page, "Target");
    const before = await items(page);
    await insert(page, content);

    await expect.poll(async () => (await items(page)).length).toBe(2);
    await expect(dialog(page)).toHaveCount(0);
    const [, group] = await items(page);
    expect(group).toMatchObject({
      kind: "container",
      x: 40,
      y: 20,
      width: 300,
    });
    expect(group.id).not.toBe("block");
    await expect(row(page, group.id)).toHaveAttribute("aria-selected", "true");
    expect((await childrenOf(page, group.id)).map(({ kind }) => kind)).toEqual([
      "primitive",
      "primitive",
    ]);

    await button(page, "Undo").click();
    expect(await items(page)).toEqual(before);
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("a group keeps its place beside columns, which stay as they are", async ({
    page,
  }) => {
    const grid = page.locator("ods-column-grid .column");
    await go(page, "Source");
    const { content } = await exported(page, "block");
    await go(page, "Columns");
    await expect(grid).toHaveCount(6);
    await insert(page, content);

    await expect.poll(async () => (await items(page)).length).toBe(2);
    await expect(grid).toHaveCount(6);
    const stored = parse((await exportAs(page, "YAML")).text).dashboard;
    expect(stored.display.columnGrid).toEqual(COLUMN_GRID);
    const group = stored.items[1];
    expect(group).toMatchObject({ x: 40, y: 20, width: 300, height: 60 });

    await outline(page, group.id).click();
    await page.keyboard.press("Shift+ArrowRight");
    // The next column starts at 75.
    await expect
      .poll(async () => (await placeOf(outline(page, group.id)))[0])
      .toBe(75);
  });

  test("the review shows what is missing, and nothing is loaded before it", async ({
    page,
  }) => {
    const requests = watchRequests(page);
    await go(page, "Target");
    await insert(page, await weather());

    await expect(dialog(page).getByRole("heading").first()).toHaveText(
      "Insert a group"
    );
    await expect(dialog(page)).toContainText(
      "The group was made for a larger display"
    );
    await expect(dialog(page)).toContainText("missing.ttf");
    await expect(dialog(page)).toContainText(
      "https://photos.example/garden.png"
    );
    await expect(dialog(page)).not.toContainText("replaces the elements");
    expect(requests).toEqual([]);
    await expectNothingChanged(page);

    await dialog(page).getByRole("button", { name: "Next" }).click();
    await skipEntities(page);
    await expect.poll(async () => (await items(page)).length).toBe(2);
    const group = (await items(page))[1] as ContainerItem;
    expect(group.x + group.width).toBeLessThanOrEqual(400);
    expect(group.y + group.height).toBeLessThanOrEqual(300);
  });

  test("cancelling the review inserts nothing", async ({ page }) => {
    await go(page, "Target");
    await insert(page, await weather());
    await dialog(page).getByRole("button", { name: "Cancel" }).first().click();
    await expect(dialog(page)).toHaveCount(0);
    await expectNothingChanged(page);
  });

  test("a group for a larger display is made smaller, and the review says so", async ({
    page,
  }) => {
    await go(page, "Small");
    await insert(page, fileOf(block));
    await expect(dialog(page)).toContainText(
      "The group was made for a larger display"
    );
    await confirm(page).click();
    await expect.poll(async () => (await items(page)).length).toBe(1);
    const [group] = await items(page);
    expect(group).toMatchObject({ x: 0, y: 20, width: 150, height: 30 });
  });

  test("a selected container that arranges its elements arranges the group", async ({
    page,
  }) => {
    await go(page, "Arranged");
    await row(page, "row").click();
    await insert(page, fileOf(block));
    await expect
      .poll(async () => (await childrenOf(page, "row")).length)
      .toBe(2);
    await button(page, "Undo").click();
    expect(await childrenOf(page, "row")).toHaveLength(1);
  });

  test("a dashboard without room for it says so before the review", async ({
    page,
  }) => {
    await go(page, "Full");
    await insert(page, await weather());
    await expect(
      page.getByText("This dashboard has room for 2.", { exact: false })
    ).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    await expectNothingChanged(page);
  });

  for (const [what, content, message] of [
    [
      "a dashboard file",
      storedDashboardFile("version-2-advanced"),
      "This file holds a whole dashboard, not a group.",
    ],
    [
      "a file without its group",
      JSON.stringify({ format: "opendisplay-studio-group", version: 1 }),
      "The file has no group",
    ],
    ["another file", '{"hello": "world"}', "This is not the file of a group"],
    [
      "a file of a newer version",
      fileOf(block, 2),
      "The file was made by a newer version of Studio.",
    ],
    [
      "too many elements",
      fileOf({ ...block, children: [...full, ...full] }),
      "The group has too many elements. A dashboard can have at most 256.",
    ],
    [
      "too many levels",
      fileOf(
        Array.from({ length: 8 }).reduce<ContainerItem>(
          (inner) => ({ ...block, children: [inner] }),
          block
        )
      ),
      "The group has too many containers inside each other.",
    ],
  ]) {
    test(`${what} is refused before any review`, async ({ page }) => {
      await go(page, "Target");
      await insert(page, content);
      await expect(page.getByText(message)).toBeVisible();
      await expect(dialog(page)).toHaveCount(0);
      await expectNothingChanged(page);
    });
  }
});

test("the review names the elements that did not get smaller", async ({
  page,
}) => {
  const templated = {
    ...text("bar", "Bar"),
    expressions: { x: "{{ 200 }}" },
  } as StudioItem;
  const tiny = text("tiny", "Tiny");
  if (tiny.kind === "primitive") Object.assign(tiny.primitive, { size: 10 });
  const children = [templated, tiny, text("plain", "Plain")];
  await go(page, "Small");
  await insert(page, fileOf({ ...block, children }));

  const note = (title: string) =>
    dialog(page).locator("ods-note").filter({ hasText: title });
  await expect(
    note("Driven by an expression").getByRole("listitem")
  ).toHaveText(["Bar"]);
  await expect(note("At their smallest size").getByRole("listitem")).toHaveText(
    ["Tiny"]
  );
  await confirm(page).click();
  await expect.poll(async () => (await items(page)).length).toBe(1);
  const [group] = await items(page);
  expect(JSON.stringify(group)).toContain("{{ 200 }}");
});

test("a second debug grid is refused, from a file and from the clipboard", async ({
  page,
}) => {
  const grid = {
    ...text("grid", "Lines"),
    primitive: { type: "debug_grid" },
  } as StudioItem;
  const file = fileOf({ ...block, children: [grid] });
  const message = page.getByText("A dashboard can have only one debug grid");
  await go(page, "Target");
  await insert(page, file);
  await expect.poll(async () => (await items(page)).length).toBe(2);
  await expect(message).toHaveCount(0);

  await insert(page, file);
  await expect(message).toBeVisible();
  expect(await items(page)).toHaveLength(2);

  const [, group] = await items(page);
  await row(page, group.id).click();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+v");
  await expect(message).toBeVisible();
  expect(await items(page)).toHaveLength(2);
});

test("an import that is still prepared is not lost without a word", async ({
  page,
}) => {
  await go(page, "Target");
  await onCommand(page, "opendisplay_studio/prepare_import", "wait");
  await importFile(page, storedDashboardFile("version-2-advanced"));
  await insert(page, await weather());
  await expect(dialog(page)).toContainText("Insert a group");
  await finishCommands(page);
  await expect(dialog(page)).toContainText("Insert a group");
  await dialog(page).getByRole("button", { name: "Cancel" }).first().click();
  await expect(
    page.getByText("The dashboard was not imported, because you went on")
  ).toBeVisible();
});

test("an import goes on after a group was inserted meanwhile", async ({
  page,
}) => {
  await go(page, "Target");
  await onCommand(page, "opendisplay_studio/prepare_import", "wait");
  await importFile(page, storedDashboardFile("version-2-advanced"));
  await insert(page, fileOf(block));
  await expect(rows(page)).not.toHaveCount(1);
  await finishCommands(page);
  await expect(dialog(page)).toContainText("Import a dashboard");
});

test.describe("the file of a group where a dashboard file belongs", () => {
  const message = "This file holds a group, not a whole dashboard.";

  test("is refused in the list of dashboards", async ({ page }) => {
    await openGallery(page);
    await importFile(page, fileOf(block));
    await expect(page.getByText(message)).toBeVisible();
  });

  test("is refused by the import into the open dashboard", async ({ page }) => {
    await go(page, "Target");
    await importFile(page, fileOf(block));
    await expect(page.getByText(message)).toBeVisible();
    await expectNothingChanged(page);
  });
});

test.describe("while the group is prepared", () => {
  const waiting = async (page: Page): Promise<void> => {
    await go(page, "Target");
    await onCommand(page, PREPARE, "wait");
    await insert(page, fileOf(block));
    // The harness counts a command only once it is carried out.
    await page.waitForTimeout(200);
  };

  test("it waits for the end of a drag, which stays", async ({ page }) => {
    await waiting(page);
    const place = await outline(page, "own").boundingBox();
    if (!place) throw new Error("not visible");
    await page.mouse.move(place.x + 5, place.y + 5);
    await page.mouse.down();
    await page.mouse.move(place.x + 65, place.y + 65, { steps: 5 });
    await finishCommands(page, PREPARE);
    await page.waitForTimeout(100);
    await expect(rows(page)).toHaveCount(1);
    await page.mouse.up();

    await expect(rows(page)).not.toHaveCount(1);
    await button(page, "Undo").click();
    await expect(rows(page)).toHaveCount(1);
    await expect(button(page, "Undo")).toBeEnabled();
  });

  test("a menu that was opened meanwhile stops it", async ({ page }) => {
    await waiting(page);
    await row(page, "own").click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
    await finishCommands(page, PREPARE);
    await expect(stopped(page)).toBeVisible();
    await expect(rows(page)).toHaveCount(1);
  });

  test("another dashboard gets nothing", async ({ page }) => {
    await waiting(page);
    await button(page, "Dashboards").first().click();
    await openDashboard(page, "Small");
    await finishCommands(page, PREPARE);
    await page.waitForTimeout(100);
    await expect(rows(page)).toHaveCount(0);
    await expect(stopped(page)).toHaveCount(0);
  });
});

test("a basic dashboard has neither entry", async ({ page }) => {
  await openWithWidgets(page, "A");
  await showStep(page, "Widgets");
  await expect(page.locator("ods-library .catalog-item").first()).toBeVisible();
  await expect(insertButton(page)).toHaveCount(0);
});

test("the entry says the same in German and Polish", async ({ page }) => {
  for (const [language, entry, name] of [
    ["de", "Aus Datei einfügen…", "Als Datei exportieren"],
    ["pl", "Wstaw z pliku…", "Eksportuj jako plik"],
  ]) {
    await page.goto(`/?lang=${language}`);
    await page
      .getByRole("button", { name: /Source/ })
      .first()
      .click();
    await expect(page.getByRole("button", { name: entry })).toBeVisible();
    await row(page, "block").click({ button: "right" });
    await expect(menuEntry(page, name)).toBeVisible();
  }
});

test("a phone reaches both entries, and shows the inserted group", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await go(page, "Source");
  await tab(page, "Elements").click();
  const { content } = await exported(page, "block");

  await go(page, "Target");
  await tab(page, "Add").click();
  await insertButton(page).scrollIntoViewIfNeeded();
  await expect(insertButton(page)).toBeInViewport({ ratio: 1 });
  await insert(page, content);
  await expect(insertButton(page)).toBeHidden();
  const selected = page.locator("ods-canvas .selection.selected");
  await expect(selected).toBeInViewport({ ratio: 0.99 });
});

for (const size of [PHONE, PHONE_HELD_SIDEWAYS]) {
  test(`the review and what follows it fit a phone: ${size.width} x ${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await go(page, "Small");
    await settle(page);
    const display = await boxOf(page.locator("ods-canvas .canvas"));
    await tab(page, "Add").click();
    await insert(page, fileOf(block));
    await expect(confirm(page)).toBeInViewport({ ratio: 1 });
    await confirm(page).click();

    await expect(anySheet(page)).toBeHidden();
    await expect(selectionBar(page)).toContainText("container_1");
    await settle(page);
    expect(await boxOf(page.locator("ods-canvas .canvas"))).toEqual(display);
    expectApart(display, await boxOf(selectionBar(page)));

    await tab(page, "Add").click();
    await insert(page, "{}");
    const refusal = page.getByText("This is not the file of a group");
    await expect(refusal).toBeVisible();
    await tab(page, "Add").click();
    await expect(selectionBar(page)).toBeVisible();
    const hints = await boxOf(page.locator(".hints"));
    expectApart(hints, await boxOf(selectionBar(page)));
    const { y, height } = await boxOf(refusal);
    expect(y + height).toBeLessThanOrEqual(size.height);
  });
}

test("the choices of the review reach the group", async ({ page }) => {
  await go(page, "Target");
  await insert(page, await weather());
  const keep = dialog(page).getByRole("checkbox").first();
  await keep.click();
  await dialog(page).getByRole("button", { name: "Next" }).click();
  await skipEntities(page);
  await expect.poll(async () => (await items(page)).length).toBe(2);
  const call = (await lastCall(page, PREPARE)) as {
    choices: { leaveOut: string[] };
  };
  expect(call.choices.leaveOut).toHaveLength(1);
  expect(JSON.stringify(await items(page))).not.toContain("photos.example");
});
