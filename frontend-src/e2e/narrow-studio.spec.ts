import { expect, test, type Page } from "@playwright/test";
import {
  lastCall,
  libraryItem,
  openDashboard,
  openGallery,
  openKitchen,
} from "./helpers";
import { freeStage } from "./narrow-helpers";

/** Studio with less than 900 px for itself: one bar with tabs in place of the side panels. */

const PHONE = { width: 360, height: 740 };
const SIDEBAR = 256;

const tabs = (page: Page) => page.getByRole("tablist", { name: "Panels" });

const tab = (page: Page, name: string) =>
  tabs(page).getByRole("tab", { name, exact: true });

const sheet = (page: Page, name: string) =>
  page.getByRole("tabpanel", { name, exact: true });

/** The panels are slotted into the sheet, so a locator does not find them in it. */
const properties = (page: Page) => page.locator("ods-inspector .properties");

const anySheet = (page: Page) => page.locator("ods-panel-sheet .sheet");

const stage = (page: Page) => page.locator("ods-canvas .canvas-stage");

const canvas = (page: Page) => page.locator("ods-canvas .canvas");

const element = (page: Page, id: string) =>
  page.locator(`ods-canvas [data-item-id="${id}"]`).first();

/** Home Assistant puts its sidebar beside Studio, in the same window. */
const besideSidebar = async (page: Page) => {
  await page.addStyleTag({ content: `body { padding-left: ${SIDEBAR}px; }` });
};

/** The view fits the display a moment after the canvas is there. */
const settle = (page: Page) => page.waitForTimeout(150);

const expectNoSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);

const createBasic = async (page: Page) => {
  await openGallery(page);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("radio", { name: /Basic/ }).click();
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Hall");
  await dialog.getByRole("button", { name: "Create dashboard" }).click();
  await expect(page.locator("ods-region-layer")).toBeVisible();
};

/** Chooses an entity in the picker of Home Assistant for the selected Inklet. */
const chooseEntity = async (page: Page, field: RegExp, id: string) => {
  await properties(page).getByRole("button", { name: field }).click();
  await page.getByRole("option", { name: id }).click();
};

const save = async (page: Page) => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect
    .poll(async () => lastCall(page, "opendisplay_studio/update_dashboard"))
    .toBeTruthy();
};

for (const [title, width, sidebar] of [
  ["a phone", 360, false],
  ["a tablet", 768, false],
  ["just under the limit", 899, false],
  ["a window with the sidebar of Home Assistant", 1100, true],
] as const) {
  test.describe(title, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
    });

    test("an Inklet is added, set up and saved in Advanced", async ({
      page,
    }) => {
      await openKitchen(page);
      if (sidebar) await besideSidebar(page);
      await expect(anySheet(page)).toBeHidden();
      await expect(page.locator("ods-library .toolbox")).toBeHidden();
      await expect(page.locator("ods-inspector .inspector")).toBeHidden();
      const own = sidebar ? width - SIDEBAR : width;
      expect((await stage(page).boundingBox())?.width).toBe(own);

      await tab(page, "Add").click();
      await expect(sheet(page, "Add")).toBeVisible();
      await libraryItem(page, "Weather").click();

      await expect(sheet(page, "Properties")).toBeVisible();
      await expect(
        page.locator("ods-inspector").getByRole("heading", { name: /^weather/ })
      ).toBeVisible();
      await chooseEntity(page, /Weather entity/, "weather.home");
      await libraryAndColor(page);
      await save(page);
      await expectNoSidewaysScroll(page);
      const stored = await page.evaluate(
        () =>
          window.__ODS_E2E__.dashboards().find(({ id }) => id === "demo")?.items
      );
      expect(JSON.stringify(stored)).toContain("weather.home");
      expect(JSON.stringify(stored)).toContain('"fill":"red"');
    });

    test("a layout is chosen and a region is filled in Basic", async ({
      page,
    }) => {
      await createBasic(page);
      if (sidebar) await besideSidebar(page);
      await expect(tabs(page).getByRole("tab")).toHaveText([
        /Layout/,
        /Widgets/,
        /Properties/,
      ]);
      await expect(page.locator("ods-basic-steps")).toHaveCount(0);

      await tab(page, "Layout").click();
      await page
        .locator("ods-layout-panel")
        .getByRole("radio", { name: "Large on top", exact: true })
        .click();
      await expect(page.locator("ods-region-layer .outline")).toHaveCount(3);

      await tab(page, "Widgets").click();
      await page.locator("ods-region-layer .slot").first().click();
      await libraryItem(page, "Weather").click();
      await expect(sheet(page, "Properties")).toBeVisible();
      await chooseEntity(page, /Weather entity/, "weather.home");
      await save(page);
      await expectNoSidewaysScroll(page);
    });
  });
}

/** Adds a rectangle and fills it with a color. */
const libraryAndColor = async (page: Page) => {
  await tab(page, "Add").click();
  await libraryItem(page, "Rectangle").click();
  await properties(page)
    .getByRole("button", { name: "Fill", exact: true })
    .click();
  await page
    .locator("ods-color-picker")
    .getByRole("button", { name: "Red", exact: true })
    .click();
  await page.keyboard.press("Escape");
};

test.describe("the sheet", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openKitchen(page);
    await settle(page);
  });

  test("opens and closes with its tab, the X and Escape", async ({ page }) => {
    await expect(tab(page, "Elements")).toHaveAttribute(
      "aria-selected",
      "false"
    );
    await tab(page, "Elements").click();
    await expect(sheet(page, "Elements")).toBeVisible();
    await expect(tab(page, "Elements")).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await tab(page, "Elements").click();
    await expect(anySheet(page)).toBeHidden();

    await tab(page, "Add").click();
    await page.getByRole("button", { name: "Close panel" }).click();
    await expect(anySheet(page)).toBeHidden();
    await expect(tab(page, "Add")).toBeFocused();

    await tab(page, "Properties").click();
    await page.keyboard.press("Escape");
    await expect(anySheet(page)).toBeHidden();
  });

  test("shows one panel at a time", async ({ page }) => {
    const tree = page.locator("ods-structure [role=tree]");
    const library = page.locator("ods-library .toolbox");

    await tab(page, "Elements").click();
    await expect(tree).toBeVisible();
    await expect(properties(page)).toBeHidden();
    await expect(library).toBeHidden();

    await tab(page, "Properties").click();
    await expect(properties(page)).toBeVisible();
    await expect(tree).toBeHidden();
    // These belong to the wide editor.
    for (const name of ["Collapse inspector", "Collapse element catalog"]) {
      await expect(page.getByRole("button", { name })).toHaveCount(0);
    }
  });

  test("elements are renamed and locked in it", async ({ page }) => {
    await tab(page, "Elements").click();
    const row = page.getByRole("treeitem", { name: /Kitchen/ });
    // Its buttons are there once it is touched or pointed at.
    await row.hover();
    await row.getByRole("button", { name: /^Lock/ }).click();
    await expect(row.getByRole("button", { name: /^Unlock/ })).toBeVisible();
    await row.getByRole("button", { name: /^Unlock/ }).click();

    await row.click({ button: "right" });
    await page.getByRole("menuitem", { name: /^Rename/ }).click();
    const name = page.getByRole("textbox", { name: "Element name" });
    await name.fill("Oven");
    await name.press("Enter");
    await expect(page.getByRole("treeitem", { name: /Oven/ })).toBeVisible();
  });

  test("F2 shows the name to change", async ({ page }) => {
    await element(page, "temperature").click();
    await page.keyboard.press("F2");

    await expect(sheet(page, "Elements")).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Element name" })
    ).toBeFocused();
  });

  test("selecting neither opens it nor moves the canvas", async ({ page }) => {
    const before = await canvas(page).boundingBox();
    await element(page, "temperature").click();
    await expect(page.locator("ods-canvas .selection.selected")).toHaveCount(1);
    await expect(anySheet(page)).toBeHidden();
    expect(await canvas(page).boundingBox()).toEqual(before);

    await tab(page, "Properties").click();
    await settle(page);
    const beside = await canvas(page).boundingBox();
    await page.keyboard.press("ArrowRight");
    await element(page, "temperature").click();
    expect(await canvas(page).boundingBox()).toEqual(beside);
    await expect(sheet(page, "Properties")).toBeVisible();
  });

  test("a view that was fitted fits the room that is left", async ({
    page,
  }) => {
    const fits = async () => {
      await settle(page);
      const [inner, outer] = await Promise.all([
        canvas(page).boundingBox(),
        freeStage(page),
      ]);
      expect(inner!.y).toBeGreaterThanOrEqual(outer!.y);
      expect(inner!.y + inner!.height).toBeLessThanOrEqual(
        outer!.y + outer!.height
      );
      const middle = (box: typeof inner) => box!.y + box!.height / 2;
      expect(Math.abs(middle(inner) - middle(outer))).toBeLessThan(2);
      return inner!;
    };
    const large = await fits();
    await tab(page, "Add").click();
    const small = await fits();
    expect(small.y).toBeLessThan(large.y);
    await tab(page, "Add").click();
    expect(await fits()).toEqual(large);
  });

  test("a view that the user chose keeps its zoom", async ({ page }) => {
    const zoom = page.locator("ods-canvas .zoom-readout");
    await page.getByRole("button", { name: "3×", exact: true }).click();
    await expect(zoom).toHaveText("300%");
    await tab(page, "Add").click();
    await settle(page);
    await expect(zoom).toHaveText("300%");
  });

  test("Escape closes the picker, then the sheet, then the selection", async ({
    page,
  }) => {
    await tab(page, "Add").click();
    await libraryItem(page, "Rectangle").click();
    await properties(page)
      .getByRole("button", { name: "Fill", exact: true })
      .click();
    const picker = page.locator("ods-color-picker");
    await expect(picker).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(picker).toHaveCount(0);
    await expect(sheet(page, "Properties")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(anySheet(page)).toBeHidden();
    await expect(page.locator("ods-canvas .selection.selected")).toHaveCount(1);

    await page.keyboard.press("Escape");
    await expect(page.locator("ods-canvas .selection.selected")).toHaveCount(0);
  });

  test("Escape in a field keeps what was typed", async ({ page }) => {
    await tab(page, "Add").click();
    await libraryItem(page, "Rectangle").click();
    const width = properties(page).getByRole("spinbutton", {
      name: "Width",
      exact: true,
    });
    await width.fill("77");
    await page.keyboard.press("Escape");
    await expect(anySheet(page)).toBeHidden();
    await tab(page, "Properties").click();
    await expect(width).toHaveValue("77");
  });

  test("Escape empties a search before it closes the sheet", async ({
    page,
  }) => {
    await tab(page, "Add").click();
    const search = page.getByRole("searchbox", {
      name: "Search widgets and primitives",
    });
    await search.fill("weather");
    await page.keyboard.press("Escape");
    await expect(search).toHaveValue("");
    await expect(sheet(page, "Add")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(anySheet(page)).toBeHidden();
  });

  test("works with the keyboard alone", async ({ page }) => {
    await tab(page, "Add").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Elements")).toBeFocused();
    await expect(anySheet(page)).toBeHidden();
    await page.keyboard.press("End");
    await expect(tab(page, "Properties")).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Add")).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(sheet(page, "Add")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Panel height" })
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Close panel" })
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("searchbox", { name: "Search widgets and primitives" })
    ).toBeFocused();
    await page.keyboard.type("Circle");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");

    await expect(sheet(page, "Properties")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(tab(page, "Properties")).toBeFocused();
  });

  test("is there in Design only", async ({ page }) => {
    await tab(page, "Add").click();
    await page.getByRole("button", { name: "YAML" }).click();
    await expect(tabs(page)).toHaveCount(0);
    await expect(anySheet(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Design" }).click();
    await expect(tabs(page)).toBeVisible();
    // The view was fitted beside the sheet, and it still follows it.
    await tab(page, "Add").click();
    await settle(page);
    const [inner, outer] = await Promise.all([
      canvas(page).boundingBox(),
      freeStage(page),
    ]);
    const middle = (box: typeof inner) => box!.y + box!.height / 2;
    expect(Math.abs(middle(inner) - middle(outer))).toBeLessThan(2);
  });

  test("is closed for the next dashboard", async ({ page }) => {
    await tab(page, "Add").click();
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    await openDashboard(page, "Hallway overview");
    await expect(tabs(page)).toBeVisible();
    await expect(anySheet(page)).toBeHidden();
  });
});

test("the tab of the properties says that there are hints", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await openGallery(page);
  await page.evaluate(() =>
    window.__ODS_E2E__.setWarnings([
      { code: "elements_dropped", itemId: "temperature", itemName: "Kitchen" },
    ])
  );
  await openDashboard(page, "Kitchen display");
  await expect(
    tabs(page).getByRole("tab", { name: "Properties 1 hint" })
  ).toBeVisible();

  // The hint over the canvas stands clear of the bar and the sheet.
  const hint = page.locator(".narrow-warning ha-alert");
  await tab(page, "Add").click();
  await settle(page);
  const [above, below] = await Promise.all([
    hint.boundingBox(),
    anySheet(page).boundingBox(),
  ]);
  expect(above!.y + above!.height).toBeLessThanOrEqual(below!.y);
});

test.describe("across the limit", () => {
  const WIDE = { width: 901, height: 740 };
  const NARROW = { width: 899, height: 740 };

  test("selection, search, open sections and the place in a list stay", async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await openKitchen(page);
    await expect(tabs(page)).toHaveCount(0);
    await page.getByRole("treeitem", { name: /Kitchen/ }).click();
    const search = page.getByRole("searchbox", {
      name: "Search widgets and primitives",
    });
    const diagnostics = page.locator("ods-inspector details.telemetry");
    await diagnostics.locator("summary").click();
    await page.locator("ods-library .catalog-scroll").evaluate((list) => {
      list.scrollTop = 120;
    });

    await page.setViewportSize(NARROW);
    await tab(page, "Add").click();
    await expect(page.locator("ods-library .toolbox")).toBeVisible();
    expect(
      await page
        .locator("ods-library .catalog-scroll")
        .evaluate((list) => list.scrollTop)
    ).toBe(120);
    await search.fill("circle");
    await tab(page, "Properties").click();
    await expect(diagnostics).toHaveAttribute("open");
    await expect(
      page.locator("ods-inspector").getByRole("heading", { name: "Kitchen" })
    ).toBeVisible();

    await page.setViewportSize(WIDE);
    await expect(tabs(page)).toHaveCount(0);
    await expect(search).toHaveValue("circle");
    await expect(diagnostics).toHaveAttribute("open");
    await expect(page.locator("ods-canvas .selection.selected")).toHaveCount(1);
    expect(
      await page
        .locator(".layout")
        .evaluate(
          (layout) => getComputedStyle(layout).gridTemplateColumns.split(" ")[0]
        )
    ).toBe("255px");
  });

  test("a field that is typed in keeps the focus and the text", async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await openKitchen(page);
    await page.getByRole("treeitem", { name: /Kitchen/ }).click();
    const width = page
      .locator("ods-inspector")
      .getByRole("spinbutton", { name: "Width", exact: true });
    await width.fill("12");

    await page.setViewportSize(NARROW);
    await expect(sheet(page, "Properties")).toBeVisible();
    await expect(width).toBeFocused();
    await expect(width).toHaveValue("12");
    await page.setViewportSize(WIDE);
    await expect(width).toBeFocused();
  });

  test("an open picker stays open", async ({ page }) => {
    await page.setViewportSize(WIDE);
    await openKitchen(page);
    await libraryItem(page, "Rectangle").click();
    await page
      .locator("ods-inspector")
      .getByRole("button", { name: "Fill", exact: true })
      .click();
    await page.setViewportSize(NARROW);
    await expect(page.locator("ods-color-picker")).toBeVisible();
    await expect(sheet(page, "Properties")).toBeVisible();
  });

  test("a drag ends and puts back what it moved", async ({ page }) => {
    await page.setViewportSize(WIDE);
    await openKitchen(page);
    const box = (await element(page, "temperature").boundingBox())!;
    const undo = page.getByRole("button", { name: /^Undo/ });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2);
    await page.setViewportSize(NARROW);
    await expect(tabs(page)).toBeVisible();
    await page.mouse.up();
    await expect(undo).toBeDisabled();
    await tab(page, "Properties").click();
    await expect(
      properties(page).getByRole("spinbutton", { name: "X", exact: true })
    ).toHaveValue("40");
  });

  test("a fitted view is fitted again", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 740 });
    await openKitchen(page);
    await settle(page);
    const zoom = page.locator("ods-canvas .zoom-readout");
    const wide = await zoom.innerText();
    await page.setViewportSize(PHONE);
    await settle(page);
    const phone = await zoom.innerText();
    expect(parseInt(phone)).toBeLessThan(parseInt(wide));
    await page.setViewportSize({ width: 1440, height: 740 });
    await settle(page);
    expect(await zoom.innerText()).toBe(wide);
  });

  test("a folded panel of the wide editor is whole in the sheet", async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await openKitchen(page);
    await page.getByRole("button", { name: "Collapse inspector" }).click();
    await page.setViewportSize(NARROW);
    await tab(page, "Elements").click();
    await expect(page.getByRole("treeitem", { name: /Kitchen/ })).toBeVisible();
    await page.setViewportSize(WIDE);
    await expect(
      page.getByRole("button", { name: "Expand inspector" })
    ).toBeVisible();
  });
});

for (const [language, names, close] of [
  ["de", ["Hinzufügen", "Elemente", "Eigenschaften"], "Bereich schließen"],
  ["pl", ["Dodaj", "Elementy", "Właściwości"], "Zamknij panel"],
] as const) {
  test(`the bar fits a phone: ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`/?lang=${language}`);
    await page.locator(".dashboard-card-open").first().click();
    const bar = page.locator("ods-panel-sheet [role=tab]");
    await expect(bar).toHaveText(names.map((name) => new RegExp(name)));
    for (const one of await bar.all()) {
      const name = one.locator(".name");
      expect(await name.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
        true
      );
      expect((await one.boundingBox())?.height).toBeGreaterThanOrEqual(48);
    }
    await bar.first().click();
    await expect(page.getByRole("button", { name: close })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
}

test.describe("the menu of Home Assistant", () => {
  const menu = (page: Page) =>
    page.getByRole("button", { name: "Sidebar toggle" });

  test("can be opened from every page when its sidebar is hidden", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.addInitScript(() => {
      window.addEventListener("hass-toggle-menu", () => {
        document.documentElement.dataset.menus = String(
          Number(document.documentElement.dataset.menus ?? 0) + 1
        );
      });
    });
    const opened = () =>
      page.evaluate(() => Number(document.documentElement.dataset.menus ?? 0));
    await openGallery(page);
    await menu(page).click();
    expect(await opened()).toBe(1);

    await page.getByRole("button", { name: "Open settings" }).click();
    await menu(page).click();
    expect(await opened()).toBe(2);
    await page.goto("/");
    await openDashboard(page, "Kitchen display");
    await menu(page).click();
    await expectNoSidewaysScroll(page);
  });

  test("has no button while the sidebar is there", async ({ page }) => {
    await openGallery(page);
    await expect(menu(page)).toHaveCount(0);
  });
});

test("Tab goes through the toolbar in the order that is seen", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await openKitchen(page);
  const places = await page
    .locator("ods-canvas .workspace-meta button")
    .evaluateAll((buttons) =>
      buttons.map((button) => button.getBoundingClientRect().x)
    );
  expect(places).toHaveLength(6);
  expect(places).toEqual([...places].sort((one, other) => one - other));
});
