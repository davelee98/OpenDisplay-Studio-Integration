import { expect, test, type Locator, type Page } from "@playwright/test";
import { details, KEPT, NOW, openDisplays } from "./displays-helpers";
import {
  callCount,
  changeDisplay,
  finishCommands,
  lastCall,
  onCommand,
  setLastSends,
} from "./helpers";

/** A display is paused and resumed in its details. */

const PAUSE = "opendisplay_studio/pause_display";
const RESUME = "opendisplay_studio/resume_display";
const EFFECT =
  "The display keeps what it shows. You can still send to it by hand.";

const pause = (page: Page): Locator =>
  details(page).getByRole("button", { name: "Pause updates: Hallway display" });
const resume = (page: Page): Locator =>
  details(page).getByRole("button", { name: "Resume: Hallway display" });
const change = (page: Page): Locator =>
  details(page).getByRole("button", {
    name: "Change the pause: Hallway display",
  });
const menu = (page: Page): Locator =>
  page.locator("ods-display-pause ods-popover");
const length = (page: Page, name: string): Locator =>
  menu(page).getByRole("button", { name, exact: true });
const state = (page: Page): Locator =>
  page.locator("ods-display-pause").getByRole("status");
const next = (page: Page): Locator => details(page).locator(".next dd");

const openKept = async (page: Page) => {
  await openDisplays(page);
  await changeDisplay(page, "hallway", { schedule: KEPT });
  await expect(next(page)).toContainText("When something in the dashboard");
};
const setPause = (page: Page, until: string | null) =>
  changeDisplay(page, "hallway", { pause: { until } });

for (const [label, minutes, text] of [
  ["1 hour", 60, "Paused until 19:20"],
  ["4 hours", 240, "Paused until 22:20"],
  ["1 day", 1440, "Paused until Fri 18:20"],
  ["1 week", 10_080, "Paused until Thu, Dec 31, 18:20"],
  ["Until I resume", null, "Paused until you resume"],
] as const) {
  test(`a display can be paused: ${label}`, async ({ page }) => {
    await openKept(page);
    await pause(page).click();
    await expect(menu(page)).toContainText(EFFECT);
    await expect(menu(page)).toContainText(
      "A picture that is already on its way may still arrive. Other apps that use OpenDisplay are not paused."
    );
    expect(await callCount(page, PAUSE)).toBe(0);
    await length(page, label).click();

    await expect(menu(page)).toHaveCount(0);
    await expect(state(page)).toHaveText(text);
    await expect(details(page)).toContainText(EFFECT);
    await expect(next(page)).toHaveText("After the pause.");
    await expect(pause(page)).toHaveCount(0);
    expect(await lastCall(page, PAUSE)).toEqual({
      type: PAUSE,
      device_id: "hallway",
      minutes,
    });
  });
}

test("one press goes on", async ({ page }) => {
  await openKept(page);
  await setPause(page, null);
  await resume(page).click();

  await expect(pause(page)).toBeVisible();
  await expect(state(page)).toBeEmpty();
  await expect(next(page)).toContainText("When something in the dashboard");
  expect(await lastCall(page, RESUME)).toEqual({
    type: RESUME,
    device_id: "hallway",
  });
  expect(await callCount(page, PAUSE)).toBe(0);
});

test("a running pause can be changed without going on", async ({ page }) => {
  await openKept(page);
  await setPause(page, "2026-12-24T18:25:00+00:00");
  await change(page).click();
  await expect(
    page.getByRole("dialog", { name: "Change the pause" })
  ).toBeVisible();
  await expect(menu(page)).toContainText("The time counts from now.");
  await length(page, "4 hours").click();

  await expect(menu(page)).toHaveCount(0);
  await expect(state(page)).toHaveText("Paused until 22:20");
  await expect(change(page)).toBeFocused();
  expect(await lastCall(page, PAUSE)).toEqual({
    type: PAUSE,
    device_id: "hallway",
    minutes: 240,
  });
  expect(await callCount(page, RESUME)).toBe(0);
  await page.clock.setFixedTime(new Date(NOW.getTime() + 1000));
  await change(page).click();
  await length(page, "Until I resume").click();
  await expect(state(page)).toHaveText("Paused until you resume");
});

test("a pause that ends while it is changed closes the menu", async ({
  page,
}) => {
  await openKept(page);
  await setPause(page, null);
  await change(page).click();
  await expect(length(page, "1 hour")).toBeFocused();
  await changeDisplay(page, "hallway", { pause: null });

  await expect(menu(page)).toHaveCount(0);
  await expect(pause(page)).toBeFocused();
});

for (const isStored of [true, false]) {
  test(`no answer to a change, and it ${isStored ? "is" : "is not"} stored`, async ({
    page,
  }) => {
    await openKept(page);
    await setPause(page, "2026-12-24T19:20:00+00:00");
    await onCommand(page, PAUSE, isStored ? "lose" : "drop");
    await change(page).click();
    await length(page, "1 week").click();
    const alert = details(page).getByRole("alert");
    if (isStored) {
      await expect(state(page)).toHaveText("Paused until Thu, Dec 31, 18:20");
      await expect(alert).toContainText("No answer came");
      await changeDisplay(page, "hallway", {});
      await expect(alert).toHaveCount(0);
      return;
    }
    // The old pause has an end too, but it is not the new one.
    await expect(alert).toContainText("No answer came");
    await changeDisplay(page, "hallway", { power: "external" });
    await expect(details(page)).toContainText("Cable");
    await expect(alert).toContainText("No answer came");
    await expect(state(page)).toHaveText("Paused until 19:20");
  });
}

test("the keyboard is enough, and the focus is never lost", async ({
  page,
}) => {
  await openKept(page);
  await pause(page).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("dialog", { name: "Pause updates" })
  ).toBeVisible();
  await expect(length(page, "1 hour")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(pause(page)).toBeFocused();

  // For a moment after it was closed, the menu does not open again.
  await page.clock.setFixedTime(new Date(NOW.getTime() + 1000));
  await page.keyboard.press("Enter");
  await expect(length(page, "1 hour")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(state(page)).toHaveText("Paused until 22:20");
  await expect(resume(page)).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(pause(page)).toBeFocused();
  await expect(state(page)).toBeEmpty();
});

test("a pause that ends while the display is open gives way", async ({
  page,
}) => {
  await openKept(page);
  await setPause(page, "2026-12-24T18:25:00+00:00");
  await expect(state(page)).toHaveText("Paused until 18:25");
  await resume(page).focus();
  await changeDisplay(page, "hallway", { pause: null });

  await expect(state(page)).toBeEmpty();
  await expect(pause(page)).toBeFocused();
  await expect(next(page)).toContainText("When something in the dashboard");
});

test("a pause that is set elsewhere closes the menu", async ({ page }) => {
  await openKept(page);
  await pause(page).click();
  await expect(length(page, "1 hour")).toBeFocused();
  await setPause(page, null);

  await expect(menu(page)).toHaveCount(0);
  await expect(state(page)).toHaveText("Paused until you resume");
  await expect(resume(page)).toBeFocused();
});

test("a picture that waits may arrive in the pause", async ({ page }) => {
  const mayArrive = "A picture that is already on its way may still arrive.";
  const at = "2026-12-24T18:00:00+00:00";
  await openKept(page);
  await setLastSends(page, "hallway", [{ id: "1", at, result: "queued" }]);
  await expect(details(page).locator("ods-last-sends")).toContainText("asleep");
  await expect(details(page)).not.toContainText(mayArrive);
  await setPause(page, null);
  await expect(details(page)).toContainText(`${EFFECT} ${mayArrive}`);
  await expect(details(page)).not.toContainText(
    "Other apps that use OpenDisplay"
  );

  await setLastSends(page, "hallway", [
    { id: "1", at, endedAt: "2026-12-24T18:19:00+00:00", result: "delivered" },
  ]);
  await expect(details(page)).not.toContainText(mayArrive);
  await expect(details(page)).toContainText(EFFECT);
});

test("a pause shows although nothing is kept up to date", async ({ page }) => {
  await openDisplays(page);
  await setPause(page, "2026-12-25T00:20:00+00:00");

  // After midnight it is another day.
  await expect(state(page)).toHaveText("Paused until Fri 00:20");
  await expect(next(page)).toHaveCount(0);
});

test("a dashboard that cannot be shown keeps its reason", async ({ page }) => {
  await openKept(page);
  await changeDisplay(page, "hallway", {
    pause: { until: null },
    pending: { reason: "dashboard_draft", dashboardId: "day" },
  });

  await expect(next(page)).toHaveText(
    "After the pause. The dashboard is a draft. Set it to Ready and save it, and Studio goes on."
  );
});

test("a clock with 12 hours is used", async ({ page }) => {
  await openKept(page);
  await page.evaluate(() => {
    const panel = document.querySelector("ods-app") as HTMLElement & {
      hass: { locale: object };
    };
    const locale = { ...panel.hass.locale, time_format: "12" };
    panel.hass = { ...panel.hass, locale };
  });
  await setPause(page, "2026-12-24T19:20:00+00:00");

  await expect(state(page)).toHaveText(/^Paused until 7:20\sPM$/);
});

test("while it is stored, a second press does nothing", async ({ page }) => {
  await openKept(page);
  await onCommand(page, PAUSE, "wait");
  await pause(page).click();
  await length(page, "1 hour").click();
  await expect(pause(page)).toHaveAttribute("aria-disabled", "true");
  await page.clock.setFixedTime(new Date(NOW.getTime() + 1000));
  await pause(page).click({ force: true });
  await expect(menu(page)).toHaveCount(0);
  await expect(state(page)).toBeEmpty();
  await finishCommands(page);

  await expect(state(page)).toContainText("Paused until");
  expect(await callCount(page, PAUSE)).toBe(1);
});

test("a refusal says why, and the display goes on", async ({ page }) => {
  await openKept(page);
  await onCommand(page, PAUSE, { code: "display_unknown" });
  await pause(page).click();
  await length(page, "1 day").click();

  await expect(details(page).getByRole("alert")).toHaveText(
    "OpenDisplay does not know this display any more."
  );
  await expect(state(page)).toBeEmpty();
  await expect(pause(page)).toBeEnabled();
});

test("an old error goes when the pause changes elsewhere", async ({ page }) => {
  await openKept(page);
  await onCommand(page, PAUSE, { code: "save_unconfirmed" });
  await pause(page).click();
  await length(page, "1 hour").click();
  await expect(details(page).getByRole("alert")).toBeVisible();
  await setPause(page, null);

  await expect(state(page)).toHaveText("Paused until you resume");
  await expect(details(page).getByRole("alert")).toHaveCount(0);
});

for (const isStored of [true, false]) {
  test(`no answer, and the pause ${isStored ? "is" : "is not"} stored`, async ({
    page,
  }) => {
    await openKept(page);
    await onCommand(page, PAUSE, isStored ? "lose" : "drop");
    await pause(page).click();
    await length(page, "1 hour").click();
    const alert = details(page).getByRole("alert");
    if (isStored) {
      await expect(state(page)).toHaveText("Paused until 19:20");
      await expect(alert).toContainText("No answer came");
      await changeDisplay(page, "hallway", {});
      await expect(alert).toHaveCount(0);
      return;
    }
    await expect(alert).toContainText("No answer came");
    await expect(state(page)).toBeEmpty();
  });
}

test("a failure after the tab was left is told in the page", async ({
  page,
}) => {
  await openKept(page);
  await setPause(page, null);
  await onCommand(page, RESUME, { code: "save_unconfirmed" });
  await onCommand(page, RESUME, "wait");
  await resume(page).click();
  await page.getByRole("tab", { name: "Fonts" }).click();
  await finishCommands(page);

  await expect(page.locator("ods-app .guide-news")).toContainText(
    "Settings of Hallway display: Studio could not check that this was saved."
  );
});

test("without the file of the pauses there is no button", async ({ page }) => {
  await openKept(page);
  await page.evaluate(() => window.__ODS_E2E__.displays.losePauses());

  await expect(
    page.locator("ods-settings-displays").getByRole("alert")
  ).toContainText("none can be paused or resumed");
  await expect(pause(page)).toHaveCount(0);
  await expect(details(page)).toBeVisible();
});

for (const [language, tab, settings, texts] of [
  ["en", "Displays", "Open settings", ["Paused until", "After the pause."]],
  [
    "de",
    "Displays",
    "Einstellungen öffnen",
    ["Pausiert bis", "Nach der Pause."],
  ],
  [
    "pl",
    "Wyświetlacze",
    "Otwórz ustawienia",
    ["Wstrzymany do", "Po wznowieniu aktualizacji."],
  ],
] as const) {
  test(`it fits a phone in ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openDisplays(page, { language, tab, settings });
    await changeDisplay(page, "hallway", {
      name: "Upstairs landing beside the big window",
      schedule: KEPT,
    });
    const place = page.locator("ods-display-pause");
    await place.locator(".change").first().click();
    const panel = place.locator(".popover");
    await expect(panel).toBeInViewport({ ratio: 1 });
    expect(await panel.evaluate((part) => part.scrollWidth)).toBeLessThan(360);
    await place.locator(".popover-entry").nth(3).click();

    await expect(state(page)).toContainText(texts[0]);
    await expect(page.locator("ods-display-details .next dd")).toHaveText(
      texts[1]
    );
    await expect(place.locator(".change")).toHaveCount(2);
    for (const button of await place.locator(".change").all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    const settingsPage = page.locator("ods-settings .settings");
    expect(
      await settingsPage.evaluate((part) => part.scrollWidth - part.clientWidth)
    ).toBe(0);
  });
}
