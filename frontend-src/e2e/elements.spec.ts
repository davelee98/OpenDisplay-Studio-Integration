import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  callCount,
  lastCall,
  openDashboard,
  openGallery,
  openKitchen,
  withoutRandomUuid,
} from "./helpers";

/**
 * One group of tests per custom element: what the user sees and does in that area,
 * through real pointer and keyboard input. The wiring between elements is covered by
 * `designer-v3.spec.ts` and `dashboard-library.spec.ts`.
 */

const kitchenWidget = (page: Page) =>
  page.locator('.selection[data-item-id="temperature"]');
const xField = (page: Page) =>
  page.locator('.properties input[data-field="x"]');
const zoomReadout = (page: Page) => page.locator(".zoom-readout");
/** Row actions only appear while the row is hovered, focused or selected. */
const revealRowActions = (page: Page) =>
  page.locator(".layer-row").first().hover();

const dragBy = async (page: Page, target: Locator, dx: number, dy = 0) => {
  const box = await target.boundingBox();
  if (!box) throw new Error("Drag target is not visible");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  await page.mouse.up();
};

test.beforeEach(async ({ page }) => {
  await withoutRandomUuid(page);
});

test.describe("ods-app", () => {
  test("mounts one element per area for the current view and nothing else", async ({
    page,
  }) => {
    await openGallery(page);
    await expect(page.locator("ods-app")).toHaveCount(1);
    await expect(page.locator("ods-gallery")).toHaveCount(1);
    for (const tag of [
      "ods-header",
      "ods-library",
      "ods-canvas",
      "ods-inspector",
      "ods-code-view",
      "ods-new-dashboard-dialog",
    ]) {
      await expect(
        page.locator(tag),
        `${tag} must not exist in the gallery`
      ).toHaveCount(0);
    }

    await openDashboard(page, "Kitchen display");
    await expect(page.locator("ods-gallery")).toHaveCount(0);
    for (const tag of [
      "ods-header",
      "ods-library",
      "ods-canvas",
      "ods-inspector",
    ]) {
      await expect(page.locator(tag)).toHaveCount(1);
    }
    await expect(
      page.locator("ods-inspector").locator("ods-structure")
    ).toHaveCount(1);
    await expect(
      page.locator("ods-canvas").locator("ods-zoom-bar")
    ).toHaveCount(1);

    await page.getByRole("button", { name: "ODL", exact: true }).click();
    await expect(page.locator("ods-code-view")).toHaveCount(1);
    for (const tag of ["ods-canvas", "ods-library", "ods-inspector"]) {
      await expect(page.locator(tag)).toHaveCount(0);
    }
    await expect(page.locator("ods-header")).toHaveCount(1);

    await page.getByRole("button", { name: "Design", exact: true }).click();
    await expect(page.locator("ods-canvas")).toHaveCount(1);
    await expect(page.locator("ods-code-view")).toHaveCount(0);
  });

  test("keeps zoom and pan when the code view is opened and closed", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "2×" }).click();
    await page.locator(".canvas-stage").dispatchEvent("wheel", { deltaY: 60 });
    const transform = () =>
      page
        .locator(".canvas-viewport")
        .evaluate((element) => (element as HTMLElement).style.transform);
    const before = await transform();
    await page.getByRole("button", { name: "ODL", exact: true }).click();
    await page.getByRole("button", { name: "Design", exact: true }).click();
    await expect.poll(transform).toBe(before);
    await expect(zoomReadout(page)).toHaveText("200%");
  });
});

test.describe("ods-header", () => {
  test("enables Save only after an edit and sends the edited dashboard", async ({
    page,
  }) => {
    await openKitchen(page);
    const save = page.getByRole("button", { name: "Save", exact: true });
    await expect(save).toBeDisabled();

    await page
      .getByRole("textbox", { name: "Dashboard name" })
      .fill("Kitchen renamed");
    await expect(save).toBeEnabled();
    await save.click();
    await expect(save).toBeDisabled();
    expect(
      await lastCall(page, "opendisplay_studio/update_dashboard")
    ).toMatchObject({
      dashboard_id: "demo",
      dashboard: { name: "Kitchen renamed" },
    });
  });

  test("toggles between Ready and Draft and shows the status", async ({
    page,
  }) => {
    await openKitchen(page);
    const status = page.locator("ods-header .status");
    await expect(status).toHaveText("Draft");
    await page.getByRole("button", { name: "Set Ready", exact: true }).click();
    await expect(status).toHaveText("Ready");
    await page.getByRole("button", { name: "Set Draft", exact: true }).click();
    await expect(status).toHaveText("Draft");
  });

  test("marks the active view and returns to the gallery from the breadcrumb", async ({
    page,
  }) => {
    await openKitchen(page);
    await expect(
      page.getByRole("button", { name: "Design", exact: true })
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "ODL", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "ODL", exact: true })
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("button", { name: "Design", exact: true })
    ).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Dashboards", exact: true })
    ).toBeVisible();
  });
});

test.describe("ods-library", () => {
  test("collapses to a rail, reclaims the column and expands again", async ({
    page,
  }) => {
    await openKitchen(page);
    const firstColumn = () =>
      page
        .locator(".layout")
        .evaluate(
          (element) =>
            getComputedStyle(element).gridTemplateColumns.split(" ")[0]
        );
    expect(await firstColumn()).toBe("255px");
    await page
      .getByRole("button", { name: "Collapse element catalog" })
      .click();
    await expect(
      page.getByRole("button", { name: "Expand element catalog" })
    ).toBeVisible();
    expect(await firstColumn()).toBe("48px");
    await page.getByRole("button", { name: "Expand element catalog" }).click();
    await expect(
      page.getByRole("searchbox", { name: "Search widgets and primitives" })
    ).toBeVisible();
    expect(await firstColumn()).toBe("255px");
  });

  test("says when nothing matches and restores the list when the search is cleared", async ({
    page,
  }) => {
    await openKitchen(page);
    const search = page.getByRole("searchbox", {
      name: "Search widgets and primitives",
    });
    await search.fill("zzzz");
    await expect(page.getByText("No matching elements")).toBeVisible();
    await search.fill("");
    await expect(
      page.getByRole("button", { name: "Rectangle", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Sensor card/ })
    ).toBeVisible();
  });

  test("adds an element with a click and selects it", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: /^Circle$/ }).click();
    await expect(
      page.getByRole("heading", { name: "circle_1", exact: true })
    ).toBeVisible();
    await expect(page.locator(".layer-row")).toHaveCount(2);
    await expect(page.locator(".layer-row.active")).toContainText("circle_1");
  });
});

test.describe("ods-structure", () => {
  test("counts layers, marks the selected one and shows an empty hint", async ({
    page,
  }) => {
    await openKitchen(page);
    const count = page.locator("ods-structure .count");
    await expect(count).toHaveText("1");
    await kitchenWidget(page).click();
    await expect(
      page.locator('.layer-row[data-item-id="temperature"]')
    ).toHaveClass(/active/);
    await page.getByRole("button", { name: "Rectangle", exact: true }).click();
    await expect(count).toHaveText("2");

    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    page.once("dialog", (dialog) => void dialog.accept());
    await openDashboard(page, "Office status");
    await expect(
      page.getByText("Drag widgets or primitives onto the canvas.")
    ).toBeVisible();
    await expect(page.locator("ods-structure .count")).toHaveText("0");
  });

  test("lists the top layer first", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: /^Circle$/ }).click();
    const names = await page.locator(".layer-row strong").allTextContents();
    expect(names).toEqual(["circle_1", "Kitchen"]);
  });

  test("asks before deleting and keeps the element when cancelled or dismissed", async ({
    page,
  }) => {
    await openKitchen(page);
    await revealRowActions(page);
    await page.getByRole("button", { name: "Delete Kitchen" }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Delete Kitchen?" })
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(".layer-row")).toHaveCount(1);

    await revealRowActions(page);
    await page.getByRole("button", { name: "Delete Kitchen" }).click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(".layer-row")).toHaveCount(1);
  });
});

test.describe("ods-inspector", () => {
  const inspectorWidth = async (page: Page) =>
    (await page.locator(".inspector").boundingBox())?.width ?? 0;
  const dragResizer = async (page: Page, toX: number) => {
    const box = await page
      .getByRole("separator", { name: "Resize inspector" })
      .boundingBox();
    if (!box) throw new Error("Inspector resizer is not visible");
    await page.mouse.move(box.x + box.width / 2, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(toX, box.y + 100, { steps: 6 });
    await page.mouse.up();
  };

  test("resizes within 340–560 px and remembers the width across collapse", async ({
    page,
  }) => {
    await openKitchen(page);
    await dragResizer(page, 0);
    await expect.poll(() => inspectorWidth(page)).toBeCloseTo(560, 0);
    await dragResizer(page, 1400);
    await expect.poll(() => inspectorWidth(page)).toBeCloseTo(340, 0);

    await page.getByRole("button", { name: "Collapse inspector" }).click();
    await expect(
      page.getByRole("button", { name: "Expand inspector" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Expand inspector" }).click();
    await expect.poll(() => inspectorWidth(page)).toBeCloseTo(340, 0);
  });

  test("shows dashboard settings when nothing is selected and item settings when something is", async ({
    page,
  }) => {
    await openKitchen(page);
    await expect(
      page.getByRole("heading", { name: "Dashboard", exact: true })
    ).toBeVisible();
    await expect(page.getByText("Render diagnostics")).toBeVisible();
    await kitchenWidget(page).click();
    await expect(
      page.getByRole("heading", { name: "Kitchen", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("spinbutton", { name: "Inner padding" })
    ).toBeVisible();
    await page.locator(".canvas").click({ position: { x: 700, y: 400 } });
    await expect(
      page.getByRole("heading", { name: "Dashboard", exact: true })
    ).toBeVisible();
  });

  test("offers the layout fields that belong to the selected primitive", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: /^Circle$/ }).click();
    for (const label of ["Center X", "Center Y", "Radius"]) {
      await expect(
        page.getByRole("spinbutton", { name: label, exact: true })
      ).toBeVisible();
    }
    await page.getByRole("button", { name: /^QR code$/ }).click();
    for (const label of ["X", "Y", "Module size"]) {
      await expect(
        page.getByRole("spinbutton", { name: label, exact: true })
      ).toBeVisible();
    }
  });

  test("offers the appearance of the dashboard; the display is edited in the gallery", async ({
    page,
  }) => {
    await openKitchen(page);

    await expect(
      page.getByRole("button", { name: "Background", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("spinbutton", { name: "Outer padding" })
    ).toBeVisible();
    await expect(
      page.getByRole("spinbutton", { name: "Snap size" })
    ).toBeVisible();
    for (const name of ["Width", "Height", "Palette", "Rotation"]) {
      await expect(page.getByLabel(name, { exact: true })).toHaveCount(0);
    }
    await expect(
      page.getByRole("button", { name: "Delete dashboard", exact: true })
    ).toHaveCount(0);
  });
});

test.describe("ods-property-field", () => {
  test("limits a typed position to one length outside the working area", async ({
    page,
  }) => {
    await openKitchen(page);
    await kitchenWidget(page).click();
    await xField(page).fill("99999");
    await xField(page).press("Tab");
    await expect(xField(page)).toHaveValue("780");
    await xField(page).fill("-9999");
    await xField(page).press("Tab");
    await expect(xField(page)).toHaveValue("-300");
    await xField(page).fill("5");
    await xField(page).press("Tab");
    await expect(xField(page)).toHaveValue("5");
  });

  test("is disabled while the element is locked and enabled again after unlocking", async ({
    page,
  }) => {
    await openKitchen(page);
    await kitchenWidget(page).click();
    // Row actions show for the selected row.
    await page.locator(".layer-row").first().click();
    await page.getByRole("button", { name: "Lock Kitchen" }).click();
    await expect(page.getByText("Position is locked")).toBeVisible();
    await expect(xField(page)).toBeDisabled();
    await page.getByRole("button", { name: "Unlock element position" }).click();
    await expect(xField(page)).toBeEnabled();
    await expect(page.getByText("Position is locked")).toHaveCount(0);
  });

  test("applies a value once per change and records it as one undo step", async ({
    page,
  }) => {
    await openKitchen(page);
    await kitchenWidget(page).click();
    await xField(page).fill("100");
    await xField(page).press("Tab");
    await expect(xField(page)).toHaveValue("100");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(xField(page)).toHaveValue("40");
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });
});

test.describe("ods-zoom-bar", () => {
  test("steps, presets and limits", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "2×" }).click();
    await expect(zoomReadout(page)).toHaveText("200%");
    await expect(page.getByRole("button", { name: "2×" })).toHaveClass(
      /active/
    );
    await page.getByRole("button", { name: "Zoom in" }).click();
    await expect(zoomReadout(page)).toHaveText("240%");
    await page.getByRole("button", { name: "Zoom out" }).click();
    await expect(zoomReadout(page)).toHaveText("200%");

    for (let step = 0; step < 12; step += 1) {
      await page.getByRole("button", { name: "Zoom in" }).click();
    }
    await expect(zoomReadout(page)).toHaveText("500%");
    for (let step = 0; step < 20; step += 1) {
      await page.getByRole("button", { name: "Zoom out" }).click();
    }
    await expect(zoomReadout(page)).toHaveText("25%");

    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(zoomReadout(page)).toHaveText("100%");
    await page.getByRole("button", { name: "Fit" }).click();
    await expect(zoomReadout(page)).not.toHaveText("100%");
  });
});

test.describe("ods-canvas", () => {
  test("starts with undo and redo disabled", async ({ page }) => {
    await openKitchen(page);
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
  });

  test("moves by the snap grid, or by single pixels when Snap is off, and undoes and redoes", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await kitchenWidget(page).click();
    await expect(xField(page)).toHaveValue("40");

    await dragBy(page, kitchenWidget(page), 13);
    await expect(xField(page)).toHaveValue("55");
    await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

    await page.getByRole("button", { name: /^Snap/ }).click();
    await expect(page.getByRole("button", { name: /^Snap/ })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    await dragBy(page, kitchenWidget(page), 13);
    await expect(xField(page)).toHaveValue("68");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(xField(page)).toHaveValue("55");
    await page.getByRole("button", { name: "Redo" }).click();
    await expect(xField(page)).toHaveValue("68");
  });

  test("the Grid toggle shows and hides the dots of the snap grid", async ({
    page,
  }) => {
    await openKitchen(page);
    const area = page.locator(".working-area");
    const dots = () =>
      area.evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(await dots()).not.toBe("none");

    await page.getByRole("button", { name: /^Grid$/ }).click();

    expect(await dots()).toBe("none");
    await page.getByRole("button", { name: /^Grid$/ }).click();
    expect(await dots()).not.toBe("none");
  });

  test("the picture shows what hangs out of the display, and a frame shows where it is cut", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.__ODS_PROMO__ = { margin: 48 };
    });
    await openKitchen(page);
    const canvas = await page.locator(".canvas").boundingBox();
    const picture = await page
      .getByAltText("Authoritative rendered display preview")
      .boundingBox();
    if (!canvas || !picture) throw new Error("The canvas is not visible");

    // The display is 800 px wide on the canvas; the picture has 48 px more on each side.
    const pixel = canvas.width / 800;
    expect((picture.width - canvas.width) / pixel).toBeCloseTo(96, 0);
    expect((canvas.x - picture.x) / pixel).toBeCloseTo(48, 0);
    await expect(page.locator(".clip-frame")).toBeVisible();
  });

  test("without a margin there is no frame to draw", async ({ page }) => {
    await openKitchen(page);

    await expect(page.locator(".clip-frame")).toHaveCount(0);
  });

  test("the lock badge stays where it is when a locked element is selected", async ({
    page,
  }) => {
    await openKitchen(page);
    await kitchenWidget(page).click();
    await page.getByRole("button", { name: "Lock Kitchen" }).click();
    await page.keyboard.press("Escape");
    const badge = kitchenWidget(page).locator(".lock-badge");
    const before = await badge.boundingBox();

    await kitchenWidget(page).click();
    await expect(kitchenWidget(page)).toHaveClass(/selected/);
    const after = await badge.boundingBox();

    expect(after?.x).toBeCloseTo(before?.x ?? 0, 0);
    expect(after?.y).toBeCloseTo(before?.y ?? 0, 0);
  });

  test("Space and drag moves the view, not the element under the pointer", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await kitchenWidget(page).click();
    await expect(xField(page)).toHaveValue("40");
    const viewport = page.locator(".canvas-viewport");
    const transformBefore = await viewport.getAttribute("style");

    await page.keyboard.down("Space");
    await dragBy(page, kitchenWidget(page), 50, 30);
    await page.keyboard.up("Space");

    await expect(xField(page)).toHaveValue("40");
    expect(await viewport.getAttribute("style")).not.toBe(transformBefore);
  });

  test("Space and drag still moves the view after a toolbar button was clicked", async ({
    page,
  }) => {
    await openKitchen(page);
    const snap = page.getByRole("button", { name: /^Snap/ });
    await snap.click();
    await expect(snap).toBeFocused();
    const pressed = await snap.getAttribute("aria-pressed");
    const viewport = page.locator(".canvas-viewport");
    const transformBefore = await viewport.getAttribute("style");

    await page.keyboard.down("Space");
    // A key that is held repeats.
    await page.keyboard.down("Space");
    await dragBy(page, kitchenWidget(page), 50, 30);
    await page.keyboard.up("Space");

    expect(await viewport.getAttribute("style")).not.toBe(transformBefore);
    expect(await snap.getAttribute("aria-pressed")).toBe(pressed);
  });

  test("Space and drag moves the view after a trip to the code view", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "ODL", exact: true }).click();
    await page.getByRole("button", { name: "Design", exact: true }).click();
    const viewport = page.locator(".canvas-viewport");
    const transformBefore = await viewport.getAttribute("style");

    await page.keyboard.down("Space");
    await dragBy(page, kitchenWidget(page), 50, 30);
    await page.keyboard.up("Space");

    expect(await viewport.getAttribute("style")).not.toBe(transformBefore);
    await kitchenWidget(page).click();
    await expect(xField(page)).toHaveValue("40");
  });

  for (const [name, layer] of [
    ["a layer", ".layer-row"],
    ["the root of the layers", ".root-row"],
  ]) {
    test(`Space and drag moves the view after a click on ${name}`, async ({
      page,
    }) => {
      await openKitchen(page);
      await kitchenWidget(page).click();
      await expect(xField(page)).toHaveValue("40");
      await page.locator(layer).click();
      await expect(page.locator(layer)).toBeFocused();
      const viewport = page.locator(".canvas-viewport");
      const transformBefore = await viewport.getAttribute("style");

      await page.keyboard.down("Space");
      await page.keyboard.down("Space");
      await dragBy(page, kitchenWidget(page), 50, 30);
      await page.keyboard.up("Space");

      expect(await viewport.getAttribute("style")).not.toBe(transformBefore);
      await kitchenWidget(page).click();
      await expect(xField(page)).toHaveValue("40");
    });
  }

  test("Space selects a layer that was reached with the keyboard", async ({
    page,
  }) => {
    await openKitchen(page);
    const layer = page.locator(".layer-row");
    const root = page.locator(".root-row");
    await root.focus();
    await page.keyboard.press("Tab");
    await expect(layer).toBeFocused();

    await page.keyboard.press("Space");
    await expect(layer).toHaveClass(/active/);

    await page.keyboard.press("Shift+Tab");
    await expect(root).toBeFocused();
    await page.keyboard.press("Space");
    await expect(layer).not.toHaveClass(/active/);
  });

  test("Space presses a button that was reached with the keyboard", async ({
    page,
  }) => {
    await openKitchen(page);
    const snap = page.getByRole("button", { name: /^Snap/ });
    const pressed = await snap.getAttribute("aria-pressed");
    await snap.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(snap).toBeFocused();

    await page.keyboard.press("Space");

    expect(await snap.getAttribute("aria-pressed")).not.toBe(pressed);
  });

  test("Ctrl and drag on the empty stage moves the view", async ({ page }) => {
    await openKitchen(page);
    const stage = await page.locator(".canvas-stage").boundingBox();
    if (!stage) throw new Error("The stage is not visible");
    const viewport = page.locator(".canvas-viewport");
    const transformBefore = await viewport.getAttribute("style");

    await page.keyboard.down("Control");
    await page.mouse.move(stage.x + 20, stage.y + 20);
    await page.mouse.down();
    await page.mouse.move(stage.x + 70, stage.y + 50, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up("Control");

    expect(await viewport.getAttribute("style")).not.toBe(transformBefore);
  });

  test("the handles and the size badge keep their size on screen at any zoom", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await kitchenWidget(page).click();
    const handle = page.locator(".selected [data-resize-handle='nw']");
    const badge = page.locator(".selected .selection-size");
    const handleBefore = await handle.boundingBox();
    const badgeBefore = await badge.boundingBox();

    await page.getByRole("button", { name: "2×" }).click();

    const handleAfter = await handle.boundingBox();
    const badgeAfter = await badge.boundingBox();
    expect(handleAfter?.width).toBeCloseTo(handleBefore?.width ?? 0, 0);
    expect(badgeAfter?.height).toBeCloseTo(badgeBefore?.height ?? 0, 0);
  });

  test("Escape cancels a drag and leaves nothing to undo", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await kitchenWidget(page).click();
    await expect(xField(page)).toHaveValue("40");

    const box = await kitchenWidget(page).boundingBox();
    if (!box) throw new Error("Widget is not visible");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y, { steps: 6 });
    await expect(xField(page)).not.toHaveValue("40");
    await page.keyboard.press("Escape");
    await page.mouse.up();

    await expect(xField(page)).toHaveValue("40");
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  test("a burst of arrow presses is one undo step", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await kitchenWidget(page).click();
    await expect(xField(page)).toHaveValue("40");

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(xField(page)).toHaveValue("43");

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(xField(page)).toHaveValue("40");
  });

  test("does not move a locked element but still selects it", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await revealRowActions(page);
    await page.getByRole("button", { name: "Lock Kitchen" }).click();
    await dragBy(page, kitchenWidget(page), 80);
    await expect(kitchenWidget(page)).toHaveClass(/selected/);
    await expect(xField(page)).toHaveValue("40");
  });

  test("shows the live size next to the selection and clears it on deselect", async ({
    page,
  }) => {
    await openKitchen(page);
    await kitchenWidget(page).click();
    await expect(page.locator(".selection-size")).toHaveText("320 × 180");
    await page.locator(".canvas").click({ position: { x: 700, y: 400 } });
    await expect(page.locator(".selection-size")).toHaveCount(0);
  });

  test("ends a move with one history step and one preview request", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    const previewsBefore = await callCount(
      page,
      "opendisplay_studio/compose_preview"
    );
    await dragBy(page, kitchenWidget(page), 40, 20);
    await expect
      .poll(() => callCount(page, "opendisplay_studio/compose_preview"))
      .toBe(previewsBefore + 1);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });
});

test.describe("ods-gallery and ods-context-menu", () => {
  const trigger = (page: Page, name: string) =>
    page.getByRole("button", {
      name: `Dashboard actions for ${name}`,
      exact: true,
    });
  const openMenu = async (page: Page, name: string) => {
    await page
      .getByRole("button", { name: `Open dashboard ${name}`, exact: true })
      .hover();
    await trigger(page, name).click();
  };

  test("shows one menu at a time and closes it with Escape or an outside click", async ({
    page,
  }) => {
    await openGallery(page);
    await openMenu(page, "Kitchen display");
    await expect(page.getByRole("menu")).toHaveCount(1);
    await openMenu(page, "Hallway overview");
    await expect(page.getByRole("menu")).toHaveCount(1);
    await expect(
      page.getByRole("menu", { name: "Actions for Hallway overview" })
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);

    await openMenu(page, "Office status");
    await expect(page.getByRole("menu")).toHaveCount(1);
    await page
      .getByRole("heading", { name: "Dashboards", exact: true })
      .click();
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("marks the destructive menu action and closes the menu when an action is chosen", async ({
    page,
  }) => {
    await openGallery(page);
    await openMenu(page, "Office status");
    await expect(
      page.getByRole("menuitem", { name: "Delete", exact: true })
    ).toHaveClass(/delete/);
    await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(
      page.getByRole("dialog", { name: "Delete dashboard?" })
    ).toBeVisible();
  });

  test("closes an action dialog with Escape without changing anything", async ({
    page,
  }) => {
    await openGallery(page);
    await openMenu(page, "Office status");
    await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "Delete dashboard?" })
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "Delete dashboard?" })
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Open dashboard Office status" })
    ).toBeVisible();
    expect(await callCount(page, "opendisplay_studio/delete_dashboard")).toBe(
      0
    );
  });

  test("does not rename to an empty name and keeps the dashboard as it was", async ({
    page,
  }) => {
    await openGallery(page);
    await openMenu(page, "Office status");
    await page.getByRole("menuitem", { name: "Rename", exact: true }).click();
    const rename = page.getByRole("textbox", {
      name: "Rename dashboard Office status",
      exact: true,
    });
    await rename.fill("   ");
    await rename.press("Enter");
    await expect(
      page.getByText("Dashboard name cannot be empty")
    ).toBeVisible();
    expect(await callCount(page, "opendisplay_studio/update_dashboard")).toBe(
      0
    );
  });
});

test.describe("ods-new-dashboard-dialog", () => {
  test("cannot create without a name and creates nothing when cancelled", async ({
    page,
  }) => {
    await openGallery(page);
    await page
      .getByRole("button", { name: "New dashboard", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "New dashboard" });
    const create = dialog.getByRole("button", { name: "Create dashboard" });
    await expect(create).toBeDisabled();
    await dialog
      .getByRole("textbox", { name: "Dashboard name" })
      .fill("Draft board");
    await expect(create).toBeEnabled();
    await dialog.getByRole("radio", { name: /Custom size/ }).click();
    await dialog.getByRole("spinbutton", { name: "Width" }).fill("10");
    await expect(create).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await callCount(page, "opendisplay_studio/create_dashboard")).toBe(
      0
    );
  });

  test("starts fresh every time it is opened", async ({ page }) => {
    await openGallery(page);
    await page
      .getByRole("button", { name: "New dashboard", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "New dashboard" });
    await dialog
      .getByRole("textbox", { name: "Dashboard name" })
      .fill("Leftover");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await page
      .getByRole("button", { name: "New dashboard", exact: true })
      .click();
    await expect(
      page
        .getByRole("dialog", { name: "New dashboard" })
        .getByRole("textbox", { name: "Dashboard name" })
    ).toHaveValue("");
  });

  for (const { source, name } of [
    { source: /Custom size/, name: "a size of the user's own" },
    { source: /Predefined display/, name: "a predefined display" },
  ]) {
    test(`leaves the device behind for ${name}`, async ({ page }) => {
      await openGallery(page);
      await page
        .getByRole("button", { name: "New dashboard", exact: true })
        .click();
      const dialog = page.getByRole("dialog", { name: "New dashboard" });
      await dialog
        .getByRole("textbox", { name: "Dashboard name" })
        .fill("Not for the hallway");
      await dialog.getByRole("radio", { name: source }).click();
      await dialog.getByRole("button", { name: "Create dashboard" }).click();

      await expect(page.locator(".workspace-meta")).toBeVisible();
      expect(
        await lastCall(page, "opendisplay_studio/create_dashboard")
      ).toMatchObject({ dashboard: { display: { deviceId: null } } });
    });
  }

  test("leaves a predefined display behind for a size of the user's own", async ({
    page,
  }) => {
    await openGallery(page);
    await page
      .getByRole("button", { name: "New dashboard", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "New dashboard" });
    await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Own");
    await dialog.getByRole("radio", { name: /Predefined display/ }).click();
    const display = dialog.getByRole("combobox", { name: "Display" });
    await display.selectOption({ index: 4 });
    await dialog.getByRole("radio", { name: /Custom size/ }).click();
    await dialog.getByRole("button", { name: "Create dashboard" }).click();

    await expect(page.locator(".workspace-meta")).toBeVisible();
    expect(
      await lastCall(page, "opendisplay_studio/create_dashboard")
    ).toMatchObject({
      dashboard: { display: { profileId: "custom", deviceId: null } },
    });
  });

  test("goes back to the device after a size of the user's own", async ({
    page,
  }) => {
    await openGallery(page);
    await page
      .getByRole("button", { name: "New dashboard", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "New dashboard" });
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption({ label: "Kitchen e-paper · 296 × 128" });
    await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Sign");
    await dialog.getByRole("radio", { name: /Custom size/ }).click();
    await dialog.getByRole("radio", { name: /From device/ }).click();
    await dialog.getByRole("button", { name: "Create dashboard" }).click();

    await expect(page.locator(".workspace-meta")).toBeVisible();
    expect(
      await lastCall(page, "opendisplay_studio/create_dashboard")
    ).toMatchObject({ dashboard: { display: { deviceId: "kitchen" } } });
  });
});

test.describe("ods-code-view", () => {
  test("shows read-only YAML and gives feedback when it is copied", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "ODL", exact: true }).click();
    const yaml = page.getByRole("textbox", { name: "Generated ODL YAML" });
    await expect(yaml).toHaveAttribute("readonly", "");
    await expect(yaml).not.toHaveValue("");
    await page.getByRole("button", { name: "Copy generated ODL YAML" }).click();
    await expect(page.getByText("YAML copied to clipboard")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Copy generated ODL YAML" })
    ).toContainText("Copied");
    await expect(
      page.getByRole("button", { name: "Copy generated ODL YAML" })
    ).toContainText("Copy YAML", { timeout: 5000 });
  });
});

test.describe("rotation and sending to a device", () => {
  test("offers no sending for a dashboard that is not made for a device", async ({
    page,
  }) => {
    await openGallery(page);
    await openDashboard(page, "Office status");

    await expect(
      page.getByRole("button", { name: "Save", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Send to device" })
    ).toHaveCount(0);
  });

  test("a new dashboard for a device sized for its rotation", async ({
    page,
  }) => {
    await openGallery(page);
    await page
      .getByRole("button", { name: "New dashboard", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "New dashboard" });

    await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();

    await expect(
      dialog.getByRole("region", { name: "Display preview" })
    ).toContainText("480 × 800 px");
    await dialog.getByRole("textbox", { name: "Dashboard name" }).fill("Tall");
    await dialog.getByRole("button", { name: "Create dashboard" }).click();
    await expect(page.locator(".workspace-meta")).toContainText("480 × 800 px");
    await expect(
      page.getByRole("button", { name: "Send to device" })
    ).toBeVisible();
  });
});
