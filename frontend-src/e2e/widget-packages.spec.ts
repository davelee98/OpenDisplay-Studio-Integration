import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  expectFocusStaysIn,
  finishCommands,
  lastCall,
  libraryItem,
  onCommand,
  openDashboard,
  openGallery,
} from "./helpers";
import {
  card,
  choose,
  fileOf,
  INSTALL,
  install,
  LIST,
  openPackages,
  packageDialog,
  press,
  REMOVE,
  result,
  REVIEW,
  washing,
} from "./package-helpers";

/** Adding, updating and removing the packages of the user in Settings. */

const TRUST = "Only install packages from people you trust.";
/** Long enough for a panel to look again whether the user is done. */
const A_WHILE = 600;

const focusedText = (page: Page) =>
  page.evaluate(() => {
    let focused = document.activeElement;
    while (focused?.shadowRoot?.activeElement) {
      focused = focused.shadowRoot.activeElement;
    }
    return focused?.textContent?.trim();
  });

const copyByHand = async (page: Page, upload = washing()) => {
  await page.evaluate((one) => window.__ODS_E2E__.copyPackage(one), upload);
  await page.getByRole("button", { name: "Reload widgets" }).click();
  await expect(card(page, upload.id)).toBeVisible();
};

/** Puts the widget of the package on the kitchen, and goes back to the packages. */
const useInKitchen = async (page: Page, name = "Washing machine") => {
  await page.getByRole("button", { name: "Back to dashboards" }).click();
  await openDashboard(page, "Kitchen display");
  await libraryItem(page, name).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.locator('ods-settings [data-tab="widgets"]').click();
};

test("a package is added after a warning, and is in the Library", async ({
  page,
}) => {
  await openPackages(page);
  await choose(page, fileOf(washing()));

  const dialog = packageDialog(page).getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Install “Washing machine”?");
  await expect(dialog).toHaveAccessibleDescription(new RegExp(TRUST));
  await expect(dialog).toContainText("Version 1.1.0");
  await expect(dialog).toContainText("Author: Jane Doe");
  await expect(dialog.locator("img")).toBeVisible();
  await expect.poll(() => focusedText(page)).toBe("Cancel");
  await expectFocusStaysIn(page, "ods-package-dialog");
  expect(await callCount(page, INSTALL)).toBe(0);
  await press(page, "Install");

  await expect(packageDialog(page)).toHaveCount(0);
  await expect(result(page)).toContainText("“Washing machine” is installed.");
  await expect(card(page, "washing-machine")).toContainText("Jane Doe");
  await expect(card(page, "washing-machine")).toContainText("Yours");
  await page.waitForTimeout(A_WHILE);
  expect(await callCount(page, LIST)).toBe(0);
  const asked = await lastCall(page, REVIEW);
  const sent = await lastCall(page, INSTALL);
  expect(sent?.data).toBe(asked?.data);
  await page.getByRole("button", { name: "Back to dashboards" }).click();
  await openDashboard(page, "Kitchen display");
  await expect(libraryItem(page, "Washing machine")).toBeVisible();
});

test("Escape cancels, and Enter does not install", async ({ page }) => {
  await openPackages(page);
  await choose(page, fileOf(washing()));
  await expect.poll(() => focusedText(page)).toBe("Cancel");
  await page.keyboard.press("Escape");
  await expect(packageDialog(page)).toHaveCount(0);

  // The same file can be chosen again.
  await choose(page, fileOf(washing()));
  await expect.poll(() => focusedText(page)).toBe("Cancel");
  await page.keyboard.press("Enter");

  await expect(packageDialog(page)).toHaveCount(0);
  expect(await callCount(page, INSTALL)).toBe(0);
  await expect(card(page, "washing-machine")).toHaveCount(0);
  await expect(result(page)).toHaveCount(0);
});

test("a file can be dropped, and a wrong one is refused in words", async ({
  page,
}) => {
  await openPackages(page);
  const drop = (name: string) =>
    page.locator("ods-settings-widgets ods-file-drop .drop").evaluate(
      (area, file) => {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(new File([file.text], file.name));
        area.dispatchEvent(new DragEvent("drop", { dataTransfer }));
      },
      { name, text: JSON.stringify(washing()) }
    );

  await drop("notes.txt");
  await expect(result(page)).toContainText("“notes.txt” is not a .zip file.");
  expect(await callCount(page, REVIEW)).toBe(0);
  await drop("washing.zip");
  await expect(packageDialog(page)).toContainText("Washing machine");
  await expect(result(page)).toHaveCount(0);
});

test("rejects invalid and integration-owned packages before installation", async ({
  page,
}) => {
  await openPackages(page);

  await test.step("a file that is no package says why", async () => {
    await choose(page, { ...fileOf(washing()), buffer: Buffer.from("text") });

    await expect(result(page)).toContainText("washing-machine.zip");
    await expect(result(page)).toContainText("not a zip");
    await expect(packageDialog(page)).toHaveCount(0);
  });

  await test.step("a package that an integration brings is not added", async () => {
    await choose(page, fileOf(washing({ comesWith: "Acme Solar" })));

    await expect(result(page)).toContainText("cannot be installed");
    await expect(result(page)).toContainText("Acme Solar");
    await expect(packageDialog(page)).toHaveCount(0);
  });
});

test("a package without an author says so", async ({ page }) => {
  await openPackages(page);
  await choose(page, fileOf(washing({ author: "" })));

  await expect(packageDialog(page)).toContainText("Author not provided");
});

test("texts of a stranger stay texts", async ({ page }) => {
  await openPackages(page);
  const name = "<img src=x onerror=alert(1)> \u05d0\u05d1";
  await choose(
    page,
    fileOf(washing({ name, author: "<b>me</b>", preview: undefined }))
  );

  const dialog = packageDialog(page);
  await expect(dialog.getByRole("heading").locator("bdi")).toHaveText(name);
  await expect(dialog.locator("bdi", { hasText: "<b>me</b>" })).toBeVisible();
  await expect(dialog.locator("img, b")).toHaveCount(0);
});

test("an update names both versions, the users and the author before", async ({
  page,
}) => {
  await openPackages(page);
  await install(page, washing());
  await useInKitchen(page);
  await choose(page, fileOf(washing({ version: "1.2.0", author: "Mallory" })));

  const dialog = packageDialog(page);
  await expect(dialog.getByRole("dialog")).toHaveAccessibleName(
    "Update “Washing machine”?"
  );
  await expect(dialog).toContainText("Installed: 1.1.0");
  await expect(dialog).toContainText("New: 1.2.0");
  await expect(dialog).toContainText("Used in 1 dashboard: Kitchen display");
  await expect(dialog).toContainText("Author until now: Jane Doe");
  await expect(dialog).toContainText(TRUST);
  await press(page, "Update");

  await expect(result(page)).toContainText("updated to version 1.2.0");
  await expect(card(page, "washing-machine")).toContainText("Version 1.2.0");
  await expect(card(page, "washing-machine")).toContainText("Mallory");
});

const changes: Array<[string, Parameters<typeof washing>[0], RegExp, string]> =
  [
    ["older", { version: "1.0.0" }, /older than the/, "Install older version"],
    ["changed", { description: "Other" }, /the files differ/, "Replace"],
  ];
for (const [kind, change, note, confirm] of changes) {
  test(`an ${kind} version is allowed with a note`, async ({ page }) => {
    await openPackages(page);
    await install(page, washing());
    await choose(page, fileOf(washing(change)));

    await expect(packageDialog(page)).toContainText(note);
    await expect(packageDialog(page)).toContainText(TRUST);
    await press(page, confirm);

    await expect(result(page)).toContainText("is installed");
  });
}

test("exactly the installed files offer nothing", async ({ page }) => {
  await openPackages(page);
  await install(page, washing());
  await choose(page, fileOf(washing()));

  await expect(packageDialog(page)).toContainText("is already installed");
  await expect(packageDialog(page).locator("footer ha-button")).toHaveText([
    "Close",
  ]);
});

test("an installed version that nobody can read is replaced", async ({
  page,
}) => {
  await openPackages(page);
  await copyByHand(page, washing({ version: "", author: "" }));
  await choose(page, fileOf(washing()));

  await expect(packageDialog(page)).toContainText("Installed: unknown");
  await expect(packageDialog(page)).not.toContainText("Author until now");
  await press(page, "Replace");
  await expect(card(page, "washing-machine")).toContainText("Version 1.1.0");
});

test("a checkout is not replaced", async ({ page }) => {
  await openPackages(page);
  await copyByHand(page, washing({ isCheckout: true }));
  await choose(page, fileOf(washing({ version: "2.0.0" })));

  await expect(packageDialog(page)).toContainText(
    "/config/opendisplay_studio/widgets/washing_machine"
  );
  await expect(packageDialog(page).locator("footer ha-button")).toHaveText([
    "Close",
  ]);
});

test("a second question names what would break, and the answer what did", async ({
  page,
}) => {
  await openPackages(page);
  await install(page, washing());
  await choose(page, fileOf(washing({ version: "2.0.0", breaks: ["demo"] })));
  await press(page, "Update");

  const dialog = packageDialog(page).getByRole("dialog");
  await expect(dialog).toHaveAccessibleName(
    "Install “Washing machine” anyway?"
  );
  await expect(dialog.getByRole("listitem")).toHaveText(["Kitchen display"]);
  await expect.poll(() => focusedText(page)).toBe("Cancel");
  await press(page, "Cancel");
  await expect(card(page, "washing-machine")).toContainText("Version 1.1.0");

  await choose(page, fileOf(washing({ version: "2.0.0", breaks: ["demo"] })));
  await press(page, "Update");
  await press(page, "Install anyway");

  await expect(result(page)).toContainText("updated to version 2.0.0");
  await expect(result(page)).toContainText("Kitchen display");
  await page.getByRole("button", { name: "Back to dashboards" }).click();
  await expect(page.locator("ods-broken-card")).toHaveCount(1);
});

test("a package is removed after a question", async ({ page }) => {
  await openPackages(page);
  await install(page, washing());

  await page.getByRole("button", { name: "Remove Washing machine" }).click();
  await expect(packageDialog(page).getByRole("dialog")).toHaveAccessibleName(
    "Remove “Washing machine”?"
  );
  await expect.poll(() => focusedText(page)).toBe("Cancel");
  await page.keyboard.press("Escape");
  await expect(card(page, "washing-machine")).toBeVisible();
  expect(await callCount(page, REMOVE)).toBe(0);
  await page.getByRole("button", { name: "Remove Washing machine" }).click();
  await press(page, "Remove");

  await expect(card(page, "washing-machine")).toHaveCount(0);
  await expect(result(page)).toContainText("“Washing machine” is removed.");
  // The card was far below, and its button is gone.
  await expect(result(page)).toBeInViewport();
  await expect(result(page)).toBeFocused();
  await page.waitForTimeout(A_WHILE);
  expect(await callCount(page, LIST)).toBe(0);
});

test("a package in use names the dashboards, which keep their settings", async ({
  page,
}) => {
  await openPackages(page);
  await install(page, washing());
  await useInKitchen(page);
  await page.getByRole("button", { name: "Remove Washing machine" }).click();
  await press(page, "Remove");

  const dialog = packageDialog(page);
  await expect(dialog).toContainText("placeholder");
  await expect(dialog.getByRole("listitem")).toHaveText(["Kitchen display"]);
  expect(await lastCall(page, REMOVE)).toMatchObject({ force: false });
  await press(page, "Remove anyway");

  await expect(card(page, "washing-machine")).toHaveCount(0);
  expect(await lastCall(page, REMOVE)).toMatchObject({
    folder: "washing_machine",
    force: true,
  });
});

test("a package that an integration brings too cannot come back", async ({
  page,
}) => {
  await openPackages(page);
  await copyByHand(page, washing({ comesWith: "Acme Solar" }));
  await useInKitchen(page);
  await page.getByRole("button", { name: "Remove Washing machine" }).click();
  await press(page, "Remove");

  const dialog = packageDialog(page);
  await expect(dialog).toContainText("The integration “Acme Solar” brings");
  await expect(dialog).toContainText("cannot add the package again");
  await expect(dialog).not.toContainText("until you add");
  await expect(dialog.getByRole("listitem")).toHaveText(["Kitchen display"]);
});

test("a package that did not load can be removed", async ({ page }) => {
  await openPackages(page);
  await page.evaluate(() => window.__ODS_E2E__.installPackage("broken"));
  await page.getByRole("button", { name: "Reload widgets" }).click();
  const broken = page.locator('ods-settings-widgets li[data-folder="broken"]');
  await expect(broken).toContainText("unsupported widget API 2");

  await broken.getByRole("button", { name: "Remove broken" }).click();
  await press(page, "Remove");

  await expect(broken).toHaveCount(0);
  expect(await lastCall(page, REMOVE)).toMatchObject({ folder: "broken" });
});

test("the packages of an integration have its name and no bin", async ({
  page,
}) => {
  await openPackages(page);
  await page.evaluate(() => {
    window.__ODS_E2E__.installPackage("acme");
    window.__ODS_E2E__.installPackage("hello");
  });
  await page.getByRole("button", { name: "Reload widgets" }).click();
  const solar = card(page, "acme-solar-today");
  const roof = page.locator('li[data-folder="acme_solar_roof"]');

  await expect(solar).toContainText("Acme Solar");
  await expect(solar).not.toContainText("Yours");
  await expect(solar).not.toContainText("Built in");
  await expect(roof).toContainText("From Acme Solar: No module named roof");
  for (const entry of [solar, roof]) {
    await expect(entry.getByRole("button")).toHaveCount(0);
  }
  const hello = card(page, "hello-world");
  await expect(hello.getByRole("button", { name: /^Remove/ })).toBeVisible();

  await page.getByRole("button", { name: "Back to dashboards" }).click();
  await openDashboard(page, "Kitchen display");
  await expect(libraryItem(page, "Hello world")).toContainText("user");
  await expect(libraryItem(page, "Solar today")).toBeVisible();
  await expect(libraryItem(page, "Solar today")).not.toContainText("user");
});

test("a package that is installed and did not load is no failure", async ({
  page,
}) => {
  await openPackages(page);
  await choose(
    page,
    fileOf(washing({ failsInPlace: "No module named washing" }))
  );
  await press(page, "Install");

  await expect(result(page)).toContainText(
    "“Washing machine” is installed, but it did not load."
  );
  await expect(result(page)).toContainText("No module named washing");
  await expect(result(page)).not.toContainText("was not installed");
  // The panel hears of the package by itself, now that no dialog is in the way.
  await expect(page.locator('li[data-folder="washing_machine"]')).toBeVisible();
});

test("a slow installation shows that it works and takes no second click", async ({
  page,
}) => {
  await openPackages(page);
  await onCommand(page, INSTALL, "wait");
  await choose(page, fileOf(washing()));
  await press(page, "Install");

  const dialog = packageDialog(page);
  await expect(dialog.getByRole("status")).toContainText("is being installed");
  await expect(dialog.locator("footer ha-button")).toHaveText([
    "Close",
    "Install",
  ]);
  await expect(dialog.locator("footer ha-button").last()).toBeDisabled();
  await expect.poll(() => focusedText(page)).toBe("Close");
  await dialog.locator("footer ha-button").last().click({ force: true });
  await page.keyboard.press("Escape");

  await expect(dialog).toHaveCount(0);
  await expect(page.locator("ods-settings-widgets .working")).toContainText(
    "is being installed"
  );
  // Nothing else begins meanwhile.
  await choose(page, fileOf(washing({ id: "other" })));
  await expect(dialog).toHaveCount(0);
  await finishCommands(page, INSTALL);

  await expect(result(page)).toContainText("“Washing machine” is installed.");
  expect(await callCount(page, INSTALL)).toBe(1);
  expect(await callCount(page, REVIEW)).toBe(1);
});

test("who goes on to a dashboard is told there, and is not disturbed", async ({
  page,
}) => {
  await openPackages(page);
  await onCommand(page, INSTALL, "wait");
  await choose(page, fileOf(washing()));
  await press(page, "Install");
  await press(page, "Close");
  await page.getByRole("button", { name: "Back to dashboards" }).click();
  await openDashboard(page, "Kitchen display");
  const search = page.locator("ods-library").getByRole("searchbox");
  await search.fill("Washing");

  await finishCommands(page, INSTALL);

  await expect(page.getByText("“Washing machine” is installed.")).toBeVisible();
  await expect(libraryItem(page, "Washing machine")).toBeVisible();
  await expect(search).toHaveValue("Washing");
});

test("after a lost connection Studio does not guess, and hears of it", async ({
  page,
}) => {
  await openPackages(page);
  await onCommand(page, INSTALL, "lose");
  await choose(page, fileOf(washing()));
  await press(page, "Install");

  await expect(result(page)).toContainText("does not know");
  await expect(card(page, "washing-machine")).toBeVisible();
});

test("a second page hears of it, and is told when it was too late", async ({
  page,
}) => {
  await openPackages(page);
  const other = await page.context().newPage();
  await openPackages(other);
  await choose(page, fileOf(washing({ version: "1.2.0" })));
  await install(other, washing());

  await press(page, "Install");
  await expect(packageDialog(page)).toContainText("changed meanwhile");
  await expect(packageDialog(page)).toContainText("Installed: 1.1.0");
  await press(page, "Update");
  await expect(card(page, "washing-machine")).toContainText("Version 1.2.0");
  await expect(card(other, "washing-machine")).toContainText("Version 1.2.0");

  await other.getByRole("button", { name: "Remove Washing machine" }).click();
  await press(other, "Remove");
  await expect(card(page, "washing-machine")).toHaveCount(0);
});

test("a panel opened later has it too", async ({ page }) => {
  await openGallery(page);
  await openPackages(page);
  await install(page, washing());
  await page.locator('ods-settings [data-tab="fonts"]').click();
  await page.locator('ods-settings [data-tab="widgets"]').click();

  await expect(card(page, "washing-machine")).toBeVisible();
});

test("long names and many dashboards fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openPackages(page);
  const long = washing({
    name: "Waschmaschinenrestlaufzeitanzeige".repeat(3),
    author: "Donaudampfschifffahrtsgesellschaft".repeat(3),
  });
  await choose(page, fileOf(long));
  const overflows = () =>
    page.evaluate(() => {
      const wide = (root: ParentNode): boolean =>
        [...root.querySelectorAll("*")].some(
          (one) =>
            one.getBoundingClientRect().right > window.innerWidth + 0.5 ||
            (one.shadowRoot !== null && wide(one.shadowRoot))
        );
      const dialog = document
        .querySelector("ods-app")
        ?.shadowRoot?.querySelector("ods-settings");
      return wide(dialog?.shadowRoot ?? document);
    });
  expect(await overflows()).toBe(false);
  await expect(packageDialog(page).locator("footer")).toBeInViewport();
  await press(page, "Cancel");

  await onCommand(page, INSTALL, {
    code: "dashboards_would_break",
    translation_placeholders: {
      dashboards: Array.from({ length: 60 }, (_, index) => ({
        id: String(index),
        name: `Dashboard ${index} ${"with a long name ".repeat(4)}`,
      })),
      templates: [{ id: "t", name: "Header" }],
      widgets: [{ id: "w", name: "Dryer" }],
    },
  });
  await choose(page, fileOf(long));
  await press(page, "Install");

  await expect(packageDialog(page).getByRole("listitem")).toHaveCount(62);
  await expect(packageDialog(page).locator("footer")).toBeInViewport();
  expect(await overflows()).toBe(false);
});

test("a double click answers one question and not the next one", async ({
  page,
}) => {
  await openPackages(page);
  await install(page, washing());
  await choose(page, fileOf(washing({ version: "2.0.0", breaks: ["demo"] })));
  await packageDialog(page)
    .getByRole("button", { name: "Update", exact: true })
    .dblclick();

  await expect(packageDialog(page)).toContainText("Kitchen display");
  await page.waitForTimeout(A_WHILE);
  await expect(packageDialog(page)).toContainText("Kitchen display");
  await expect(card(page, "washing-machine")).toContainText("Version 1.1.0");
});

test("two files at once are refused in one clean sentence", async ({
  page,
}) => {
  await openPackages(page);
  await page
    .locator("ods-settings-widgets ods-file-drop .drop")
    .evaluate((area) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(["PK"], "a.zip"));
      dataTransfer.items.add(new File(["PK"], "b.zip"));
      area.dispatchEvent(new DragEvent("drop", { dataTransfer }));
    });

  await expect(result(page).locator("strong")).toHaveText(
    "Add one package at a time."
  );
  expect(await callCount(page, REVIEW)).toBe(0);
});

test("a mistake of Studio does not promise that nothing changed", async ({
  page,
}) => {
  await openPackages(page);
  await onCommand(page, INSTALL, { code: "unknown_error" });
  await choose(page, fileOf(washing()));
  await press(page, "Install");

  await expect(result(page)).toContainText("does not know whether");
  await expect(result(page)).toContainText("Reason:");
  await expect(result(page)).not.toContainText("Nothing has changed");
  await expect(result(page)).not.toContainText("connection");
});

test("a file that cannot be read is no silence of Home Assistant", async ({
  page,
}) => {
  await openPackages(page);
  await page.evaluate(() => {
    Blob.prototype.arrayBuffer = () =>
      Promise.reject(new DOMException("gone", "NotReadableError"));
  });
  await choose(page, fileOf(washing()));

  await expect(result(page)).toContainText("The file could not be read");
  await expect(result(page)).not.toContainText("Home Assistant");
  expect(await callCount(page, REVIEW)).toBe(0);
});

test("the hint about a question goes with the question", async ({ page }) => {
  await openPackages(page);
  await install(page, washing());
  await onCommand(page, INSTALL, "wait");
  await choose(page, fileOf(washing({ version: "2.0.0", breaks: ["demo"] })));
  await press(page, "Update");
  await press(page, "Close");
  await page.locator('ods-settings [data-tab="fonts"]').click();
  await finishCommands(page, INSTALL);
  const hint = page.getByText("Studio has a question about");
  await expect(hint).toBeVisible();

  await page.locator('ods-settings [data-tab="widgets"]').click();
  await expect(packageDialog(page)).toContainText("Kitchen display");
  await press(page, "Cancel");

  await expect(hint).toHaveCount(0);
});

test("the heading asks nothing while the work runs", async ({ page }) => {
  await openPackages(page);
  await onCommand(page, INSTALL, "wait");
  await choose(page, fileOf(washing()));
  await press(page, "Install");

  await expect(packageDialog(page).getByRole("dialog")).toHaveAccessibleName(
    "“Washing machine” is being installed…"
  );
  await finishCommands(page, INSTALL);
});

test("the result has the name that the Library shows", async ({ page }) => {
  await openPackages(page);
  await install(page, washing({ translatedName: "Laundry" }));

  await expect(card(page, "washing-machine")).toContainText("Laundry");
  await expect(result(page)).toContainText("“Laundry” is installed.");
});
