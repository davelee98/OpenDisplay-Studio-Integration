import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  changeDisplay,
  finishCommands,
  lastCall,
  libraryItem,
  onCommand,
  openDashboard,
  openWithDashboards,
  SCHEDULE,
  storedDashboard,
} from "./helpers";

/** After a send, the editor offers to keep the display up to date with the dashboard. */

const SEND = "opendisplay_studio/send_to_device";
const SET = "opendisplay_studio/set_display_schedule";
const DAY = storedDashboard("day", "My day");
const WEATHER = storedDashboard("weather", "Weather");
const KEEP = "Keep Hallway display up to date with this dashboard";
const RETURNS =
  "Hallway display is kept up to date with “Weather”, which returns at the next update.";

const offer = (page: Page) => page.locator("ods-update-offer ha-alert");
const keep = (page: Page) => offer(page).getByRole("button", { name: KEEP });

const open = async (page: Page, status = "ready", address = "/") => {
  await openWithDashboards(page, [{ ...DAY, status }, WEATHER], { address });
  await openDashboard(page, "My day");
};

const send = async (page: Page) => {
  const before = await callCount(page, SEND);
  await page.getByRole("button", { name: "Send to device" }).click();
  await expect.poll(() => callCount(page, SEND)).toBe(before + 1);
  await expect(page.locator("ods-delivery-status ha-alert")).toBeVisible();
};

/** The display shows another dashboard by itself. */
const keepWeather = (page: Page) =>
  changeDisplay(page, "hallway", {
    schedule: { ...SCHEDULE, dashboardId: "weather", automatic: true },
  });

test("one press keeps the display up to date, and nothing before it", async ({
  page,
}) => {
  await open(page);
  const canvas = page.locator("ods-canvas img").first();
  await expect(canvas).toBeVisible();
  const before = await canvas.boundingBox();
  await expect(offer(page)).toHaveCount(0);
  await send(page);
  await expect(keep(page)).toBeVisible();
  expect(await callCount(page, SET)).toBe(0);
  expect(await canvas.boundingBox()).toEqual(before);

  await keep(page).click();

  await expect(offer(page)).toContainText(
    "Studio now keeps Hallway display up to date with this dashboard."
  );
  await expect(keep(page)).toHaveCount(0);
  expect(await lastCall(page, SET)).toEqual({
    type: SET,
    device_id: "hallway",
    dashboardId: "day",
    automatic: true,
  });
  expect(await callCount(page, SET)).toBe(1);

  // It is kept already, so the next send has nothing to offer.
  await send(page);
  await expect(offer(page)).toHaveCount(0);
});

test("the keyboard gets there and keeps its place", async ({ page }) => {
  await open(page);
  await send(page);
  await offer(page).getByRole("group").focus();
  await page.keyboard.press("Tab");
  await expect(keep(page)).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(offer(page).getByRole("group")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(offer(page)).toHaveCount(0);
  await expect(page.locator(".shell")).toBeFocused();
});

test("a draft can be sent, but is not offered", async ({ page }) => {
  await open(page, "draft");
  await send(page);

  await expect(offer(page)).toHaveCount(0);
});

test("changes that are not saved are not offered", async ({ page }) => {
  await open(page);
  await libraryItem(page, "Rectangle").click();
  await send(page);
  await expect(offer(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save", exact: true })
  ).toBeDisabled();
  await send(page);
  await expect(keep(page)).toBeVisible();
  await libraryItem(page, "Circle").click();
  await expect(offer(page)).toHaveCount(0);
});

test("the editor says that the usual dashboard comes back", async ({
  page,
}) => {
  await open(page);
  await keepWeather(page);
  await send(page);
  await expect(offer(page)).toContainText(RETURNS);
  await keep(page).click();

  await expect(offer(page)).toContainText("Studio now keeps Hallway display");
  await expect(offer(page)).not.toContainText("Weather");
});

test("it no longer says so once that one is back", async ({ page }) => {
  await open(page, "draft");
  await keepWeather(page);
  await send(page);
  await expect(offer(page)).toContainText(RETURNS);
  // The picture that was sent wakes up a sleeping display and arrives.
  await changeDisplay(page, "hallway", {
    lastDeliveredAt: "2126-12-25T10:00:00+00:00",
    lastDashboardId: "day",
  });
  await expect(offer(page)).toContainText(RETURNS);
  await changeDisplay(page, "hallway", { lastDashboardId: "weather" });

  await expect(offer(page)).toHaveCount(0);
});

test("the offer does not come back with the editor", async ({ page }) => {
  await open(page);
  await send(page);
  await expect(keep(page)).toBeVisible();
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "My day");
  await expect(page.locator("ods-canvas img").first()).toBeVisible();

  await expect(offer(page)).toHaveCount(0);
});

test("the one that is replaced is named although its switch is off", async ({
  page,
}) => {
  await open(page);
  await changeDisplay(page, "hallway", {
    schedule: { ...SCHEDULE, dashboardId: "elsewhere" },
    dashboard: { id: "elsewhere", name: "New here", state: "ready" },
  });
  await send(page);

  await expect(offer(page)).toContainText(
    "The usual dashboard of Hallway display is “New here”. The button puts this one in its place."
  );
  await expect(offer(page)).not.toContainText("returns");
});

test("one of another size is not promised to return", async ({ page }) => {
  await open(page);
  await changeDisplay(page, "hallway", {
    schedule: { ...SCHEDULE, dashboardId: "badge", automatic: true },
    dashboard: { id: "badge", name: "Badge", state: "other_size" },
  });
  await send(page);

  await expect(offer(page)).toContainText("is “Badge”");
  await expect(offer(page)).not.toContainText("returns");
});

test("damaged settings of the display do not stop the button", async ({
  page,
}) => {
  await open(page);
  await changeDisplay(page, "hallway", {
    schedule: null,
    error: "Hallway display: longestMinutes",
  });
  await send(page);
  await keep(page).click();

  await expect(offer(page)).toContainText("Studio now keeps Hallway display");
});

test("a failure after the editor was left is told in the list", async ({
  page,
}) => {
  await open(page);
  await send(page);
  await onCommand(page, SET, { code: "display_unknown" });
  await onCommand(page, SET, "wait");
  await keep(page).click();
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await finishCommands(page);

  await expect(page.locator("ods-app .guide-news")).toContainText(
    "Settings of Hallway display: OpenDisplay does not know this display any more."
  );
});

test("it says so for a draft too, without the button", async ({ page }) => {
  await open(page, "draft");
  await keepWeather(page);
  await send(page);

  await expect(offer(page)).toContainText(RETURNS);
  await expect(keep(page)).toHaveCount(0);
});

test("a dashboard that cannot come back is not promised", async ({ page }) => {
  await open(page);
  await changeDisplay(page, "hallway", {
    schedule: { ...SCHEDULE, dashboardId: "gone", automatic: true },
  });
  await send(page);

  await expect(keep(page)).toBeVisible();
  await expect(offer(page)).not.toContainText("returns");
});

test("a sleeping display can be kept up to date as well", async ({ page }) => {
  await open(page, "ready", "/?asleep");
  await send(page);
  await expect(page.locator("ods-delivery-status")).toContainText("is asleep");

  await expect(keep(page)).toBeVisible();
});

test("a send that failed offers nothing", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__ODS_E2E__.refuseSends());
  await page.getByRole("button", { name: "Send to device" }).click();
  await expect(page.getByText("The display refused it")).toBeVisible();

  await expect(offer(page)).toHaveCount(0);
});

test("a refusal keeps the button and says why", async ({ page }) => {
  await open(page);
  await send(page);
  await onCommand(page, SET, { code: "dashboard_unknown" });
  await keep(page).click();

  await expect(offer(page)).toContainText("This dashboard was deleted.");
  await expect(keep(page)).toBeVisible();
  await expect(keep(page)).toBeFocused();
});

test("two presses ask once, and a late answer still counts", async ({
  page,
}) => {
  await open(page);
  await send(page);
  await onCommand(page, SET, "wait");
  await keep(page).dblclick();
  await expect(keep(page)).toBeVisible();
  await finishCommands(page);

  await expect(offer(page)).toContainText("Studio now keeps Hallway display");
  expect(await callCount(page, SET)).toBe(1);
});

test("a late answer does not speak in another dashboard", async ({ page }) => {
  await open(page);
  await send(page);
  await onCommand(page, SET, "wait");
  await keep(page).click();
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Weather");
  await finishCommands(page);

  await expect.poll(() => callCount(page, SET)).toBe(1);
  await expect(offer(page)).toHaveCount(0);
});

test("a lost answer is settled by what the backend tells", async ({ page }) => {
  await open(page);
  await send(page);
  await onCommand(page, SET, "lose");
  await keep(page).click();
  await expect(offer(page)).toContainText("Studio now keeps Hallway display");
});

test("a change that never arrived is not claimed", async ({ page }) => {
  await open(page);
  await send(page);
  await onCommand(page, SET, "drop");
  await keep(page).click();
  await expect(offer(page)).toContainText(
    "No answer came, so Studio does not know whether this was saved."
  );
  await keep(page).click();

  await expect(offer(page)).toContainText("Studio now keeps Hallway display");
});

test("the offer can be closed and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  await keepWeather(page);
  await send(page);
  const box = await offer(page).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  await expect(keep(page)).toBeInViewport({ ratio: 1 });
  await offer(page).getByRole("button", { name: "Dismiss alert" }).click();

  await expect(offer(page)).toHaveCount(0);
});

test.describe("a paused display", () => {
  const STAYS =
    "Hallway display is paused. This picture stays until the pause ends, or until you send another one.";
  const setPause = (page: Page) =>
    changeDisplay(page, "hallway", { pause: { until: null } });

  test("keeps the picture instead of the usual dashboard", async ({ page }) => {
    await open(page);
    await keepWeather(page);
    await setPause(page);
    await send(page);

    await expect(offer(page)).toContainText(STAYS);
    await expect(offer(page)).not.toContainText("returns");
    await expect(offer(page)).toContainText(
      "The usual dashboard of Hallway display is “Weather”. The button puts this one in its place."
    );
    await changeDisplay(page, "hallway", { pause: null });
    await expect(offer(page)).toContainText(RETURNS);
    await expect(offer(page)).not.toContainText("paused");
  });

  test("is kept up to date after the pause only", async ({ page }) => {
    await open(page);
    await setPause(page);
    await send(page);
    await expect(offer(page)).toContainText(STAYS);
    await keep(page).click();

    await expect(offer(page)).toContainText(
      "Hallway display is paused. When the pause ends, Studio keeps it up to date with this dashboard."
    );
    await expect(offer(page)).not.toContainText("Studio now keeps");
    // It is kept already, so the next send offers nothing. It is still paused.
    await send(page);
    await expect(offer(page)).toContainText(STAYS);
    await expect(keep(page)).toHaveCount(0);
  });

  for (const [what, lose] of [
    [
      "expired",
      (page: Page) =>
        page.evaluate(() =>
          window.__ODS_E2E__.dropPicture("hallway", "expired")
        ),
    ],
    [
      "gave way to another",
      (page: Page) =>
        page.evaluate(() =>
          window.__ODS_E2E__.sendElsewhere("hallway", "Office")
        ),
    ],
  ] as const) {
    test(`does not keep a picture that ${what}`, async ({ page }) => {
      await open(page, "ready", "/?asleep");
      await keepWeather(page);
      await setPause(page);
      await send(page);
      await expect(offer(page)).toContainText(STAYS);
      await lose(page);

      await expect(offer(page)).not.toContainText("This picture stays");
      await expect(offer(page)).toContainText(
        "The usual dashboard of Hallway display is “Weather”."
      );
      await expect(keep(page)).toBeVisible();
      // Closing the hint does not bring the promise back.
      await page
        .locator("ods-delivery-status")
        .getByRole("button", { name: /close|dismiss/i })
        .click();
      await expect(offer(page)).not.toContainText("This picture stays");

      await send(page);
      await expect(offer(page)).toContainText(STAYS);
    });
  }

  test("has nothing to say of a lost draft", async ({ page }) => {
    await open(page, "draft", "/?asleep");
    await setPause(page);
    await send(page);
    await expect(offer(page)).toContainText(STAYS);
    await page.evaluate(() =>
      window.__ODS_E2E__.dropPicture("hallway", "expired")
    );

    await expect(offer(page)).toHaveCount(0);
  });

  test("says so for a draft, without the button", async ({ page }) => {
    await open(page, "draft");
    await keepWeather(page);
    await setPause(page);
    await send(page);

    await expect(offer(page)).toContainText(STAYS);
    await expect(offer(page)).not.toContainText("The button");
    await expect(keep(page)).toHaveCount(0);
  });
});
