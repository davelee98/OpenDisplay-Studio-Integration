import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  changeDisplay,
  finishCommands,
  lastCall,
  libraryItem,
  onCommand,
  openDashboard,
  openWithDashboards,
  SCHEDULE,
  storedDashboard,
} from "./helpers";

/** Sending the open dashboard to other displays than its own, and what is said of each. */

const SEND = "opendisplay_studio/send_to_device";
const SEND_ALL = "opendisplay_studio/send_to_displays";
const SET = "opendisplay_studio/set_display_schedule";
const DAY = storedDashboard("day", "My day");
const UNLINKED = storedDashboard("free", "Without a display", {
  display: { ...DAY.display, deviceId: null },
});
const WEATHER = storedDashboard("weather", "Weather");
const ON_DISPLAY = "The picture is on the display";
const ARROW = "Send to other displays";
const KEEP = "Keep these displays up to date with this dashboard";

const header = (page: Page) => page.locator("ods-header");
const button = (page: Page, name: string) =>
  header(page).getByRole("button", { name, exact: true });
/** The content of the panel is beside it in the page, so it is not found inside the panel. */
const menu = (page: Page) => page.locator("ods-popover");
const tick = (page: Page, name: string) =>
  menu(page).getByRole("checkbox", { name });
const lines = (page: Page) => page.locator("ods-delivery-lines li");
const offer = (page: Page) => page.locator("ods-update-offer ha-alert");

/** Opens the list; the second display has the size of the first one, unless told otherwise. */
const open = async (
  page: Page,
  {
    name = "My day",
    address = "/",
    second = [800, 480] as [number, number],
  } = {}
) => {
  await openWithDashboards(page, [DAY, UNLINKED, WEATHER], {
    devices: ["hallway", "kitchen"],
    address,
  });
  await page.evaluate(
    (size) =>
      window.__ODS_E2E__.resizeDevices({ hallway: [800, 480], kitchen: size }),
    second
  );
  await page
    .getByRole("button", { name: new RegExp(name) })
    .first()
    .click();
  await expect(page.locator("ods-canvas img").first()).toBeVisible();
};

const sendToBoth = async (page: Page) => {
  await button(page, ARROW).click();
  await tick(page, "Kitchen e-paper").check();
  await menu(page).getByRole("button", { name: "Send to 2 displays" }).click();
};

test("without another display that fits, nothing is new", async ({ page }) => {
  await open(page, { second: [296, 128] });
  await expect(button(page, "Send to device")).toBeVisible();
  await expect(button(page, ARROW)).toHaveCount(0);
  await button(page, "Send to device").click();

  await expect(page.locator("ods-delivery-status ha-alert")).toContainText(
    ON_DISPLAY
  );
  expect(await callCount(page, SEND)).toBe(1);
  expect(await callCount(page, SEND_ALL)).toBe(0);
  await expect(lines(page)).toHaveCount(0);
});

test("one press still sends to its own display alone", async ({ page }) => {
  await open(page);
  await expect(button(page, ARROW)).toBeVisible();
  await button(page, "Send to device").click();

  await expect(page.locator("ods-delivery-status ha-alert")).toContainText(
    ON_DISPLAY
  );
  expect(await callCount(page, SEND)).toBe(1);
  expect(await callCount(page, SEND_ALL)).toBe(0);
});

test("the open dashboard goes to both with what is not saved", async ({
  page,
}) => {
  await page.clock.install();
  await open(page);
  await libraryItem(page, "Rectangle").click();
  await button(page, ARROW).click();
  await expect(tick(page, "Hallway display")).toBeChecked();
  await expect(tick(page, "Kitchen e-paper")).not.toBeChecked();
  await expect(menu(page)).toContainText("Kitchen e-paper · Black / white");
  await expect(menu(page)).toContainText("turned the same way");
  await expect(menu(page)).not.toContainText("another size");
  await tick(page, "Kitchen e-paper").check();
  await menu(page).getByRole("button", { name: "Send to 2 displays" }).click();

  await expect(menu(page)).toHaveCount(0);
  await expect(lines(page)).toHaveText([
    `Hallway display: ${ON_DISPLAY}`,
    `Kitchen e-paper: ${ON_DISPLAY}`,
  ]);
  expect(await lastCall(page, SEND_ALL)).toMatchObject({
    device_ids: ["hallway", "kitchen"],
    dashboard: { id: "day", items: [{ kind: "primitive" }] },
  });
  expect(await callCount(page, SEND_ALL)).toBe(1);
  expect(await callCount(page, SEND)).toBe(0);
  await expect(offer(page)).toHaveCount(0);

  await page.clock.runFor(30_000);
  await expect(lines(page)).toHaveCount(2);
  await page
    .locator("ods-delivery-lines")
    .getByRole("button", { name: "Dismiss alert" })
    .click();
  await expect(lines(page)).toHaveCount(0);
  await expect(page.locator(".shell")).toBeFocused();
});

test("each display has its own end of the wait", async ({ page }) => {
  await open(page, { address: "/?asleep" });
  await sendToBoth(page);
  await expect(lines(page).nth(0)).toContainText("The display is asleep");
  await expect(lines(page).nth(1)).toContainText("The display is asleep");

  await page.evaluate(() => window.__ODS_E2E__.wakeDisplay("kitchen"));
  await expect(lines(page).nth(1)).toContainText(
    "Kitchen e-paper: The waiting picture arrived"
  );
  await expect(lines(page).nth(0)).toContainText("The display is asleep");

  await page.evaluate(() =>
    window.__ODS_E2E__.dropPicture("hallway", "expired")
  );
  await expect(lines(page).nth(0)).toContainText("it did not wake up in time");
});

test("one display that fails does not hide the other", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__ODS_E2E__.refuseSends(["kitchen"]));
  await sendToBoth(page);

  await expect(lines(page)).toHaveText([
    `Hallway display: ${ON_DISPLAY}`,
    "Kitchen e-paper: The display refused it",
  ]);
});

test("a dashboard that cannot be drawn is told as before", async ({ page }) => {
  await open(page);
  await onCommand(page, SEND_ALL, "refuse");
  await sendToBoth(page);

  await expect(page.getByText("dashboard limit reached")).toBeVisible();
  await expect(lines(page)).toHaveCount(0);
  const listening = (id: string) =>
    page.evaluate((one) => window.__ODS_E2E__.deliveryListeners(one), id);
  expect(await listening("hallway")).toBe(1);
  await expect.poll(() => listening("kitchen")).toBe(0);
  await expect(button(page, "Send to device")).toBeEnabled();
});

test("nothing can be sent twice while it is being sent", async ({ page }) => {
  await open(page);
  await onCommand(page, SEND_ALL, "wait");
  await sendToBoth(page);

  const sending = button(page, "Sending…");
  await expect(sending).toHaveAttribute("aria-disabled", "true");
  await expect(button(page, ARROW)).toBeDisabled();
  await finishCommands(page);
  await expect(lines(page)).toHaveCount(2);
  expect(await callCount(page, SEND_ALL)).toBe(1);
});

test("a double press sends once", async ({ page }) => {
  await open(page);
  await button(page, "Send to device").evaluate((element: HTMLElement) => {
    element.click();
    element.click();
  });

  await expect(page.locator("ods-delivery-status ha-alert")).toBeVisible();
  expect(await callCount(page, SEND)).toBe(1);
});

test("the answer is not told in another dashboard", async ({ page }) => {
  await open(page);
  await onCommand(page, SEND_ALL, "wait");
  await sendToBoth(page);
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Weather");
  await finishCommands(page);

  await expect(button(page, "Send to device")).toBeEnabled();
  await expect(lines(page)).toHaveCount(0);
});

test("a dashboard without a display can be sent too", async ({ page }) => {
  await open(page, { name: "Without a display" });
  await expect(button(page, "Send to device")).toHaveCount(0);
  await button(page, "Send to…").click();
  const send = menu(page).getByRole("button", { name: "Send", exact: true });
  await expect(send).toHaveAttribute("aria-disabled", "true");
  await tick(page, "Kitchen e-paper").check();
  await send.click();

  await expect(lines(page)).toHaveText([`Kitchen e-paper: ${ON_DISPLAY}`]);
  expect(await lastCall(page, SEND_ALL)).toMatchObject({
    device_ids: ["kitchen"],
  });
});

test("without a display that fits, there is nothing to press", async ({
  page,
}) => {
  await openWithDashboards(page, [
    { ...UNLINKED, display: { ...UNLINKED.display, width: 640 } },
  ]);
  await openDashboard(page, "Without a display");
  await expect(page.locator("ods-canvas img").first()).toBeVisible();

  await expect(header(page).getByRole("button", { name: /Send/ })).toHaveCount(
    0
  );
});

test("the menu says which displays are missing in it", async ({ page }) => {
  await open(page, { name: "Without a display" });
  await page.evaluate(() => {
    window.__ODS_E2E__.setDevices(["hallway", "kitchen"], ["Office", "Attic"]);
  });
  await button(page, "Send to…").click();

  await expect(menu(page)).toContainText(
    "Displays of another size are not listed."
  );
  await expect(menu(page)).toContainText(
    "Cannot be reached now: Office, Attic"
  );
  await expect(menu(page).getByRole("checkbox")).toHaveCount(1);
});

test("the names can be read in a dark theme", async ({ page }) => {
  await open(page);
  await page.addStyleTag({
    content: "ods-app { --primary-text-color: #e6e8ec; }",
  });
  await button(page, ARROW).click();

  await expect(menu(page).locator(".target").first()).toHaveCSS(
    "color",
    "rgb(230, 232, 236)"
  );
});

test("an open menu stays when no other display is left", async ({ page }) => {
  await open(page);
  await expect(button(page, ARROW)).toBeVisible();
  await page.evaluate(() =>
    window.__ODS_E2E__.setDevices(["hallway"], ["Kitchen e-paper"])
  );
  await button(page, ARROW).click();

  await expect(menu(page)).toContainText(
    "Cannot be reached now: Kitchen e-paper"
  );
  await expect(menu(page).getByRole("checkbox")).toHaveCount(1);
  await expect(tick(page, "Hallway display")).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(button(page, ARROW)).toHaveCount(0);
  await expect(button(page, "Send to device")).toBeFocused();

  // It does not come back by itself once there is a display again.
  await page.evaluate(() =>
    window.__ODS_E2E__.resizeDevices({ hallway: [800, 480] })
  );
  await page.evaluate(() =>
    window.__ODS_E2E__.setDevices(["hallway", "kitchen"], [])
  );
  await page.evaluate(() =>
    window.__ODS_E2E__.resizeDevices({
      hallway: [800, 480],
      kitchen: [800, 480],
    })
  );
  await page.locator("ods-header .display-button").click();
  await expect(page.locator("ods-dashboard-settings")).toHaveCount(1);
  await expect(menu(page)).toHaveCount(0);
});

test("the focus stays when the display under it is gone", async ({ page }) => {
  await open(page);
  await onCommand(page, "opendisplay_studio/list_devices", "wait");
  await button(page, ARROW).click();
  await tick(page, "Kitchen e-paper").focus();
  await page.evaluate(() => window.__ODS_E2E__.setDevices(["hallway"], []));
  await finishCommands(page);

  await expect(menu(page).getByRole("checkbox")).toHaveCount(1);
  await expect(tick(page, "Hallway display")).toBeFocused();
});

test("a menu without any display can be closed", async ({ page }) => {
  await open(page, { name: "Without a display" });
  await expect(button(page, "Send to…")).toBeVisible();
  await page.evaluate(() =>
    window.__ODS_E2E__.setDevices([], ["Hallway display", "Kitchen e-paper"])
  );
  await button(page, "Send to…").click();
  await expect(menu(page)).toContainText(
    "Cannot be reached now: Hallway display, Kitchen e-paper"
  );
  await expect(menu(page).getByRole("checkbox")).toHaveCount(0);
  await expect(menu(page).getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(menu(page)).toHaveCount(0);
  await expect(button(page, "Send to…")).toHaveCount(0);
  await expect(page.locator(".shell")).toBeFocused();
});

test("the displays stay known when they cannot be read once", async ({
  page,
}) => {
  await open(page);
  await expect(button(page, ARROW)).toBeVisible();
  await onCommand(page, "opendisplay_studio/list_devices", "refuse");
  await button(page, ARROW).click();
  await expect
    .poll(() => page.evaluate(() => window.__ODS_E2E__.calls().length))
    .toBeGreaterThan(0);

  await expect(menu(page).getByRole("checkbox")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(button(page, ARROW)).toBeFocused();
});

for (const [name, dashboard] of [
  ["Send to device", "My day"],
  ["Send to…", "Without a display"],
]) {
  test(`the focus stays on "${name}" after a send`, async ({ page }) => {
    await open(page, { name: dashboard });
    await onCommand(page, name === "Send to…" ? SEND_ALL : SEND, "wait");
    await button(page, name).focus();
    await page.keyboard.press("Enter");
    if (name === "Send to…") {
      await tick(page, "Hallway display").check();
      await menu(page).locator("ha-button").focus();
      await page.keyboard.press("Enter");
    }

    await expect(button(page, "Sending…")).toBeFocused();
    await finishCommands(page);
    await expect(button(page, name)).toBeFocused();
  });
}

test("the ticks stay until another dashboard is opened", async ({ page }) => {
  await open(page);
  await button(page, ARROW).click();
  await tick(page, "Kitchen e-paper").check();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "My day");
  await button(page, ARROW).click();
  await expect(tick(page, "Kitchen e-paper")).toBeChecked();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await openDashboard(page, "Weather");
  await button(page, ARROW).click();
  await expect(tick(page, "Hallway display")).toBeChecked();
  await expect(tick(page, "Kitchen e-paper")).not.toBeChecked();
});

test("the keyboard is enough", async ({ page }) => {
  await open(page);
  await button(page, ARROW).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Send to" })).toBeVisible();
  await expect(tick(page, "Hallway display")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(button(page, ARROW)).toBeFocused();

  // For a moment after it was closed, the menu does not open again.
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(tick(page, "Hallway display")).toBeFocused({ timeout: 100 });
  }).toPass();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(tick(page, "Kitchen e-paper")).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");

  await expect(lines(page)).toHaveCount(2);
  expect(await callCount(page, SEND_ALL)).toBe(1);
});

test("both can be kept up to date with one press", async ({ page }) => {
  await open(page);
  await changeDisplay(page, "kitchen", {
    schedule: { ...SCHEDULE, dashboardId: "weather", automatic: true },
  });
  await sendToBoth(page);
  await expect(lines(page).nth(0)).not.toContainText("Weather");
  await expect(lines(page).nth(1)).toContainText(
    "Kitchen e-paper is kept up to date with “Weather”, which returns at the next update."
  );
  await expect(offer(page)).not.toContainText("Weather");
  await offer(page).getByRole("button", { name: KEEP }).click();

  await expect(offer(page)).toContainText(
    "Studio now keeps Hallway display, Kitchen e-paper up to date with this dashboard."
  );
  await expect(lines(page).nth(1)).not.toContainText("Weather");
  const asked = await page.evaluate(
    (type) => window.__ODS_E2E__.calls().filter((call) => call.type === type),
    SET
  );
  expect(asked).toEqual(
    ["hallway", "kitchen"].map((device_id) => ({
      type: SET,
      device_id,
      dashboardId: "day",
      automatic: true,
    }))
  );
});

const RETURNS =
  "Kitchen e-paper is kept up to date with “Weather”, which returns at the next update.";

const sendWhereWeatherReturns = async (page: Page) => {
  await open(page);
  await changeDisplay(page, "kitchen", {
    schedule: { ...SCHEDULE, dashboardId: "weather", automatic: true },
  });
  await sendToBoth(page);
  await expect(lines(page).nth(1)).toContainText(RETURNS);
};

test("what returns is still told once the offer is closed", async ({
  page,
}) => {
  await sendWhereWeatherReturns(page);
  await offer(page).getByRole("button", { name: "Dismiss alert" }).click();

  await expect(offer(page)).toHaveCount(0);
  await expect(lines(page).nth(1)).toContainText(RETURNS);
});

test("the offer tells what returns once the lines are closed", async ({
  page,
}) => {
  await sendWhereWeatherReturns(page);
  await page
    .locator("ods-delivery-lines")
    .getByRole("button", { name: "Dismiss alert" })
    .click();

  await expect(lines(page)).toHaveCount(0);
  await expect(offer(page)).toContainText(RETURNS);
  await expect(offer(page).getByRole("button", { name: KEEP })).toBeVisible();
});

test.describe("one of two displays is paused", () => {
  const STAYS =
    "Kitchen e-paper is paused. This picture stays until the pause ends, or until you send another one.";

  test("its line says so, and the offer promises it nothing", async ({
    page,
  }) => {
    await open(page);
    await changeDisplay(page, "kitchen", {
      schedule: { ...SCHEDULE, dashboardId: "weather", automatic: true },
      pause: { until: null },
    });
    await sendToBoth(page);
    await expect(lines(page).nth(0)).not.toContainText("paused");
    await expect(lines(page).nth(1)).toContainText(STAYS);
    await expect(lines(page).nth(1)).not.toContainText("returns");
    await expect(offer(page)).not.toContainText("paused");
    await offer(page).getByRole("button", { name: KEEP }).click();

    await expect(offer(page)).toContainText(
      "Studio now keeps Hallway display up to date with this dashboard."
    );
    await expect(offer(page)).toContainText(
      "Kitchen e-paper is paused. When the pause ends, Studio keeps it up to date with this dashboard."
    );
  });

  test("a picture that did not get there does not stay", async ({ page }) => {
    await open(page);
    await changeDisplay(page, "kitchen", { pause: { until: null } });
    await page.evaluate(() => window.__ODS_E2E__.refuseSends(["kitchen"]));
    await sendToBoth(page);

    await expect(lines(page).nth(1)).not.toContainText("paused");
  });

  test("a picture that gave way to another does not stay", async ({ page }) => {
    await open(page, { address: "/?asleep" });
    await changeDisplay(page, "kitchen", { pause: { until: null } });
    await sendToBoth(page);
    await expect(lines(page).nth(1)).toContainText(STAYS);
    await page.evaluate(() =>
      window.__ODS_E2E__.sendElsewhere("kitchen", "Office")
    );

    await expect(lines(page).nth(1)).toContainText("Office");
    await expect(lines(page).nth(1)).not.toContainText("stays");
    await expect(offer(page)).not.toContainText("stays");
  });
});

test("a display that failed is not offered", async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__ODS_E2E__.refuseSends(["kitchen"]));
  await sendToBoth(page);

  await expect(
    offer(page).getByRole("button", {
      name: "Keep Hallway display up to date with this dashboard",
    })
  ).toBeVisible();
});

test("the reason is told when nothing was kept", async ({ page }) => {
  await open(page);
  await sendToBoth(page);
  await onCommand(page, SET, { code: "display_unknown" });
  await offer(page).getByRole("button", { name: KEEP }).click();

  await expect(offer(page).getByRole("alert")).toHaveCount(2);
  await expect(offer(page).getByRole("alert").first()).toContainText(
    "Hallway display"
  );
  await expect(offer(page).getByRole("button", { name: KEEP })).toBeVisible();
});

for (const language of ["en", "de", "pl"]) {
  test(`a phone has room for it: ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, { address: `/?lang=${language}` });
    const control = page.locator("ods-send-button");
    await expect(control).toBeInViewport({ ratio: 1 });
    await control.locator(".others").click();
    const panel = page.locator("ods-popover .popover");
    await expect(panel).toBeInViewport({ ratio: 1 });
    // No text of it is cut.
    expect(
      await panel.evaluate((box) => box.scrollWidth - box.clientWidth)
    ).toBe(0);
    await menu(page).getByRole("checkbox").nth(1).check();
    await menu(page).locator("ha-button").click();

    await expect(lines(page)).toHaveCount(2);
    await expect(lines(page).nth(1)).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(360);
  });
}

test("German has words for all of it", async ({ page }) => {
  await open(page, { address: "/?lang=de" });
  await button(page, "An andere Displays senden").click();
  await expect(page.getByRole("dialog", { name: "Senden an" })).toBeVisible();
  const panel = menu(page);
  await expect(panel).toContainText("gleich herum");
  await panel.getByRole("checkbox", { name: "Kitchen e-paper" }).check();
  await panel.getByRole("button", { name: "An 2 Displays senden" }).click();

  await expect(lines(page).nth(1)).toHaveText(
    "Kitchen e-paper: Das Bild ist auf dem Display"
  );
  await expect(offer(page)).toContainText(
    "Diese Displays mit diesem Dashboard aktuell halten"
  );
});
