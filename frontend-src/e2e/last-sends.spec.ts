import { expect, test, type Locator, type Page } from "@playwright/test";
import { back, row } from "./displays-helpers";
import { openWithDashboards, setLastSends, storedDashboard } from "./helpers";

/** "Last sends" in the details of a display: when, which dashboard, and why or why not. */

const NOW = new Date("2026-12-24T18:20:00Z");
const DAY = storedDashboard("day", "My day");

interface Start {
  devices?: string[];
  language?: string;
  tab?: string;
  settings?: string;
}

const list = (page: Page, display = "hallway"): Locator =>
  page.locator(`[data-display=${display}] ods-last-sends`);
const rows = (page: Page, display?: string): Locator =>
  list(page, display).getByRole("listitem");

const openSettings = async (
  page: Page,
  { devices = ["hallway"], language = "en" }: Start = {}
) => {
  await page.clock.setFixedTime(NOW);
  await openWithDashboards(page, [DAY], {
    devices,
    address: `/?lang=${language}`,
  });
};

const openTab = async (
  page: Page,
  { tab = "Displays", settings = "Open settings" }: Start = {}
) => {
  await page.getByRole("button", { name: settings }).click();
  await page.getByRole("tab", { name: tab }).click();
};

const openDisplays = async (page: Page, start: Start = {}) => {
  await openSettings(page, start);
  await openTab(page, start);
};

/** Sends that got there, one each hour before now. */
const hourly = (count: number) =>
  Array.from({ length: count }, (_, index) => {
    const at = new Date(NOW.getTime() - index * 60 * 60 * 1000).toISOString();
    return { id: `send-${index}`, at, endedAt: at };
  });

const listening = (page: Page) =>
  page.evaluate(() => window.__ODS_E2E__.lastSends.listening("hallway"));

test("describes recent sends even with unfamiliar reasons and results", async ({
  page,
}) => {
  await openDisplays(page);

  await test.step("explains each send and its outcome", async () => {
    await setLastSends(page, "hallway", [
      {
        id: "a",
        at: "2026-12-24T18:15:00Z",
        endedAt: "2026-12-24T18:16:00Z",
        cause: "entity",
        detail: "sensor.kitchen_temperature",
      },
      {
        id: "b",
        at: "2026-12-24T12:05:00Z",
        endedAt: "2026-12-24T18:01:00Z",
        dashboardName: "Weather",
        cause: "longest_interval",
        result: "unchanged",
        count: 12,
      },
      {
        id: "c",
        at: "2026-12-24T11:00:00Z",
        endedAt: "2026-12-24T11:01:00Z",
        cause: "entity",
        detail: "sensor.gone",
        result: "failed",
        reason: "display_unavailable",
      },
    ]);

    await expect(
      list(page).getByRole("heading", { name: "Last sends" })
    ).toBeVisible();
    await expect(rows(page)).toHaveCount(3);
    await expect(rows(page).nth(0)).toHaveText(
      /My day\s*18:16\s*Updated because Kitchen temperature changed/
    );
    await expect(rows(page).nth(1)).toContainText("Weather");
    await expect(rows(page).nth(1)).toContainText(
      "Not sent: the picture is the same"
    );
    await expect(rows(page).nth(1)).toContainText(
      "12 times since 12:05, last because the longest interval was over"
    );
    await expect(rows(page).nth(2)).toContainText(
      "Failed: Home Assistant could not reach the display"
    );
    await expect(rows(page).nth(2)).toContainText(
      "Tried because sensor.gone changed"
    );
  });

  await test.step("keeps rows readable with unfamiliar status codes", async () => {
    await setLastSends(page, "hallway", [
      {
        id: "a",
        at: "2026-12-24T18:10:00Z",
        result: "teleported",
        cause: "magic",
      },
      { id: "b", at: "2026-12-24T18:00:00Z", cause: "magic" },
      { id: "c", at: "2026-12-24T17:00:00Z", cause: "margins" },
    ]);

    await expect(rows(page).nth(0)).toContainText(
      "Studio does not know what became of it"
    );
    await expect(rows(page).nth(1)).toHaveText(/18:00\s*Updated\s*$/);
    await expect(rows(page).nth(2)).toContainText(
      "Updated because the margins of the display were changed"
    );
  });
});

test("follows a picture that waits until it arrives, in its row", async ({
  page,
}) => {
  const waiting = {
    id: "a",
    at: "2026-12-24T14:20:00Z",
    result: "queued",
  };
  await openDisplays(page);
  await setLastSends(page, "hallway", [waiting]);
  await expect(rows(page)).toContainText(
    "The display is asleep and gets it when it wakes up"
  );
  await setLastSends(page, "hallway", [
    { ...waiting, result: "delivered", endedAt: "2026-12-24T18:19:00Z" },
  ]);

  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText("Updated because somebody");
  await expect(rows(page)).toContainText("Waited since 14:20");
});

test("shows five first, and all with the keyboard", async ({ page }) => {
  await openDisplays(page);
  await setLastSends(page, "hallway", hourly(12));
  await expect(rows(page)).toHaveCount(5);
  const all = list(page).getByRole("button", {
    name: "Show all 12: Hallway display",
  });
  await expect(all).toHaveAttribute("aria-expanded", "false");
  await all.focus();
  await page.keyboard.press("Enter");

  await expect(rows(page)).toHaveCount(12);
  const fewer = list(page).getByRole("button", { name: "Show fewer" });
  await expect(fewer).toHaveAttribute("aria-expanded", "true");
  await expect(fewer).toBeFocused();

  await setLastSends(page, "hallway", hourly(13));
  await expect(rows(page)).toHaveCount(13);
  await page.keyboard.press("Enter");
  await expect(rows(page)).toHaveCount(5);
});

for (const isOpen of [false, true]) {
  test(`the button keeps the focus when the ${isOpen ? "open" : "closed"} list shrinks`, async ({
    page,
  }) => {
    await openDisplays(page);
    await setLastSends(page, "hallway", hourly(6));
    const button = list(page).getByRole("button");
    await button.focus();
    if (isOpen) await page.keyboard.press("Enter");
    await setLastSends(page, "hallway", hourly(5));
    await expect(rows(page)).toHaveCount(5);
    await expect(button).toBeFocused();
    if (isOpen) {
      await page.keyboard.press("Enter");
      await expect(button).toBeFocused();
    }
    await page.keyboard.press("Tab");

    await expect(button).toHaveCount(0);
  });
}

test("needs no button for five", async ({ page }) => {
  await openDisplays(page);
  await setLastSends(page, "hallway", hourly(5));

  await expect(rows(page)).toHaveCount(5);
  await expect(list(page).getByRole("button")).toHaveCount(0);
});

test("is that of each display", async ({ page }) => {
  await openDisplays(page, { devices: ["hallway", "kitchen"] });
  await setLastSends(page, "kitchen", hourly(2));
  await row(page, "Kitchen e-paper").click();
  await expect(rows(page, "kitchen")).toHaveCount(2);
  await back(page).click();
  await row(page, "Hallway display").click();

  await expect(rows(page)).toHaveCount(0);
  await expect(list(page)).toContainText(
    "Studio has sent nothing to this display yet"
  );
});

test("does not say that nothing was sent before it knows", async ({ page }) => {
  await openSettings(page);
  await page.evaluate(() => window.__ODS_E2E__.lastSends.beLate());
  await openTab(page);
  const status = list(page).getByRole("status");
  await expect(status).toHaveText("Loading the last sends…");
  await expect(list(page)).not.toContainText("Studio has sent nothing");
  await setLastSends(page, "hallway", hourly(1));

  await expect(rows(page)).toHaveCount(1);
  await expect(list(page)).not.toContainText("Loading");
});

test("a refusal is told, and Studio asks again", async ({ page }) => {
  await page.clock.install({ time: NOW });
  await openWithDashboards(page, [DAY]);
  await page.evaluate(() => window.__ODS_E2E__.lastSends.refuse(true));
  await openTab(page);
  await expect(list(page).getByRole("status")).toContainText(
    "Studio asks again by itself."
  );
  await expect(
    page.getByRole("combobox", { name: "Usual dashboard" })
  ).toBeEnabled();
  await page.evaluate(() => window.__ODS_E2E__.lastSends.refuse(false));
  await setLastSends(page, "hallway", hourly(1));
  await page.clock.runFor(10_100);

  await expect(rows(page)).toHaveCount(1);
  await expect(list(page)).not.toContainText("asks again");
});

test("only the display that is open is listened to", async ({ page }) => {
  await openDisplays(page, { devices: ["hallway", "kitchen"] });
  await expect(row(page, "Hallway display")).toBeVisible();
  expect(await listening(page)).toBe(0);
  await row(page, "Hallway display").click();
  await expect.poll(() => listening(page)).toBe(1);
  expect(
    await page.evaluate(() => window.__ODS_E2E__.lastSends.listening("kitchen"))
  ).toBe(0);
  await back(page).click();

  await expect.poll(() => listening(page)).toBe(0);
});

test("nobody listens once the tab is left", async ({ page }) => {
  await openDisplays(page);
  await expect(list(page)).toBeVisible();
  expect(await listening(page)).toBe(1);
  await page.getByRole("tab", { name: "Fonts" }).click();

  await expect.poll(() => listening(page)).toBe(0);
});

test("the rows fit a phone in de", async ({ page }) => {
  const tab = "Displays";
  const settings = "Einstellungen öffnen";
  await page.setViewportSize({ width: 360, height: 740 });
  await openDisplays(page, { language: "de", tab, settings });
  await setLastSends(page, "hallway", [
    {
      id: "a",
      at: "2026-12-10T18:15:00Z",
      endedAt: "2026-12-12T18:16:00Z",
      dashboardName: "Everything_for_the_big_window_upstairs_and_the_garden",
      cause: "entity",
      detail: "sensor.a_very_long_name_that_nobody_has_shortened_so_far",
      result: "failed",
      reason: "display_failed",
      words: "No connection to 1234567890123456789012345678901234567890",
      count: 20,
    },
    ...hourly(8),
  ]);
  const body = page.locator("ods-settings .settings");
  await expect(rows(page)).toHaveCount(5);

  expect(
    await body.evaluate((part) => part.scrollWidth - part.clientWidth)
  ).toBe(0);
  const box = (await list(page).boundingBox())!;
  for (const part of await rows(page).locator("*").all()) {
    const { x, width } = (await part.boundingBox())!;
    expect(x + width).toBeLessThanOrEqual(box.x + box.width + 0.5);
  }
});
