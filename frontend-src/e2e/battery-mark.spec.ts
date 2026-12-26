import { expect, test, type Page } from "@playwright/test";
import {
  DAY,
  details,
  loseSecondAnswer,
  openDisplays,
} from "./displays-helpers";
import {
  callCount,
  changeDisplay,
  finishCommands,
  lastCall,
  libraryItem,
  onCommand,
  openDashboard,
  openWithDashboards,
} from "./helpers";

/** The mark of a low battery: its switch in the details, and what the editor says about it. */

const SET = "opendisplay_studio/set_display_battery_mark";
const COMPOSE = "opendisplay_studio/compose_preview";
const HELP =
  "A small battery in the top right corner of the picture, from 15 % down until it has 20 % again.";
const NOTE =
  "The battery of Hallway display is low. Studio adds the mark at the top right. " +
  "You can turn it off in the settings, under Displays: open the display and then More.";
const LOW = { level: 12, isLow: true, isMarkShown: true };
const FULL = { level: 80, isLow: false, isMarkShown: true };

const markSwitch = (page: Page, name = "Show when the battery is low") =>
  details(page).getByRole("switch", { name });
const note = (page: Page) => page.locator("ods-inspector .battery-note");
const headerOf = (page: Page) => details(page).locator("header").first();

const openMore = async (page: Page, battery: object | null = LOW) => {
  await openDisplays(page);
  await changeDisplay(page, "hallway", { battery });
  await details(page).getByText("More", { exact: true }).click();
};

const openLow = async (page: Page, battery: object = LOW) => {
  await openWithDashboards(page, [DAY]);
  await changeDisplay(page, "hallway", { battery });
  await openDashboard(page, "My day");
  await expect(page.locator(".canvas > img")).toBeVisible();
};

test.describe("the details of a display", () => {
  test("turns the mark off and on again, each at once", async ({ page }) => {
    await openMore(page);
    await expect(markSwitch(page)).toBeChecked();
    await expect(details(page)).toContainText(HELP);

    await markSwitch(page).click();
    await expect(markSwitch(page)).not.toBeChecked();
    expect(await lastCall(page, SET)).toEqual({
      type: SET,
      device_id: "hallway",
      shown: false,
    });

    // The keyboard is enough, and the focus stays.
    await expect(markSwitch(page)).toBeFocused();
    await page.keyboard.press("Space");
    await expect(markSwitch(page)).toBeChecked();
    await expect(markSwitch(page)).toBeFocused();
    expect(await lastCall(page, SET)).toMatchObject({ shown: true });
  });

  test("does not take old news for an answer", async ({ page }) => {
    await openMore(page);
    await loseSecondAnswer(page, SET);
    await markSwitch(page).click();
    await markSwitch(page).click();
    const alert = details(page).getByRole("alert");
    await expect(alert).toContainText("No answer came");
    await changeDisplay(page, "hallway", {
      battery: { ...LOW, isMarkShown: false },
    });

    await expect(markSwitch(page)).not.toBeChecked();
    await expect(alert).toHaveCount(0);
  });

  test("shows the new choice while it is stored", async ({ page }) => {
    await openMore(page);
    await onCommand(page, SET, "wait");
    await markSwitch(page).click();
    // Something else is told meanwhile, still with the old choice.
    await changeDisplay(page, "hallway", { name: "Hallway display" });
    await expect(markSwitch(page)).not.toBeChecked();
    await finishCommands(page);

    await expect(markSwitch(page)).not.toBeChecked();
  });

  test("says why it was refused, and shows what is stored", async ({
    page,
  }) => {
    await openMore(page);
    await onCommand(page, SET, { code: "display_unknown" });
    await onCommand(page, SET, "wait");
    await markSwitch(page).click();
    await expect(markSwitch(page)).not.toBeChecked();
    await finishCommands(page);

    await expect(details(page).getByRole("alert")).toHaveText(
      "OpenDisplay does not know this display any more."
    );
    await expect(markSwitch(page)).toBeChecked();
  });

  test("tells a refusal in the page after the tab was left", async ({
    page,
  }) => {
    await openMore(page);
    await onCommand(page, SET, { code: "save_unconfirmed" });
    await onCommand(page, SET, "wait");
    await markSwitch(page).click();
    await page.getByRole("tab", { name: "Fonts" }).click();
    await finishCommands(page);

    await expect(page.locator("ods-app .guide-news")).toContainText(
      "Settings of Hallway display: Studio could not check that this was saved."
    );
  });

  test("has no switch without a battery", async ({ page }) => {
    await openMore(page, null);

    await expect(details(page).getByText("Hidden by the frame")).toBeVisible();
    await expect(markSwitch(page)).toHaveCount(0);
    await expect(headerOf(page)).not.toContainText("Battery low");
  });

  test("says that the battery is low, with the percent if known", async ({
    page,
  }) => {
    await openMore(page);
    await expect(headerOf(page)).toContainText("Battery low (12 %)");
    await changeDisplay(page, "hallway", { battery: { ...LOW, level: null } });
    const low = headerOf(page).locator(".battery-low");
    await expect(low).toContainText("Battery low");
    await expect(low).not.toContainText("(");
    await changeDisplay(page, "hallway", { battery: FULL });

    await expect(headerOf(page)).not.toContainText("Battery low");
    await expect(markSwitch(page)).toBeChecked();
  });

  test("tells what to check if the stored settings are damaged", async ({
    page,
  }) => {
    await openMore(page);
    const marginsError = "Hall: lowBatteryMark must be true or false";
    await changeDisplay(page, "hallway", { marginsError });
    const alert = details(page).getByRole("alert");
    await expect(alert).toContainText(
      "Open More, check the pixels that the frame hides and whether a low battery is shown, and save."
    );
    await expect(alert).not.toContainText("lowBatteryMark");

    await markSwitch(page).click();
    await expect(alert).toHaveCount(0);

    await changeDisplay(page, "hallway", { marginsError, battery: null });
    await expect(alert).toContainText("the pixels that the frame hides");
    await expect(alert).not.toContainText("battery");
  });
});

const NOT_HIDDEN = { top: 0, right: 0, bottom: 0, left: 0 };
const HIDDEN = { top: 7, right: 13, bottom: 21, left: 2 };

for (const [what, margins, isMarkShown] of [
  ["the mark", HIDDEN, true],
  ["the margins", NOT_HIDDEN, false],
  ["both", NOT_HIDDEN, true],
] as const) {
  test(`what is shown can be saved if damage is in ${what}`, async ({
    page,
  }) => {
    await openMore(page);
    // The backend tells what is valid by itself.
    await changeDisplay(page, "hallway", {
      marginsError: "Hall: something is wrong",
      margins,
      battery: { ...LOW, isMarkShown },
    });
    const fields = page.locator("ods-display-margins");
    const top = fields.getByRole("spinbutton", { name: "Top", exact: true });
    await expect(top).toHaveValue(String(margins.top));
    await expect(markSwitch(page)).toBeChecked({ checked: isMarkShown });
    await fields.getByRole("button", { name: "Save", exact: true }).click();

    await expect(details(page).getByRole("alert")).toHaveCount(0);
    expect(
      await lastCall(page, "opendisplay_studio/set_display_margins")
    ).toMatchObject({ margins });
    await expect(top).toHaveValue(String(margins.top));
    await expect(markSwitch(page)).toBeChecked({ checked: isMarkShown });
  });
}

for (const [language, settings, tab, more, name, low] of [
  [
    "en",
    "Open settings",
    "Displays",
    "More",
    "Show when the battery is low",
    "Battery low (12 %)",
  ],
  [
    "de",
    "Einstellungen öffnen",
    "Displays",
    "Mehr",
    "Schwache Batterie anzeigen",
    "Batterie schwach (12 %)",
  ],
  [
    "pl",
    "Otwórz ustawienia",
    "Wyświetlacze",
    "Więcej",
    "Pokazuj słabą baterię",
    "Słaba bateria (12%)",
  ],
] as const) {
  test(`the switch fits a phone in ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openDisplays(page, { language, settings, tab });
    await changeDisplay(page, "hallway", {
      battery: LOW,
      marginsError: "Hall: lowBatteryMark must be true or false",
    });
    await details(page).getByText(more, { exact: true }).click();
    await markSwitch(page, name).scrollIntoViewIfNeeded();

    await expect(markSwitch(page, name)).toBeInViewport({ ratio: 1 });
    await expect(headerOf(page)).toContainText(low);
    const settingsPage = page.locator("ods-settings .settings");
    expect(
      await settingsPage.evaluate((part) => part.scrollWidth - part.clientWidth)
    ).toBe(0);
  });
}

test.describe("the editor", () => {
  test("says whose mark is in the picture, also beside a selection", async ({
    page,
  }) => {
    await openLow(page);
    await expect(note(page)).toHaveText(NOTE);

    await libraryItem(page, "Text").click();
    await expect(page.getByRole("treeitem", { selected: true })).toHaveCount(1);
    await expect(note(page)).toHaveText(NOTE);
  });

  for (const [what, battery] of [
    ["the battery is full", FULL],
    ["the mark is turned off", { ...LOW, isMarkShown: false }],
  ] as const) {
    test(`says nothing if ${what}`, async ({ page }) => {
      await openLow(page, battery);
      await expect(page.locator("ods-inspector .telemetry")).toBeVisible();

      await expect(note(page)).toHaveCount(0);
    });
  }

  for (const how of ["wait", "refuse"] as const) {
    test(`names the display of the picture that is still there (${how})`, async ({
      page,
    }) => {
      await openWithDashboards(page, [DAY], {
        devices: ["hallway", "kitchen"],
      });
      await page.evaluate(() =>
        window.__ODS_E2E__.resizeDevices({
          hallway: [800, 480],
          kitchen: [800, 480],
        })
      );
      await changeDisplay(page, "hallway", { battery: LOW });
      await openDashboard(page, "My day");
      await expect(note(page)).toHaveText(NOTE);

      await page
        .locator("ods-header")
        .getByRole("button", { name: "Dashboard settings" })
        .click();
      const dialog = page.getByRole("dialog", {
        name: "Dashboard settings",
        exact: true,
      });
      await onCommand(page, COMPOSE, how);
      await dialog
        .getByRole("combobox")
        .filter({ has: page.locator('option[value="kitchen"]') })
        .selectOption("kitchen");
      await dialog.getByRole("button", { name: "Apply", exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.locator("ods-header")).toContainText("Kitchen");
      if (how === "refuse") {
        await expect(
          page.locator('ods-app ha-alert[alert-type="error"]')
        ).toBeVisible();
      }
      await expect(note(page)).toHaveText(NOTE);
      if (how === "refuse") return;

      await finishCommands(page);
      await expect(note(page)).toHaveCount(0);
    });
  }

  test("gets a new picture once the mark is turned off", async ({ page }) => {
    await openLow(page);
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    await page.getByRole("button", { name: "Open settings" }).click();
    await page.getByRole("tab", { name: "Displays" }).click();
    await details(page).getByText("More", { exact: true }).click();
    const drawnBefore = await callCount(page, COMPOSE);
    await markSwitch(page).click();
    await expect.poll(() => callCount(page, COMPOSE)).toBe(drawnBefore + 1);

    await page.getByRole("button", { name: "Back to dashboards" }).click();
    await openDashboard(page, "My day");
    await expect(page.locator("ods-inspector .telemetry")).toBeVisible();
    await expect(note(page)).toHaveCount(0);
    const save = page.getByRole("button", { name: "Save", exact: true });
    await expect(save).toBeDisabled();
  });
});
