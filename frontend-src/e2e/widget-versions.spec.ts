import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  importFile,
  lastCall,
  onCommand,
  openDashboard,
  openGallery,
} from "./helpers";

/**
 * A widget comes in a new version while a dashboard is open. Version 2.0.0 of Notice calls
 * its option Headline, which was Message before.
 */

const MIGRATE = "opendisplay_studio/migrate_widgets";
const PREVIEW = "opendisplay_studio/compose_preview";
const DEVICES = "opendisplay_studio/list_devices";
const UPDATE = "opendisplay_studio/update_dashboard";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: "Design" | "YAML") =>
  page
    .getByRole("navigation", { name: "Dashboard view" })
    .getByRole("button", { name, exact: true });
const undo = (page: Page) => button(page, "Undo");
const redo = (page: Page) => button(page, "Redo");
const save = (page: Page) => button(page, "Save");
const message = (page: Page) => page.getByLabel("Message", { exact: true });
const headline = (page: Page) => page.getByLabel("Headline", { exact: true });
const yaml = (page: Page) =>
  page.getByRole("textbox", { name: "Dashboard YAML" });
const row = (page: Page, name: string) =>
  page.locator(".layer-row").filter({ hasText: name });

const notConverted = (page: Page) =>
  page.getByText("You can change its settings once it is converted.");

const uninstall = (page: Page) =>
  page.evaluate(() => {
    window.__ODS_E2E__.uninstallPackage("notice");
    window.__ODS_E2E__.uninstallPackage("notice-2");
  });

const install = (page: Page, name: "notice" | "notice-2") =>
  page.evaluate(
    (packageName) => window.__ODS_E2E__.installPackage(packageName),
    name
  );

const reload = async (page: Page) => {
  const type = "opendisplay_studio/reload_widgets";
  const before = await callCount(page, type);
  // An Inklet that is not installed offers it too.
  await button(page, "Reload widgets").first().click();
  await expect.poll(() => callCount(page, type)).toBe(before + 1);
};

const reloadFromSettings = async (page: Page) => {
  await button(page, "Open settings").click();
  await page.getByRole("tab", { name: "Widgets" }).click();
  await reload(page);
  await button(page, "Back to dashboards").click();
};

/** Puts the new version in place while the editor is open. */
const update = async (page: Page) => {
  await install(page, "notice-2");
  await reload(page);
};

/** Stores a notice of version 1.0.0 in a container of the kitchen, and opens it. */
const openStored = async (page: Page, text: string) => {
  await page.evaluate((stored) => {
    const state = { locked: false, hidden: false };
    window.__ODS_E2E__.saveElsewhere("demo", {
      items: [
        {
          ...state,
          id: "box",
          name: "Box",
          kind: "container",
          x: 100,
          y: 50,
          width: 400,
          height: 300,
          grouped: false,
          background: null,
          children: [
            {
              ...state,
              id: "notice",
              name: "Hall notice",
              kind: "widget",
              widget: {
                type: "notice",
                version: "1.0.0",
                sources: {},
                options: { message: stored },
              },
              frame: { x: 20, y: 20, width: 200, height: 100 },
              layout: { padding: 0 },
            },
          ],
        },
      ],
    });
  }, text);
  await reloadFromSettings(page);
  await openDashboard(page, "Kitchen display");
  await row(page, "Hall notice").click();
};

const openWithNotice = async (page: Page, text = "Door open") => {
  await openGallery(page);
  await install(page, "notice");
  await openStored(page, text);
  await expect(message(page)).toHaveValue(text);
};

/** The widgets in a dashboard as JSON, at any depth. */
const noticesIn = (dashboard: unknown): unknown[] => {
  const found: unknown[] = [];
  JSON.stringify(dashboard, (_key, value: unknown) => {
    if (typeof value === "object" && value !== null && "options" in value) {
      found.push(value);
    }
    return value;
  });
  return found;
};

const version2 = (text: string) => ({
  type: "notice",
  version: "2.0.0",
  sources: {},
  options: { headline: text },
});

/** What the editor has now, as it asks for the next picture of it. */
const openNotices = async (page: Page) =>
  noticesIn((await lastCall(page, PREVIEW))?.dashboard);

const storedNotices = async (page: Page) =>
  noticesIn(
    (await page.evaluate(() => window.__ODS_E2E__.dashboards())).find(
      ({ id }) => id === "demo"
    )
  );

const saveAll = async (page: Page) => {
  await save(page).click();
  await expect(save(page)).toBeDisabled();
};

test("an open dashboard goes on with the new version, also past the reload", async ({
  page,
}) => {
  await openWithNotice(page);
  await message(page).fill("Window open");
  await message(page).blur();
  await expect(save(page)).toBeEnabled();

  await update(page);
  await expect(headline(page)).toHaveValue("Window open");
  await expect(message(page)).toHaveCount(0);
  const asked = await callCount(page, MIGRATE);

  await headline(page).fill("Garage open");
  await headline(page).blur();
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Window open");
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Door open");
  await expect(undo(page)).toBeDisabled();
  // The steps were converted with the dashboard, so undo does not wait for the backend.
  expect(await callCount(page, MIGRATE)).toBe(asked);
  await redo(page).click();
  await redo(page).click();
  await expect(headline(page)).toHaveValue("Garage open");
  await expect(redo(page)).toBeDisabled();

  await saveAll(page);
  expect(noticesIn((await lastCall(page, UPDATE))?.dashboard)).toEqual([
    version2("Garage open"),
  ]);
  expect(await storedNotices(page)).toEqual([version2("Garage open")]);
});

test("the picture is drawn again after the conversion", async ({ page }) => {
  await openWithNotice(page);
  await onCommand(page, MIGRATE, "late");
  await update(page);
  await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
  expect(await openNotices(page)).not.toEqual([version2("Door open")]);

  // Nothing else is changed, so no edit asks for a picture.
  await finishCommands(page);
  await expect.poll(() => openNotices(page)).toEqual([version2("Door open")]);
  await expect(undo(page)).toBeDisabled();
});

test("the steps that redo brings back are converted too", async ({ page }) => {
  await openWithNotice(page);
  await message(page).fill("Window open");
  await message(page).blur();
  await undo(page).click();

  await update(page);
  await expect(headline(page)).toHaveValue("Door open");
  await redo(page).click();

  await expect(headline(page)).toHaveValue("Window open");
});

test("a dashboard without changes still has none, and its YAML is untouched", async ({
  page,
}) => {
  await openWithNotice(page);
  await update(page);
  await expect(headline(page)).toHaveValue("Door open");

  await expect(save(page)).toBeDisabled();
  await expect(undo(page)).toBeDisabled();
  await tab(page, "YAML").click();
  await expect(yaml(page)).toHaveValue(/headline: Door open/);
  await expect(button(page, "Apply")).toBeDisabled();
  await tab(page, "Design").click();
  await expect(page.locator("ods-confirm-dialog")).toHaveCount(0);
});

test("the YAML tab that is open follows the conversion", async ({ page }) => {
  await openWithNotice(page);
  await onCommand(page, MIGRATE, "late");
  await update(page);
  await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
  await tab(page, "YAML").click();
  await expect(yaml(page)).toHaveValue(/message: Door open/);

  await finishCommands(page);
  await expect(yaml(page)).toHaveValue(/headline: Door open/);
  await expect(button(page, "Apply")).toBeDisabled();

  await tab(page, "Design").click();
  await expect(headline(page)).toHaveValue("Door open");
  await expect(save(page)).toBeDisabled();
});

test("a draft typed while the widgets are converted keeps every letter", async ({
  page,
}) => {
  await openWithNotice(page);
  await onCommand(page, MIGRATE, "late");
  await update(page);
  await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
  await tab(page, "YAML").click();
  const text = (await yaml(page).inputValue()).replace("Door open", "Typed");
  await yaml(page).fill(text);

  await finishCommands(page);
  await page.waitForTimeout(100);

  await expect(yaml(page)).toHaveValue(text);
  await button(page, "Apply").click();
  await expect(headline(page)).toHaveValue("Typed");
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Door open");
});

test("an edit made while the answer is on its way is converted and not lost", async ({
  page,
}) => {
  await openWithNotice(page);
  await onCommand(page, MIGRATE, "late");
  await update(page);
  await expect.poll(() => callCount(page, MIGRATE)).toBe(1);

  // Until it is converted, a widget has the fields of its own version.
  await message(page).fill("Typed meanwhile");
  await message(page).blur();
  await finishCommands(page);

  await expect(headline(page)).toHaveValue("Typed meanwhile");
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Door open");
  await expect(undo(page)).toBeDisabled();
  await redo(page).click();
  await saveAll(page);
  expect(await storedNotices(page)).toEqual([version2("Typed meanwhile")]);
});

test("a late answer changes nothing in another dashboard", async ({ page }) => {
  await openWithNotice(page);
  await onCommand(page, MIGRATE, "late");
  await update(page);
  await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
  await button(page, "Dashboards").click();
  await openDashboard(page, "Hallway overview");
  await expect(save(page)).toBeDisabled();
  const before = await lastCall(page, PREVIEW);

  await finishCommands(page);
  await page.waitForTimeout(100);

  await expect(save(page)).toBeDisabled();
  await expect(undo(page)).toBeDisabled();
  await tab(page, "YAML").click();
  await expect(yaml(page)).not.toHaveValue(/notice/);
  expect(await lastCall(page, PREVIEW)).toEqual(before);
});

test("a save on its way leaves no unsaved changes after the conversion", async ({
  page,
}) => {
  await openWithNotice(page);
  await message(page).fill("Window open");
  await message(page).blur();
  await onCommand(page, UPDATE, "late");
  await save(page).click();
  await expect.poll(() => callCount(page, UPDATE)).toBe(1);

  await update(page);
  await expect(headline(page)).toHaveValue("Window open");
  await finishCommands(page);

  await expect(save(page)).toHaveText("Save");
  await expect(save(page)).toBeDisabled();
  await expect(headline(page)).toHaveValue("Window open");
});

test("a drag that Escape takes back does not bring back the old version", async ({
  page,
}) => {
  await openWithNotice(page);
  await onCommand(page, MIGRATE, "late");
  await update(page);
  await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
  const box = await page
    .locator('.selection[data-item-id="notice"]')
    .boundingBox();
  if (!box) throw new Error("The widget is not on the canvas");
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 80, { steps: 4 });
  await finishCommands(page);
  await page.mouse.move(box.x + 90, box.y + 90, { steps: 2 });
  await page.keyboard.press("Escape");
  await page.mouse.up();

  await expect(headline(page)).toHaveValue("Door open");
  await expect(save(page)).toBeDisabled();
  await expect(undo(page)).toBeDisabled();
});

test("a drag that ends after the conversion can be undone", async ({
  page,
}) => {
  await openWithNotice(page);
  await onCommand(page, MIGRATE, "late");
  await update(page);
  await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
  const box = await page
    .locator('.selection[data-item-id="notice"]')
    .boundingBox();
  if (!box) throw new Error("The widget is not on the canvas");
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await finishCommands(page);
  await expect(headline(page)).toHaveValue("Door open");
  await page.mouse.move(box.x + 80, box.y + 80, { steps: 4 });
  await page.mouse.up();

  await expect(headline(page)).toHaveValue("Door open");
  await undo(page).click();
  await expect(headline(page)).toHaveValue("Door open");
  await expect(undo(page)).toBeDisabled();
});

test("an edit of one of two identical widgets leaves the other alone, also after undo", async ({
  page,
}) => {
  await openWithNotice(page);
  const text = message(page);
  await text.fill("Window open");
  await text.blur();
  await row(page, "Hall notice").click();
  await page.keyboard.press("ControlOrMeta+d");
  await expect(row(page, "notice_2")).toBeVisible();
  await update(page);
  await expect(headline(page)).toHaveValue("Window open");

  await headline(page).fill("Garage open");
  await headline(page).blur();
  await expect
    .poll(() => openNotices(page))
    .toEqual([version2("Window open"), version2("Garage open")]);

  await undo(page).click();
  await undo(page).click();
  await redo(page).click();
  await expect
    .poll(() => openNotices(page))
    .toEqual([version2("Window open"), version2("Window open")]);
  await row(page, "notice_2").click();
  await headline(page).fill("Roof open");
  await headline(page).blur();
  await expect
    .poll(() => openNotices(page))
    .toEqual([version2("Window open"), version2("Roof open")]);
});

test("what was copied before the reload is pasted in its new form", async ({
  page,
}) => {
  await openWithNotice(page);
  await page.keyboard.press("Escape");
  await row(page, "Hall notice").click();
  await page.keyboard.press("ControlOrMeta+c");
  await update(page);
  await expect(headline(page)).toHaveValue("Door open");

  await page.keyboard.press("ControlOrMeta+v");

  await expect(row(page, "notice_2")).toBeVisible();
  await expect(headline(page)).toHaveValue("Door open");
  await expect
    .poll(() => openNotices(page))
    .toEqual([version2("Door open"), version2("Door open")]);
  await undo(page).click();
  await expect(undo(page)).toBeDisabled();
});

test.describe("a stored clipboard of an older version", () => {
  const openLater = async (page: Page, text: string) => {
    await openWithNotice(page, text);
    await row(page, "Hall notice").click();
    await page.keyboard.press("ControlOrMeta+c");
    // As on another day: only what the browser stored is left.
    await openGallery(page);
    await install(page, "notice-2");
    await reloadFromSettings(page);
    await openDashboard(page, "Kitchen display");
    await expect(page.locator(".layer-row")).toHaveCount(1);
  };

  test("is converted when it is pasted, in one undo step", async ({ page }) => {
    await openLater(page, "Door open");

    await page.keyboard.press("ControlOrMeta+v");

    await expect(headline(page)).toHaveValue("Door open");
    await expect
      .poll(async () => (await openNotices(page)).at(-1))
      .toEqual(version2("Door open"));
    await undo(page).click();
    await expect(page.locator(".layer-row")).toHaveCount(1);
    await expect(undo(page)).toBeDisabled();
  });

  test("is not pasted into a dashboard that was opened meanwhile", async ({
    page,
  }) => {
    await openLater(page, "Door open");
    await onCommand(page, MIGRATE, "late");
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
    await button(page, "Dashboards").click();
    await openDashboard(page, "Hallway overview");
    const rows = await page.locator(".layer-row").count();

    await finishCommands(page);
    await page.waitForTimeout(100);

    await expect(page.locator(".layer-row")).toHaveCount(rows);
    await expect(save(page)).toBeDisabled();
  });

  const elsewhere: Array<[string, (page: Page) => Promise<void>]> = [
    ["the YAML", (page) => tab(page, "YAML").click()],
    [
      "the settings",
      (page) => page.getByRole("button", { name: /^Dashboard set/ }).click(),
    ],
  ];
  for (const [name, goOn] of elsewhere) {
    test(`is not pasted behind ${name}`, async ({ page }) => {
      await openLater(page, "Door open");
      await onCommand(page, MIGRATE, "late");
      await page.keyboard.press("ControlOrMeta+v");
      await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
      await goOn(page);
      await expect(
        yaml(page).or(page.getByRole("dialog", { name: "Dashboard settings" }))
      ).toBeVisible();

      await finishCommands(page);
      await page.waitForTimeout(100);

      await expect(
        page.locator("ods-header ha-button").filter({ hasText: "Save" })
      ).toBeDisabled();
    });
  }

  const dialogs: Array<[string, RegExp, string]> = [
    ["settings", /^Dashboard set/, "Dashboard settings"],
    ["a trial", /^Try another display$/, "Try on another display"],
  ];
  for (const [name, opener, title] of dialogs) {
    test(`is not pasted behind ${name} that was asked for before`, async ({
      page,
    }) => {
      await openLater(page, "Door open");
      await onCommand(page, MIGRATE, "late");
      await onCommand(page, DEVICES, "late");
      const asked = await callCount(page, DEVICES);
      await page.getByRole("button", { name: opener }).click();
      await expect.poll(() => callCount(page, DEVICES)).toBe(asked + 1);
      await page.keyboard.press("ControlOrMeta+v");
      await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
      await finishCommands(page, DEVICES);
      await expect(page.getByRole("dialog", { name: title })).toBeVisible();

      await finishCommands(page, MIGRATE);
      await page.waitForTimeout(100);

      await expect(
        page.locator("ods-header ha-button").filter({ hasText: "Save" })
      ).toBeDisabled();
    });
  }

  /** Pastes with the answer held back, and presses the pointer on the widget. */
  const pasteAndGrab = async (page: Page) => {
    await openLater(page, "Door open");
    await onCommand(page, MIGRATE, "late");
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
    await page.locator(".layer-row").click();
    const box = await page.locator(".selection.selected").boundingBox();
    if (!box) throw new Error("The widget is not on the canvas");
    const grabbed = { x: box.x + box.width - 20, y: box.y + box.height - 20 };
    await page.mouse.move(grabbed.x, grabbed.y);
    await page.mouse.down();
    return async (distance: number) =>
      page.mouse.move(grabbed.x + distance, grabbed.y, { steps: 4 });
  };

  const answerDuring = async (page: Page) => {
    await finishCommands(page);
    await page.waitForTimeout(100);
    await expect(page.locator(".layer-row")).toHaveCount(1);
  };

  test("waits for the end of a drag, which stays one undo step", async ({
    page,
  }) => {
    const drag = await pasteAndGrab(page);
    await drag(40);
    await answerDuring(page);
    await drag(80);
    await page.mouse.up();

    await expect(headline(page)).toHaveValue("Door open");
    await expect(page.locator(".layer-row")).toHaveCount(2);
    await undo(page).click();
    await expect(page.locator(".layer-row")).toHaveCount(1);
    await expect(undo(page)).toBeEnabled();
    await undo(page).click();
    await expect(undo(page)).toBeDisabled();
  });

  test("is pasted after a drag that Escape takes back", async ({ page }) => {
    const drag = await pasteAndGrab(page);
    await answerDuring(page);
    await drag(40);
    await page.keyboard.press("Escape");
    await page.mouse.up();

    await expect(headline(page)).toHaveValue("Door open");
    await expect(page.locator(".layer-row")).toHaveCount(2);
    await undo(page).click();
    await expect(page.locator(".layer-row")).toHaveCount(1);
    await expect(undo(page)).toBeDisabled();
  });

  test("is not pasted once its dashboard was left and opened again", async ({
    page,
  }) => {
    await openLater(page, "Door open");
    await onCommand(page, MIGRATE, "late");
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
    await button(page, "Dashboards").click();
    await openDashboard(page, "Kitchen display");

    await finishCommands(page);
    await page.waitForTimeout(100);

    await expect(page.locator(".layer-row")).toHaveCount(1);
    await expect(save(page)).toBeDisabled();
  });

  test("is not pasted once a file replaced the elements", async ({ page }) => {
    await openLater(page, "Door open");
    const file = JSON.stringify({
      format: "opendisplay-studio-dashboard",
      version: 2,
      dashboard: await page.evaluate(() => {
        const [kitchen] = window.__ODS_E2E__.dashboards();
        return { ...kitchen, items: [] };
      }),
    });
    await onCommand(page, MIGRATE, "late");
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
    await importFile(page, file);
    await page
      .locator("ods-import-dialog")
      .getByRole("button", { name: "Import", exact: true })
      .click();
    await expect(page.locator(".layer-row")).toHaveCount(0);

    await finishCommands(page);
    await page.waitForTimeout(100);

    await expect(page.locator(".layer-row")).toHaveCount(0);
  });

  test("is not pasted in its old form after a second reload", async ({
    page,
  }) => {
    await openLater(page, "Door open");
    await onCommand(page, MIGRATE, "late");
    await page.keyboard.press("ControlOrMeta+v");
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
    await reload(page);

    await finishCommands(page);

    await expect(
      page.getByText("Could not bring the widgets to their new version.")
    ).toBeVisible();
    await expect(page.locator(".layer-row")).toHaveCount(1);
    await expect(save(page)).toBeDisabled();
    await page.keyboard.press("ControlOrMeta+v");
    await expect(headline(page)).toHaveValue("Door open");
  });

  test("says why when it cannot be converted, and pastes nothing", async ({
    page,
  }) => {
    await openLater(page, "cannot be converted");

    await page.keyboard.press("ControlOrMeta+v");

    await expect(
      page.getByText("notice was not converted from 1.0.0 to 2.0.0")
    ).toBeVisible();
    await expect(page.locator(".layer-row")).toHaveCount(1);
    await expect(save(page)).toBeDisabled();
  });
});

test("a widget that got no answer keeps its fields until the next reload", async ({
  page,
}) => {
  await openWithNotice(page);
  await onCommand(page, MIGRATE, "drop");

  await update(page);

  await expect(
    page.getByText("Could not bring the widgets to their new version.")
  ).toBeVisible();
  await message(page).fill("Still here");
  await message(page).blur();
  await expect(headline(page)).toHaveValue("Still here");
  await undo(page).click();
  await expect(message(page)).toHaveValue("Door open");
  await reload(page);
  await expect(headline(page)).toHaveValue("Door open");
});

test("what arrived is used when a part of a big conversion fails", async ({
  page,
}) => {
  await openGallery(page);
  await install(page, "notice");
  await page.evaluate(() => {
    const items = Array.from({ length: 257 }, (_, index) => ({
      id: `n${index}`,
      name: `Notice ${index}`,
      kind: "widget" as const,
      locked: false,
      hidden: false,
      widget: {
        type: "notice",
        version: "1.0.0",
        sources: {},
        options: { message: `Text ${index}` },
      },
      frame: { x: 0, y: 0, width: 100, height: 50 },
      layout: { padding: 0 },
    }));
    window.__ODS_E2E__.saveElsewhere("demo", { items });
  });
  await reloadFromSettings(page);
  await openDashboard(page, "Kitchen display");
  await onCommand(page, MIGRATE, "drop");

  await update(page);
  await expect(
    page.getByText("Could not bring the widgets to their new version.")
  ).toBeVisible();

  await tab(page, "YAML").click();
  await expect(yaml(page)).toHaveValue(/message: Text 0\n/);
  await expect(yaml(page)).toHaveValue(/headline: Text 256\n/);
});

test.describe("a widget whose own version the panel never saw", () => {
  const openUnknown = async (page: Page, text: string) => {
    await openGallery(page);
    await openStored(page, text);
    await expect(page.getByText("is not installed")).toBeVisible();
  };

  test("can be edited once it is converted", async ({ page }) => {
    await openUnknown(page, "Door open");
    await onCommand(page, MIGRATE, "late");
    await update(page);
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);

    await expect(notConverted(page)).toBeVisible();
    await expect(headline(page)).toHaveCount(0);
    await finishCommands(page);

    await expect(headline(page)).toHaveValue("Door open");
    await expect(notConverted(page)).toHaveCount(0);
  });

  test("cannot be edited when its conversion fails", async ({ page }) => {
    await openUnknown(page, "cannot be converted");
    await update(page);
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);

    await expect(notConverted(page)).toBeVisible();
    await expect(headline(page)).toHaveCount(0);
  });
});

test.describe("undo after the package is gone again", () => {
  const remove = async (page: Page) => {
    await uninstall(page);
    await reload(page);
    await expect(page.getByText("is not installed")).toBeVisible();
  };
  const expectNewForm = async (page: Page) => {
    await tab(page, "YAML").click();
    await expect(yaml(page)).toHaveValue(/headline: Door open/);
    await expect(yaml(page)).not.toHaveValue(/message:/);
  };

  test("gives the converted form of a step", async ({ page }) => {
    await openWithNotice(page);
    await message(page).fill("Window open");
    await message(page).blur();
    await update(page);
    await expect(headline(page)).toHaveValue("Window open");
    await remove(page);

    await undo(page).click();

    await expectNewForm(page);
  });

  test("gives it also after a drag that began before the conversion", async ({
    page,
  }) => {
    await openWithNotice(page);
    await onCommand(page, MIGRATE, "late");
    await update(page);
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
    const box = await page
      .locator('.selection[data-item-id="notice"]')
      .boundingBox();
    if (!box) throw new Error("The widget is not on the canvas");
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down();
    await finishCommands(page);
    await expect(headline(page)).toHaveValue("Door open");
    await page.mouse.move(box.x + 80, box.y + 80, { steps: 4 });
    await page.mouse.up();
    await remove(page);

    await undo(page).click();

    await expectNewForm(page);
  });
});

test.describe("a container that stops arranging a widget of the old version", () => {
  const FREE = "opendisplay_studio/free_container";
  const layout = (page: Page) =>
    page.getByRole("combobox", { name: "Layout", exact: true });
  const makeAbsoluteLate = async (page: Page) => {
    await onCommand(page, FREE, "late");
    await layout(page).selectOption("Absolute");
    await expect.poll(() => callCount(page, FREE)).toBe(1);
  };

  test.beforeEach(async ({ page }) => {
    await openWithNotice(page);
    await row(page, "Box").click();
    await layout(page).selectOption("Row");
    await expect(layout(page)).toHaveValue("row");
  });

  test("ends when a reload brings the new version", async ({ page }) => {
    await makeAbsoluteLate(page);
    await update(page);
    await expect.poll(() => openNotices(page)).toEqual([version2("Door open")]);
    await finishCommands(page, FREE);
    await page.waitForTimeout(100);

    await expect(layout(page)).toHaveValue("row");
    await undo(page).click();
    await expect(undo(page)).toBeDisabled();
  });

  test("goes on when only the conversion comes in between", async ({
    page,
  }) => {
    await onCommand(page, MIGRATE, "late");
    await update(page);
    await expect.poll(() => callCount(page, MIGRATE)).toBe(1);
    await makeAbsoluteLate(page);
    await finishCommands(page, MIGRATE);
    await expect.poll(() => openNotices(page)).toEqual([version2("Door open")]);
    await finishCommands(page, FREE);

    await expect(layout(page)).toHaveValue("absolute");
    await expect.poll(() => openNotices(page)).toEqual([version2("Door open")]);
    await undo(page).click();
    await expect(layout(page)).toHaveValue("row");
    await undo(page).click();
    await expect(undo(page)).toBeDisabled();
    await row(page, "Hall notice").click();
    await expect(headline(page)).toHaveValue("Door open");
  });
});
