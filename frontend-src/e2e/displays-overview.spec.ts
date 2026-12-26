import { expect, test, type Locator, type Page } from "@playwright/test";
import { back, details, KEPT, openDisplays, row } from "./displays-helpers";
import {
  callCount,
  changeDisplay,
  finishCommands,
  lastCall,
  onCommand,
  setLastSends,
} from "./helpers";

/** The tab "Displays" has two levels: a list of all displays, and everything about one. */

const HALL = "Hallway display";
const KITCHEN = "Kitchen e-paper";
const BOTH = ["hallway", "kitchen"];
const SET = "opendisplay_studio/set_display_schedule";
const SET_MARGINS = "opendisplay_studio/set_display_margins";
const LEAVE = `Something that you changed for ${HALL} is not saved. Leave without it?`;

const GONE_UNSAVED =
  `${HALL} is no longer in Home Assistant. ` +
  "What you had not saved for it is lost.";

const overview = (page: Page): Locator => page.locator("ods-display-overview");
const title = (page: Page, name = HALL): Locator =>
  page.getByRole("heading", { name, exact: true });
const tab = (page: Page): Locator => page.locator("ods-settings-displays");
const more = (page: Page): Promise<void> =>
  details(page).getByText("More", { exact: true }).click();
const top = (page: Page): Locator =>
  details(page).getByRole("spinbutton", { name: "Top", exact: true });

const openBoth = (page: Page): Promise<void> =>
  openDisplays(page, { devices: BOTH });
const openHall = async (page: Page) => {
  await openBoth(page);
  await row(page, HALL).click();
  await expect(details(page)).toBeVisible();
};
/** The questions of the page, each answered the same way. */
const answer = (page: Page, isLeaving: boolean): string[] => {
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.message());
    void (isLeaving ? dialog.accept() : dialog.dismiss());
  });
  return asked;
};

test.describe("the list", () => {
  test("has one row for each display, with what it shows", async ({ page }) => {
    await openBoth(page);
    await changeDisplay(page, "hallway", {
      schedule: KEPT,
      lastDeliveredAt: "2026-12-24T18:10:00+00:00",
      pause: { until: "2026-12-24T19:20:00+00:00" },
      battery: { level: 12, isLow: true, isMarkShown: true },
    });

    await expect(overview(page)).toHaveCount(2);
    await expect(page.locator("ods-display-details")).toHaveCount(0);
    await expect(row(page, HALL)).toContainText("My day");
    await expect(row(page, HALL)).toContainText("Last update: 18:10");
    await expect(row(page, HALL)).toContainText("Paused until 19:20");
    await expect(row(page, HALL)).toContainText("Battery low (12 %)");
    await expect(row(page, KITCHEN)).toContainText("No usual dashboard");
    await expect(row(page, KITCHEN)).not.toContainText("Last update");
    await expect(row(page, KITCHEN)).not.toContainText("Battery");
  });

  test("says what cannot be used or reached", async ({ page }) => {
    await openBoth(page);
    await changeDisplay(page, "hallway", {
      isLoaded: false,
      schedule: { ...KEPT, dashboardId: "draft" },
    });
    await changeDisplay(page, "kitchen", { marginsError: "margins" });

    await expect(row(page, HALL)).toContainText("Not reachable now");
    await expect(row(page, HALL)).toContainText("Half done (draft)");
    await expect(row(page, KITCHEN)).toContainText(
      "Some settings cannot be used"
    );
    await changeDisplay(page, "kitchen", {
      marginsError: undefined,
      error: "schedule",
    });
    await expect(row(page, KITCHEN)).toContainText(
      "Some settings cannot be used"
    );
  });

  test("shows a change that is on its way", async ({ page }) => {
    await openHall(page);
    await onCommand(page, SET, "wait");
    await details(page).getByRole("combobox").first().selectOption("Weather");
    await back(page).click();

    await expect(row(page, HALL)).toContainText("Weather");
    await finishCommands(page);
    await expect(row(page, HALL)).toContainText("Weather");
  });
});

test.describe("the way in and back", () => {
  test("works with the keyboard, and the focus is never lost", async ({
    page,
  }) => {
    await openBoth(page);
    await row(page, KITCHEN).focus();
    await page.keyboard.press("Enter");
    await expect(details(page, KITCHEN)).toBeVisible();
    await expect(title(page, KITCHEN)).toBeFocused();
    await expect(overview(page)).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(details(page, KITCHEN)).toHaveCount(0);
    await expect(row(page, KITCHEN)).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(title(page, KITCHEN)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(back(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(row(page, KITCHEN)).toBeFocused();
  });

  test("shows the top of the details and comes back to the row", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 420 });
    await openBoth(page);
    await row(page, KITCHEN).scrollIntoViewIfNeeded();
    await row(page, KITCHEN).click();
    await expect(back(page)).toBeInViewport({ ratio: 1 });
    await expect(title(page, KITCHEN)).toBeInViewport({ ratio: 1 });
    await details(page, KITCHEN).getByText("More").scrollIntoViewIfNeeded();
    await page.keyboard.press("Escape");

    await expect(row(page, KITCHEN)).toBeInViewport({ ratio: 1 });
  });

  test("Escape first closes what is open inside", async ({ page }) => {
    await openHall(page);
    await details(page).getByRole("button", { name: "Pause updates" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(details(page)).toBeVisible();

    const at = "2026-12-24T18:00:00Z";
    await setLastSends(page, "hallway", [{ id: "a", at, picture: "kept" }]);
    await details(page)
      .getByRole("button", { name: /^Show the/ })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(details(page)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(row(page, HALL)).toBeFocused();
  });

  test("Escape closes the list of dashboards and nothing else", async ({
    page,
  }) => {
    await openHall(page);
    await details(page).getByRole("combobox").first().click();
    await page.keyboard.press("Escape");
    await expect(details(page)).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(row(page, HALL)).toBeFocused();
  });

  test("Escape works after a click on a text", async ({ page }) => {
    await openHall(page);
    await details(page).getByText("None from Studio yet").click();
    await page.keyboard.press("Escape");

    await expect(row(page, HALL)).toBeFocused();
  });

  test("does not take the focus when the tab opens", async ({ page }) => {
    await openDisplays(page);
    await expect(details(page)).toBeVisible();

    await expect(page.getByRole("tab", { name: "Displays" })).toBeFocused();
  });

  test("the settings can open with one display", async ({ page }) => {
    await openBoth(page);
    // As another part of Studio does that leads here.
    await page.locator("ods-settings").evaluate((settings) => {
      const { hass, dashboards } = settings as HTMLElement & {
        hass: unknown;
        dashboards: unknown;
      };
      const next = document.createElement("ods-settings");
      const start = { tab: "displays", deviceId: "kitchen" };
      settings.replaceWith(Object.assign(next, { hass, dashboards, ...start }));
    });

    await expect(title(page, KITCHEN)).toBeFocused();
    await back(page).click();
    await expect(row(page, KITCHEN)).toBeFocused();
    // Once the user went on, the tab begins with the list again.
    await page.getByRole("tab", { name: "Fonts" }).click();
    await page.getByRole("tab", { name: "Displays" }).click();
    await expect(overview(page)).toHaveCount(2);
  });

  test("another display from outside does not take the place of the open one", async ({
    page,
  }) => {
    await openHall(page);
    await more(page);
    await top(page).fill("15");
    await page.locator("ods-settings").evaluate((settings) => {
      Object.assign(settings, { deviceId: "kitchen" });
    });
    await changeDisplay(page, "hallway", { power: "external" });
    await expect(details(page)).toContainText("Cable");

    await expect(top(page)).toHaveValue("15");
    await expect(details(page, KITCHEN)).toHaveCount(0);
  });
});

test.describe("one display", () => {
  test("is open at once and needs no list", async ({ page }) => {
    await openDisplays(page);

    await expect(details(page)).toBeVisible();
    await expect(back(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(details(page)).toBeVisible();
  });

  test("is named in the question before leaving", async ({ page }) => {
    const asked = answer(page, false);
    await openDisplays(page);
    await more(page);
    await top(page).fill("15");
    await page.getByRole("tab", { name: "Fonts" }).click();

    await expect(top(page)).toHaveValue("15");
    expect(asked).toEqual([LEAVE]);
  });

  for (const [what, others] of [
    ["removed", []],
    ["replaced", ["kitchen"]],
  ] as Array<[string, string[]]>) {
    test(`tells of lost input when it is ${what}`, async ({ page }) => {
      await openDisplays(page);
      await more(page);
      await top(page).fill("15");
      await page.evaluate(
        (ids) => window.__ODS_E2E__.setDevices(ids, []),
        others
      );
      await changeDisplay(page, "hallway", {});

      await expect(tab(page).locator(".notice")).toHaveText(GONE_UNSAVED);
      await expect(details(page)).toHaveCount(0);
      await expect(details(page, KITCHEN)).toHaveCount(others.length);
    });
  }

  test("stays open when another one is added", async ({ page }) => {
    await openDisplays(page);
    await more(page);
    await top(page).fill("15");
    await page.evaluate(() =>
      window.__ODS_E2E__.setDevices(["hallway", "kitchen"], [])
    );
    await changeDisplay(page, "kitchen", {});

    await expect(back(page)).toBeVisible();
    await expect(top(page)).toHaveValue("15");
    await expect(top(page)).toBeFocused();
  });
});

test.describe("what was typed and not saved", () => {
  test("is not lost with the way back", async ({ page }) => {
    const asked = answer(page, false);
    await openHall(page);
    await more(page);
    await top(page).fill("15");
    await back(page).click();
    await expect(top(page)).toHaveValue("15");
    await top(page).focus();
    await page.keyboard.press("Escape");
    await expect(top(page)).toHaveValue("15");
    await expect(top(page)).toBeFocused();
    await page.getByRole("tab", { name: "Fonts" }).click();
    await page.getByRole("button", { name: "Back to dashboards" }).click();

    await expect(top(page)).toHaveValue("15");
    expect(asked).toEqual([LEAVE, LEAVE, LEAVE, LEAVE]);
  });

  test("goes if the user says so", async ({ page }) => {
    const asked = answer(page, true);
    await openHall(page);
    await more(page);
    await top(page).fill("15");
    await back(page).click();
    await expect(row(page, HALL)).toBeFocused();
    await row(page, HALL).click();
    await more(page);
    await expect(top(page)).toHaveValue("0");
    await back(page).click();

    await expect(row(page, HALL)).toBeFocused();
    expect(asked).toEqual([LEAVE]);
  });

  test("is not asked about once it is saved or put back", async ({ page }) => {
    const asked = answer(page, false);
    await openHall(page);
    await more(page);
    await top(page).fill("15");
    await details(page).getByRole("button", { name: "Save" }).click();
    await expect.poll(() => callCount(page, SET_MARGINS)).toBe(1);
    await top(page).fill("20");
    await top(page).fill("15");
    await back(page).click();

    await expect(row(page, HALL)).toBeVisible();
    expect(asked).toEqual([]);
  });

  for (const typed of ["20", "0"]) {
    test(`${typed} typed while an earlier number is stored is asked about`, async ({
      page,
    }) => {
      const asked = answer(page, false);
      await openHall(page);
      await more(page);
      await onCommand(page, SET_MARGINS, "wait");
      await top(page).fill("15");
      await details(page).getByRole("button", { name: "Save" }).click();
      await top(page).fill(typed);
      await back(page).click();
      await expect(top(page)).toHaveValue(typed);
      expect(asked).toEqual([LEAVE]);
      await finishCommands(page);

      await expect(
        details(page).getByRole("button", { name: "Save", exact: true })
      ).toBeEnabled();
      await expect(top(page)).toHaveValue(typed);
    });
  }

  test("is not asked about while exactly that is stored", async ({ page }) => {
    const asked = answer(page, false);
    await openHall(page);
    await more(page);
    await onCommand(page, SET_MARGINS, "wait");
    await top(page).fill("15");
    await details(page).getByRole("button", { name: "Save" }).click();
    await top(page).fill("20");
    await top(page).fill("15");
    await back(page).click();
    await expect(row(page, HALL)).toBeVisible();
    await finishCommands(page);

    expect(asked).toEqual([]);
  });

  test("an old error does not come back with the next number", async ({
    page,
  }) => {
    answer(page, true);
    await openHall(page);
    await more(page);
    await onCommand(page, SET_MARGINS, { code: "save_unconfirmed" });
    await onCommand(page, SET_MARGINS, "wait");
    await top(page).fill("15");
    await details(page).getByRole("button", { name: "Save" }).click();
    await back(page).click();
    await finishCommands(page);
    await expect(page.locator("ods-app .guide-news")).toContainText(HALL);
    await row(page, HALL).click();
    await more(page);
    await top(page).fill("16");
    await expect(details(page).getByRole("alert")).toHaveCount(0);

    // Nor one that was read here, once its numbers are given up.
    await onCommand(page, SET_MARGINS, { code: "save_unconfirmed" });
    await details(page).getByRole("button", { name: "Save" }).click();
    await expect(details(page).getByRole("alert")).toHaveCount(1);
    await back(page).click();
    await row(page, HALL).click();
    await more(page);
    await top(page).fill("17");
    await expect(details(page).getByRole("alert")).toHaveCount(0);
  });

  test("stays while news of any display come", async ({ page }) => {
    await openHall(page);
    await more(page);
    await top(page).fill("15");
    await changeDisplay(page, "kitchen", { power: "external" });
    await changeDisplay(page, "hallway", { power: "external" });
    await expect(details(page)).toContainText("Cable");

    await expect(top(page)).toHaveValue("15");
    await expect(top(page)).toBeFocused();
  });

  test("a time is stored by Escape as by leaving its field", async ({
    page,
  }) => {
    await openHall(page);
    await more(page);
    await details(page).getByRole("switch", { name: "Quiet hours" }).click();
    await details(page).getByLabel("From", { exact: true }).fill("23:30");
    await page.keyboard.press("Escape");

    await expect(row(page, HALL)).toBeFocused();
    expect(await lastCall(page, SET)).toMatchObject({
      quietHours: { from: "23:30", to: "06:00" },
    });
  });

  test("a time that is refused keeps the page with its reason", async ({
    page,
  }) => {
    const asked = answer(page, false);
    await openHall(page);
    await more(page);
    await details(page).getByRole("switch", { name: "Quiet hours" }).click();
    await details(page).getByLabel("To", { exact: true }).fill("22:00");
    await back(page).click();

    await expect(details(page).getByRole("alert")).toHaveText(
      "Choose an end that differs from the start."
    );
    expect(asked).toEqual([LEAVE]);
  });
});

test.describe("a time that was refused", () => {
  const HOURS = { from: "22:00", to: "06:00" };
  const refuse = async (page: Page): Promise<Locator> => {
    await openHall(page);
    await changeDisplay(page, "hallway", {
      schedule: { ...KEPT, quietHours: HOURS },
    });
    await more(page);
    const to = details(page).getByLabel("To", { exact: true });
    await to.fill("22:00");
    await to.press("Enter");
    await expect(details(page).getByRole("alert")).toHaveCount(1);
    return to;
  };

  for (const [what, quietHours] of [
    ["turned off", null],
    ["changed", { from: "21:00", to: "05:00" }],
  ] as const) {
    test(`is forgotten once the hours are ${what} elsewhere`, async ({
      page,
    }) => {
      const asked = answer(page, false);
      await refuse(page);
      await changeDisplay(page, "hallway", {
        schedule: { ...KEPT, quietHours },
      });

      await expect(details(page).getByRole("alert")).toHaveCount(0);
      await back(page).click();
      await expect(row(page, HALL)).toBeVisible();
      expect(asked).toEqual([]);
    });
  }

  test("is forgotten once the stored one is typed again", async ({ page }) => {
    const asked = answer(page, false);
    const to = await refuse(page);
    // To leave the field says nothing new.
    await to.blur();
    await expect(details(page).getByRole("alert")).toHaveCount(1);
    await to.fill("06:00");
    await to.blur();

    await expect(details(page).getByRole("alert")).toHaveCount(0);
    await back(page).click();
    await expect(row(page, HALL)).toBeVisible();
    expect(asked).toEqual([]);
  });
});

test.describe("a display that goes away", () => {
  const removeHall = async (page: Page) => {
    await page.evaluate(() => window.__ODS_E2E__.setDevices(["kitchen"], []));
    await changeDisplay(page, "kitchen", {});
  };

  test("leads to the list, which says so", async ({ page }) => {
    await openHall(page);
    await removeHall(page);

    await expect(row(page, KITCHEN)).toBeVisible();
    await expect(page.locator("ods-display-details")).toHaveCount(0);
    await expect(tab(page).getByRole("alert")).toHaveText(
      `${HALL} is no longer in Home Assistant.`
    );
    await expect(tab(page).getByRole("alert")).toBeFocused();
    await row(page, KITCHEN).click();
    await expect(tab(page).getByRole("alert")).toHaveCount(0);
  });

  test("tells of what was typed for it", async ({ page }) => {
    await openHall(page);
    await more(page);
    await top(page).fill("15");
    await removeHall(page);

    await expect(tab(page).getByRole("alert")).toHaveText(GONE_UNSAVED);
  });

  test("leaves the focus in the list", async ({ page }) => {
    await openBoth(page);
    await row(page, HALL).focus();
    await removeHall(page);

    await expect(row(page, KITCHEN)).toBeFocused();
  });

  test("what was typed is told of when the file is lost", async ({ page }) => {
    await openHall(page);
    await more(page);
    await top(page).fill("15");
    await page.evaluate(() => window.__ODS_E2E__.displays.loseSchedules());

    await expect(tab(page)).toContainText("Studio cannot read its file");
    await expect(tab(page)).toContainText(
      `What you had not saved for ${HALL} is lost.`
    );
  });
});

test("a change that fails after the way back is told in the page", async ({
  page,
}) => {
  await openHall(page);
  await changeDisplay(page, "hallway", { schedule: KEPT });
  await onCommand(page, SET, { code: "save_unconfirmed" });
  await onCommand(page, SET, "wait");
  await details(page).getByRole("switch", { name: "Keep up to date" }).click();
  await back(page).click();
  await finishCommands(page);

  await expect(page.locator("ods-app .guide-news")).toContainText(
    `Settings of ${HALL}: Studio could not check that this was saved.`
  );
  // It was told, so it is not said again.
  await row(page, HALL).click();
  await expect(details(page)).toBeVisible();
  await expect(details(page).getByRole("alert")).toHaveCount(0);
});

for (const [language, tabName, settings, backName] of [
  ["en", "Displays", "Open settings", "All displays"],
  ["de", "Displays", "Einstellungen öffnen", "Alle Displays"],
  ["pl", "Wyświetlacze", "Otwórz ustawienia", "Wszystkie wyświetlacze"],
]) {
  test(`both levels fit a phone in ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openDisplays(page, {
      devices: BOTH,
      language,
      tab: tabName,
      settings,
    });
    const name = "Upstairs_landing_beside_the_big_window_and_the_stairs";
    await changeDisplay(page, "hallway", {
      name,
      schedule: KEPT,
      isLoaded: false,
      marginsError: "margins",
      pause: { until: "2027-01-24T18:20:00Z" },
      battery: { level: 12, isLow: true, isMarkShown: true },
    });
    const body = page.locator("ods-settings .settings");
    const overflow = () =>
      body.evaluate((part) => part.scrollWidth - part.clientWidth);
    await expect(row(page, name)).toContainText("12");
    expect(await overflow()).toBe(0);
    await row(page, name).click();

    await expect(page.getByRole("button", { name: backName })).toBeVisible();
    expect(await overflow()).toBe(0);
  });
}
