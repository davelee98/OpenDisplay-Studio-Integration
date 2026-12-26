import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  expectFocusStaysIn,
  finishCommands,
  holdRowOverRoot,
  lastCall,
  loseVersions,
  letGoOverRoot,
  onCommand,
  openDashboard,
  openDashboardMenu,
  openGallery,
  openKitchen,
  rowIds,
} from "./helpers";
import { items } from "./layout-helpers";
import type { StudioItem } from "../src/types";

/** Two people save one dashboard: nothing is lost without a question. */

const UPDATE = "opendisplay_studio/update_dashboard";
const CREATE = "opendisplay_studio/create_dashboard";

const saveElsewhere = (page: Page, changes: object, id = "demo") =>
  page.evaluate(
    ([dashboardId, changed]) =>
      window.__ODS_E2E__.saveElsewhere(dashboardId, changed),
    [id, changes] as const
  );

const deleteElsewhere = (page: Page) =>
  page.evaluate(() => window.__ODS_E2E__.deleteElsewhere("demo"));

const breakElsewhere = async (page: Page) => {
  await saveElsewhere(page, { name: "Theirs" });
  await page.evaluate(() =>
    window.__ODS_E2E__.breakDashboard("demo", "an option is gone")
  );
};

const stored = (page: Page) =>
  page.evaluate(() =>
    window.__ODS_E2E__
      .dashboards()
      .map(({ id, name, status }) => ({ id, name, status }))
  );

const storedName = async (page: Page, id = "demo") =>
  (await stored(page)).find((dashboard) => dashboard.id === id)?.name;

const nameField = (page: Page) => page.getByLabel("Dashboard name");

const rename = async (page: Page, name: string) => {
  await nameField(page).fill(name);
  await nameField(page).blur();
};

const saveButton = (page: Page) =>
  page.locator("ods-header").getByRole("button", { name: "Save", exact: true });

const save = (page: Page) => page.keyboard.press("Control+s");

const newer = (page: Page) =>
  page.getByRole("dialog", { name: "There is a newer version" });

const deleted = (page: Page) =>
  page.getByRole("dialog", { name: "This dashboard was deleted" });

const choose = (page: Page, name: string) =>
  page
    .locator("ods-conflict-dialog")
    .getByRole("button", { name: new RegExp(`^${name}`) })
    .click();

/** Nothing is left to save, and a later change is saved without a question. */
const expectLaterSavesWork = async (page: Page) => {
  await expect(page.locator("ods-conflict-dialog")).toHaveCount(0);
  await expect(saveButton(page)).toBeDisabled();
  await rename(page, "Later");
  await save(page);
  await expect(saveButton(page)).toBeDisabled();
  await expect(page.locator("ods-conflict-dialog")).toHaveCount(0);
  expect((await stored(page)).map(({ name }) => name)).toContain("Later");
};

/** The open dashboard has unsaved changes, and somebody else saved it. */
const meetConflict = async (page: Page) => {
  await openKitchen(page);
  await rename(page, "Mine");
  await saveElsewhere(page, { name: "Theirs" });
  await save(page);
  await expect(newer(page)).toBeVisible();
};

test.describe("a newer version", () => {
  test("is not replaced, and the user is asked", async ({ page }) => {
    await meetConflict(page);

    await expect(newer(page)).toContainText("saved somewhere else");
    await expect(newer(page)).toContainText("Sep 24, 2026, 12:00 PM");
    expect(await storedName(page)).toBe("Theirs");
  });

  for (const leave of ["Escape", "Keep editing"]) {
    test(`leaves the changes unsaved after ${leave}`, async ({ page }) => {
      await meetConflict(page);

      if (leave === "Escape") await page.keyboard.press("Escape");
      else await choose(page, leave);

      await expect(newer(page)).toHaveCount(0);
      await expect(nameField(page)).toHaveValue("Mine");
      await expect(saveButton(page)).toBeEnabled();
      expect(await storedName(page)).toBe("Theirs");
      await saveButton(page).click();
      await expect(newer(page)).toBeVisible();
    });
  }

  test("can be opened, and undo does not bring the old one back", async ({
    page,
  }) => {
    await meetConflict(page);
    await expect(newer(page)).toContainText(
      "Your unsaved changes here are lost"
    );

    await choose(page, "Open the newer version");

    await expect(nameField(page)).toHaveValue("Theirs");
    await expect(
      page.getByRole("button", { name: /^Undo/ }).first()
    ).toBeDisabled();
    await page.keyboard.press("Control+z");
    await expect(nameField(page)).toHaveValue("Theirs");
    await expectLaterSavesWork(page);
  });

  test("is kept beside a copy, which stays open", async ({ page }) => {
    await meetConflict(page);

    await choose(page, "Save mine as a copy");

    await expect(page.getByText("Saved as “Mine”")).toBeVisible();
    await expect(nameField(page)).toHaveValue("Mine");
    const names = (await stored(page)).map(({ name }) => name);
    expect(names).toEqual(expect.arrayContaining(["Theirs", "Mine"]));
    await expectLaterSavesWork(page);
    expect(await storedName(page)).toBe("Theirs");
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Open dashboard Theirs" })
    ).toBeVisible();
  });

  test("met after a look at the list is still about the dashboard that was saved", async ({
    page,
  }) => {
    page.on("dialog", (question) => question.accept());
    await openKitchen(page);
    await rename(page, "Mine");
    await saveElsewhere(page, { name: "Theirs" });
    await onCommand(page, UPDATE, "wait");
    await save(page);
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    const menu = await openDashboardMenu(page, "Office status");
    await menu
      .getByRole("menuitem", { name: "Dashboard settings", exact: true })
      .click();
    await finishCommands(page);
    await choose(page, "Save mine as a copy");

    await expect.poll(() => callCount(page, CREATE)).toBe(1);
    expect(await lastCall(page, CREATE)).toMatchObject({
      dashboard: { name: "Mine" },
    });
  });

  test("with the same name gives the copy another one", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await saveElsewhere(page, { status: "draft" });
    await save(page);

    await choose(page, "Save mine as a copy");

    await expect(nameField(page)).toHaveValue("Kitchen display copy");
  });

  test("can be overwritten", async ({ page }) => {
    await meetConflict(page);

    await choose(page, "Overwrite the newer version");

    await expect(newer(page)).toHaveCount(0);
    expect(await storedName(page)).toBe("Mine");
    await expectLaterSavesWork(page);
  });

  test("is not overwritten once there is yet another one", async ({ page }) => {
    await meetConflict(page);
    await saveElsewhere(page, { name: "Third" });

    await choose(page, "Overwrite the newer version");

    await expect(newer(page)).toContainText("once more");
    expect(await storedName(page)).toBe("Third");
    await choose(page, "Overwrite the newer version");
    await expect(newer(page)).toHaveCount(0);
    expect(await storedName(page)).toBe("Mine");
  });

  test("is asked about in the code view too", async ({ page }) => {
    await openKitchen(page);
    await rename(page, "Mine");
    await page
      .locator("ods-header")
      .getByRole("button", { name: "ODL", exact: true })
      .click();
    await saveElsewhere(page, { name: "Theirs" });
    await saveButton(page).click();

    await choose(page, "Open the newer version");

    await expect(nameField(page)).toHaveValue("Theirs");
    await expect(page.locator("ods-code-view")).toHaveCount(1);
  });

  test("that is broken cannot be opened, but be overwritten", async ({
    page,
  }) => {
    await openKitchen(page);
    await rename(page, "Mine");
    await breakElsewhere(page);
    await save(page);

    await expect(newer(page)).toContainText("an option is gone");
    await expect(
      newer(page).getByRole("button", { name: /^Open/ })
    ).toHaveCount(0);
    await choose(page, "Overwrite the newer version");

    await expect(newer(page)).toHaveCount(0);
    expect(await storedName(page)).toBe("Mine");
    await expectLaterSavesWork(page);
  });

  test("that is broken is listed as such beside a copy", async ({ page }) => {
    await openKitchen(page);
    await rename(page, "Mine");
    await breakElsewhere(page);
    await save(page);

    await choose(page, "Save mine as a copy");
    await expect(nameField(page)).toHaveValue("Mine");
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();

    await expect(page.locator("ods-broken-card")).toContainText("Theirs");
    await expect(
      page.getByRole("button", { name: "Open dashboard Mine" })
    ).toBeVisible();
  });
});

test.describe("a deleted dashboard", () => {
  test("can be saved as a new one with its name", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await deleteElsewhere(page);
    await save(page);

    await expect(deleted(page)).toBeVisible();
    await expect(deleted(page).getByRole("button")).toHaveCount(2);
    await choose(page, "Save mine as a copy");

    await expect(deleted(page)).toHaveCount(0);
    await expect(nameField(page)).toHaveValue("Kitchen display");
    await expectLaterSavesWork(page);
    expect(await storedName(page)).toBeUndefined();
  });

  test("while its newer version is overwritten is told", async ({ page }) => {
    await meetConflict(page);
    await deleteElsewhere(page);

    await choose(page, "Overwrite the newer version");

    await expect(deleted(page)).toBeVisible();
    await expect(deleted(page).getByRole("alert")).toHaveCount(0);
  });
});

for (const [choice, command] of [
  ["Save mine as a copy", CREATE],
  ["Overwrite the newer version", UPDATE],
]) {
  test(`${choice}: a failure keeps the changes and the question`, async ({
    page,
  }) => {
    await meetConflict(page);
    await onCommand(page, command, "refuse");

    await choose(page, choice);

    await expect(newer(page).getByRole("alert")).toContainText(
      "dashboard limit reached"
    );
    expect(await storedName(page)).toBe("Theirs");
    await page.keyboard.press("Escape");
    await expect(nameField(page)).toHaveValue("Mine");
    await expect(saveButton(page)).toBeEnabled();
  });
}

test("an unconfirmed save leaves the edit open for a retry", async ({
  page,
}) => {
  await openKitchen(page);
  await rename(page, "Mine");
  await onCommand(page, UPDATE, "unconfirmed");
  await save(page);
  await expect(
    page.getByText(
      "Couldn’t confirm the save. Your edits are still here. Try again."
    )
  ).toBeVisible();
  await expect(page.locator("ha-alert.version-lost")).toHaveCount(0);
  await expect(nameField(page)).toHaveValue("Mine");
  await expect(saveButton(page)).toBeEnabled();
  await save(page);
  await expect(saveButton(page)).toBeDisabled();
  expect(await storedName(page)).toBe("Mine");
});

test("an unconfirmed creation keeps the name in the dialog", async ({
  page,
}) => {
  await openGallery(page);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  const name = dialog.getByRole("textbox", { name: "Dashboard name" });
  await name.fill("Mine");
  const create = dialog.getByRole("button", { name: "Create dashboard" });
  await onCommand(page, CREATE, "unconfirmed");
  await create.click();
  await expect(
    page
      .locator("ods-new-dashboard-dialog")
      .getByText("Couldn’t confirm the save.")
  ).toBeVisible();
  await expect(name).toHaveValue("Mine");
  await create.click();
  await expect(dialog).toHaveCount(0);
});

test("an overwrite stops when the newer version cannot be kept", async ({
  page,
}) => {
  await meetConflict(page);
  await loseVersions(page, true);

  await choose(page, "Overwrite");

  await expect(newer(page).getByRole("alert")).toContainText(
    "could not be kept as an earlier version, so nothing was changed"
  );
  expect(await storedName(page)).toBe("Theirs");
  await choose(page, "Keep editing");
  await expect(nameField(page)).toHaveValue("Mine");
  await expect(saveButton(page)).toBeEnabled();

  await loseVersions(page, false);
  await save(page);
  await choose(page, "Overwrite");
  await expectLaterSavesWork(page);
});

test("an ordinary save goes on and says that the version before is lost", async ({
  page,
}) => {
  await openKitchen(page);
  await loseVersions(page, true);
  await rename(page, "Mine");
  await save(page);

  const warning = page.locator("ha-alert.version-lost");
  await expect(warning).toContainText(
    "Saved, but the version before could not be kept: “Mine”."
  );
  await expect(saveButton(page)).toBeDisabled();
  expect(await storedName(page)).toBe("Mine");

  // Later saves do not bring the lost version back, so only the user closes it.
  await loseVersions(page, false);
  await rename(page, "Later");
  await save(page);
  await expect(saveButton(page)).toBeDisabled();
  await expect(warning).toBeVisible();
  await warning.getByRole("button", { name: "Dismiss" }).focus();
  await page.keyboard.press("Enter");
  await expect(warning).toHaveCount(0);
  await expect(page.locator("ods-app .shell")).toBeFocused();
});

test("a lost overwrite and a later save do not replace what somebody saved", async ({
  page,
}) => {
  await meetConflict(page);
  await onCommand(page, UPDATE, "drop");
  await choose(page, "Overwrite");
  await expect(newer(page)).toContainText("Connection lost");
  await choose(page, "Keep editing");

  await save(page);

  await expect(newer(page)).toBeVisible();
  expect(await storedName(page)).toBe("Theirs");
});

test("a choice that is being carried out cannot be left or made twice", async ({
  page,
}) => {
  await meetConflict(page);
  await onCommand(page, CREATE, "wait");

  await choose(page, "Save mine as a copy");
  const copy = newer(page).getByRole("button", { name: /^Save mine/ });
  await expect(copy).toBeDisabled();
  await copy.press("Enter");
  await page.keyboard.press("Escape");
  await expect(newer(page)).toBeVisible();
  await finishCommands(page);

  await expect(newer(page)).toHaveCount(0);
  expect(await callCount(page, CREATE)).toBe(1);
});

test("the focus stays in the dialog when the choices change", async ({
  page,
}) => {
  await meetConflict(page);
  await deleteElsewhere(page);
  const overwrite = newer(page).getByRole("button", { name: /^Overwrite/ });
  await overwrite.focus();

  await page.keyboard.press("Enter");

  await expect(deleted(page)).toBeVisible();
  await expect(deleted(page)).toBeFocused();
});

test.describe("the user's own saves", () => {
  test("work while a new dashboard is drawn for the first time", async ({
    page,
  }) => {
    await openGallery(page);
    await onCommand(page, "opendisplay_studio/compose_preview", "wait");
    await page.getByRole("button", { name: "Add dashboard" }).click();
    const dialog = page.getByRole("dialog", { name: "New dashboard" });
    await dialog.getByLabel("Name").fill("Fresh");
    await dialog.getByRole("button", { name: "Create dashboard" }).click();
    await rename(page, "Changed at once");
    await save(page);

    await expect(saveButton(page)).toBeDisabled();
    expect((await stored(page)).map(({ name }) => name)).toContain(
      "Changed at once"
    );
  });

  test("ask like any other when the answer to one was lost", async ({
    page,
  }) => {
    await openKitchen(page);
    await rename(page, "One");
    await onCommand(page, UPDATE, "lose");
    await save(page);
    await expect(page.getByText("Connection lost")).toBeVisible();
    await expect(saveButton(page)).toBeEnabled();
    await rename(page, "Two");
    await save(page);

    await expect(newer(page)).toBeVisible();
    expect(await storedName(page)).toBe("One");
    await choose(page, "Overwrite");
    await expectLaterSavesWork(page);
  });

  test("never meet each other", async ({ page }) => {
    await openKitchen(page);
    for (const name of ["One", "Two", "Three"]) {
      await rename(page, name);
      await save(page);
      await save(page);
    }

    await expect(saveButton(page)).toBeDisabled();
    await expect(page.locator("ods-conflict-dialog")).toHaveCount(0);
    expect(await storedName(page)).toBe("Three");
  });

  test("keep what was changed while a save was on its way", async ({
    page,
  }) => {
    await openKitchen(page);
    await rename(page, "One");
    await onCommand(page, UPDATE, "wait");
    await save(page);
    await rename(page, "Two");
    await finishCommands(page);

    await expect(saveButton(page)).toBeEnabled();
    await expect(nameField(page)).toHaveValue("Two");
    expect(await storedName(page)).toBe("One");
    await save(page);
    await expect.poll(() => callCount(page, UPDATE)).toBe(1);
    await finishCommands(page);
    await expect(saveButton(page)).toBeDisabled();
    expect(await storedName(page)).toBe("Two");
  });

  test("save again when asked for during a save", async ({ page }) => {
    await openKitchen(page);
    await rename(page, "One");
    await onCommand(page, UPDATE, "wait");
    await save(page);
    await rename(page, "Two");
    await save(page);
    await finishCommands(page);
    await expect.poll(() => storedName(page)).toBe("One");
    await finishCommands(page);

    await expect(saveButton(page)).toBeDisabled();
    expect(await storedName(page)).toBe("Two");
  });

  test("go on after a save during a drag that Escape takes back", async ({
    page,
  }) => {
    await openKitchen(page);
    await rename(page, "One");
    const box = await page
      .locator('.selection[data-item-id="temperature"]')
      .boundingBox();
    if (!box) throw new Error("The widget is not on the canvas");
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 90, box.y + 70, { steps: 4 });
    await save(page);
    await expect.poll(() => storedName(page)).toBe("One");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(saveButton(page)).toBeEnabled();
    await rename(page, "Two");
    await save(page);

    await expect(saveButton(page)).toBeDisabled();
    await expect(page.locator("ods-conflict-dialog")).toHaveCount(0);
    expect(await storedName(page)).toBe("Two");
  });

  /** Goes on with a drag; Control keeps it from being pulled to a line it passes. */
  const dragTo = async (page: Page, x: number, y: number) => {
    await page.keyboard.down("Control");
    await page.mouse.move(x, y, { steps: 4 });
    await page.keyboard.up("Control");
  };
  /** Drags the widget of the kitchen away and saves it there; the answer has to wait. */
  const saveDuringDrag = async (page: Page) => {
    await openKitchen(page);
    const box = await page
      .locator('.selection[data-item-id="temperature"]')
      .boundingBox();
    if (!box) throw new Error("The widget is not on the canvas");
    const start = { x: box.x + 40, y: box.y + 40 };
    await onCommand(page, UPDATE, "wait");
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await dragTo(page, start.x + 50, start.y + 30);
    await save(page);
    return start;
  };
  const frameIn = (all: StudioItem[] = []) => {
    const [widget] = all;
    if (widget?.kind !== "widget") throw new Error("The widget is missing");
    return widget.frame;
  };
  const shownFrame = async (page: Page) => frameIn(await items(page));
  const storedFrame = async (page: Page) =>
    frameIn(
      await page.evaluate(
        () =>
          window.__ODS_E2E__.dashboards().find(({ id }) => id === "demo")?.items
      )
    );

  for (const ending of ["let go", "Escape"]) {
    test(`what a slow save stored is not what a drag goes back to: ${ending}`, async ({
      page,
    }) => {
      const start = await saveDuringDrag(page);
      if (ending === "Escape") {
        await page.keyboard.press("Escape");
      } else {
        await dragTo(page, start.x, start.y);
      }
      await page.mouse.up();
      await finishCommands(page);

      expect(await storedFrame(page)).not.toEqual(await shownFrame(page));
      await expect(saveButton(page)).toBeEnabled();
      await save(page);
      await expect.poll(() => callCount(page, UPDATE)).toBe(1);
      await finishCommands(page);
      await expect(saveButton(page)).toBeDisabled();
      expect(await storedFrame(page)).toEqual(await shownFrame(page));
    });
  }

  test("a drag that ends where a slow save stored it leaves nothing to save", async ({
    page,
  }) => {
    const start = await saveDuringDrag(page);
    await dragTo(page, start.x + 90, start.y + 60);
    await dragTo(page, start.x + 50, start.y + 30);
    await page.mouse.up();
    await finishCommands(page);

    await expect(saveButton(page)).toBeDisabled();
    expect(await storedFrame(page)).toEqual(await shownFrame(page));
  });

  test("a drag ends when the newer version is opened", async ({ page }) => {
    await openKitchen(page);
    await rename(page, "Mine");
    await saveElsewhere(page, { name: "Theirs" });
    const widget = page.locator('.selection[data-item-id="temperature"]');
    const box = await widget.boundingBox();
    if (!box) throw new Error("The widget is not on the canvas");
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 90, box.y + 70, { steps: 4 });
    await save(page);
    await newer(page)
      .getByRole("button", { name: /^Open the newer version/ })
      .press("Enter");
    await expect(nameField(page)).toHaveValue("Theirs");

    await page.mouse.move(box.x + 120, box.y + 90, { steps: 3 });
    await page.keyboard.press("Escape");
    await page.mouse.up();

    await expect(nameField(page)).toHaveValue("Theirs");
    await expect(saveButton(page)).toBeDisabled();
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(await widget.boundingBox()).toEqual(box);
  });

  test("a drag in the layers ends when the newer version is opened", async ({
    page,
  }) => {
    await openKitchen(page);
    await rename(page, "Mine");
    await page.evaluate(() => {
      const { dashboards, saveElsewhere: saveChanges } = window.__ODS_E2E__;
      const kitchen = dashboards().find(({ id }) => id === "demo");
      if (!kitchen) throw new Error("The dashboard is not stored");
      const [first] = kitchen.items;
      const added = ["n1", "n2"].map((id) => ({ ...first, id, name: id }));
      saveChanges("demo", { items: [...kitchen.items, ...added] });
    });
    await holdRowOverRoot(page, "temperature");
    await save(page);
    await newer(page)
      .getByRole("button", { name: /^Open the newer version/ })
      .press("Enter");
    const rows = page.locator(".layer-row");
    await expect(rows).toHaveCount(3);
    const before = await rowIds(page);

    await letGoOverRoot(page);

    expect(await rowIds(page)).toEqual(before);
    await expect(saveButton(page)).toBeDisabled();
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });

  test("go on after undo and redo", async ({ page }) => {
    await openKitchen(page);
    await rename(page, "One");
    await save(page);
    await expect(saveButton(page)).toBeDisabled();
    await page.keyboard.press("Control+z");
    await expect(nameField(page)).toHaveValue("Kitchen display");
    await save(page);
    await expect(saveButton(page)).toBeDisabled();
    expect(await storedName(page)).toBe("Kitchen display");

    await page.keyboard.press("Control+Shift+z");
    await save(page);

    await expect(saveButton(page)).toBeDisabled();
    expect(await storedName(page)).toBe("One");
  });
});

test.describe("the list of dashboards", () => {
  const openMenuItem = async (page: Page, dashboard: string, item: string) => {
    const menu = await openDashboardMenu(page, dashboard);
    await menu.getByRole("menuitem", { name: item, exact: true }).click();
  };

  const renameInList = async (page: Page, from: string, to: string) => {
    await openMenuItem(page, from, "Rename");
    const input = page.locator("ods-dashboard-card").getByRole("textbox");
    await input.fill(to);
    await input.press("Enter");
  };

  const backToList = (page: Page) =>
    page.getByRole("button", { name: "Dashboards", exact: true }).click();

  test("dashboard settings keep unsaved edits when the editor saves again", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await backToList(page);
    await openMenuItem(page, "Kitchen display", "Dashboard settings");
    const dialog = page.getByRole("dialog", { name: "Dashboard settings" });
    await dialog.getByRole("combobox", { name: "Language" }).selectOption("pl");
    await dialog
      .getByRole("combobox", { name: "Time format" })
      .selectOption("24");
    await dialog.getByRole("button", { name: "Apply" }).click();
    await expect(dialog).toHaveCount(0);
    await save(page);
    await expect(saveButton(page)).toBeDisabled();
    expect(await lastCall(page, UPDATE)).toMatchObject({
      dashboard: { status: "ready", language: "pl", timeFormat: "24" },
    });
  });

  test("a rename keeps the unsaved changes of the open dashboard", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await backToList(page);
    await renameInList(page, "Kitchen display", "Renamed");
    await openDashboard(page, "Renamed");

    await expect(nameField(page)).toHaveValue("Renamed");
    await expect(saveButton(page)).toBeEnabled();
    await save(page);
    await expect(saveButton(page)).toBeDisabled();
    expect(await stored(page)).toContainEqual({
      id: "demo",
      name: "Renamed",
      status: "ready",
    });
  });

  test("a rename opened during a save goes on from what was saved", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await onCommand(page, UPDATE, "wait");
    await save(page);
    await backToList(page);
    await openMenuItem(page, "Kitchen display", "Rename");
    const input = page.locator("ods-dashboard-card").getByRole("textbox");
    await input.fill("Renamed");
    await finishCommands(page);
    await expect(
      page.locator("ods-dashboard-card").first().getByText("Ready")
    ).toBeVisible();
    await expect(input).toHaveValue("Renamed");
    await input.press("Enter");
    await expect.poll(() => callCount(page, UPDATE)).toBe(1);
    await finishCommands(page);

    await expect
      .poll(() => stored(page))
      .toContainEqual({ id: "demo", name: "Renamed", status: "ready" });
  });

  test("undo in the editor does not take a rename back", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await save(page);
    await expect(saveButton(page)).toBeDisabled();
    await backToList(page);
    await renameInList(page, "Kitchen display", "Renamed");
    await openDashboard(page, "Renamed");

    await page.keyboard.press("Control+z");

    await expect(page.getByRole("button", { name: "Set Ready" })).toBeVisible();
    await expect(nameField(page)).toHaveValue("Renamed");
  });

  test("a rename of an older version shows the newer one first", async ({
    page,
  }) => {
    await openGallery(page);
    await saveElsewhere(page, { status: "ready" });

    await renameInList(page, "Kitchen display", "Renamed");

    await expect(page.getByText("your change was not saved")).toBeVisible();
    expect(await storedName(page)).toBe("Kitchen display");
    const input = page.locator("ods-dashboard-card").getByRole("textbox");
    await expect(input).toHaveValue("Renamed");
    await input.press("Enter");
    await expect
      .poll(() => stored(page))
      .toContainEqual({ id: "demo", name: "Renamed", status: "ready" });
  });

  test("settings of an older version ask when they are saved", async ({
    page,
  }) => {
    await openGallery(page);
    await openMenuItem(page, "Kitchen display", "Dashboard settings");
    const dialog = page.getByRole("dialog", { name: "Dashboard settings" });
    await dialog.getByLabel("Name").fill("Mine");
    await saveElsewhere(page, { name: "Theirs" });
    await dialog.getByRole("button", { name: "Apply" }).click();
    await expect(dialog).toHaveCount(0);
    await saveButton(page).click();

    await expect(page.locator("ods-conflict-dialog")).toHaveCount(1);
    expect(await storedName(page)).toBe("Theirs");
    await expect(nameField(page)).toHaveValue("Mine");
  });

  test("a save that ends while the settings are open keeps both", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await onCommand(page, UPDATE, "wait");
    await save(page);
    await page
      .locator("ods-header")
      .getByRole("button", { name: "Dashboard settings" })
      .click();
    const dialog = page.getByRole("dialog", { name: "Dashboard settings" });
    await dialog.getByRole("combobox", { name: "Language" }).selectOption("pl");
    await finishCommands(page);
    await expect(saveButton(page)).toBeDisabled();
    await dialog.getByRole("button", { name: "Apply" }).click();
    await expect(saveButton(page)).toBeEnabled();
    await saveButton(page).click();
    await expect.poll(() => callCount(page, UPDATE)).toBe(1);
    await finishCommands(page);

    await expect(saveButton(page)).toBeDisabled();
    expect(await lastCall(page, UPDATE)).toMatchObject({
      dashboard: { status: "ready", language: "pl" },
    });
  });

  test("a rename finds out that the newer version is broken", async ({
    page,
  }) => {
    await openGallery(page);
    await breakElsewhere(page);

    await renameInList(page, "Kitchen display", "Renamed");

    await expect(page.locator("ods-broken-card")).toContainText("Theirs");
    await expect(page.getByText("cannot be opened here")).toBeVisible();
    await expect(page.getByText("make your change again")).toHaveCount(0);
  });

  test("a newer version it found is the one that opens", async ({ page }) => {
    await openKitchen(page);
    await backToList(page);
    await saveElsewhere(page, { name: "Theirs" });
    await renameInList(page, "Kitchen display", "Renamed");
    await expect(page.getByText("your change was not saved")).toBeVisible();
    await page.keyboard.press("Escape");

    await openDashboard(page, "Theirs");

    await expect(nameField(page)).toHaveValue("Theirs");
    await expectLaterSavesWork(page);
  });

  test("unsaved changes of an older version still meet the newer one", async ({
    page,
  }) => {
    await openKitchen(page);
    await rename(page, "Mine");
    await backToList(page);
    await saveElsewhere(page, { status: "ready" });
    await renameInList(page, "Kitchen display", "Renamed");
    await expect(page.getByText("your change was not saved")).toBeVisible();
    await page
      .locator("ods-dashboard-card")
      .getByRole("textbox")
      .press("Enter");
    await expect.poll(() => storedName(page)).toBe("Renamed");

    await openDashboard(page, "Renamed");
    await expect(nameField(page)).toHaveValue("Mine");
    await save(page);

    await expect(newer(page)).toBeVisible();
    expect(await storedName(page)).toBe("Renamed");
  });
});

test.describe("the question", () => {
  test("is answered with the keyboard alone", async ({ page }) => {
    await meetConflict(page);
    await expectFocusStaysIn(page, "ods-conflict-dialog");

    const copy = newer(page).getByRole("button", { name: /^Save mine/ });
    for (let presses = 0; presses < 6; presses += 1) {
      if (await copy.evaluate((button) => button.matches(":focus"))) break;
      await page.keyboard.press("Tab");
    }
    await expect(copy).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(newer(page)).toHaveCount(0);
    expect(await lastCall(page, CREATE)).toMatchObject({
      dashboard: { name: "Mine" },
    });
  });

  test("fits a phone, also with a long reason", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await meetConflict(page);
    await onCommand(page, CREATE, "refuse");
    await choose(page, "Save mine as a copy");
    await expect(newer(page).getByRole("alert")).toBeVisible();

    const box = page.locator("ods-conflict-dialog .dialog");
    const size = await box.evaluate((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      const overflow = element.scrollWidth - element.clientWidth;
      return { left, right, top, bottom, overflow };
    });
    expect(size.left).toBeGreaterThanOrEqual(0);
    expect(size.right).toBeLessThanOrEqual(360);
    expect(size.top).toBeGreaterThanOrEqual(0);
    expect(size.bottom).toBeLessThanOrEqual(640);
    expect(size.overflow).toBe(0);
    await choose(page, "Keep editing");
    await expect(newer(page)).toHaveCount(0);
  });

  test("takes its colors from the theme", async ({ page }) => {
    await meetConflict(page);
    await page.evaluate(() => {
      const { style } = document.documentElement;
      style.setProperty("--card-background-color", "rgb(28, 28, 28)");
      style.setProperty("--primary-text-color", "rgb(225, 225, 225)");
    });

    const choice = newer(page).getByRole("button", { name: /^Open/ });
    await expect(choice).toHaveCSS("background-color", "rgb(28, 28, 28)");
    await expect(choice).toHaveCSS("color", "rgb(225, 225, 225)");
  });
});
