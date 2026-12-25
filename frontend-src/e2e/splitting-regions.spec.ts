import { expect, test, type Page } from "@playwright/test";
import {
  cell,
  divider,
  exportedLayout,
  hold,
  middleLine,
  openGrid,
  undo,
  widgetsInRegions,
} from "./basic-helpers";
import {
  callCount,
  exportAs,
  importFile,
  openDashboardMenu,
  showStep,
} from "./helpers";

/** Splitting a region of a basic dashboard in two, and joining the parts again. */

const PREVIEW = "opendisplay_studio/compose_preview";

const panel = (page: Page) => page.locator("ods-layout-panel");
const sideBySide = (page: Page) =>
  panel(page).getByRole("button", { name: "Side by side" });
const oneAboveTheOther = (page: Page) =>
  panel(page).getByRole("button", { name: "One above the other" });

/** A part of a split region, which takes the place of its cells. */
const part = (page: Page, letter: string) =>
  page
    .locator("ods-region-layer")
    .getByRole("button", { name: `Region ${letter}`, exact: true });

const dialog = (page: Page) => page.locator("ods-confirm-dialog");

/** The letter and the frame of every region: `A 0,0 396×236`. */
const regions = (page: Page): Promise<string[]> =>
  page.locator("ods-region-layer .outline").evaluateAll((outlines) =>
    outlines.map((outline) => {
      const { left, top, width, height } = (outline as HTMLElement).style;
      const letter = outline.querySelector(".letter")?.textContent;
      const [x, y, w, h] = [left, top, width, height].map(parseFloat);
      return `${letter} ${x},${y} ${w}×${h}`;
    })
  );

const GRID = [
  "A 0,0 396×236",
  "B 404,0 396×236",
  "C 0,244 396×236",
  "D 404,244 396×236",
];

const setNumber = async (page: Page, name: string, value: number) => {
  const field = panel(page).getByRole("spinbutton", { name });
  await field.fill(String(value));
  await field.press("Enter");
};

const addWidget = async (page: Page, letter: string) => {
  await showStep(page, "Widgets");
  await part(page, letter).click();
  await page
    .locator("ods-library .catalog-item")
    .filter({ hasText: "Sensor card" })
    .click();
  await showStep(page, "Layout");
};

for (const widgets of ["", "A"]) {
  const kind = widgets ? "filled" : "empty";

  test(`a single ${kind} cell is split in both directions`, async ({
    page,
  }) => {
    await openGrid(page, widgets);
    const inA = widgets ? "sensor-card_1" : "";
    await cell(page, 1, 1).click();
    const previews = await callCount(page, PREVIEW);

    await sideBySide(page).click();
    await expect
      .poll(() => regions(page))
      .toEqual(["A 0,0 194×236", ...GRID.slice(1), "E 202,0 194×236"]);
    await expect.poll(() => callCount(page, PREVIEW)).toBe(previews + 1);
    expect(await widgetsInRegions(page)).toEqual([inA, "", "", "", ""]);

    await undo(page).click();
    await expect.poll(() => regions(page)).toEqual(GRID);
    expect(await exportedLayout(page)).not.toHaveProperty("splits");

    await cell(page, 1, 1).click();
    await oneAboveTheOther(page).click();
    await expect
      .poll(() => regions(page))
      .toEqual(["A 0,0 396×114", ...GRID.slice(1), "E 0,122 396×114"]);
    expect(await widgetsInRegions(page)).toEqual([inA, "", "", "", ""]);
  });

  test(`a joined ${kind} region is split in both directions`, async ({
    page,
  }) => {
    await openGrid(page, widgets);
    const inA = widgets ? "sensor-card_1" : "";
    await cell(page, 1, 1).click();
    await cell(page, 1, 2).click();
    const joined = ["A 0,0 800×236", "B 0,244 396×236", "C 404,244 396×236"];
    await expect.poll(() => regions(page)).toEqual(joined);

    // The joined region stays selected.
    await oneAboveTheOther(page).click();
    await expect
      .poll(() => regions(page))
      .toEqual(["A 0,0 800×114", ...joined.slice(1), "D 0,122 800×114"]);
    expect(await widgetsInRegions(page)).toEqual([inA, "", "", ""]);
    await undo(page).click();
    await expect.poll(() => regions(page)).toEqual(joined);

    await cell(page, 1, 1).click();
    await sideBySide(page).click();
    await expect
      .poll(() => regions(page))
      .toEqual(["A 0,0 396×236", ...joined.slice(1), "D 404,0 396×236"]);

    // Breaking up takes back the split first, and then makes cells as before.
    await part(page, "D").dblclick();
    await expect.poll(() => regions(page)).toEqual(joined);
    await cell(page, 1, 2).dblclick();
    await expect.poll(() => regions(page)).toEqual(GRID);
    expect(await widgetsInRegions(page)).toEqual([inA, "", "", ""]);
  });
}

test("a split and its moved line stay the same when saved, exported and copied", async ({
  page,
}) => {
  await openGrid(page, "BD");
  await cell(page, 1, 2).click();
  await sideBySide(page).click();
  await expect.poll(() => regions(page)).toHaveLength(5);
  await hold(page, "Line between regions B and E", 30);
  await page.mouse.up();
  const moved = [
    GRID[0],
    "B 404,0 224×236",
    ...GRID.slice(2),
    "E 636,0 164×236",
  ];
  await expect.poll(() => regions(page)).toEqual(moved);
  const layout = await exportedLayout(page);
  const { text } = await exportAs(page, "JSON");

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Unsaved")).toHaveCount(0);
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await page
    .getByRole("button", { name: "Open dashboard Hall", exact: true })
    .click();
  await showStep(page, "Layout");
  await expect.poll(() => regions(page)).toEqual(moved);
  expect(await exportedLayout(page)).toEqual(layout);

  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  const menu = await openDashboardMenu(page, "Hall");
  await menu.getByRole("menuitem", { name: "Copy as Advanced" }).click();
  const copied = () =>
    page.evaluate(() =>
      window.__ODS_E2E__
        .dashboards()
        .find(({ name }) => name === "Hall copy")
        ?.items.map((item) => (item.kind === "widget" ? item.frame : undefined))
    );
  await expect.poll(copied).toMatchObject([
    { x: 404, y: 0, width: 224, height: 236 },
    { x: 404, y: 244, width: 396, height: 236 },
  ]);

  await importFile(page, text);
  await showStep(page, "Layout");
  await expect.poll(() => regions(page)).toEqual(moved);
});

test("a region without room for two parts stays, and the panel says why", async ({
  page,
}) => {
  await openGrid(page);
  await cell(page, 1, 1).click();
  for (const width of [194, 93, 42]) {
    await sideBySide(page).click();
    await expect
      .poll(async () => (await regions(page))[0])
      .toBe(`A 0,0 ${width}×236`);
  }

  const reason = "Region A is 42 px wide. Side by side needs 56 px.";
  await expect(sideBySide(page)).toBeDisabled();
  await expect(sideBySide(page)).toHaveAccessibleDescription(reason);
  await expect(panel(page).getByText(reason)).toBeVisible();
  // The button keeps the focus, but does nothing.
  await expect(sideBySide(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => regions(page)).toHaveLength(7);

  await expect(oneAboveTheOther(page)).toBeEnabled();
  await oneAboveTheOther(page).click();
  await expect.poll(() => regions(page)).toHaveLength(8);
});

test("a grid that is larger than the display cannot be split", async ({
  page,
}) => {
  await openGrid(page);
  await setNumber(page, "Gap", 64);
  await setNumber(page, "Rows", 12);
  await cell(page, 1, 1).click();
  await cell(page, 6, 2).click();

  await expect(sideBySide(page)).toBeDisabled();
  await expect(panel(page)).toContainText(
    "The grid is larger than the display"
  );
});

test("a part is split again, and two clicks join all parts", async ({
  page,
}) => {
  await openGrid(page);
  await cell(page, 1, 1).click();
  await sideBySide(page).click();
  await expect.poll(() => regions(page)).toHaveLength(5);
  await part(page, "E").click();
  await oneAboveTheOther(page).click();
  await expect
    .poll(async () => (await regions(page)).slice(4))
    .toEqual(["E 202,0 194×114", "F 202,122 194×114"]);
  await expect(divider(page, "Line between regions E and F")).toHaveCount(1);

  // Two clicks on the same part join nothing.
  await part(page, "F").press("Enter");
  await part(page, "F").press("Enter");
  await expect.poll(() => regions(page)).toHaveLength(6);

  await part(page, "F").click();
  await part(page, "A").click();
  await expect.poll(() => regions(page)).toEqual(GRID);
  expect(await exportedLayout(page)).not.toHaveProperty("splits");
});

test("a part stands for its whole region when it is joined with others", async ({
  page,
}) => {
  await openGrid(page);
  await cell(page, 1, 1).click();
  await sideBySide(page).click();
  await expect.poll(() => regions(page)).toHaveLength(5);

  await part(page, "E").click();
  await cell(page, 2, 1).hover();
  await expect(page.locator("ods-region-layer .in-rectangle")).toHaveCount(3);
  await cell(page, 2, 1).click();

  await expect
    .poll(() => regions(page))
    .toEqual(["A 0,0 396×480", "B 404,0 396×236", "C 404,244 396×236"]);
});

test("a double click makes the last two parts one again, and selects it", async ({
  page,
}) => {
  await openGrid(page);
  await cell(page, 1, 1).click();
  await sideBySide(page).click();
  await expect.poll(() => regions(page)).toHaveLength(5);
  await part(page, "E").click();
  await oneAboveTheOther(page).click();
  await expect.poll(() => regions(page)).toHaveLength(6);

  await part(page, "F").dblclick();

  await expect
    .poll(async () => (await regions(page)).slice(4))
    .toEqual(["E 202,0 194×236"]);
  await expect(panel(page)).toContainText("Split region E");
});

test("two widgets in one region ask before one of them goes", async ({
  page,
}) => {
  await openGrid(page, "ABCD");
  await cell(page, 1, 1).click();
  await sideBySide(page).click();
  await expect.poll(() => regions(page)).toHaveLength(5);
  await addWidget(page, "E");

  await part(page, "E").dblclick();
  await expect(dialog(page).getByRole("listitem")).toHaveText([
    "sensor-card_5 (Region E)",
  ]);
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect.poll(() => regions(page)).toHaveLength(5);

  await part(page, "E").dblclick();
  await dialog(page).getByRole("button", { name: "Change layout" }).click();
  await expect.poll(() => regions(page)).toEqual(GRID);
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "sensor-card_3",
    "sensor-card_4",
  ]);
});

test("a first cell that was chosen is forgotten when its region is split", async ({
  page,
}) => {
  await openGrid(page);
  await cell(page, 1, 1).click();
  await expect(page.locator("ods-region-layer .corner")).toHaveCount(1);
  await sideBySide(page).click();
  await expect.poll(() => regions(page)).toHaveLength(5);
  await expect(page.locator("ods-region-layer .corner")).toHaveCount(0);

  await cell(page, 2, 2).click();
  await expect.poll(() => regions(page)).toHaveLength(5);
  await expect(page.locator("ods-region-layer .corner")).toHaveCount(1);
});

test("the keyboard splits a region and keeps its place", async ({ page }) => {
  await openGrid(page);
  await expect(sideBySide(page)).toBeDisabled();
  await expect(panel(page)).toContainText("Select a region to split it");

  await cell(page, 2, 2).press("Enter");
  await expect(panel(page)).toContainText("Split region D");
  await oneAboveTheOther(page).press("Enter");
  await expect.poll(() => regions(page)).toHaveLength(5);

  await expect(oneAboveTheOther(page)).toBeFocused();
  await expect(panel(page)).toContainText("Split region D");
  await expect(panel(page).getByRole("status")).toHaveText("5 regions");
  await expect(middleLine(page)).toHaveCount(1);
});

for (const [language, names, letter] of [
  ["de", ["Nebeneinander", "Übereinander"], "Bereich A"],
  ["pl", ["Obok siebie", "Jeden nad drugim"], "Region A"],
] as const) {
  test(`splitting fits a phone: ${language}`, async ({ page }) => {
    await openGrid(page);
    const { text } = await exportAs(page, "JSON");
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/?lang=${language}`);
    const chooser = page.waitForEvent("filechooser");
    await page
      .getByRole("button", { name: /^(Importieren|Importuj)$/ })
      .click();
    await (
      await chooser
    ).setFiles({
      name: "dashboard.json",
      mimeType: "application/json",
      buffer: Buffer.from(text),
    });
    await page.locator("ods-basic-steps").getByRole("button").first().click();
    await page.locator("ods-region-layer .cell").first().click();
    for (const name of names) {
      const button = panel(page).getByRole("button", { name, exact: true });
      await button.scrollIntoViewIfNeeded();
      const box = await button.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
      expect(
        await button.evaluate((one) => one.scrollWidth <= one.clientWidth)
      ).toBe(true);
    }
    await panel(page)
      .getByRole("button", { name: names[0], exact: true })
      .click();
    await expect.poll(() => regions(page)).toHaveLength(5);
    await expect(
      page.locator("ods-region-layer").getByRole("button", {
        name: letter,
        exact: true,
      })
    ).toHaveCount(1);
  });
}

test("a press while the regions are on their way does not split again", async ({
  page,
}) => {
  await openGrid(page);
  await cell(page, 1, 1).click();
  await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());
  for (let press = 0; press < 4; press += 1) {
    await sideBySide(page).press("Enter");
  }
  await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());

  await expect.poll(() => regions(page)).toHaveLength(5);
  // It is too late for the other presses, which would leave parts without room.
  expect((await exportedLayout(page)).splits).toHaveLength(1);
});

test("the parts of a joined region stand for all of its cells", async ({
  page,
}) => {
  await openGrid(page);
  await cell(page, 1, 1).click();
  await cell(page, 1, 2).click();
  await oneAboveTheOther(page).click();
  await expect.poll(() => regions(page)).toHaveLength(4);

  await part(page, "A").click();
  await part(page, "D").click();

  await expect
    .poll(() => regions(page))
    .toEqual(["A 0,0 800×236", "B 0,244 396×236", "C 404,244 396×236"]);
});
