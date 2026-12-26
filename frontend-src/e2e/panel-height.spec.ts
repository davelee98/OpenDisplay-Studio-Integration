import { expect, test, type Page } from "@playwright/test";
import { openDashboard, openGallery, openKitchen } from "./helpers";
import {
  anySheet,
  boxOf,
  expectApart,
  LOW_PHONE,
  middleOf,
  PHONE,
  PHONE_HELD_SIDEWAYS,
  selectionBar,
  settle,
  tab,
} from "./narrow-helpers";
import { dragWithFinger, fingersOn, moveFingers } from "./touch-helpers";

/** The handle of the sheet, and what the hints over the canvas do when it needs the room. */

const handle = (page: Page) =>
  page.getByRole("button", { name: "Panel height" });
const heightOf = async (page: Page) =>
  Math.round((await boxOf(anySheet(page))).height);
const expectHigh = async (page: Page) => {
  await expect(handle(page)).toHaveAttribute("aria-expanded", "true");
  const { y, height } = await boxOf(page.locator(".arrange-bar"));
  expect((await boxOf(anySheet(page))).y).toBeCloseTo(y + height, 0);
};
const expectHalf = async (page: Page) => {
  await expect(handle(page)).toHaveAttribute("aria-expanded", "false");
  expect(await heightOf(page)).toBe(PHONE.height * 0.4);
};
const dragHandle = async (page: Page, dy: number, rest = 150) => {
  const { x, y } = middleOf(await boxOf(handle(page)));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 8 });
  if (rest) await page.waitForTimeout(rest);
  await page.mouse.up();
};

test.describe("the handle", () => {
  test.use({ hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openKitchen(page);
    await tab(page, "Elements").click();
  });

  test("goes from half to high and back, with a click and with a key", async ({
    page,
  }) => {
    await settle(page);
    const before = await boxOf(page.locator("ods-canvas .canvas"));
    await expectHalf(page);
    await handle(page).click();
    await expectHigh(page);
    await handle(page).focus();
    await page.keyboard.press("Enter");
    await expectHalf(page);
    await settle(page);
    expect(await boxOf(page.locator("ods-canvas .canvas"))).toEqual(before);
    // After a press of the pointer Space belongs to the canvas, and after Tab to the button.
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expectHigh(page);
  });

  test("sets the height for every panel until Studio is closed", async ({
    page,
  }) => {
    await handle(page).click();
    await tab(page, "Properties").click();
    await expectHigh(page);
    await tab(page, "Properties").click();
    await expect(anySheet(page)).toBeHidden();
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    await openDashboard(page, "Kitchen display");
    await tab(page, "Add").click();
    await expectHigh(page);
  });

  test("dragged slowly ends in the nearest height", async ({ page }) => {
    await dragHandle(page, -110);
    await expectHigh(page);
    await dragHandle(page, 30);
    await expectHigh(page);
    await dragHandle(page, 100);
    await expectHalf(page);
    await dragHandle(page, 240);
    await expect(anySheet(page)).toBeHidden();

    // It opens as it was before it was closed.
    await tab(page, "Elements").click();
    await expectHalf(page);
  });

  test("follows the pointer and lets go of it with another press", async ({
    page,
  }) => {
    const at = middleOf(await boxOf(handle(page)));
    const touch = await fingersOn(page);
    const to = { x: at.x, y: at.y - 50 };
    await touch("touchStart", at);
    await moveFingers(touch, [at], [to]);
    await expect.poll(() => heightOf(page)).toBe(PHONE.height * 0.4 + 50);
    await touch("touchStart", to, { x: 40, y: 260 });
    await expectHalf(page);
    await touch("touchEnd");
    await expectHalf(page);
  });

  test("flung down closes the sheet, also a high one", async ({ page }) => {
    await handle(page).click();
    await expectHigh(page);
    await dragHandle(page, 90, 0);
    await expect(anySheet(page)).toBeHidden();
  });

  test("can be dragged by a finger, at the title too", async ({ page }) => {
    const title = await boxOf(
      anySheet(page).getByRole("heading", { name: "Elements" })
    );
    await dragWithFinger(page, middleOf(title), 0, -120);
    await expectHigh(page);
  });

  test("is not there in the wide editor", async ({ page }) => {
    await page.setViewportSize({ width: 901, height: 740 });
    await expect(handle(page)).toHaveCount(0);
  });
});

test("a phone held sideways has room for the sheet and for Undo", async ({
  page,
}) => {
  await page.setViewportSize(PHONE_HELD_SIDEWAYS);
  await openKitchen(page);
  await settle(page);
  expect(
    (await boxOf(page.locator(".canvas-stage"))).height
  ).toBeGreaterThanOrEqual(100);
  await tab(page, "Elements").click();
  const sheet = await boxOf(anySheet(page));
  expect(sheet.height).toBeGreaterThanOrEqual(140);
  for (const name of ["Undo", "Save"]) {
    const { y, height } = await boxOf(
      page.getByRole("button", { name, exact: true })
    );
    expect(y + height).toBeLessThanOrEqual(sheet.y);
  }
  await tab(page, "Elements").click();
  await settle(page);
  const display = await boxOf(page.locator("ods-canvas .canvas"));
  const stage = await boxOf(page.locator(".canvas-stage"));
  expect(display.y).toBeGreaterThanOrEqual(stage.y);
  expect(display.y + display.height).toBeLessThanOrEqual(
    stage.y + stage.height
  );
});

test("a phone held sideways has one height, and keeps the one chosen before", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await openKitchen(page);
  await tab(page, "Elements").click();
  await expectHalf(page);

  await page.setViewportSize(PHONE_HELD_SIDEWAYS);
  await expect(handle(page)).toHaveCount(0);
  const before = await boxOf(anySheet(page));
  const at = middleOf(await boxOf(anySheet(page).locator(".handle")));
  const drag = async (dy: number) => {
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x, at.y + dy, { steps: 8 });
    await page.waitForTimeout(150);
    await page.mouse.up();
  };
  await drag(15);
  await expect.poll(() => boxOf(anySheet(page))).toEqual(before);

  await page.setViewportSize(PHONE);
  await expectHalf(page);
  await page.setViewportSize(PHONE_HELD_SIDEWAYS);
  await drag(130);
  await expect(anySheet(page)).toBeHidden();
});

test("a hint sideways has the height of the canvas beside the bar", async ({
  page,
}) => {
  await page.setViewportSize(PHONE_HELD_SIDEWAYS);
  await page.goto("/?asleep");
  await page.locator(".dashboard-card-open").first().click();
  await settle(page);
  await page.locator("ods-canvas .selection").first().click();
  await expect(selectionBar(page)).toBeVisible();
  await page.getByRole("button", { name: "Send to device" }).click();
  const alert = page.locator("ods-delivery-status ha-alert");
  await expect(alert).toBeVisible();
  const place = await boxOf(page.locator(".hints"));
  expectApart(place, await boxOf(selectionBar(page)));
  const close = alert.getByRole("button", { name: "Dismiss alert" });
  const { y, height } = await boxOf(close);
  expect(y).toBeGreaterThanOrEqual(place.y);
  expect(y + height).toBeLessThanOrEqual(place.y + place.height);
});

for (const size of [PHONE, LOW_PHONE, PHONE_HELD_SIDEWAYS]) {
  test(`a hint covers no button at ${size.width} x ${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.goto("/?asleep");
    await page.locator(".dashboard-card-open").first().click();
    await page.getByRole("button", { name: "Send to device" }).click();
    const hint = page.locator("ods-delivery-status ha-alert");
    const expectClear = async () => {
      await expect(hint).toBeVisible();
      await settle(page);
      const place = await boxOf(page.locator(".hints"));
      expect(place.height).toBeGreaterThanOrEqual(60);
      const isOpen = await anySheet(page).isVisible();
      // A sheet over a low canvas covers the lower toolbar.
      const lowest = isOpen ? ".workspace-meta" : ".arrange-bar";
      const toolbar = await boxOf(page.locator(lowest));
      expect(place.y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height);
      expectApart(place, await boxOf(tab(page, "Add")));
      if (isOpen) {
        expectApart(place, await boxOf(anySheet(page).locator("header")));
      }
    };
    await expectClear();
    await tab(page, "Add").click();
    await expectClear();
    // Sideways a panel has that height already.
    if (size !== PHONE_HELD_SIDEWAYS) await handle(page).click();
    await expectClear();
    await hint.getByRole("button", { name: "Dismiss alert" }).click();
    await expect(hint).toHaveCount(0);
  });
}

test("a hint can be read over a very low canvas with a selection", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await page.goto("/?asleep");
  await page.locator(".dashboard-card-open").first().click();
  await page.locator("ods-canvas .selection").first().click();
  await page.setViewportSize({ width: 360, height: 360 });
  await page.getByRole("button", { name: "Send to device" }).click();
  const place = page.locator(".hints");
  await expect(place.locator("ha-alert")).toBeVisible();
  await settle(page);
  const { y, height } = await boxOf(place);
  expect(height).toBeGreaterThanOrEqual(60);
  const toolbar = await boxOf(page.locator(".workspace-meta"));
  expect(y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height);
  expectApart(await boxOf(place), await boxOf(selectionBar(page)));
});

test("a warning is over the canvas, and not over the panel in use", async ({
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
  const warning = page.locator(".narrow-warning");
  await tab(page, "Add").click();
  await expect(warning).toBeVisible();
  await handle(page).click();
  await expect(warning).toHaveCount(0);
  await expect(
    page.getByRole("tab", { name: "Properties 1 hint" })
  ).toBeVisible();
  await tab(page, "Add").click();
  await expect(warning).toBeVisible();
});
