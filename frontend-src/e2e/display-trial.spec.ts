import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  changeDisplay,
  expectFocusStaysIn,
  finishCommands,
  lastCall,
  libraryItem,
  onCommand,
  openDashboard,
  openGallery,
  openKitchen,
  openWithWidgets,
  withRedRectangle,
} from "./helpers";

/** Looking at the open dashboard on another display, which changes nothing at all. */

const CHANGE = "opendisplay_studio/change_display";
const DRAW = "opendisplay_studio/preview_sending";
const PREVIEW = "opendisplay_studio/compose_preview";
const UPDATE = "opendisplay_studio/update_dashboard";
const SEND = "opendisplay_studio/send_to_device";
const CARD = "opendisplay_studio/send_orientation_card";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

const tryButton = (page: Page) => button(page, "Try another display");

const trial = (page: Page) =>
  page.getByRole("dialog", { name: "Try on another display", exact: true });

const openTrial = async (page: Page) => {
  await tryButton(page).click();
  await expect(trial(page)).toBeVisible();
  await isDrawn(page);
  return trial(page);
};

const close = (page: Page) =>
  trial(page).locator("footer").getByRole("button", { name: "Close" }).click();

const drawingState = (page: Page) =>
  trial(page).locator("ods-display-picker").getByRole("status");

/** Until the picture of the display that was chosen last is there. */
const isDrawn = (page: Page) => expect(drawingState(page)).toBeEmpty();

const picture = (page: Page) =>
  trial(page).locator("ods-display-preview image").getAttribute("href");

const summary = (page: Page) => trial(page).locator(".resolution");

const canvasPicture = (page: Page) =>
  page
    .getByAltText("Authoritative rendered display preview")
    .getAttribute("src");

const drawing = async (page: Page) =>
  (await lastCall(page, DRAW))?.dashboard as {
    name: string;
    display: Record<string, unknown>;
    items: Array<Record<string, unknown>>;
  };

/** The pictures of the dialog come from a server that can be slow or lack them. */
const servePictures = async (page: Page) => {
  const held = new Set<number>();
  const missing = new Set<number>();
  const release = new Map<number, () => void>();
  await page.route("**/tried/*.svg", async (route) => {
    const number = Number(/(\d+)\.svg$/.exec(route.request().url())?.[1]);
    if (held.has(number)) {
      await new Promise<void>((resolve) => release.set(number, resolve));
    }
    if (missing.has(number)) return route.fulfill({ status: 404 });
    return route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>',
    });
  });
  await page.evaluate((command) => {
    type Call = (message: { type: string }) => Promise<unknown>;
    const app = document.querySelector("ods-app") as unknown as {
      hass: { callWS: Call };
    };
    const { hass } = app;
    let count = 0;
    const callWS: Call = async (message) => {
      const answer = await hass.callWS(message);
      if (message.type !== command) return answer;
      count += 1;
      return { ...(answer as object), imageUrl: `/tried/${count}.svg` };
    };
    app.hass = { ...hass, callWS };
  }, DRAW);
  return { held, missing, release };
};

const chooseDevice = async (page: Page, id: string) => {
  const dialog = trial(page);
  await dialog.getByRole("radio", { name: /From device/ }).click();
  await dialog.getByRole("combobox", { name: "Device" }).selectOption(id);
};

const chooseProfile = async (page: Page, id: string) => {
  const dialog = trial(page);
  await dialog.getByRole("radio", { name: /Predefined display/ }).click();
  await dialog
    .getByRole("combobox", { name: "Display", exact: true })
    .selectOption(id);
};

const turnRight = (page: Page) =>
  trial(page).getByRole("button", { name: "Turn 90° to the right" }).click();

/** What must be the same after a trial as before it. */
const editorState = async (page: Page) => ({
  picture: await canvasPicture(page),
  header: await page.locator("ods-header").innerText(),
  toolbar: await page.locator(".workspace-meta").innerText(),
  view: await page
    .locator(".canvas-viewport")
    .evaluate((element) => (element as HTMLElement).style.transform),
  canUndo: await button(page, "Undo").isEnabled(),
  canRedo: await button(page, "Redo").isEnabled(),
  previews: await callCount(page, PREVIEW),
});

/** Tries a small black and white device and a large one in color, each in every turn. */
const tryBothDisplays = async (page: Page) => {
  await chooseDevice(page, "kitchen");
  for (const [rotation, width, height] of [
    [0, 296, 128],
    [270, 128, 296],
    [180, 296, 128],
    [90, 128, 296],
  ]) {
    await expect(summary(page)).toHaveText(
      `Kitchen e-paper · ${width} × ${height} px · ${rotation}°`
    );
    await expect
      .poll(async () => (await drawing(page)).display)
      .toMatchObject({
        deviceId: "kitchen",
        palette: "bw",
        width,
        height,
        rotation,
      });
    await turnRight(page);
  }
  await chooseProfile(page, "eink-spectra6-13-3");
  for (const [rotation, width, height] of [
    [0, 1200, 1600],
    [270, 1600, 1200],
    [180, 1200, 1600],
    [90, 1600, 1200],
  ]) {
    await expect
      .poll(async () => (await drawing(page)).display)
      .toMatchObject({
        deviceId: null,
        palette: "spectra6",
        width,
        height,
        rotation,
      });
    await turnRight(page);
  }
  await isDrawn(page);
};

/** Trying, then Undo, Redo, Save and Send, in either editor. */
const expectNothingChanged = async (page: Page) => {
  const undo = button(page, "Undo");
  const before = await editorState(page);
  const count = async () =>
    (await callCount(page, UPDATE)) +
    (await callCount(page, SEND)) +
    (await callCount(page, CARD));
  const written = await count();

  await openTrial(page);
  await tryBothDisplays(page);
  await expect(trial(page).getByText("Find out which way up")).toHaveCount(0);
  await close(page);

  await expect(trial(page)).toHaveCount(0);
  await expect(tryButton(page)).toBeFocused();
  // A preview that was still to come would have been drawn by now.
  await page.waitForTimeout(400);
  expect(await editorState(page)).toEqual(before);
  expect(await count()).toBe(written);

  await undo.click();
  await expect(button(page, "Redo")).toBeEnabled();
  await button(page, "Redo").click();
  await expect.poll(() => canvasPicture(page)).toBe(before.picture);
};

test("an Advanced dashboard is as before after it was tried", async ({
  page,
}) => {
  await openKitchen(page);
  const display = (await lastCall(page, PREVIEW))?.dashboard as {
    display: unknown;
  };
  // Two steps, one of which is undone: both ways have to stay open.
  await libraryItem(page, "Text").click();
  await libraryItem(page, "Circle").click();
  await button(page, "Undo").click();
  await expect(button(page, "Redo")).toBeEnabled();
  await page.waitForTimeout(400);

  await expectNothingChanged(page);

  await page
    .locator("ods-header")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect.poll(() => callCount(page, UPDATE)).toBe(1);
  expect(await lastCall(page, UPDATE)).toMatchObject({
    dashboard: { display: display.display },
  });
  await button(page, "Send to device").click();
  await expect.poll(() => callCount(page, SEND)).toBe(1);
  expect(await lastCall(page, SEND)).toMatchObject({
    dashboard: { display: display.display },
  });
});

test("a Basic dashboard is as before after it was tried", async ({ page }) => {
  await openWithWidgets(page, "AB");
  await page.waitForTimeout(400);

  await expectNothingChanged(page);

  await openTrial(page);
  await chooseDevice(page, "kitchen");
  await isDrawn(page);
  // The regions adapt, so nothing is left outside.
  await expect(trial(page).locator("ods-note")).toHaveCount(0);
});

test("missing colors are mapped, and what is cut is named", async ({
  page,
}) => {
  await withRedRectangle(page);
  await openTrial(page);
  await expect(trial(page).locator("ods-note")).toHaveCount(0);

  await chooseDevice(page, "kitchen");
  await isDrawn(page);

  const calls = await page.evaluate(() => window.__ODS_E2E__.calls());
  const changes = calls.filter(({ type }) => type === CHANGE);
  expect(changes).toHaveLength(2);
  expect(changes[1]).toHaveProperty("colorMap");
  const bar = (await drawing(page)).items.find(({ id }) => id === "bar");
  expect(bar).toMatchObject({ primitive: { fill: "black" } });
  await expect(
    trial(page).getByText("Colors this display lacks are shown as the nearest")
  ).toBeVisible();
  await expect(
    trial(page).getByText("These elements are cut or not visible")
  ).toBeVisible();
});

test("an unsaved edit is in the picture, with what still needs a source", async ({
  page,
}) => {
  await openKitchen(page);
  await page
    .locator("ods-header")
    .getByLabel("Dashboard name")
    .fill("Not saved");
  await libraryItem(page, "Calendar").click();
  await openTrial(page);
  expect(await drawing(page)).toMatchObject({ name: "Not saved" });
  expect((await drawing(page)).items).toHaveLength(2);
  // Nothing has to be fitted to the display it has.
  expect(await callCount(page, CHANGE)).toBe(0);
  await expect(
    trial(page).getByText("These have no source yet and ask for one")
  ).toBeVisible();
});

test("only the picture of the last choice is shown", async ({ page }) => {
  await openKitchen(page);
  await openTrial(page);
  const first = await picture(page);
  await onCommand(page, DRAW, "late");
  await chooseDevice(page, "kitchen");
  await expect.poll(() => callCount(page, DRAW)).toBe(2);
  expect(await picture(page)).toBe(first);

  await turnRight(page);
  await isDrawn(page);
  const last = await picture(page);
  expect(last).not.toBe(first);
  await finishCommands(page);
  await page.waitForTimeout(200);

  expect(await picture(page)).toBe(last);
  await expect(summary(page)).toContainText("128 × 296 px · 270°");
});

test("a picture is new only once it has arrived", async ({ page }) => {
  await openKitchen(page);
  const { held, release } = await servePictures(page);
  await openTrial(page);
  expect(await picture(page)).toBe("/tried/1.svg");
  held.add(2);
  await turnRight(page);
  await expect.poll(() => release.has(2)).toBe(true);

  await expect(drawingState(page)).toHaveText("Drawing…");
  await expect(trial(page).locator("ods-display-preview")).toHaveCSS(
    "opacity",
    "0.4"
  );
  expect(await picture(page)).toBe("/tried/1.svg");

  release.get(2)?.();
  await isDrawn(page);
  expect(await picture(page)).toBe("/tried/2.svg");
});

test("a picture that does not arrive is a problem", async ({ page }) => {
  await openKitchen(page);
  const { missing } = await servePictures(page);
  await openTrial(page);
  missing.add(2);
  await turnRight(page);

  await expect(trial(page).locator(".problem")).toHaveText(
    "Could not render the preview"
  );
  await isDrawn(page);
  await expect(trial(page).locator("ods-display-preview")).toHaveCount(0);
  await turnRight(page);
  await isDrawn(page);
  await expect.poll(() => picture(page)).toBe("/tried/3.svg");
});

for (const end of ["arrives", "is missing"]) {
  test(`a late picture that ${end} does not replace a newer one`, async ({
    page,
  }) => {
    await openKitchen(page);
    const { held, missing, release } = await servePictures(page);
    await openTrial(page);
    held.add(2);
    if (end === "is missing") missing.add(2);
    await turnRight(page);
    await expect.poll(() => release.has(2)).toBe(true);
    await turnRight(page);
    await expect.poll(() => picture(page)).toBe("/tried/3.svg");

    release.get(2)?.();
    await page.waitForTimeout(200);

    expect(await picture(page)).toBe("/tried/3.svg");
    await expect(trial(page).locator(".problem")).toHaveCount(0);
  });
}

test("a screen reader hears each result once", async ({ page }) => {
  await withRedRectangle(page);
  await openTrial(page);
  const state = drawingState(page);
  await expect(state).toHaveCount(1);
  const drawn = await callCount(page, DRAW);
  await onCommand(page, DRAW, "late");
  await chooseDevice(page, "kitchen");
  await expect(state).toHaveText("Drawing…");
  await expect.poll(() => callCount(page, DRAW)).toBe(drawn + 1);
  // Whatever is busy is not read.
  await expect(trial(page).locator("[aria-busy='true'] .drawing")).toHaveCount(
    0
  );
  await finishCommands(page);
  await isDrawn(page);

  // Home Assistant reads an alert by itself, so no other live region may be around it.
  const notes = trial(page).getByRole("alert");
  await expect(notes).toHaveCount(2);
  await expect(trial(page).locator("[role='status'] ods-note")).toHaveCount(0);
  await expect(trial(page).locator(".notes")).toHaveAttribute(
    "aria-busy",
    "false"
  );
});

test("the drawing gets its size again when the window gets narrow", async ({
  page,
}) => {
  await openKitchen(page);
  await openTrial(page);
  const view = trial(page).locator("ods-display-preview svg");
  await expect(view).toHaveAttribute("viewBox", "0 0 680 380");
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(view).toHaveAttribute("viewBox", "0 0 300 220");
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(view).toHaveAttribute("viewBox", "0 0 680 380");
});

test("a refusal takes the place of the picture and keeps the choice", async ({
  page,
}) => {
  await openKitchen(page);
  await openTrial(page);
  await onCommand(page, CHANGE, { code: "layout_does_not_fit" });
  await chooseDevice(page, "kitchen");

  await expect(trial(page).locator(".problem")).toContainText(
    "The layout does not fit"
  );
  await expect(trial(page).locator("ods-display-preview")).toHaveCount(0);
  await expect(summary(page)).toContainText("Kitchen e-paper");
  // The arrows are still there, and the display it has can be chosen again.
  await turnRight(page);
  await expect(summary(page)).toContainText("270°");
  await chooseDevice(page, "hallway");
  await expect(trial(page).locator(".problem")).toBeVisible();
});

test("a size that is still typed asks for nothing", async ({ page }) => {
  await openKitchen(page);
  await openTrial(page);
  await trial(page)
    .getByRole("radio", { name: /Custom size/ })
    .click();
  await isDrawn(page);
  const drawn = await callCount(page, DRAW);

  await trial(page).getByRole("spinbutton", { name: "Width" }).fill("6");

  await expect(trial(page).locator(".problem")).toHaveText(
    "Enter a width and a height from 64 to 4096 pixels."
  );
  await page.waitForTimeout(400);
  expect(await callCount(page, DRAW)).toBe(drawn);
  await trial(page).getByRole("spinbutton", { name: "Width" }).fill("640");
  await expect
    .poll(async () => (await drawing(page)).display)
    .toMatchObject({ width: 640, height: 480 });
});

test("a predefined display can be tried without any device", async ({
  page,
}) => {
  await openGallery(page);
  await page.evaluate(() =>
    window.__ODS_E2E__.setDevices([], ["Not reachable"])
  );
  await openDashboard(page, "Hallway overview");
  await openTrial(page);
  await trial(page)
    .getByRole("radio", { name: /From device/ })
    .click();
  await expect(
    trial(page).getByText("No OpenDisplay devices found")
  ).toBeVisible();
  await chooseProfile(page, "solum-2-6");

  await expect(summary(page)).toHaveText(/^SOLUM · .+ · 360 × 184 px · 0°$/);
  await expect
    .poll(async () => (await drawing(page)).display)
    .toMatchObject({ profileId: "solum-2-6", deviceId: null });
});

test("the display it has can be chosen again, also when it is missing", async ({
  page,
}) => {
  await openGallery(page);
  await page.evaluate(() => window.__ODS_E2E__.setDevices(["kitchen"], []));
  await openDashboard(page, "Kitchen display");
  await openTrial(page);
  const first = await drawing(page);
  const shown = await picture(page);
  await chooseDevice(page, "kitchen");
  await isDrawn(page);
  expect(await picture(page)).not.toBe(shown);

  await chooseDevice(page, "hallway");
  await expect(summary(page)).toHaveText(
    "The display it has now, not available · 800 × 480 px · 0°"
  );
  await isDrawn(page);

  expect(await drawing(page)).toEqual(first);
  expect(await picture(page)).toBe(shown);
});

test("what goes on behind the dialog does not draw it again", async ({
  page,
}) => {
  await openKitchen(page);
  await libraryItem(page, "Text").click();
  await onCommand(page, UPDATE, "wait");
  await page
    .locator("ods-header")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await openTrial(page);
  await chooseDevice(page, "kitchen");
  await isDrawn(page);
  const drawn = await callCount(page, DRAW);
  const shown = await picture(page);

  await page.evaluate(() =>
    window.__ODS_E2E__.setState("sensor.kitchen_temperature", "30")
  );
  await finishCommands(page);
  await expect.poll(() => callCount(page, UPDATE)).toBe(1);
  await page.waitForTimeout(700);

  await expect(summary(page)).toContainText("Kitchen e-paper");
  expect(await picture(page)).toBe(shown);
  expect(await callCount(page, DRAW)).toBe(drawn);
});

test("the dialog works with the keyboard and keeps the focus", async ({
  page,
}) => {
  await openKitchen(page);
  await tryButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(trial(page)).toBeVisible();
  await expectFocusStaysIn(page, "ods-display-trial");
  await page.keyboard.press("Escape");

  await expect(trial(page)).toHaveCount(0);
  await expect(tryButton(page)).toBeFocused();
});

test("it can be tried whatever is selected, but only in Design", async ({
  page,
}) => {
  await openKitchen(page);
  await page.locator(".layer-row").first().click();
  await expect(tryButton(page)).toBeEnabled();
  for (const name of ["YAML", "ODL"]) {
    await page.locator("ods-header nav").getByRole("button", { name }).click();
    await expect(tryButton(page)).toHaveCount(0);
  }
});

test("on a phone the choice comes first and nothing scrolls sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/?lang=de");
  await page
    .getByRole("button", { name: "Dashboard Kitchen display öffnen" })
    .click();
  await button(page, "Anderes Display testen").click();
  const dialog = page.getByRole("dialog", {
    name: "Auf einem anderen Display testen",
  });
  await expect(dialog.locator("ods-display-preview image")).toHaveCount(1);
  const top = async (selector: string) =>
    (await dialog.locator(selector).boundingBox())?.y ?? NaN;

  expect(await top("ods-choice-tiles")).toBeLessThan(await top(".preview"));
  expect(
    await dialog
      .locator(".dialog")
      .evaluate((element) => element.scrollWidth - element.clientWidth)
  ).toBe(0);
});

test("a display whose frame hides its edges is tried with them", async ({
  page,
}) => {
  await openKitchen(page);
  const before = await canvasPicture(page);
  await changeDisplay(page, "kitchen", {
    margins: { top: 28, right: 0, bottom: 0, left: 0 },
  });
  await openTrial(page);
  await chooseDevice(page, "kitchen");
  // 100 of 128 pixels are free, so the dashboard is 231 pixels wide and in the middle.
  const place = 'x="32" y="28" width="231" height="100"';
  await expect
    .poll(async () => decodeURIComponent((await picture(page)) ?? ""))
    .toContain(place);

  await turnRight(page);
  // The upper edge of the display is now at the right of the dashboard.
  await expect
    .poll(async () => decodeURIComponent((await picture(page)) ?? ""))
    .toContain('x="0" y="32" width="100" height="231"');
  await isDrawn(page);
  await close(page);
  expect(await canvasPicture(page)).toBe(before);
  await expect(page.locator("ods-frame-cover")).toHaveCount(0);
});
