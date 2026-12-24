import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  expectFocusStaysIn,
  finishCommands,
  loseVersions,
  onCommand,
  openDashboard,
  openDashboardMenu,
  openGallery,
} from "./helpers";

/** The earlier versions of a dashboard: what they show, and the way back to one. */

const LIST = "opendisplay_studio/list_versions";
const PICTURE = "opendisplay_studio/preview_version";
const RESTORE = "opendisplay_studio/restore_version";
const REASON = "widget.options.greeting is not an option of hello";

/** Other saves of the kitchen dashboard, each with another name. */
const saveAs = (page: Page, ...names: string[]) =>
  page.evaluate((changes) => {
    for (const name of changes) {
      window.__ODS_E2E__.saveElsewhere("demo", { name });
    }
  }, names);

const reloadList = async (page: Page) => {
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.getByRole("tab", { name: "Widgets" }).click();
  await page.getByRole("button", { name: "Reload widgets" }).click();
  await page.getByRole("button", { name: "Back to dashboards" }).click();
};

const dialog = (page: Page) =>
  page.getByRole("dialog", { name: "Earlier versions" });

const versionLost = (page: Page) =>
  page.locator("ha-alert.version-lost", {
    hasText: "the version before could not be kept",
  });

const entries = (page: Page) => dialog(page).getByRole("listitem");

const goBack = (page: Page, index: number) =>
  entries(page)
    .nth(index)
    .getByRole("button", { name: /^Go back to this version/ });

const actionsOf = (page: Page, name: string) =>
  page.getByRole("button", { name: `Dashboard actions for ${name}` });

const stored = (page: Page, id = "demo") =>
  page.evaluate(
    (dashboardId) =>
      window.__ODS_E2E__.dashboards().find((entry) => entry.id === dashboardId),
    id
  );

const storedName = async (page: Page) => (await stored(page))?.name;

const openVersions = async (page: Page, name: string) => {
  const menu = await openDashboardMenu(page, name);
  await menu.getByRole("menuitem", { name: "Earlier versions" }).click();
  await expect(dialog(page)).toBeVisible();
};

/** The list knows the dashboard as Third, which was First and Second before. */
const openThree = async (page: Page) => {
  await openGallery(page);
  await saveAs(page, "First", "Second", "Third");
  await reloadList(page);
  await openVersions(page, "Third");
  await expect(entries(page)).toHaveCount(3);
};

const expectNames = async (page: Page, names: string[]) => {
  await expect(entries(page)).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(entries(page).nth(index)).toContainText(name);
  }
};

test("shows the time, the name and a picture of each version", async ({
  page,
}) => {
  await openThree(page);

  await expectNames(page, ["Second", "First", "Kitchen display"]);
  await expect(entries(page).last()).toContainText(/\d{4}, \d+:\d\d:\d\d/);
  await expect(entries(page).last()).toContainText("Draft");
  await expect(dialog(page).getByRole("img")).toHaveCount(3);
  await expect(dialog(page)).toContainText("use the data of right now");
});

test("a dashboard without a saved change has no versions", async ({ page }) => {
  await openGallery(page);
  await openVersions(page, "Kitchen display");

  await expect(dialog(page)).toContainText("There are no earlier versions yet");
  await expect(entries(page)).toHaveCount(0);
});

test("nothing is read before somebody opens the list", async ({ page }) => {
  await openGallery(page);
  await openDashboard(page, "Kitchen display");

  expect(await callCount(page, LIST)).toBe(0);
});

test("the pictures are drawn one after another, until the dialog closes", async ({
  page,
}) => {
  await openGallery(page);
  await saveAs(page, "First", "Second", "Third");
  await reloadList(page);
  let waiting = 0;
  await page.exposeFunction("countWaiting", () => (waiting += 1));
  await page.evaluate((type) => {
    const panel = document.querySelector("ods-app") as HTMLElement & {
      hass: { callWS: (message: { type: string }) => Promise<unknown> };
    };
    const { hass } = panel;
    const count = (window as unknown as { countWaiting: () => Promise<void> })
      .countWaiting;
    const callWS = async (message: { type: string }): Promise<unknown> => {
      if (message.type === type) {
        await count();
        await new Promise((resolve) =>
          window.addEventListener("finish-commands", resolve, { once: true })
        );
      }
      return hass.callWS(message);
    };
    panel.hass = { ...hass, callWS };
  }, PICTURE);
  await openVersions(page, "Third");

  await expect.poll(() => waiting).toBe(1);
  await finishCommands(page);
  await expect(dialog(page).getByRole("img")).toHaveCount(1);
  await expect.poll(() => waiting).toBe(2);

  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await finishCommands(page);
  await expect.poll(() => callCount(page, PICTURE)).toBe(2);
  expect(waiting).toBe(2);
});

test("going back is a new version, and the one before is kept", async ({
  page,
}) => {
  await openThree(page);

  await goBack(page, 2).click();

  await expect(dialog(page).getByRole("status")).toContainText(
    "The version before is at the top of the list"
  );
  await expectNames(page, ["Third", "Second", "First", "Kitchen display"]);
  expect(await storedName(page)).toBe("Kitchen display");

  await goBack(page, 0).click();
  await expect(entries(page)).toHaveCount(5);
  expect(await storedName(page)).toBe("Third");
});

test("what somebody saved in the meantime is shown first", async ({ page }) => {
  await openThree(page);
  await saveAs(page, "Theirs");

  await goBack(page, 0).click();

  await expect(dialog(page).getByRole("alert")).toContainText(
    "saved somewhere else in the meantime"
  );
  expect(await storedName(page)).toBe("Theirs");
  await expectNames(page, ["Third", "Second", "First", "Kitchen display"]);

  await goBack(page, 1).click();
  await expect(entries(page).first()).toContainText("Theirs");
  expect(await storedName(page)).toBe("Second");
});

test("a version that is no longer kept can be told from the list", async ({
  page,
}) => {
  await openThree(page);
  const names = Array.from({ length: 10 }, (_, index) => `Later ${index}`);
  await saveAs(page, ...names);

  await goBack(page, 2).click();

  await expect(dialog(page).getByRole("alert")).toContainText(
    "Please choose again"
  );
  expect(await storedName(page)).toBe("Later 9");
  await expect(entries(page)).toHaveCount(10);
  await expect(entries(page).last()).toContainText("Third");
});

test("a dashboard deleted in the meantime closes the dialog", async ({
  page,
}) => {
  await openThree(page);
  await page.evaluate(() => window.__ODS_E2E__.deleteElsewhere("demo"));

  await goBack(page, 0).click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText("changed or deleted somewhere")).toBeVisible();
});

test("a version that cannot be kept stops the way back", async ({ page }) => {
  await openThree(page);
  await loseVersions(page, true);

  await goBack(page, 0).click();

  await expect(dialog(page).getByRole("alert")).toContainText(
    "could not be kept as an earlier version, so nothing was changed"
  );
  expect(await storedName(page)).toBe("Third");
  await expectNames(page, ["Second", "First", "Kitchen display"]);

  await loseVersions(page, false);
  await goBack(page, 0).click();
  await expect(dialog(page).getByRole("status")).toBeVisible();
  await expect(dialog(page).getByRole("alert")).toHaveCount(0);
  expect(await storedName(page)).toBe("Second");
});

test("a rename says that the version before is lost", async ({ page }) => {
  await openGallery(page);
  await loseVersions(page, true);
  const menu = await openDashboardMenu(page, "Kitchen display");
  await menu.getByRole("menuitem", { name: "Rename" }).click();
  await page.keyboard.type("Renamed");
  await page.keyboard.press("Enter");

  await expect(versionLost(page)).toContainText("“Renamed”");
  expect(await storedName(page)).toBe("Renamed");
  await versionLost(page).getByRole("button", { name: "Dismiss" }).click();
  await expect(versionLost(page)).toHaveCount(0);
});

test("the hint names every dashboard that lost a version", async ({ page }) => {
  await openGallery(page);
  await loseVersions(page, true);
  for (const [name, next] of [
    ["Kitchen display", "First"],
    ["Hallway overview", "Second"],
    ["First", "Third"],
  ]) {
    const menu = await openDashboardMenu(page, name);
    await menu.getByRole("menuitem", { name: "Rename" }).click();
    await page.keyboard.type(next);
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: `Open dashboard ${next}` })
    ).toBeVisible();
  }

  await expect(versionLost(page)).toContainText(": “Third”, “Second”.");
  await versionLost(page).getByRole("button", { name: "Dismiss" }).focus();
  await page.keyboard.press("Enter");

  await expect(versionLost(page)).toHaveCount(0);
  const library = page.locator("ods-gallery .dashboard-library");
  await expect(library).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(library).not.toHaveAttribute("tabindex");
  await expect(
    library.getByRole("button", { name: "Open settings" })
  ).toBeFocused();
});

test.describe("with the dashboard open in the editor", () => {
  const nameField = (page: Page) => page.getByLabel("Dashboard name");

  const openTwoAndChange = async (page: Page, name: string) => {
    await openGallery(page);
    await saveAs(page, "Second");
    await reloadList(page);
    await openDashboard(page, "Second");
    if (name) {
      await nameField(page).fill(name);
      await nameField(page).blur();
    }
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    await openVersions(page, "Second");
  };

  test("the editor goes on with the version that was chosen", async ({
    page,
  }) => {
    await openTwoAndChange(page, "");
    await goBack(page, 0).click();
    await expect(dialog(page).getByRole("status")).toBeVisible();
    await page.keyboard.press("Escape");
    await openDashboard(page, "Kitchen display");

    await expect(nameField(page)).toHaveValue("Kitchen display");
    await nameField(page).fill("Later");
    await nameField(page).blur();
    await page.keyboard.press("Control+s");
    await expect.poll(() => storedName(page)).toBe("Later");
  });

  test("unsaved changes are not lost without a question", async ({ page }) => {
    await openTwoAndChange(page, "Unsaved");
    page.once("dialog", (question) => {
      expect(question.message()).toContain("changes you have not saved");
      return question.dismiss();
    });
    await goBack(page, 0).click();

    await expect.poll(() => callCount(page, RESTORE)).toBe(0);
    await page.keyboard.press("Escape");
    await openDashboard(page, "Second");
    await expect(nameField(page)).toHaveValue("Unsaved");
  });

  test("they are given up only when the user says so", async ({ page }) => {
    await openTwoAndChange(page, "Unsaved");
    page.once("dialog", (question) => question.accept());
    await goBack(page, 0).click();
    await expect(dialog(page).getByRole("status")).toBeVisible();
    await page.keyboard.press("Escape");
    await openDashboard(page, "Kitchen display");

    await expect(nameField(page)).toHaveValue("Kitchen display");
  });

  test("they stay when the version in use cannot be kept", async ({ page }) => {
    await openTwoAndChange(page, "Unsaved");
    await loseVersions(page, true);
    page.once("dialog", (question) => question.accept());
    await goBack(page, 0).click();
    await expect(dialog(page).getByRole("alert")).toContainText(
      "nothing was changed"
    );
    await page.keyboard.press("Escape");
    await openDashboard(page, "Second");

    await expect(nameField(page)).toHaveValue("Unsaved");
    await loseVersions(page, false);
    await page.keyboard.press("Control+s");
    await expect.poll(() => storedName(page)).toBe("Unsaved");
  });

  test("they stay when going back fails", async ({ page }) => {
    await openTwoAndChange(page, "Unsaved");
    await onCommand(page, RESTORE, "refuse");
    page.once("dialog", (question) => question.accept());
    await goBack(page, 0).click();
    await expect(dialog(page).getByRole("alert")).toContainText("limit");
    await page.keyboard.press("Escape");
    await openDashboard(page, "Second");

    await expect(nameField(page)).toHaveValue("Unsaved");
  });
});

test("a broken dashboard can go back, and its version says what is wrong", async ({
  page,
}) => {
  await openGallery(page);
  await saveAs(page, "Second");
  await page.evaluate(
    (error) => window.__ODS_E2E__.breakDashboard("demo", error),
    REASON
  );
  await reloadList(page);
  await page.getByRole("button", { name: "What is wrong with Second" }).click();
  await page.getByRole("button", { name: "Earlier versions" }).click();
  await expect(
    page.getByRole("dialog", { name: "This dashboard cannot be opened" })
  ).toHaveCount(0);

  await goBack(page, 0).click();

  await expectNames(page, ["Second", "Kitchen display"]);
  const broken = entries(page).first();
  await expect(broken).toContainText(REASON);
  await expect(broken).toContainText("No picture");
  await expect(broken.getByRole("button")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Open dashboard Kitchen display" })
  ).toBeVisible();
});

test("a picture that cannot be drawn does not stop the way back", async ({
  page,
}) => {
  await openGallery(page);
  await saveAs(page, "Second");
  await reloadList(page);
  await onCommand(page, PICTURE, "refuse");
  await openVersions(page, "Second");

  await expect(entries(page).first()).toContainText("No picture");
  await goBack(page, 0).click();
  await expect.poll(() => storedName(page)).toBe("Kitchen display");
});

test("a list that cannot be read says so", async ({ page }) => {
  await openGallery(page);
  await onCommand(page, LIST, "refuse");
  await openVersions(page, "Kitchen display");

  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await expect(dialog(page)).not.toContainText("no earlier versions yet");
});

test("nothing can be chosen twice or closed while going back", async ({
  page,
}) => {
  await openThree(page);
  await expect(dialog(page).getByRole("img")).toHaveCount(3);
  await onCommand(page, RESTORE, "wait");
  await goBack(page, 0).focus();
  await page.keyboard.press("Enter");
  await expect(goBack(page, 0)).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeVisible();
  await finishCommands(page);

  await expect(dialog(page).getByRole("status")).toBeVisible();
  await expect(dialog(page)).toBeFocused();
  expect(await callCount(page, RESTORE)).toBe(1);
});

test("the keyboard stays in the dialog", async ({ page }) => {
  await openThree(page);

  await expectFocusStaysIn(page, "ods-versions-dialog");
});

test("everything can be reached on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openThree(page);
  await expect(dialog(page).getByRole("img")).toHaveCount(3);

  await goBack(page, 2).scrollIntoViewIfNeeded();
  await expect(goBack(page, 2)).toBeInViewport({ ratio: 1 });
  await expect(
    dialog(page).getByRole("button", { name: "Close" })
  ).toBeInViewport({ ratio: 1 });
  const overflow = await dialog(page).evaluate((element) =>
    [element, ...element.querySelectorAll("*")].some(
      (part) => part.scrollWidth > part.clientWidth + 1 && part.clientWidth > 0
    )
  );
  expect(overflow).toBe(false);
});

test("deleting says that the versions go too", async ({ page }) => {
  await openGallery(page);
  const menu = await openDashboardMenu(page, "Kitchen display");
  await menu.getByRole("menuitem", { name: "Delete" }).click();

  await expect(
    page.getByText("Its earlier versions are deleted")
  ).toBeVisible();
});

test("the focus returns to the card the dialog was opened from", async ({
  page,
}) => {
  await openThree(page);
  await goBack(page, 2).click();
  await expect(dialog(page).getByRole("status")).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(actionsOf(page, "Kitchen display")).toBeFocused();
});

for (const entry of ["Delete", "Dashboard settings"]) {
  test(`the focus returns to the card after ${entry} is cancelled`, async ({
    page,
  }) => {
    await openGallery(page);
    const menu = await openDashboardMenu(page, "Kitchen display");
    await menu.getByRole("menuitem", { name: entry }).click();
    await page.getByRole("button", { name: "Cancel" }).click();

    await expect(actionsOf(page, "Kitchen display")).toBeFocused();
  });
}

test("the focus returns to a broken dashboard, and to it once it is repaired", async ({
  page,
}) => {
  await openGallery(page);
  await saveAs(page, "Second");
  await page.evaluate(
    (error) => window.__ODS_E2E__.breakDashboard("demo", error),
    REASON
  );
  await reloadList(page);
  const broken = page.getByRole("button", {
    name: "What is wrong with Second",
  });
  await broken.click();
  await page.getByRole("button", { name: "Earlier versions" }).click();
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(broken).toBeFocused();

  await broken.click();
  await page.getByRole("button", { name: "Earlier versions" }).click();
  await goBack(page, 0).click();
  await expect(dialog(page).getByRole("status")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(actionsOf(page, "Kitchen display")).toBeFocused();
});

test("a long name without spaces wraps", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openGallery(page);
  const name = "W".repeat(100);
  await saveAs(page, name);
  await reloadList(page);
  await openVersions(page, name);

  const cutOff = await dialog(page)
    .locator("section")
    .evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(cutOff).toBe(0);
});

test("going back to what is there already says that nothing changed", async ({
  page,
}) => {
  await openThree(page);
  await goBack(page, 2).click();
  await expectNames(page, ["Third", "Second", "First", "Kitchen display"]);

  await goBack(page, 3).click();

  await expect(dialog(page).getByRole("status")).toContainText(
    "nothing was changed"
  );
  await expect(dialog(page).getByRole("status")).not.toContainText(
    "at the top of the list"
  );
  await expect(entries(page)).toHaveCount(4);
});
