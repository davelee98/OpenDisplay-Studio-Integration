import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  lastCall,
  onCommand,
  openDashboard,
  openGallery,
  openKitchen,
} from "./helpers";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Finding out which way up a display hangs: Studio sends a card with a number in each
 * corner, and the number at the top left gives the rotation.
 */

const SEND_CARD = "opendisplay_studio/send_orientation_card";
const CREATE = "opendisplay_studio/create_dashboard";

const newDashboard = async (page: Page): Promise<Locator> => {
  await openGallery(page);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  return page.getByRole("dialog", { name: "New dashboard", exact: true });
};

const openSettings = async (page: Page): Promise<Locator> => {
  await page
    .locator("ods-header")
    .getByRole("button", { name: "Dashboard settings" })
    .click();
  return page.getByRole("dialog", { name: "Dashboard settings", exact: true });
};

const kitchenSettings = async (page: Page): Promise<Locator> => {
  await openKitchen(page);
  return openSettings(page);
};

const DIALOGS = [
  { name: "a new dashboard", open: newDashboard },
  { name: "the settings", open: kitchenSettings },
];

const part = (dialog: Locator) => dialog.locator("ods-orientation");

const start = (dialog: Locator) =>
  dialog.getByRole("button", { name: "Find out which way up", exact: true });

const sendCard = (dialog: Locator) =>
  part(dialog).getByRole("button", { name: "Send card", exact: true });

const question = (dialog: Locator) =>
  part(dialog).getByText("Which number is at the top left?");

const number = (dialog: Locator, value: number) =>
  part(dialog).getByRole("button", { name: String(value), exact: true });

const preview = (dialog: Locator) =>
  dialog.getByRole("region", { name: "Display preview" });

/** Until an answer that has just arrived is shown. */
const nextFrame = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)))
  );

/** The corners of a display, clockwise. */
const CORNERS = ["top-left", "top-right", "bottom-right", "bottom-left"];

/** The corner of the display that shows the top left of a dashboard, as `tests/test_rotation.py` proves. */
const TURNED_CORNERS = JSON.parse(
  readFileSync(
    path.join(import.meta.dirname, "../../tests/fixtures/turned_corners.json"),
    "utf8"
  )
) as Record<string, string>;

/** Where the light is in the drawing. On the display itself it is at the bottom left. */
const lightCorner = async (dialog: Locator) => {
  const drawing = dialog.locator("ods-display-preview");
  const housing = await drawing.locator(".housing").boundingBox();
  const light = await drawing.locator(".light").boundingBox();
  if (!housing || !light) throw new Error("The display is not drawn");
  const isLeft = light.x < housing.x + housing.width / 2;
  const isUpper = light.y < housing.y + housing.height / 2;
  return `${isUpper ? "top" : "bottom"}-${isLeft ? "left" : "right"}`;
};

/** The corner of the light if the top left of the dashboard is upright on the display. */
const lightCornerFor = (rotation: number) => {
  const steps =
    CORNERS.indexOf("bottom-left") -
    CORNERS.indexOf(TURNED_CORNERS[String(rotation)]);
  return CORNERS[(steps + CORNERS.length) % CORNERS.length];
};

const turn = (dialog: Locator, side: "left" | "right") =>
  dialog.getByRole("button", { name: `Turn 90° to the ${side}` }).click();

const ask = async (dialog: Locator) => {
  await start(dialog).click();
  await sendCard(dialog).click();
  await expect(question(dialog)).toBeVisible();
};

for (const { name, open } of DIALOGS) {
  test.describe(`in ${name}`, () => {
    test("nothing is sent before Send card, which says what it does", async ({
      page,
    }) => {
      const dialog = await open(page);
      await start(dialog).click();

      await expect(part(dialog)).toContainText("Hallway display");
      await expect(part(dialog)).toContainText("replaces the picture");
      expect(await callCount(page, SEND_CARD)).toBe(0);

      await sendCard(dialog).click();
      await expect(question(dialog)).toBeVisible();
      await expect(part(dialog)).toContainText("asleep");
      expect(await callCount(page, SEND_CARD)).toBe(1);
      expect(await lastCall(page, SEND_CARD)).toEqual({
        type: SEND_CARD,
        device_id: "hallway",
      });
    });

    for (const [value, size] of [
      [1, "800 × 480 px · 0°"],
      [2, "480 × 800 px · 90°"],
      [3, "800 × 480 px · 180°"],
      [4, "480 × 800 px · 270°"],
    ] as const) {
      test(`number ${value} sets the rotation, whatever it was`, async ({
        page,
      }) => {
        const dialog = await open(page);
        await dialog
          .getByRole("button", { name: "Turn 90° to the right" })
          .click();
        await ask(dialog);

        await number(dialog, value).click();

        await expect(preview(dialog)).toContainText(size);
        await expect(part(dialog)).toContainText(
          "The card stays on the display until you send a dashboard"
        );
        await expect(question(dialog)).toHaveCount(0);
      });
    }

    test("Cancel leaves the rotation as it is", async ({ page }) => {
      const dialog = await open(page);
      await ask(dialog);

      await part(dialog)
        .getByRole("button", { name: "Cancel", exact: true })
        .click();

      await expect(question(dialog)).toHaveCount(0);
      await expect(preview(dialog)).toContainText("800 × 480 px · 0°");
      await expect(start(dialog)).toBeFocused();
    });

    test("a send that is late changes nothing after Cancel", async ({
      page,
    }) => {
      const dialog = await open(page);
      await onCommand(page, SEND_CARD, "wait");
      await start(dialog).click();
      await sendCard(dialog).click();
      await expect(
        part(dialog).getByRole("button", { name: "Sending…" })
      ).toBeDisabled();
      await part(dialog)
        .getByRole("button", { name: "Cancel", exact: true })
        .click();

      await finishCommands(page);
      await nextFrame(page);

      await expect(question(dialog)).toHaveCount(0);
      await start(dialog).click();
      await expect(sendCard(dialog)).toBeEnabled();
    });

    test("a send that is late says nothing about another device", async ({
      page,
    }) => {
      const dialog = await open(page);
      await onCommand(page, SEND_CARD, "late-refusal");
      await start(dialog).click();
      await sendCard(dialog).click();
      await dialog
        .getByRole("combobox", { name: "Device" })
        .selectOption("kitchen");

      await expect(sendCard(dialog)).toHaveCount(0);
      await start(dialog).click();
      await finishCommands(page);
      await nextFrame(page);

      await expect(part(dialog).getByRole("alert")).toHaveCount(0);
      await sendCard(dialog).click();
      await expect(question(dialog)).toBeVisible();
      expect(await lastCall(page, SEND_CARD)).toMatchObject({
        device_id: "kitchen",
      });
    });

    test("says why the card was not sent, and can try again", async ({
      page,
    }) => {
      const dialog = await open(page);
      await onCommand(page, SEND_CARD, "drop");
      await start(dialog).click();
      await sendCard(dialog).click();

      await expect(part(dialog)).toContainText("Connection lost");
      await expect(question(dialog)).toHaveCount(0);
      await expect(preview(dialog)).toContainText("0°");

      await sendCard(dialog).click();
      await expect(question(dialog)).toBeVisible();
      await expect(part(dialog)).not.toContainText("Connection lost");
    });

    test("a custom size right after a device has no button", async ({
      page,
    }) => {
      const dialog = await open(page);
      await expect(start(dialog)).toBeVisible();

      await dialog.getByRole("radio", { name: /Custom size/ }).click();

      await expect(dialog.getByLabel("Width")).toBeVisible();
      await expect(start(dialog)).toHaveCount(0);
    });

    test("only a display that Studio can send to gets a card", async ({
      page,
    }) => {
      const dialog = await open(page);
      await dialog.getByRole("radio", { name: /Predefined display/ }).click();
      await expect(start(dialog)).toHaveCount(0);
      await dialog.getByRole("radio", { name: /Custom size/ }).click();
      await expect(start(dialog)).toHaveCount(0);
      await dialog.getByRole("radio", { name: /From device/ }).click();
      await expect(start(dialog)).toBeVisible();
    });
  });
}

test("the card can be sent again, and the question stays meanwhile", async ({
  page,
}) => {
  const dialog = await kitchenSettings(page);
  await ask(dialog);
  await onCommand(page, SEND_CARD, "wait");

  await part(dialog)
    .getByRole("button", { name: "Send again", exact: true })
    .click();
  await expect(question(dialog)).toBeVisible();
  expect(await callCount(page, SEND_CARD)).toBe(1);
  await number(dialog, 3).click();
  await finishCommands(page);
  await expect.poll(() => callCount(page, SEND_CARD)).toBe(2);
  await nextFrame(page);

  await expect(question(dialog)).toHaveCount(0);
  await expect(preview(dialog)).toContainText("180°");
});

test("a display that is not loaded gets the reason, not a button", async ({
  page,
}) => {
  await openGallery(page);
  await page.evaluate(() =>
    window.__ODS_E2E__.resizeDevices({ kitchen: [296, 128] })
  );
  await openDashboard(page, "Kitchen display");
  const dialog = await openSettings(page);

  await expect(part(dialog)).toContainText("is not available");
  await expect(start(dialog)).toHaveCount(0);

  await dialog
    .getByRole("combobox", { name: "Device" })
    .selectOption("kitchen");
  await expect(start(dialog)).toBeVisible();
});

test("a display that went away meanwhile gets the reason too", async ({
  page,
}) => {
  const dialog = await kitchenSettings(page);
  await page.evaluate(() => window.__ODS_E2E__.resizeDevices({}));
  await start(dialog).click();
  await sendCard(dialog).click();

  await expect(part(dialog)).toContainText("is not available");
  await expect(question(dialog)).toHaveCount(0);
});

for (const mode of ["Advanced", "Basic"]) {
  test(`${mode}: the answer is part of Create, and later one undo step`, async ({
    page,
  }) => {
    const created = await newDashboard(page);
    await created.getByRole("radio", { name: new RegExp(mode) }).click();
    await created.getByRole("textbox", { name: "Dashboard name" }).fill("Hall");
    await ask(created);
    await number(created, 2).click();
    await created.getByRole("button", { name: "Create dashboard" }).click();
    await expect(page.locator(".workspace-meta")).toContainText("480 × 800 px");
    expect(await lastCall(page, CREATE)).toMatchObject({
      dashboard: {
        mode: mode.toLowerCase(),
        display: { rotation: 90, width: 480, height: 800, deviceId: "hallway" },
      },
    });

    const settings = await openSettings(page);
    await ask(settings);
    await number(settings, 3).click();
    await expect(page.locator(".workspace-meta")).toContainText("480 × 800 px");
    await settings.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(settings).toHaveCount(0);

    await expect(page.locator(".workspace-meta")).toContainText("800 × 480 px");
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await undo.click();
    await expect(page.locator(".workspace-meta")).toContainText("480 × 800 px");
    await expect(undo).toBeDisabled();
  });
}

test("the arrow turns the display as the card finds it", async ({ page }) => {
  const dialog = await newDashboard(page);
  await turn(dialog, "right");
  // The number 4 is at the bottom left of the card. Turned to the right, it is at the top left.
  const turned = "480 × 800 px · 270°";
  await expect(preview(dialog)).toContainText(turned);
  await turn(dialog, "left");
  await expect(preview(dialog)).toContainText("0°");

  await ask(dialog);
  await number(dialog, 4).click();

  await expect(preview(dialog)).toContainText(turned);
});

test("the housing is drawn as the display hangs", async ({ page }) => {
  const dialog = await newDashboard(page);
  for (const rotation of [0, 270, 180, 90]) {
    await expect(preview(dialog)).toContainText(`px · ${rotation}°`);
    await expect.poll(() => lightCorner(dialog)).toBe(lightCornerFor(rotation));
    await turn(dialog, "right");
  }
});

test("works with the keyboard, and the focus never leaves the part", async ({
  page,
}) => {
  const dialog = await kitchenSettings(page);
  await start(dialog).focus();
  await page.keyboard.press("Enter");
  await expect(part(dialog).locator(".panel")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(sendCard(dialog)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(question(dialog)).toBeVisible();
  await expect(part(dialog).locator(".panel")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(number(dialog, 1)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(number(dialog, 2)).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(preview(dialog)).toContainText("90°");
  await expect(start(dialog)).toBeFocused();
});

test("the question does not take the focus from another field", async ({
  page,
}) => {
  const dialog = await kitchenSettings(page);
  await onCommand(page, SEND_CARD, "wait");
  await start(dialog).click();
  await sendCard(dialog).click();
  const name = dialog.getByLabel("Dashboard name");
  await name.focus();

  await finishCommands(page);

  await expect(question(dialog)).toBeVisible();
  await expect(name).toBeFocused();
});

test("fits a phone in German, with the numbers in their corners", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/?lang=de");
  await page
    .getByRole("button", { name: "Neues Dashboard", exact: true })
    .click();
  const orientation = page.locator("ods-orientation");
  await orientation
    .getByRole("button", { name: "Herausfinden, wo oben ist" })
    .click();
  await orientation.getByRole("button", { name: "Karte senden" }).click();
  const boxOf = async (value: string) => {
    const button = orientation.getByRole("button", {
      name: value,
      exact: true,
    });
    const box = await button.boundingBox();
    if (!box) throw new Error(`Number ${value} is not shown`);
    return box;
  };
  await expect(
    orientation.getByRole("button", { name: "1", exact: true })
  ).toBeVisible();
  const [first, second, third, fourth] = await Promise.all(
    ["1", "2", "3", "4"].map(boxOf)
  );

  expect(first.y).toBe(second.y);
  expect(third.y).toBe(fourth.y);
  expect(first.x).toBe(fourth.x);
  expect(second.x).toBe(third.x);
  expect(first.x + first.width).toBeLessThan(second.x);
  expect(first.y + first.height).toBeLessThan(fourth.y);
  const overflow = await orientation
    .locator(".panel")
    .evaluate((panel) => panel.scrollWidth - panel.clientWidth);
  expect(overflow).toBe(0);
});
