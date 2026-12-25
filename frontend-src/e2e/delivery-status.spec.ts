import { expect, test, type Page } from "@playwright/test";
import {
  finishCommands,
  importFile,
  libraryItem,
  onCommand,
  openDashboard,
  openKitchen,
} from "./helpers";

/** What the editor says of a sent picture, with a display that sleeps. */

/** Thursday; a picture waits for a day. */
const NOW = new Date("2026-12-24T18:20:00Z");
const DEVICE = "hallway";

const WAITING =
  "The display is asleep. The picture is waiting and goes out when it wakes up, by Fri 18:20 at the latest";
const ARRIVED = "The waiting picture arrived at 18:20";
const DROPPED = "The waiting picture did not reach the display";

const open = async (page: Page, language = "en") => {
  await page.clock.setFixedTime(NOW);
  await page.goto(`/?asleep&lang=${language}`);
  await page.locator(".dashboard-card-open").first().click();
  await expect(page.locator("ods-canvas img").first()).toBeVisible();
};

const send = (page: Page) =>
  page.getByRole("button", { name: "Send to device" }).click();

const status = (page: Page) => page.locator("ods-delivery-status .place");

const wake = (page: Page) =>
  page.evaluate((id) => window.__ODS_E2E__.wakeDisplay(id), DEVICE);

const drop = (page: Page, reason: "expired" | "replaced" | "lost") =>
  page.evaluate(([id, why]) => window.__ODS_E2E__.dropPicture(id, why), [
    DEVICE,
    reason,
  ] as const);

/** Another window sends a dashboard to the display. */
const sendElsewhere = (page: Page, name: string) =>
  page.evaluate(
    ([id, title]) => window.__ODS_E2E__.sendElsewhere(id, title),
    [DEVICE, name]
  );

const close = (page: Page) =>
  status(page).getByRole("button", { name: "Dismiss alert" }).click();

/** How many pages listen to the news about the display. */
const listening = (page: Page) =>
  page.evaluate((id) => window.__ODS_E2E__.deliveryListeners(id), DEVICE);

/** Where the picture of the display is on the page. */
const canvasBox = (page: Page) =>
  page.locator("ods-canvas img").first().boundingBox();

test("a display that is awake has the picture at once", async ({ page }) => {
  await page.clock.install({ time: NOW });
  await openKitchen(page);
  await expect(status(page)).toBeEmpty();
  const before = await canvasBox(page);

  await send(page);

  await expect(status(page)).toContainText("The picture is on the display");
  expect(await canvasBox(page)).toEqual(before);
  await page.clock.runFor(5100);
  await expect(status(page)).toBeEmpty();
});

test("a sleeping display gets the picture when it wakes up", async ({
  page,
}) => {
  await open(page);
  const before = await canvasBox(page);

  await send(page);
  await expect(status(page)).toContainText(WAITING);
  expect(await canvasBox(page)).toEqual(before);

  await wake(page);
  await expect(status(page)).toContainText(ARRIVED);
  await expect(status(page)).not.toContainText("asleep");
  expect(await canvasBox(page)).toEqual(before);

  await close(page);
  await expect(status(page)).toBeEmpty();
  expect(await canvasBox(page)).toEqual(before);
});

test("the editor says why a waiting picture was dropped", async ({ page }) => {
  await open(page);
  await send(page);
  await drop(page, "expired");
  await expect(status(page)).toContainText(
    `${DROPPED}: it did not wake up in time`
  );

  await send(page);
  await expect(status(page)).toContainText(WAITING);
  await expect(status(page)).not.toContainText(DROPPED);
  await drop(page, "lost");
  await expect(status(page)).toContainText("OpenDisplay no longer has it");
});

test("a closed hint stays closed, and the outcome is still told", async ({
  page,
}) => {
  await open(page);
  await send(page);
  await close(page);
  await expect(status(page)).toBeEmpty();
  // Closing must not leave the keyboard nowhere: Undo and the others go on working.
  await expect(page.locator(".shell")).toBeFocused();

  await page.evaluate(() => window.__ODS_E2E__.replaceHass());
  await expect(status(page)).toBeEmpty();

  await wake(page);
  await expect(status(page)).toContainText(ARRIVED);
});

test("a page that is loaded again shows what still waits", async ({ page }) => {
  await open(page);
  await send(page);
  await expect(status(page)).toContainText(WAITING);

  await open(page);
  await expect(status(page)).toContainText(WAITING);

  await wake(page);
  await expect(status(page)).toContainText(ARRIVED);
  await open(page);
  await expect(status(page)).toBeEmpty();
});

test("the picture of another dashboard is named", async ({ page }) => {
  await open(page);
  await sendElsewhere(page, "Office");
  await expect(status(page)).toContainText(
    "“Office” is waiting for this display. It goes out when the display wakes up, by Fri 18:20 at the latest"
  );

  await send(page);
  await expect(status(page)).toContainText(WAITING);
  await sendElsewhere(page, "Office");
  await wake(page);
  await expect(status(page)).toContainText(
    "“Office” arrived on this display at 18:20"
  );
});

test("the card that shows which way is up has words of its own", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("button", { name: /Dashboard settings/ }).click();
  const dialog = page.locator("ods-dashboard-settings");
  await dialog.getByRole("button", { name: "Find out which way up" }).click();
  await dialog.getByRole("button", { name: "Send card" }).click();
  await expect(dialog.locator("ods-orientation .card")).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(status(page)).toContainText(
    "The card with the numbers is waiting for this display"
  );
});

test("missing sources are named together with the wait", async ({ page }) => {
  await open(page);
  await libraryItem(page, "Agenda").click();
  await send(page);

  await expect(status(page)).toContainText(
    `${WAITING}. The display asks for sources for: agenda_1`
  );
});

test("another dashboard does not show what this one waited for", async ({
  page,
}) => {
  await open(page);
  await send(page);
  await expect(status(page)).toContainText(WAITING);
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Hallway overview");
  await expect(status(page)).toBeEmpty();

  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Kitchen display");
  await expect(status(page)).toContainText(WAITING);
});

test("the panel goes on listening after it was taken off the page", async ({
  page,
}) => {
  await open(page);
  await send(page);
  await page.evaluate((id) => {
    const panel = document.querySelector("ods-app")!;
    const { parentElement } = panel;
    panel.remove();
    window.__ODS_E2E__.wakeDisplay(id);
    parentElement!.append(panel);
  }, DEVICE);

  await expect(status(page)).toContainText(ARRIVED);
});

test("sending works without the subscription", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto("/?asleep&no-subscription");
  await openDashboard(page, "Kitchen display");
  await send(page);

  await expect(status(page)).toContainText(WAITING);
  await expect(
    page.getByRole("button", { name: "Send to device" })
  ).toBeEnabled();
});

test("an error stays an error, and what waits is still shown", async ({
  page,
}) => {
  await open(page);
  await send(page);
  await expect(status(page)).toContainText(WAITING);
  await onCommand(page, "opendisplay_studio/send_to_device", "refuse");
  await send(page);

  await expect(page.getByText("dashboard limit reached")).toBeVisible();
  await expect(status(page)).toContainText(WAITING);
});

test("an answer that comes after another dashboard was opened is not shown", async ({
  page,
}) => {
  await openKitchen(page);
  await onCommand(page, "opendisplay_studio/send_to_device", "wait");
  await send(page);
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Hallway overview");
  await finishCommands(page);

  await expect
    .poll(() =>
      page.evaluate(
        (type) => window.__ODS_E2E__.calls().some((call) => call.type === type),
        "opendisplay_studio/send_to_device"
      )
    )
    .toBe(true);
  await expect(status(page)).toBeEmpty();
});

test("an error that comes after another dashboard was opened is not shown", async ({
  page,
}) => {
  await openKitchen(page);
  await onCommand(page, "opendisplay_studio/send_to_device", "wait");
  await page.evaluate(() => window.__ODS_E2E__.refuseSends());
  await send(page);
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Hallway overview");
  await finishCommands(page);
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.__ODS_E2E__
          .calls()
          .some((call) => call.type === "opendisplay_studio/send_to_device")
      )
    )
    .toBe(true);

  await expect(page.getByText("The display refused it")).toHaveCount(0);
});

test("nobody listens in the list, and the outcome is told on the way back", async ({
  page,
}) => {
  await open(page);
  await send(page);
  await expect(status(page)).toContainText(WAITING);
  expect(await listening(page)).toBe(1);

  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await expect.poll(() => listening(page)).toBe(0);
  await wake(page);
  await openDashboard(page, "Kitchen display");

  await expect(status(page)).toContainText(ARRIVED);
  expect(await listening(page)).toBe(1);
});

test("Enter on Close closes the hint and does not enter the selected group", async ({
  page,
}) => {
  await open(page);
  await libraryItem(page, "Rectangle").click();
  await libraryItem(page, "Circle").click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+g");
  await send(page);

  await status(page).getByRole("group").focus();
  await page.keyboard.press("Tab");
  await expect(
    status(page).getByRole("button", { name: "Dismiss alert" })
  ).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(status(page)).toBeEmpty();
  await expect(page.locator(".selection.entered")).toHaveCount(0);
  // From the page itself, the shortcut still works.
  await page.keyboard.press("Enter");
  await expect(page.locator(".selection.entered")).toHaveCount(1);
});

test("a long hint scrolls and keeps Close in sight on a phone", async ({
  page,
}) => {
  const name = "Upstairs landing beside the big window ".repeat(8);
  await open(page);
  await page.evaluate(
    (itemName) =>
      window.__ODS_E2E__.setWarnings([
        { code: "elements_dropped", itemId: "temperature", itemName },
      ]),
    name
  );
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Hallway overview");
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Kitchen display");
  await sendElsewhere(page, name);
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(status(page)).toContainText("Upstairs");

  for (const hint of [status(page), page.locator(".narrow-warning")]) {
    const box = (await hint.locator("ha-alert").boundingBox())!;
    expect(box.height).toBeLessThan(130);
    const button = hint.getByRole("button", { name: "Dismiss alert" });
    await expect(button).toBeInViewport({ ratio: 1 });
    const text = hint.getByRole("group");
    expect(await text.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(
      true
    );
    await button.click();
  }
});

test("the status and another notice do not hide each other", async ({
  page,
}) => {
  await open(page);
  await send(page);
  await expect(status(page)).toContainText(WAITING);
  await importFile(page, "{");
  await expect(page.getByText("The file is not a JSON file")).toBeVisible();

  await expect(status(page)).toContainText(WAITING);
});

test("the status stays in every tab and covers no panel or other hint", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await open(page);
  await send(page);
  const hint = status(page).locator("ha-alert");
  await expect(hint).toContainText(WAITING);
  const box = await hint.boundingBox();
  // The library is 255 px wide and the properties 350 px.
  expect(box!.x).toBeGreaterThanOrEqual(255);
  expect(box!.x + box!.width).toBeLessThanOrEqual(1000 - 350);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "YAML" }).click();
  await expect(
    page.getByRole("heading", { name: "Dashboard YAML" })
  ).toBeVisible();
  await expect(hint).toContainText(WAITING);

  await page.getByRole("button", { name: "Design" }).click();
  await page.evaluate(() =>
    window.__ODS_E2E__.setWarnings([
      {
        code: "elements_dropped",
        itemId: "temperature",
        itemName: "Kitchen",
      },
    ])
  );
  await libraryItem(page, "Rectangle").click();
  await page.setViewportSize({ width: 360, height: 740 });
  const warning = page.locator(".narrow-warning");
  await expect(warning).toBeVisible();
  const above = await hint.boundingBox();
  const below = await warning.boundingBox();
  expect(above!.y + above!.height).toBeLessThanOrEqual(below!.y);
});

for (const [language, button, waiting, arrived] of [
  [
    "de",
    "An Gerät senden",
    "Das Display schläft. Das Bild wartet",
    "Das wartende Bild ist angekommen (18:20)",
  ],
  [
    "pl",
    "Wyślij na urządzenie",
    "Wyświetlacz śpi. Obraz czeka",
    "Oczekujący obraz dotarł na wyświetlacz (18:20)",
  ],
] as const) {
  test(`the wait and its end are told in ${language}`, async ({ page }) => {
    await open(page, language);
    await page.getByRole("button", { name: button }).click();
    await expect(status(page)).toContainText(waiting);

    await wake(page);
    await expect(status(page)).toContainText(arrived);
  });
}

test("the hint stays on a narrow screen and moves nothing there", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page);
  const before = await canvasBox(page);
  await send(page);
  await expect(status(page)).toContainText(WAITING);

  expect(await canvasBox(page)).toEqual(before);
  const box = await status(page).locator("ha-alert").boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360
  );
});
