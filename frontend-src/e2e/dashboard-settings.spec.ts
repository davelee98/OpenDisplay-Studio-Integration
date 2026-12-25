import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  lastCall,
  libraryItem,
  onCommand,
  openDashboard,
  openDashboardMenu,
  openGallery,
  openKitchen,
  openWithWidgets,
} from "./helpers";

/**
 * The settings of the open dashboard: its name, language, clock and display. Everything in
 * the dialog is one change of the open dashboard, which is stored with Save.
 */

const CHANGE = "opendisplay_studio/change_display";
const UPDATE = "opendisplay_studio/update_dashboard";
const DEVICES = "opendisplay_studio/list_devices";
const FRAMES = "opendisplay_studio/layout_frames";
const SEND = "opendisplay_studio/send_to_device";
const PREVIEW = "opendisplay_studio/compose_preview";

const settingsButton = (page: Page) =>
  page
    .locator("ods-header")
    .getByRole("button", { name: "Dashboard settings" });

const settings = (page: Page) =>
  page.getByRole("dialog", { name: "Dashboard settings", exact: true });

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

const tab = (page: Page, name: "Design" | "YAML" | "ODL") =>
  page.locator("ods-header nav").getByRole("button", { name, exact: true });

const openSettings = async (page: Page): Promise<Locator> => {
  await settingsButton(page).click();
  await expect(settings(page)).toBeVisible();
  return settings(page);
};

const apply = async (page: Page) => {
  await settings(page)
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await expect(settings(page)).toHaveCount(0);
};

/** The second step of the dialog, with what the new display does not show or take. */
const review = (page: Page) =>
  page.getByRole("dialog", { name: "On the new display", exact: true });

/** Applies settings that the dialog asks about first. */
const applyReviewed = async (page: Page) => {
  await settings(page)
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await review(page)
    .getByRole("button", { name: "Apply", exact: true })
    .click();
  await expect(review(page)).toHaveCount(0);
};

const cancel = async (page: Page) => {
  await settings(page)
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await expect(settings(page)).toHaveCount(0);
};

const chooseMenuSettings = async (page: Page, name: string) => {
  const menu = await openDashboardMenu(page, name);
  await menu
    .getByRole("menuitem", { name: "Dashboard settings", exact: true })
    .click();
};

/** The devices Home Assistant has from now on, as sizes by id. */
const setDevices = (page: Page, sizes: Record<string, [number, number]>) =>
  page.evaluate((all) => window.__ODS_E2E__.resizeDevices(all), sizes);

const previewed = async (page: Page) =>
  (await lastCall(page, PREVIEW))?.dashboard as {
    name: string;
    language: string;
    timeFormat?: string;
    display: Record<string, unknown>;
    items: Array<Record<string, unknown>>;
  };

const view = (page: Page) =>
  page
    .locator(".canvas-viewport")
    .evaluate((element) => (element as HTMLElement).style.transform);

const saveButton = (page: Page) =>
  page.locator("ods-header").getByRole("button", { name: "Save", exact: true });

/** Until an answer that has just arrived is shown. */
const nextFrame = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))
  );

const canvasSize = (page: Page) => page.locator(".workspace-meta");

const hint = (page: Page) =>
  page.getByText("This dashboard no longer fits its display");

test("links an older dashboard to a device, and sends it there", async ({
  page,
}) => {
  await openGallery(page);
  await openDashboard(page, "Hallway overview");
  await expect(button(page, "Send to device")).toHaveCount(0);

  const dialog = await openSettings(page);
  await dialog.getByRole("radio", { name: /From device/ }).click();
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  await expect(dialog.getByRole("combobox", { name: "Palette" })).toHaveValue(
    "bw"
  );
  await applyReviewed(page);

  await expect(canvasSize(page)).toContainText("296 × 128 px");
  await expect(settingsButton(page)).toContainText(
    "296 × 128 · Kitchen e-paper"
  );
  expect(await lastCall(page, CHANGE)).toMatchObject({
    display: { deviceId: "kitchen", width: 296, height: 128, palette: "bw" },
  });
  await button(page, "Send to device").click();
  await expect(page.getByText("The picture is on the display")).toBeVisible();
  expect(await lastCall(page, SEND)).toMatchObject({
    dashboard: { display: { deviceId: "kitchen", width: 296, height: 128 } },
  });
});

test("moves to a predefined display, with its colors and those it has now", async ({
  page,
}) => {
  await openKitchen(page);
  const dialog = await openSettings(page);
  await dialog.getByRole("radio", { name: /Predefined display/ }).click();
  await dialog
    .getByRole("combobox", { name: "Display", exact: true })
    .selectOption("solum-2-6");
  const palette = dialog.getByRole("combobox", { name: "Palette" });
  await expect(palette.locator("option")).toHaveText([
    "Black / white",
    "Black / white / red / yellow",
    "Black / white / red",
  ]);
  await palette.selectOption("bwr");
  await applyReviewed(page);

  await expect(canvasSize(page)).toContainText("360 × 184 px");
  await expect(settingsButton(page)).toContainText("360 × 184");
  await expect
    .poll(async () => (await previewed(page)).display)
    .toMatchObject({ profileId: "solum-2-6", deviceId: null, palette: "bwr" });
});

test("Cancel and Escape change nothing", async ({ page }) => {
  await openKitchen(page);
  const previews = await callCount(page, PREVIEW);
  for (const leave of [
    () => cancel(page),
    () => page.keyboard.press("Escape"),
  ]) {
    const dialog = await openSettings(page);
    await dialog.getByLabel("Dashboard name").fill("Other");
    await dialog.getByRole("radio", { name: /Custom size/ }).click();
    await dialog.getByRole("spinbutton", { name: "Width" }).fill("640");
    await leave();

    await expect(dialog).toHaveCount(0);
    await expect(settingsButton(page)).toBeFocused();
    await expect(canvasSize(page)).toContainText("800 × 480 px");
    await expect(saveButton(page)).toBeDisabled();
  }
  expect(await callCount(page, CHANGE)).toBe(0);
  expect(await callCount(page, PREVIEW)).toBe(previews);
});

test("applying without a change is no change", async ({ page }) => {
  await openKitchen(page);
  await openSettings(page);
  await apply(page);

  await expect(saveButton(page)).toBeDisabled();
  await expect(button(page, "Undo")).toBeDisabled();
  expect(await callCount(page, CHANGE)).toBe(0);
});

test("one undo takes everything back, redo brings it again, and the view fits", async ({
  page,
}) => {
  await openKitchen(page);
  const before = await previewed(page);
  const viewBefore = await view(page);
  const dialog = await openSettings(page);
  await dialog.getByLabel("Dashboard name").fill("Shelf");
  await dialog.getByRole("combobox", { name: "Language" }).selectOption("de");
  await dialog
    .getByRole("combobox", { name: "Time format" })
    .selectOption("12");
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();
  await applyReviewed(page);

  await expect(canvasSize(page)).toContainText("128 × 296 px");
  await expect.poll(() => view(page)).not.toBe(viewBefore);
  const viewAfter = await view(page);
  await expect.poll(async () => (await previewed(page)).name).toBe("Shelf");
  const after = await previewed(page);
  expect(after).toMatchObject({ language: "de", timeFormat: "12" });
  expect(after.items).not.toEqual(before.items);

  await button(page, "Undo").click();
  await expect(canvasSize(page)).toContainText("800 × 480 px");
  await expect.poll(() => view(page)).toBe(viewBefore);
  await expect.poll(() => previewed(page)).toEqual(before);
  await expect(button(page, "Undo")).toBeDisabled();

  await button(page, "Redo").click();
  await expect(canvasSize(page)).toContainText("128 × 296 px");
  await expect.poll(() => view(page)).toBe(viewAfter);
  await expect.poll(() => previewed(page)).toEqual(after);
});

test("another display keeps how the picture is sent, also after undo", async ({
  page,
}) => {
  const sent = { ditherMode: "atkinson", refreshMode: "fast" };
  await openKitchen(page);
  await tab(page, "YAML").click();
  const text = page.getByRole("textbox", { name: "Dashboard YAML" });
  const yaml = await text.inputValue();
  await text.fill(
    yaml.replace(
      /^( +)mediaAsDesigned: false$/m,
      "$&\n$1ditherMode: atkinson\n$1refreshMode: fast"
    )
  );
  await button(page, "Apply").click();
  await expect
    .poll(async () => (await previewed(page)).display)
    .toMatchObject({ ...sent, width: 800 });

  const dialog = await openSettings(page);
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();
  await applyReviewed(page);

  await expect
    .poll(async () => (await previewed(page)).display)
    .toMatchObject({ ...sent, deviceId: "kitchen", width: 128 });
  expect(await lastCall(page, CHANGE)).toMatchObject({ display: sent });
  await button(page, "Send to device").click();
  await expect(page.getByText("The picture is on the display")).toBeVisible();
  expect(await lastCall(page, SEND)).toMatchObject({
    dashboard: { display: { ...sent, deviceId: "kitchen" } },
  });

  await button(page, "Undo").click();
  await expect
    .poll(async () => (await previewed(page)).display)
    .toMatchObject({ ...sent, width: 800 });
});

test("is stored with Save, not by the dialog", async ({ page }) => {
  await openKitchen(page);
  const dialog = await openSettings(page);
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  await applyReviewed(page);
  expect(await callCount(page, UPDATE)).toBe(0);

  await saveButton(page).click();
  await expect(saveButton(page)).toBeDisabled();
  await button(page, "Dashboards").click();
  await openDashboard(page, "Kitchen display");

  await expect(canvasSize(page)).toContainText("296 × 128 px");
  await expect(settingsButton(page)).toContainText("Kitchen e-paper");
});

test.describe("from the list", () => {
  test("opens the dashboard and then its settings", async ({ page }) => {
    await openGallery(page);
    await chooseMenuSettings(page, "Office status");

    await expect(settings(page)).toBeVisible();
    await cancel(page);
    await expect(
      page.locator("ods-header").getByLabel("Dashboard name")
    ).toHaveValue("Office status");
  });

  test("asks before unsaved changes of another dashboard are lost", async ({
    page,
  }) => {
    await openKitchen(page);
    await button(page, "Set Ready").click();
    await button(page, "Dashboards").click();

    page.once("dialog", (question) => question.dismiss());
    await chooseMenuSettings(page, "Office status");
    await expect(
      page.getByRole("heading", { name: "Dashboards", exact: true })
    ).toBeVisible();
    await expect(settings(page)).toHaveCount(0);

    page.once("dialog", (question) => question.accept());
    await chooseMenuSettings(page, "Office status");
    await expect(settings(page)).toBeVisible();
  });

  test("keeps the unsaved changes of the same dashboard", async ({ page }) => {
    await openKitchen(page);
    await button(page, "Set Ready").click();
    await button(page, "Dashboards").click();
    await chooseMenuSettings(page, "Kitchen display");

    await settings(page)
      .getByRole("combobox", { name: "Language" })
      .selectOption("pl");
    await apply(page);

    await expect(button(page, "Set Draft")).toBeVisible();
    await saveButton(page).click();
    await expect
      .poll(() => lastCall(page, UPDATE))
      .toMatchObject({
        dashboard: { status: "ready", language: "pl" },
      });
  });
});

test.describe("a device that is not there", () => {
  test("stays linked, and can be chosen again", async ({ page }) => {
    await openGallery(page);
    await setDevices(page, { kitchen: [296, 128] });
    await openDashboard(page, "Kitchen display");
    await expect(settingsButton(page)).toContainText("800 × 480");
    await expect(hint(page)).toHaveCount(0);

    const dialog = await openSettings(page);
    const devices = dialog.getByRole("combobox", { name: "Device" });
    await expect(devices.locator("option:checked")).toHaveText(
      "The display it has now, not available"
    );
    await devices.selectOption("kitchen");
    await devices.selectOption("hallway");
    await dialog.getByRole("combobox", { name: "Language" }).selectOption("de");
    await apply(page);

    expect(await callCount(page, CHANGE)).toBe(0);
    await expect.poll(async () => (await previewed(page)).language).toBe("de");
    expect((await previewed(page)).display).toMatchObject({
      deviceId: "hallway",
      width: 800,
      height: 480,
      palette: "bwr",
    });
  });
});

test("a size of one's own cuts the link to the device at once", async ({
  page,
}) => {
  await openKitchen(page);
  const dialog = await openSettings(page);
  await dialog.getByRole("radio", { name: /Custom size/ }).click();
  await apply(page);

  await expect(button(page, "Send to device")).toHaveCount(0);
  await expect(canvasSize(page)).toContainText("800 × 480 px");
});

test.describe("a display that was turned", () => {
  const TURNED = { hallway: [480, 800] } as Record<string, [number, number]>;

  test("is told in every tab, and its size is one press away", async ({
    page,
  }) => {
    await openGallery(page);
    await setDevices(page, TURNED);
    await openDashboard(page, "Kitchen display");
    for (const name of ["YAML", "ODL", "Design"] as const) {
      await tab(page, name).click();
      await expect(hint(page)).toBeVisible();
    }
    await expect(saveButton(page)).toBeDisabled();

    await button(page, "Change display").click();
    await settings(page)
      .getByRole("button", { name: "Use 480 × 800", exact: true })
      .click();
    await apply(page);

    await expect(canvasSize(page)).toContainText("480 × 800 px");
    await expect(hint(page)).toHaveCount(0);
    await button(page, "Undo").click();
    await expect(hint(page)).toBeVisible();
  });

  test("is not told of a dashboard that fits, or has no device", async ({
    page,
  }) => {
    await openKitchen(page);
    await expect(settingsButton(page)).toContainText("Hallway display");
    await expect(hint(page)).toHaveCount(0);
    await button(page, "Dashboards").click();
    await setDevices(page, TURNED);
    await openDashboard(page, "Office status");
    await expect(hint(page)).toHaveCount(0);
  });
});

test.describe("in the text tabs", () => {
  test("settles an edited YAML first", async ({ page }) => {
    await openKitchen(page);
    await tab(page, "YAML").click();
    const text = page.getByRole("textbox", { name: "Dashboard YAML" });
    const edited = (await text.inputValue()).replace(
      "name: Kitchen display",
      "name: From YAML"
    );
    await text.fill(edited);
    await settingsButton(page).click();
    const question = page.locator("ods-confirm-dialog");
    await question.getByRole("button", { name: "Keep editing" }).click();
    await expect(settings(page)).toHaveCount(0);
    await expect(text).toHaveValue(edited);

    await settingsButton(page).click();
    await question.getByRole("button", { name: "Apply" }).click();
    await expect(settings(page).getByLabel("Dashboard name")).toHaveValue(
      "From YAML"
    );
    await settings(page)
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await applyReviewed(page);

    await expect(text).toHaveValue(/width: 296/);
    await page.keyboard.press("Escape");
    await tab(page, "Design").click();
    await button(page, "Undo").click();
    await tab(page, "YAML").click();
    await expect(text).toHaveValue(/width: 800/);
    await expect(text).toHaveValue(/name: From YAML/);
  });

  test("changes the display from the ODL tab", async ({ page }) => {
    await openKitchen(page);
    await tab(page, "ODL").click();
    const dialog = await openSettings(page);
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await applyReviewed(page);

    await expect(tab(page, "ODL")).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(async () => (await previewed(page)).display)
      .toMatchObject({ width: 296 });
    await tab(page, "Design").click();
    await expect(
      page.getByAltText("Authoritative rendered display preview")
    ).toBeVisible();
    await expect(canvasSize(page)).toContainText("296 × 128 px");
  });
});

test("says at the field that the padding leaves no room", async ({ page }) => {
  await openKitchen(page);
  const dialog = await openSettings(page);
  await dialog.getByText("Advanced display options").click();
  await dialog.getByRole("spinbutton", { name: "Outer padding" }).fill("64");
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");

  await expect(dialog).toContainText("Choose 63 pixels or less.");
  const applyButton = dialog.getByRole("button", { name: "Apply" });
  await expect(applyButton).toBeDisabled();
  await dialog.getByRole("spinbutton", { name: "Outer padding" }).fill("63");
  await expect(applyButton).toBeEnabled();
});

test("a late answer does not change a dashboard that was given up", async ({
  page,
}) => {
  await openKitchen(page);
  const dialog = await openSettings(page);
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  await onCommand(page, CHANGE, "wait");
  await dialog.getByRole("button", { name: "Apply" }).click();
  await cancel(page);
  await finishCommands(page);

  await expect.poll(() => callCount(page, CHANGE)).toBe(1);
  await expect(canvasSize(page)).toContainText("800 × 480 px");
  await expect(saveButton(page)).toBeDisabled();
});

test("a refusal is told in the dialog, which stays open", async ({ page }) => {
  await openKitchen(page);
  const dialog = await openSettings(page);
  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  await onCommand(page, CHANGE, "refuse");
  await dialog.getByRole("button", { name: "Apply" }).click();

  await expect(dialog.getByText("dashboard limit reached")).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: "Device" })).toHaveValue(
    "kitchen"
  );
  await expect(canvasSize(page)).toContainText("800 × 480 px");
});

test("the button keeps its name on a narrow page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openKitchen(page);

  await expect(settingsButton(page)).toHaveAccessibleName(
    "Dashboard settings: 800 × 480 · Hallway display"
  );
  await expect(settingsButton(page)).toBeInViewport({ ratio: 1 });
  await openSettings(page);
  await apply(page);
});

test.describe("while the elements are fitted", () => {
  const applyAndWait = async (page: Page): Promise<Locator> => {
    await openKitchen(page);
    const dialog = await openSettings(page);
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await onCommand(page, CHANGE, "wait");
    await dialog.getByRole("button", { name: "Apply" }).click();
    return dialog;
  };

  test("nothing can be edited, and Cancel is still there", async ({ page }) => {
    const dialog = await applyAndWait(page);

    await expect(dialog.locator(".content")).toHaveAttribute("inert");
    await cancel(page);
    await finishCommands(page);
    await openSettings(page);
    await expect(settings(page).locator(".content")).not.toHaveAttribute(
      "inert"
    );
  });

  test("the editor behind the dialog takes no keys", async ({ page }) => {
    await openKitchen(page);
    await button(page, "Set Ready").click();
    const dialog = await openSettings(page);
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await onCommand(page, CHANGE, "wait");
    await dialog.getByRole("button", { name: "Apply" }).click();
    await expect(dialog.locator(".content")).toHaveAttribute("inert");
    // The focus leaves the dialog when the button that has it is disabled.
    await page.evaluate(() => {
      let element = document.activeElement;
      while (element?.shadowRoot?.activeElement) {
        element = element.shadowRoot.activeElement;
      }
      (element as HTMLElement | null)?.blur();
    });

    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+s");
    await expect(button(page, "Set Draft")).toBeAttached();
    expect(await callCount(page, UPDATE)).toBe(0);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("a copy made after a conflict does not get the settings", async ({
    page,
  }) => {
    await openKitchen(page);
    await button(page, "Set Ready").click();
    await page.evaluate(() =>
      window.__ODS_E2E__.saveElsewhere("demo", { name: "Theirs" })
    );
    await onCommand(page, UPDATE, "wait");
    await saveButton(page).click();
    const dialog = await openSettings(page);
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await onCommand(page, CHANGE, "wait");
    await dialog.getByRole("button", { name: "Apply" }).click();
    await finishCommands(page, UPDATE);
    await page
      .locator("ods-conflict-dialog")
      .getByRole("button", { name: /^Save mine as a copy/ })
      .click();
    await expect(page.locator("ods-conflict-dialog")).toHaveCount(0);

    await finishCommands(page);
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => callCount(page, CHANGE)).toBe(1);
    await expect(canvasSize(page)).toContainText("800 × 480 px");
    await expect(saveButton(page)).toBeDisabled();
  });

  test("elements that changed meanwhile are fitted again", async ({ page }) => {
    await applyAndWait(page);
    // As when a save that was on its way brings back what the backend made of the elements.
    const ids = await page.evaluate(() => {
      const panel = document.querySelector("ods-app") as unknown as {
        current: { items: { id: string }[] };
      };
      const items = panel.current.items.slice(1);
      panel.current = { ...panel.current, items };
      return items.map(({ id }) => id);
    });
    await finishCommands(page);
    await expect(async () => {
      await finishCommands(page);
      await expect(settings(page)).toHaveCount(0, { timeout: 200 });
    }).toPass();

    expect(await callCount(page, CHANGE)).toBe(2);
    await expect
      .poll(async () => (await previewed(page)).items.map(({ id }) => id))
      .toEqual(ids);
  });
});

test("the size of the device leaves the colors that the user chose", async ({
  page,
}) => {
  await openGallery(page);
  await setDevices(page, { hallway: [480, 800] });
  await openDashboard(page, "Kitchen display");
  const dialog = await openSettings(page);
  const palette = dialog.getByRole("combobox", { name: "Palette" });
  await palette.selectOption("bwry");
  const background = dialog.getByRole("combobox", { name: "Background" });
  await background.selectOption("yellow");
  await dialog
    .getByRole("button", { name: "Use 480 × 800", exact: true })
    .click();

  await expect(palette).toHaveValue("bwry");
  await expect(background).toHaveValue("yellow");
  await apply(page);
  await expect
    .poll(async () => (await previewed(page)).display)
    .toMatchObject({
      deviceId: "hallway",
      width: 480,
      height: 800,
      palette: "bwry",
      background: "yellow",
    });
});

test.describe("a background that another display lacks", () => {
  const withRedBackground = async (page: Page) => {
    await openKitchen(page);
    const dialog = await openSettings(page);
    const background = dialog.getByRole("combobox", { name: "Background" });
    await background.selectOption("red");
    const device = dialog.getByRole("combobox", { name: "Device" });
    await device.selectOption("kitchen");
    await expect(background).toHaveValue("white");
    return { background, device };
  };

  test("comes back with the display before", async ({ page }) => {
    const { background, device } = await withRedBackground(page);
    await device.selectOption("hallway");
    await expect(background).toHaveValue("red");
  });

  test("does not take the place of one that was picked since", async ({
    page,
  }) => {
    const { background, device } = await withRedBackground(page);
    await background.selectOption("black");
    await background.selectOption("white");
    await device.selectOption("hallway");
    await expect(background).toHaveValue("white");
  });
});

for (const how of ["late", "late-refusal"] as const) {
  test(`an older answer about the devices does not win: ${how}`, async ({
    page,
  }) => {
    await openGallery(page);
    await onCommand(page, DEVICES, how);
    await openDashboard(page, "Kitchen display");
    await setDevices(page, { hallway: [480, 800] });
    const dialog = await openSettings(page);
    const useSize = dialog.getByRole("button", { name: "Use 480 × 800" });
    await expect(useSize).toBeVisible();

    await finishCommands(page);
    await nextFrame(page);
    await expect(useSize).toBeVisible();
  });
}

test("the ways to choose a display are one tab stop with arrow keys", async ({
  page,
}) => {
  await openKitchen(page);
  const dialog = await openSettings(page);
  const tiles = dialog.locator("ods-choice-tiles");
  const tile = (name: RegExp) => tiles.getByRole("radio", { name });
  await expect(tiles.locator("[tabindex='0']")).toHaveCount(1);
  await tile(/From device/).focus();

  for (const [key, name] of [
    ["ArrowRight", /Predefined display/],
    ["ArrowDown", /Custom size/],
    ["ArrowRight", /From device/],
    ["ArrowLeft", /Custom size/],
    ["Home", /From device/],
    ["End", /Custom size/],
    ["ArrowUp", /Predefined display/],
  ] as const) {
    await page.keyboard.press(key);
    await expect(tile(name)).toBeChecked();
    await expect(tile(name)).toBeFocused();
    await expect(tile(name)).toHaveAttribute("tabindex", "0");
    await expect(tiles.locator("[tabindex='0']")).toHaveCount(1);
  }
});

test("fits a phone in German, with the colors in German", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openGallery(page);
  await setDevices(page, { hallway: [480, 800], kitchen: [296, 128] });
  await page.evaluate(() => {
    const panel = document.querySelector("ods-app") as HTMLElement & {
      hass: { language: string };
    };
    panel.hass = { ...panel.hass, language: "de" };
  });
  await page
    .getByRole("button", {
      name: /(Open|öffnen).*Kitchen display|Kitchen display.*öffnen/,
    })
    .click();
  const hangingOut = () =>
    page.evaluate(() => {
      const found: string[] = [];
      const look = (root: Document | ShadowRoot, isInside: boolean): void => {
        for (const element of root.querySelectorAll("*")) {
          const { left, right, width } = element.getBoundingClientRect();
          const isPart = isInside || element.closest("ha-dialog") !== null;
          if (isPart && width > 1 && (left < 0 || right > innerWidth)) {
            found.push(element.tagName);
          }
          const isScrolled = element.scrollWidth > element.clientWidth;
          if (element.matches("ha-dialog") && isScrolled) {
            found.push("dialog");
          }
          if (element.shadowRoot) look(element.shadowRoot, isPart);
        }
      };
      look(document, false);
      if (document.documentElement.scrollWidth > innerWidth) found.push("page");
      return found;
    });
  const open = page
    .locator("ods-header")
    .getByRole("button", { name: /^Dashboard-Einstellungen/ });
  await expect(open).toBeVisible();
  expect(await hangingOut()).toEqual([]);

  await open.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("combobox", { name: "Hintergrund" }).locator("option")
  ).toHaveText(["Schwarz", "Weiß", "Rot"]);
  for (const tile of await dialog.getByRole("radio").all()) {
    await tile.click();
    await expect(tile).toBeChecked();
    expect(await hangingOut()).toEqual([]);
  }
});

test.describe("the regions of a Basic dashboard on another display", () => {
  const outlines = (page: Page) => page.locator("ods-region-layer .outline");

  const chooseKitchen = async (page: Page) => {
    const dialog = await openSettings(page);
    await dialog.getByRole("radio", { name: /From device/ }).click();
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await apply(page);
  };

  test("are not shown before the new ones are there", async ({ page }) => {
    await openWithWidgets(page, "A");
    await expect(outlines(page)).toHaveCount(4);
    await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());

    await chooseKitchen(page);
    await expect(canvasSize(page)).toContainText("296 × 128 px");
    await expect(outlines(page)).toHaveCount(0);

    await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());
    await expect(outlines(page)).toHaveCount(4);
  });

  for (const next of ["undo", "another change"]) {
    test(`are asked for again after a failure: ${next}`, async ({ page }) => {
      await openWithWidgets(page, "A");
      await onCommand(page, FRAMES, "drop");
      await chooseKitchen(page);
      await expect(canvasSize(page)).toContainText("296 × 128 px");
      await expect(outlines(page)).toHaveCount(0);

      if (next === "undo") await button(page, "Undo").click();
      else await button(page, "Set Ready").click();
      await expect(outlines(page)).toHaveCount(4);
    });
  }
});

test("a second click on New dashboard does not clear what was typed", async ({
  page,
}) => {
  await openGallery(page);
  await onCommand(page, DEVICES, "late");
  const open = button(page, "New dashboard");
  await open.click();
  await open.click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  const name = dialog.getByRole("textbox", { name: "Dashboard name" });
  await name.fill("Hall");

  await finishCommands(page);
  await nextFrame(page);
  await expect(name).toHaveValue("Hall");
});

test("a New dashboard dialog that was cancelled does not come back", async ({
  page,
}) => {
  await openGallery(page);
  await onCommand(page, DEVICES, "late");
  await button(page, "New dashboard").click();
  await button(page, "New dashboard").click();
  const dialog = page.getByRole("dialog", { name: "New dashboard" });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);

  await finishCommands(page);
  await nextFrame(page);
  await expect(dialog).toHaveCount(0);
});

test("the accent color stays the background when the display is turned", async ({
  page,
}) => {
  await openKitchen(page);
  await tab(page, "YAML").click();
  const text = page.getByRole("textbox", { name: "Dashboard YAML" });
  await text.fill(
    (await text.inputValue()).replace("background: white", "background: accent")
  );
  await settingsButton(page).click();
  await page
    .locator("ods-confirm-dialog")
    .getByRole("button", { name: "Apply" })
    .click();
  const dialog = settings(page);
  await dialog.getByLabel("Dashboard name").fill("Other");
  await dialog.getByRole("button", { name: "Turn 90° to the right" }).click();
  await apply(page);

  await expect
    .poll(async () => (await previewed(page)).display)
    .toMatchObject({ rotation: 90, background: "accent" });
});

test.describe("what the new display lacks", () => {
  const button = (dialog: Locator, name: string) =>
    dialog.getByRole("button", { name, exact: true });

  /** A red rectangle that the display of the kitchen cuts, beside the Inklet it cuts. */
  const withRedRectangle = async (page: Page) => {
    await openKitchen(page);
    await page.evaluate(() => {
      const panel = document.querySelector("ods-app") as unknown as {
        current: { items: object[] };
      };
      const primitive = {
        type: "rectangle",
        x_start: 200,
        y_start: 20,
        x_end: 399,
        y_end: 60,
        fill: "red",
        outline: "black",
        width: 1,
      };
      const kept = { ...primitive, x_start: 10, x_end: 30, outline: "red" };
      const item = { kind: "primitive", locked: false, hidden: false };
      panel.current = {
        ...panel.current,
        items: [
          ...panel.current.items,
          { ...item, id: "bar", name: "Bar", primitive },
          { ...item, id: "kept", name: "Kept", primitive: kept },
        ],
      };
    });
  };

  const chooseKitchen = async (page: Page) => {
    const dialog = await openSettings(page);
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await button(dialog, "Apply").click();
  };

  const openReview = async (page: Page) => {
    await withRedRectangle(page);
    await chooseKitchen(page);
    await expect(review(page)).toBeVisible();
    return review(page);
  };

  const pickWhite = async (dialog: Locator) => {
    const row = dialog.locator("[data-source-color='red']");
    await row.getByRole("button", { name: "Replacement for Red" }).click();
    await dialog
      .locator("ods-color-picker")
      .getByRole("button", { name: "White" })
      .click();
    await expect(row).toContainText("White");
  };

  const fillOfBar = async (page: Page) => {
    const { items } = await previewed(page);
    const bar = items.find(({ id }) => id === "bar");
    return (bar?.primitive as { fill: string } | undefined)?.fill;
  };

  const expectUnchanged = async (page: Page) => {
    await expect(canvasSize(page)).toContainText("800 × 480 px");
    await expect(page.locator(".layer-row")).toHaveCount(3);
    await expect(
      page.getByRole("button", { name: "Undo", exact: true })
    ).toBeDisabled();
  };

  test("is told first, and one undo brings the colors back too", async ({
    page,
  }) => {
    const dialog = await openReview(page);
    await expect(dialog.locator("[data-source-color]")).toHaveCount(1);
    await expect(dialog.locator("li")).toHaveText(["Kitchen", "Bar"]);
    await expectUnchanged(page);

    await pickWhite(dialog);
    await button(dialog, "Apply").click();
    await expect(dialog).toHaveCount(0);
    await expect(canvasSize(page)).toContainText("296 × 128 px");
    await expect.poll(() => fillOfBar(page)).toBe("white");
    expect((await previewed(page)).items).toHaveLength(3);

    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(() => fillOfBar(page)).toBe("red");
    await expectUnchanged(page);
  });

  test("Cancel and Escape in it change nothing", async ({ page }) => {
    await withRedRectangle(page);
    for (const leave of [
      () => button(review(page), "Cancel").click(),
      () => page.keyboard.press("Escape"),
    ]) {
      await chooseKitchen(page);
      await expect(review(page)).toBeVisible();
      await leave();
      await expect(review(page)).toHaveCount(0);
      await expect(settingsButton(page)).toBeFocused();
      await expectUnchanged(page);
    }
  });

  test("Back keeps the settings and the colors that were picked", async ({
    page,
  }) => {
    const dialog = await openReview(page);
    await pickWhite(dialog);
    await button(dialog, "Back").click();

    const device = settings(page).getByRole("combobox", { name: "Device" });
    await expect(device).toHaveValue("kitchen");
    await expectUnchanged(page);
    await button(settings(page), "Apply").click();
    await expect(
      review(page).locator("[data-source-color='red']")
    ).toContainText("White");

    await button(review(page), "Back").click();
    await device.selectOption("hallway");
    await apply(page);
    await expectUnchanged(page);
  });

  test("Escape closes a picker in it and not the dialog", async ({ page }) => {
    const dialog = await openReview(page);
    await dialog
      .locator("[data-source-color]")
      .getByRole("button")
      .first()
      .click();
    await expect(dialog.locator("ods-popover")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(dialog.locator("ods-popover")).toHaveCount(0);
    await expect(dialog).toBeVisible();
  });

  test("the editor behind it takes no keys", async ({ page }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await chooseKitchen(page);
    await expect(review(page)).toBeVisible();
    await expect(review(page).locator(".content")).toBeFocused();
    await review(page)
      .locator(".content")
      .evaluate((content: HTMLElement) => content.blur());

    await page.keyboard.press("Control+z");
    await page.keyboard.press("Control+s");
    await expect(
      page.getByRole("button", { name: "Set Draft" })
    ).toBeAttached();
    expect(await callCount(page, UPDATE)).toBe(0);
    await expect(review(page)).toBeVisible();
  });

  test("an answer that comes after Cancel changes nothing", async ({
    page,
  }) => {
    const dialog = await openReview(page);
    await onCommand(page, CHANGE, "wait");
    await button(dialog, "Apply").click();
    await expect(dialog.locator(".content")).toHaveAttribute("inert");
    await button(dialog, "Cancel").click();
    await finishCommands(page);

    await expect.poll(() => callCount(page, CHANGE)).toBe(2);
    await nextFrame(page);
    await expectUnchanged(page);
  });

  test("a refusal is told in it, and it can be applied again", async ({
    page,
  }) => {
    const dialog = await openReview(page);
    await pickWhite(dialog);
    await onCommand(page, CHANGE, "drop");
    await button(dialog, "Apply").click();
    await expect(dialog.getByText("Connection lost")).toBeVisible();
    await expectUnchanged(page);

    await button(dialog, "Apply").click();
    await expect.poll(() => fillOfBar(page)).toBe("white");
  });

  test("a copy made after a conflict does not get the settings", async ({
    page,
  }) => {
    await openKitchen(page);
    await page.getByRole("button", { name: "Set Ready" }).click();
    await page.evaluate(() =>
      window.__ODS_E2E__.saveElsewhere("demo", { name: "Theirs" })
    );
    await onCommand(page, UPDATE, "wait");
    await saveButton(page).click();
    await chooseKitchen(page);
    await expect(review(page)).toBeVisible();
    await finishCommands(page, UPDATE);
    await page
      .locator("ods-conflict-dialog")
      .getByRole("button", { name: /^Save mine as a copy/ })
      .click();

    await expect(page.locator("ods-conflict-dialog")).toHaveCount(0);
    await expect(review(page)).toHaveCount(0);
    await expect(canvasSize(page)).toContainText("800 × 480 px");
  });

  test("elements that changed meanwhile are told again", async ({ page }) => {
    const dialog = await openReview(page);
    await page.evaluate(() => {
      const panel = document.querySelector("ods-app") as unknown as {
        current: { items: object[] };
      };
      const items = panel.current.items.slice(1);
      panel.current = { ...panel.current, items };
    });
    await button(dialog, "Apply").click();
    await expect(dialog.locator("li")).toHaveText(["Bar"]);
    await expect(canvasSize(page)).toContainText("800 × 480 px");

    await button(dialog, "Apply").click();
    await expect(canvasSize(page)).toContainText("296 × 128 px");
  });

  test("waits for a picture of the elements as they are now", async ({
    page,
  }) => {
    await openKitchen(page);
    await onCommand(page, PREVIEW, "wait");
    await libraryItem(page, "Rectangle").click();
    await chooseKitchen(page);
    await expect(settings(page).locator(".content")).toHaveAttribute("inert");

    await expect(async () => {
      await finishCommands(page);
      await expect(review(page)).toBeVisible({ timeout: 200 });
    }).toPass();
    await expect(review(page).locator("li").first()).toHaveText("Kitchen");
  });

  test("Studio says that it cannot tell without a picture", async ({
    page,
  }) => {
    await openKitchen(page);
    await onCommand(page, PREVIEW, "refuse");
    await libraryItem(page, "Rectangle").click();
    await chooseKitchen(page);

    await expect(review(page)).toContainText("Studio cannot tell");
    await expect(review(page).locator("li")).toHaveCount(0);
    await button(review(page), "Apply").click();
    await expect(canvasSize(page)).toContainText("296 × 128 px");
  });

  test("names what cannot keep its place", async ({ page }) => {
    await openKitchen(page);
    await page.evaluate(() => {
      const panel = document.querySelector("ods-app") as unknown as {
        current: { items: { frame: object }[] };
      };
      const [item] = panel.current.items;
      const frame = { x: 780, y: 40, width: 700, height: 180 };
      panel.current = { ...panel.current, items: [{ ...item, frame }] };
    });
    await chooseKitchen(page);

    await expect(review(page)).toContainText("cannot keep their place or size");
    // Partly on the display before and gone now, and nearer than it was.
    await expect(review(page).locator("li")).toHaveText(["Kitchen", "Kitchen"]);
  });

  test("fits a phone in German", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openGallery(page);
    await page.evaluate(() => {
      const panel = document.querySelector("ods-app") as HTMLElement & {
        hass: { language: string };
      };
      panel.hass = { ...panel.hass, language: "de" };
    });
    await page.getByRole("button", { name: /Kitchen display.*öffnen/ }).click();
    await page
      .locator("ods-header")
      .getByRole("button", { name: /^Dashboard-Einstellungen/ })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("combobox", { name: "Gerät" })
      .selectOption("kitchen");
    await button(dialog, "Übernehmen").click();

    await expect(button(dialog, "Zurück")).toBeInViewport({ ratio: 1 });
    await expect(button(dialog, "Übernehmen")).toBeInViewport({ ratio: 1 });
    const overflow = await dialog.evaluate(
      (element) => element.scrollWidth - element.clientWidth
    );
    expect(overflow).toBe(0);
  });
});

test.describe("how the dashboard is sent", () => {
  /** The section is collapsed until it is opened. */
  const openSending = async (page: Page): Promise<Locator> => {
    const dialog = await openSettings(page);
    await expect(dithering(dialog)).toBeHidden();
    await dialog.getByText("Sending", { exact: true }).click();
    await expect(dithering(dialog)).toBeVisible();
    return dialog;
  };

  const dithering = (dialog: Locator) =>
    dialog.getByRole("combobox", { name: "Dithering" });

  const refresh = (dialog: Locator) =>
    dialog.getByRole("combobox", { name: "Refresh mode" });

  const chooseBoth = async (dialog: Locator) => {
    await dithering(dialog).selectOption({ label: "Atkinson" });
    await refresh(dialog).selectOption({ label: "Fast" });
  };

  const both = { ditherMode: "atkinson", refreshMode: "fast" };

  const sentDisplay = async (page: Page) => {
    await button(page, "Send to device").click();
    await expect(page.getByText("The picture is on the display")).toBeVisible();
    const sent = (await lastCall(page, SEND))?.dashboard as {
      display: Record<string, unknown>;
    };
    return sent.display;
  };

  test("is chosen in one step, stored, sent and shown as text", async ({
    page,
  }) => {
    await openKitchen(page);
    const before = await previewed(page);
    expect(before.display).not.toHaveProperty("ditherMode");
    const dialog = await openSending(page);
    await expect(dithering(dialog)).toHaveValue("default");
    await expect(refresh(dialog)).toHaveValue("default");
    await expect(dialog).toContainText("The preview does not show it.");
    await expect(dialog).toContainText("has its own settings");
    await chooseBoth(dialog);
    await apply(page);

    await expect
      .poll(async () => previewed(page))
      .toMatchObject({
        display: both,
      });
    expect(await callCount(page, CHANGE)).toBe(0);
    await button(page, "Undo").click();
    await expect.poll(() => previewed(page)).toEqual(before);
    await expect(button(page, "Undo")).toBeDisabled();
    await button(page, "Redo").click();
    await expect
      .poll(async () => previewed(page))
      .toMatchObject({
        display: both,
      });

    await saveButton(page).click();
    await expect(saveButton(page)).toBeDisabled();
    await button(page, "Dashboards").click();
    // Another one in between, or the editor goes on with what it has.
    await openDashboard(page, "Office status");
    await button(page, "Dashboards").click();
    await openDashboard(page, "Kitchen display");
    await expect(button(page, "Undo")).toBeDisabled();
    expect(await sentDisplay(page)).toMatchObject(both);
    await tab(page, "YAML").click();
    await expect(
      page.getByRole("textbox", { name: "Dashboard YAML" })
    ).toHaveValue(/ditherMode: atkinson\n +refreshMode: fast/);
  });

  test("goes back to the default of OpenDisplay", async ({ page }) => {
    await openKitchen(page);
    const before = await previewed(page);
    await chooseBoth(await openSending(page));
    await apply(page);
    const dialog = await openSending(page);
    await expect(dithering(dialog)).toHaveValue("atkinson");
    await expect(refresh(dialog)).toHaveValue("fast");
    await dithering(dialog).selectOption({ label: "Default of OpenDisplay" });
    await apply(page);

    const display = await sentDisplay(page);
    expect(display).not.toHaveProperty("ditherMode");
    expect(display).toMatchObject({ refreshMode: "fast" });
    const again = await openSending(page);
    await refresh(again).selectOption({ label: "Default of OpenDisplay" });
    await apply(page);
    // Nothing is left of the settings, so the display is as it was stored.
    expect(await sentDisplay(page)).toEqual(before.display);
  });

  test("stays as it was after Cancel, and when nothing changed", async ({
    page,
  }) => {
    await openKitchen(page);
    await chooseBoth(await openSending(page));
    await cancel(page);
    await expect(saveButton(page)).toBeDisabled();

    const dialog = await openSending(page);
    await expect(dithering(dialog)).toHaveValue("default");
    await chooseBoth(dialog);
    await dithering(dialog).selectOption("default");
    await refresh(dialog).selectOption("default");
    await apply(page);
    await expect(saveButton(page)).toBeDisabled();
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("is part of the step that also changes the display", async ({
    page,
  }) => {
    await openKitchen(page);
    const before = await previewed(page);
    const dialog = await openSending(page);
    await chooseBoth(dialog);
    await dialog
      .getByRole("combobox", { name: "Device" })
      .selectOption("kitchen");
    await settings(page)
      .getByRole("button", { name: "Apply", exact: true })
      .click();
    await review(page)
      .getByRole("button", { name: "Back", exact: true })
      .click();
    await settings(page).getByText("Sending", { exact: true }).click();
    await expect(dithering(settings(page))).toHaveValue("atkinson");
    await applyReviewed(page);

    await expect
      .poll(async () => previewed(page))
      .toMatchObject({
        display: { ...both, deviceId: "kitchen", width: 296 },
      });
    await button(page, "Undo").click();
    await expect.poll(() => previewed(page)).toEqual(before);
  });

  test("offers what the installed OpenDisplay has, and keeps another value", async ({
    page,
  }) => {
    await openKitchen(page);
    await tab(page, "YAML").click();
    const text = page.getByRole("textbox", { name: "Dashboard YAML" });
    const yaml = await text.inputValue();
    await text.fill(
      yaml.replace(/^( +)mediaAsDesigned: false$/m, "$&\n$1ditherMode: dizzy")
    );
    await button(page, "Apply").click();
    const dialog = await openSending(page);
    await expect(dithering(dialog).locator("option:checked")).toHaveText(
      "Dizzy (not offered by your OpenDisplay)"
    );
    await expect(refresh(dialog).locator("option")).toHaveText([
      "Default of OpenDisplay",
      "Full",
      "Fast",
    ]);
    await refresh(dialog).selectOption("full");
    await apply(page);

    await expect
      .poll(async () => previewed(page))
      .toMatchObject({
        display: { ditherMode: "dizzy", refreshMode: "full" },
      });
  });

  test("offers everything when Studio cannot ask OpenDisplay", async ({
    page,
  }) => {
    await openKitchen(page);
    await onCommand(page, DEVICES, "refuse");
    const dialog = await openSending(page);

    await expect(dithering(dialog).locator("option")).toHaveCount(11);
    await expect(refresh(dialog).locator("option")).toHaveText([
      "Default of OpenDisplay",
      "Full",
      "Fast",
      "Partial",
    ]);
  });

  test("is not asked for a new dashboard", async ({ page }) => {
    await openGallery(page);
    await button(page, "New dashboard").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Dashboard name")).toBeVisible();

    await expect(dialog.getByText("Sending", { exact: true })).toHaveCount(0);
  });

  for (const [language, open, title, sending, choices] of [
    [
      "de",
      /Kitchen display.*öffnen/,
      /^Dashboard-Einstellungen/,
      "Senden",
      ["Standard von OpenDisplay", "Vollständig", "Schnell"],
    ],
    [
      "pl",
      /Otwórz.*Kitchen display/,
      /^Ustawienia dashboardu/,
      "Wysyłanie",
      ["Ustawienie domyślne OpenDisplay", "Pełny", "Szybki"],
    ],
  ] as const) {
    test(`fits a phone in another language: ${language}`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await openGallery(page);
      await page.evaluate((wanted) => {
        const panel = document.querySelector("ods-app") as HTMLElement & {
          hass: { language: string };
        };
        panel.hass = { ...panel.hass, language: wanted };
      }, language);
      await page.getByRole("button", { name: open }).click();
      await page
        .locator("ods-header")
        .getByRole("button", { name: title })
        .click();
      const dialog = page.getByRole("dialog");
      await dialog.getByText(sending, { exact: true }).click();

      const lists = dialog.locator("details[open]").getByRole("combobox");
      await expect(lists).toHaveCount(2);
      await expect(lists.last().locator("option")).toHaveText([...choices]);
      const overflow = await dialog.evaluate(
        (element) => element.scrollWidth - element.clientWidth
      );
      expect(overflow).toBe(0);
    });
  }
});
