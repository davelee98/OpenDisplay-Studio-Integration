import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  callCount,
  changeDisplay,
  finishCommands,
  lastCall,
  onCommand,
  openWithDashboards,
  SCHEDULE,
} from "./helpers";
import {
  details,
  DAY,
  DRAFT,
  KEPT,
  loseSecondAnswer,
  NOW,
  openDisplays,
  row,
  WEATHER,
} from "./displays-helpers";

/** The tab "Displays" of the settings: what Studio keeps up to date on each display. */

const SET = "opendisplay_studio/set_display_schedule";

const dashboardField = (page: Page) =>
  details(page).getByRole("combobox", { name: "Usual dashboard" });
const automatic = (page: Page) =>
  details(page).getByRole("switch", { name: "Keep up to date" });
const interval = (page: Page, which: "Shortest" | "Longest") =>
  details(page).getByRole("combobox", { name: `${which} interval` });
const chosen = (field: Locator) => field.locator("option:checked");
const next = (page: Page) => details(page).locator(".next dd");

const openMore = async (page: Page) => {
  await openDisplays(page);
  await changeDisplay(page, "hallway", { schedule: KEPT });
  await details(page).getByText("More", { exact: true }).click();
};

test.describe("the usual dashboard of a display", () => {
  test("turns the updates on when it is chosen first", async ({ page }) => {
    await openDisplays(page);
    await expect(details(page)).toContainText("800 × 480 px · Battery");
    await expect(details(page)).toContainText("None from Studio yet");
    await expect(automatic(page)).toBeDisabled();
    await expect(automatic(page)).not.toBeChecked();
    await expect(dashboardField(page).getByRole("option")).toHaveText([
      "Choose a dashboard",
      "My day",
      "Weather",
    ]);

    await dashboardField(page).selectOption("Weather");

    await expect(automatic(page)).toBeChecked();
    await expect(next(page)).toHaveText(
      "When something in the dashboard changes. Longest interval: 1 hour."
    );
    expect(await lastCall(page, SET)).toEqual({
      type: SET,
      device_id: "hallway",
      dashboardId: "weather",
      automatic: true,
    });
  });

  test("can change without turning them on again", async ({ page }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", {
      schedule: { ...KEPT, automatic: false },
    });
    await dashboardField(page).selectOption("Weather");

    await expect(chosen(dashboardField(page))).toHaveText("Weather");
    await expect(automatic(page)).not.toBeChecked();
    await expect(next(page)).toHaveCount(0);
  });

  test("shows the stored one again when the new one is refused", async ({
    page,
  }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", { schedule: KEPT });
    await onCommand(page, SET, { code: "dashboard_draft" });
    await dashboardField(page).selectOption("Weather");

    await expect(details(page).getByRole("alert")).toHaveText(
      "This dashboard is a draft. Set it to Ready first."
    );
    await expect(chosen(dashboardField(page))).toHaveText("My day");
  });

  test("is named although it is gone, a draft or broken", async ({ page }) => {
    await openDisplays(page);
    for (const [id, label] of [
      ["gone", "A deleted dashboard"],
      ["draft", "Half done (draft)"],
      ["small", "Badge (other size)"],
    ]) {
      await changeDisplay(page, "hallway", {
        schedule: { ...KEPT, dashboardId: id },
      });
      await expect(chosen(dashboardField(page))).toHaveText(label);
      await expect(automatic(page)).toBeChecked();
    }
  });

  test("can be none yet, and the page says how to get one", async ({
    page,
  }) => {
    await openDisplays(page, { dashboards: [DRAFT] });

    await expect(details(page)).toContainText(
      "No dashboard fits this display yet. Make one for it, set it to Ready and save it."
    );
    await expect(dashboardField(page)).toHaveCount(0);
  });
});

test.describe("the switch", () => {
  test("works with the keyboard alone and keeps the dashboard", async ({
    page,
  }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", { schedule: KEPT });
    await dashboardField(page).focus();
    await page.keyboard.press("Tab");
    await expect(automatic(page)).toBeFocused();
    await page.keyboard.press("Space");

    await expect(automatic(page)).not.toBeChecked();
    await expect(automatic(page)).toBeFocused();
    expect(await lastCall(page, SET)).toEqual({
      type: SET,
      device_id: "hallway",
      automatic: false,
    });
    await expect(chosen(dashboardField(page))).toHaveText("My day");
    await page.keyboard.press("Tab");
    await expect(
      details(page).getByRole("button", { name: "Pause updates" })
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(interval(page, "Shortest")).toBeVisible();
  });

  test("shows what was asked for until a late answer", async ({ page }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", { schedule: KEPT });
    await onCommand(page, SET, "wait");
    await automatic(page).click();
    await expect(automatic(page)).not.toBeChecked();
    // News about something else must not undo it meanwhile.
    await changeDisplay(page, "hallway", { power: "external" });
    await expect(details(page)).toContainText("Cable");
    await expect(automatic(page)).not.toBeChecked();
    await finishCommands(page);

    await expect.poll(() => callCount(page, SET)).toBe(1);
    await expect(automatic(page)).not.toBeChecked();
  });

  test("shows what is stored after an answer that was lost", async ({
    page,
  }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", { schedule: KEPT });
    await onCommand(page, SET, "drop");
    await automatic(page).click();
    await expect(details(page).getByRole("alert")).toContainText(
      "No answer came, so Studio does not know whether this was saved."
    );
    await expect(automatic(page)).toBeChecked();
    await automatic(page).click();

    await expect(automatic(page)).not.toBeChecked();
    await expect(details(page).getByRole("alert")).toHaveCount(0);
  });

  test("shows what somebody else changed", async ({ page }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", { schedule: KEPT });
    await expect(automatic(page)).toBeChecked();
    await changeDisplay(page, "hallway", {
      schedule: { ...KEPT, dashboardId: "weather", automatic: false },
    });
    await expect(chosen(dashboardField(page))).toHaveText("Weather");
    await expect(automatic(page)).not.toBeChecked();
    await changeDisplay(page, "hallway", { schedule: KEPT });
    await expect(chosen(dashboardField(page))).toHaveText("My day");
    await expect(automatic(page)).toBeChecked();
    await changeDisplay(page, "hallway", { schedule: SCHEDULE });

    await expect(automatic(page)).not.toBeChecked();
    await expect(chosen(dashboardField(page))).toHaveText("Choose a dashboard");
  });
});

test.describe("what waits", () => {
  test("explains why an update waits and when it can go out", async ({
    page,
  }) => {
    await openDisplays(page);

    await test.step("is named when an automation asked for another dashboard", async () => {
      await changeDisplay(page, "hallway", {
        pending: { reason: "queued_picture", dashboardId: "weather" },
      });

      await expect(next(page)).toHaveText(
        "“Weather” is waiting for this display. The display is asleep, and a picture that was sent before waits for it. That one goes first."
      );
    });

    await test.step("is said with its time and in plain words", async () => {
      await changeDisplay(page, "hallway", {
        schedule: KEPT,
        lastDeliveredAt: "2026-12-24T18:10:00+00:00",
        pending: {
          reason: "minimum_interval",
          dashboardId: "day",
          sendAt: "2026-12-24T18:25:00+00:00",
        },
      });

      await expect(details(page).locator(".last dd")).toHaveText("18:10");
      await expect(next(page)).toHaveText(
        "About 18:25. The display was updated a short time ago. Shortest interval: 15 minutes."
      );
    });
  });

  test("tells what to do about a deleted dashboard", async ({ page }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", {
      schedule: { ...KEPT, dashboardId: "gone" },
      pending: { reason: "dashboard_missing", dashboardId: "gone" },
    });

    await expect(next(page)).toHaveText(
      "The dashboard was deleted. The display keeps its picture until you choose another one."
    );
    await dashboardField(page).selectOption("Weather");
    await expect(chosen(dashboardField(page))).toHaveText("Weather");
  });
});

test.describe("under More", () => {
  test("explains the update limits and warns about short intervals on battery", async ({
    page,
  }) => {
    await openMore(page);

    await test.step("it says that the limits are those of Studio only", async () => {
      await expect(details(page)).toContainText("Studio only");
      await expect(details(page)).toContainText(
        "Studio sends over their picture after the longest interval at the latest, unless the display is paused."
      );
    });

    await test.step("a short interval warns on battery and not on a cable", async () => {
      await expect(details(page).getByRole("alert")).toHaveCount(0);
      await interval(page, "Shortest").selectOption("5 minutes");
      await expect(details(page).getByRole("alert")).toHaveText(
        "A shortest interval below 15 minutes empties the battery sooner."
      );
      await changeDisplay(page, "hallway", { power: "unknown" });
      await expect(details(page).getByRole("alert")).toContainText(
        "Home Assistant does not know how this display gets its power."
      );
      await changeDisplay(page, "hallway", { power: "external" });

      await expect(details(page).getByRole("alert")).toHaveCount(0);
    });
  });

  test("the longest interval goes from 5 minutes to 7 days", async ({
    page,
  }) => {
    await openMore(page);
    await expect(chosen(interval(page, "Longest"))).toHaveText(
      "Default (1 hour)"
    );
    await interval(page, "Longest").selectOption("7 days");
    await expect(next(page)).toContainText("Longest interval: 7 days.");
    await interval(page, "Shortest").selectOption("1 minute");
    await interval(page, "Longest").selectOption("5 minutes");
    expect(await lastCall(page, SET)).toEqual({
      type: SET,
      device_id: "hallway",
      longestMinutes: 5,
    });
    await interval(page, "Longest").selectOption("Default (1 hour)");

    expect(await lastCall(page, SET)).toMatchObject({ longestMinutes: null });
  });

  test("the longest interval follows a shortest one that is longer", async ({
    page,
  }) => {
    await openMore(page);
    await interval(page, "Longest").selectOption("30 minutes");
    await interval(page, "Shortest").selectOption("2 hours");

    await expect(chosen(interval(page, "Longest"))).toHaveText("2 hours");
    await expect(details(page).getByRole("alert")).toHaveCount(0);
  });

  test("there are no quiet hours until they are turned on", async ({
    page,
  }) => {
    await openMore(page);
    const quiet = details(page).getByRole("switch", { name: "Quiet hours" });
    const from = details(page).getByLabel("From", { exact: true });
    const to = details(page).getByLabel("To", { exact: true });
    await expect(quiet).not.toBeChecked();
    await expect(from).toHaveCount(0);
    await quiet.click();
    await expect(from).toHaveValue("22:00");
    await expect(to).toHaveValue("06:00");

    const sent = await callCount(page, SET);
    await from.fill("23:30");
    // It is not stored while it is typed, and news do not take it away.
    await changeDisplay(page, "hallway", { power: "external" });
    await expect(details(page)).toContainText("Cable");
    await expect(from).toHaveValue("23:30");
    expect(await callCount(page, SET)).toBe(sent);
    await to.focus();
    await expect
      .poll(() => lastCall(page, SET))
      .toEqual({
        type: SET,
        device_id: "hallway",
        quietHours: { from: "23:30", to: "06:00" },
      });

    await quiet.click();
    await expect(from).toHaveCount(0);
    expect(await lastCall(page, SET)).toMatchObject({ quietHours: null });
  });

  test("quiet hours without a length are refused at once", async ({ page }) => {
    await openMore(page);
    await details(page).getByRole("switch", { name: "Quiet hours" }).click();
    const to = details(page).getByLabel("To", { exact: true });
    const sent = await callCount(page, SET);
    await to.fill("22:00");
    await to.press("Enter");

    await expect(details(page).getByRole("alert")).toHaveText(
      "Choose an end that differs from the start."
    );
    await expect(to).toHaveValue("06:00");
    expect(await callCount(page, SET)).toBe(sent);
  });
});

test.describe("when something is wrong", () => {
  test("a display out of reach keeps its settings", async ({ page }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", {
      isLoaded: false,
      width: null,
      height: null,
      schedule: KEPT,
      pending: { reason: "display_unavailable", dashboardId: "day" },
    });

    await expect(details(page)).toContainText("Not reachable now · Battery");
    await expect(chosen(dashboardField(page))).toHaveText("My day");
    await expect(next(page)).toContainText(
      "Home Assistant cannot reach the display."
    );
  });

  test("a display that is gone leaves the others alone", async ({ page }) => {
    await openDisplays(page, { devices: ["hallway", "kitchen"] });
    await expect(page.locator("ods-display-overview")).toHaveCount(2);
    await page.evaluate(() => window.__ODS_E2E__.setDevices(["kitchen"], []));
    await changeDisplay(page, "kitchen", {});

    // The list stays, so that nothing else opens by itself under the pointer.
    await expect(page.locator("ods-display-overview")).toHaveCount(1);
    await expect(row(page, "Kitchen e-paper")).toBeVisible();
    await expect(page.locator("ods-display-details")).toHaveCount(0);
  });

  test("settings that cannot be used are replaced by new ones", async ({
    page,
  }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", {
      schedule: null,
      error: "Hallway display: longestMinutes",
    });
    await expect(details(page).getByRole("alert")).toHaveText(
      "The stored settings of this display cannot be used, so Studio does not keep it up to date. Choose them again."
    );
    await details(page).getByText("More", { exact: true }).click();
    await onCommand(page, SET, "wait");
    await dashboardField(page).selectOption("My day");
    await interval(page, "Shortest").selectOption("30 minutes");
    await expect(chosen(dashboardField(page))).toHaveText("My day");
    await expect(details(page).getByRole("alert")).toHaveCount(0);
    await finishCommands(page);

    await expect.poll(() => callCount(page, SET)).toBe(2);
    await expect(chosen(dashboardField(page))).toHaveText("My day");
    await expect(chosen(interval(page, "Shortest"))).toHaveText("30 minutes");
    await expect(automatic(page)).toBeChecked();
    await expect(details(page).getByRole("alert")).toHaveCount(0);
  });

  test("a file that cannot be read is not taken for no settings", async ({
    page,
  }) => {
    await openDisplays(page);
    await page.evaluate(() => window.__ODS_E2E__.displays.loseSchedules());

    await expect(page.locator("ods-display-details")).toHaveCount(0);
    await expect(
      page.locator("ods-settings-displays").getByRole("alert")
    ).toContainText("Studio cannot read its file");
  });

  test("a file with the pauses that cannot be read leaves the settings", async ({
    page,
  }) => {
    await openDisplays(page);
    await page.evaluate(() => window.__ODS_E2E__.displays.losePauses());

    await expect(
      page.locator("ods-settings-displays").getByRole("alert")
    ).toContainText("so none is paused");
    await expect(details(page)).toBeVisible();
  });

  test("no answer is told, and Studio asks again", async ({ page }) => {
    await page.clock.install({ time: NOW });
    await openWithDashboards(page, [DAY]);
    await page.evaluate(() => window.__ODS_E2E__.displays.refuse(true));
    await page.getByRole("button", { name: "Open settings" }).click();
    await page.getByRole("tab", { name: "Displays" }).click();
    await expect(page.locator("ods-settings-displays")).toContainText(
      "Studio asks again by itself."
    );
    await page.evaluate(() => window.__ODS_E2E__.displays.refuse(false));
    await page.clock.runFor(10_100);

    await expect(details(page)).toBeVisible();
    await expect(page.locator("ods-settings-displays ha-alert")).toHaveCount(0);
  });

  test("no display leads to where one is added", async ({ page }) => {
    await openDisplays(page, { devices: [] });

    await expect(
      page.getByRole("link", { name: "Open integrations" })
    ).toHaveAttribute("href", "/config/integrations/dashboard");
  });
});

test("a dashboard of another browser is named, and followed", async ({
  page,
}) => {
  await openDisplays(page);
  await changeDisplay(page, "hallway", {
    schedule: { ...KEPT, dashboardId: "elsewhere" },
    dashboard: { id: "elsewhere", name: "New here", state: "ready" },
  });
  await expect(chosen(dashboardField(page))).toHaveText("New here");
  await changeDisplay(page, "hallway", {
    dashboard: { id: "elsewhere", name: "Renamed", state: "draft" },
  });

  await expect(chosen(dashboardField(page))).toHaveText("Renamed (draft)");
});

test("a display of unknown size asks for no dashboard to be made", async ({
  page,
}) => {
  const other = { ...WEATHER.display, deviceId: "other" };
  await openDisplays(page, { dashboards: [{ ...WEATHER, display: other }] });
  await changeDisplay(page, "hallway", {
    isLoaded: false,
    width: null,
    height: null,
  });

  await expect(details(page)).toContainText(
    "Home Assistant has to reach the display first."
  );
  await expect(details(page)).not.toContainText("Make one for it");
});

test("a lost answer is forgotten once the change turns out to be stored", async ({
  page,
}) => {
  await openDisplays(page);
  await changeDisplay(page, "hallway", { schedule: KEPT });
  await onCommand(page, SET, "lose");
  await automatic(page).click();

  await expect.poll(() => callCount(page, SET)).toBe(1);
  await expect(automatic(page)).not.toBeChecked();
  const alert = details(page).getByRole("alert");
  await expect(alert).toContainText("No answer came");
  await changeDisplay(page, "hallway", {});
  await expect(alert).toHaveCount(0);
});

test("old news do not prove that an unanswered change was stored", async ({
  page,
}) => {
  await openDisplays(page);
  await changeDisplay(page, "hallway", { schedule: KEPT });
  await loseSecondAnswer(page, SET);
  await automatic(page).click();
  await automatic(page).click();
  const alert = details(page).getByRole("alert");
  await expect(alert).toContainText("No answer came");
  await changeDisplay(page, "hallway", {
    schedule: { ...KEPT, automatic: false },
  });
  await expect(automatic(page)).not.toBeChecked();
  await expect(alert).toContainText("No answer came");
  await changeDisplay(page, "hallway", { schedule: KEPT });

  await expect(automatic(page)).toBeChecked();
  await expect(alert).toHaveCount(0);
});

for (const place of ["Fonts", "Back to dashboards"]) {
  test(`a change that fails after the press on ${place} is told there`, async ({
    page,
  }) => {
    await openDisplays(page);
    await changeDisplay(page, "hallway", { schedule: KEPT });
    await onCommand(page, SET, { code: "save_unconfirmed" });
    await onCommand(page, SET, "wait");
    await automatic(page).click();
    await page
      .getByRole(place === "Fonts" ? "tab" : "button", { name: place })
      .click();
    await expect(page.locator("ods-display-details")).toHaveCount(0);
    await finishCommands(page);

    await expect(page.locator("ods-app .guide-news")).toContainText(
      "Settings of Hallway display: Studio could not check that this was saved."
    );
  });
}

test("nobody listens once the tab is left", async ({ page }) => {
  const listening = () =>
    page.evaluate(() => window.__ODS_E2E__.displays.listening);
  await openDisplays(page);
  await expect(details(page)).toBeVisible();
  expect(await listening()).toBe(1);
  await page.getByRole("tab", { name: "Fonts" }).click();

  await expect.poll(listening).toBe(0);
});

test("the details fit a phone in de", async ({ page }) => {
  const tab = "Displays";
  const settings = "Einstellungen öffnen";
  const more = "Mehr";
  await page.setViewportSize({ width: 360, height: 740 });
  await openDisplays(page, { language: "de", tab, settings });
  await changeDisplay(page, "hallway", {
    name: "Upstairs landing beside the big window",
    schedule: { ...KEPT, quietHours: { from: "22:00", to: "06:00" } },
    pending: { reason: "display_size", dashboardId: "day" },
  });
  await page
    .locator("ods-display-details")
    .getByText(more, { exact: true })
    .click();
  const body = page.locator("ods-settings .settings");
  await expect(page.locator("ods-quiet-hours input[type=time]")).toHaveCount(2);

  expect(
    await body.evaluate((part) => part.scrollWidth - part.clientWidth)
  ).toBe(0);
  await expect(page.getByRole("tab", { name: tab })).toBeInViewport();
  const cutOff = await page
    .locator("ods-display-details select")
    .evaluateAll((lists) => {
      const pen = document.createElement("canvas").getContext("2d")!;
      return lists
        .filter((list): list is HTMLSelectElement => "options" in list)
        .filter((list) => {
          pen.font = getComputedStyle(list).font;
          const text = list.selectedOptions[0].label;
          // The arrow of the list needs about 20 px.
          return pen.measureText(text).width > list.clientWidth - 20;
        })
        .map((list) => list.selectedOptions[0].label);
    });
  expect(cutOff).toEqual([]);
});
