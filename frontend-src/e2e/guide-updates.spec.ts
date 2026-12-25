import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  changeDisplay,
  finishCommands,
  onCommand,
  openWithDashboards,
  SCHEDULE,
  storedDashboard,
} from "./helpers";

/** What the one confirmation of the guide turns on for the display, and what that replaces. */

const CREATE = "opendisplay_studio/create_dashboard";
const SET = "opendisplay_studio/set_display_schedule";
const SEND = "opendisplay_studio/send_to_device";
const WEATHER = storedDashboard("weather", "Weather");

const guide = (page: Page) => page.locator("ods-guide-dialog");
const updates = (page: Page) => page.locator("ods-guide-updates");
const news = (page: Page) => page.locator("ods-app .guide-news");
const button = (page: Page, name: string) =>
  guide(page).getByRole("button", { name, exact: true });
const press = (page: Page, name: string) => button(page, name).click();
const send = (page: Page) => press(page, "Send to Hallway display");

const showSending = async (page: Page) => {
  await openWithDashboards(page, [WEATHER]);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  await page.getByRole("button", { name: "Guide me" }).click();
  await press(page, "Next");
  await expect(
    guide(page).getByRole("radio", { name: "My day", exact: true })
  ).toBeChecked();
  await press(page, "Next");
  await press(page, "Skip");
  await expect(button(page, "Send to Hallway display")).toBeEnabled();
};

/** The commands of the confirmation, in their order. */
const confirmation = (page: Page) =>
  page.evaluate(
    (types) =>
      window.__ODS_E2E__
        .calls()
        .filter(({ type }) => types.includes(String(type))),
    [CREATE, SET, SEND]
  );

const types = async (page: Page) =>
  (await confirmation(page)).map(({ type }) => type);

test("one confirmation stores, selects and sends", async ({ page }) => {
  await showSending(page);
  await expect(updates(page)).toContainText(
    "When you send it, Studio also keeps Hallway display up to date with it: it sends the dashboard again when something in it changes."
  );
  await expect(updates(page)).not.toContainText("takes its place");
  expect(await types(page)).toEqual([]);
  await send(page);

  await expect(guide(page)).toContainText("The picture is on the display");
  await expect(updates(page)).toContainText(
    "Studio keeps Hallway display up to date with this dashboard."
  );
  const [created, selected, sent, ...others] = await confirmation(page);
  expect(others).toEqual([]);
  expect(created.type).toBe(CREATE);
  const { id } = sent.dashboard as { id: string };
  expect(selected).toEqual({
    type: SET,
    device_id: "hallway",
    dashboardId: id,
    automatic: true,
  });
  expect(sent.type).toBe(SEND);
});

test("a paused display is promised no update before the pause ends", async ({
  page,
}) => {
  await showSending(page);
  await changeDisplay(page, "hallway", { pause: { until: null } });
  await expect(updates(page)).toContainText(
    "Hallway display is paused. When you send this dashboard, it still goes out and stays until the pause ends."
  );
  await expect(updates(page)).not.toContainText("sends the dashboard again");
  await send(page);

  await expect(guide(page)).toContainText("The picture is on the display");
  await expect(updates(page)).toContainText(
    "Hallway display is paused. When the pause ends, Studio keeps it up to date with this dashboard."
  );
});

test("it names the usual dashboard that is replaced", async ({ page }) => {
  await showSending(page);
  await changeDisplay(page, "hallway", {
    schedule: { ...SCHEDULE, dashboardId: "weather" },
  });
  await expect(updates(page)).toContainText(
    "The usual dashboard of Hallway display is “Weather”. This one takes its place."
  );
  await send(page);

  await expect(updates(page)).not.toContainText("Weather");
});

test("it says so in general while nobody knows the usual one", async ({
  page,
}) => {
  await openWithDashboards(page, [WEATHER]);
  await page.evaluate(() => window.__ODS_E2E__.displays.refuse(true));
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  await page.getByRole("button", { name: "Guide me" }).click();
  await press(page, "Next");
  await expect(
    guide(page).getByRole("radio", { name: "My day", exact: true })
  ).toBeChecked();
  await press(page, "Next");
  await press(page, "Skip");

  await expect(updates(page)).toContainText(
    "If Hallway display has another usual dashboard, this one takes its place."
  );
});

test("a draft selects nothing", async ({ page }) => {
  await showSending(page);
  await press(page, "Keep as draft");

  await expect(guide(page)).toHaveCount(0);
  expect(await types(page)).toEqual([CREATE]);
});

test("without a display nothing is promised", async ({ page }) => {
  await openWithDashboards(page, [WEATHER]);
  await page
    .getByRole("button", { name: "New dashboard", exact: true })
    .click();
  await page.getByRole("button", { name: "Guide me" }).click();
  await press(page, "Continue without a display");
  await press(page, "Next");
  await press(page, "Skip");
  await expect(button(page, "Keep as draft")).toBeVisible();

  await expect(updates(page)).toHaveCount(0);
});

test("the picture goes out although the display is not kept, and only that is tried again", async ({
  page,
}) => {
  await showSending(page);
  await onCommand(page, SET, "unconfirmed");
  await send(page);

  await expect(guide(page)).toContainText("The picture is on the display");
  await expect(updates(page).getByRole("alert")).toContainText(
    "Studio does not keep Hallway display up to date with this dashboard yet. Studio could not check that this was saved."
  );
  await press(page, "Try again");
  await expect(updates(page)).toContainText("Studio keeps Hallway display");
  await expect(button(page, "Try again")).toHaveCount(0);
  expect(await callCount(page, SEND)).toBe(1);
  expect(await callCount(page, CREATE)).toBe(1);
});

test("a lost answer does not hide that the display is kept", async ({
  page,
}) => {
  await showSending(page);
  await onCommand(page, SET, "lose");
  await send(page);

  await expect(guide(page)).toContainText("The picture is on the display");
  await expect(updates(page).getByRole("status")).toContainText(
    "Studio keeps Hallway display up to date with this dashboard."
  );
  await expect(updates(page).getByRole("alert")).toHaveCount(0);
  await expect(button(page, "Try again")).toHaveCount(0);
});

test("a failure still names what the next try replaces", async ({ page }) => {
  await showSending(page);
  await changeDisplay(page, "hallway", {
    schedule: { ...SCHEDULE, dashboardId: "elsewhere" },
    dashboard: { id: "elsewhere", name: "New here", state: "ready" },
  });
  await onCommand(page, SET, "unconfirmed");
  await send(page);

  await expect(updates(page).getByRole("alert")).toBeVisible();
  await expect(updates(page)).toContainText(
    "The usual dashboard of Hallway display is “New here”. This one takes its place."
  );
});

test("a send that failed is tried again without selecting twice", async ({
  page,
}) => {
  await showSending(page);
  await page.evaluate(() => window.__ODS_E2E__.refuseSends());
  await send(page);
  await expect(guide(page)).toContainText("Saved, but not sent");
  await page.evaluate(() => window.__ODS_E2E__.acceptSends());
  await press(page, "Try again");

  await expect(guide(page)).toContainText("The picture is on the display");
  expect(await types(page)).toEqual([CREATE, SET, SEND, SEND]);
});

test("closed meanwhile, the page says that the display is not kept", async ({
  page,
}) => {
  await showSending(page);
  await onCommand(page, SET, { code: "display_unknown" });
  await onCommand(page, SET, "wait");
  await send(page);
  await expect(guide(page).locator(".status")).toHaveText("Saving…");
  await page.keyboard.press("Escape");
  await expect(guide(page)).toHaveCount(0);
  await finishCommands(page);

  await expect(news(page)).toContainText(
    "“My day”: The picture is on the display."
  );
  await expect(news(page)).toContainText(
    "Studio does not keep Hallway display up to date with this dashboard yet. " +
      "OpenDisplay does not know this display any more."
  );
  await expect(news(page)).toHaveAttribute("alert-type", "warning");
});

test("a file that cannot be read is told before the confirmation", async ({
  page,
}) => {
  await showSending(page);
  await page.evaluate(() => window.__ODS_E2E__.displays.loseSchedules());
  await expect(updates(page).getByRole("alert")).toContainText(
    "Studio cannot read its file"
  );
  await send(page);

  await expect(guide(page)).toContainText("The picture is on the display");
  await expect(updates(page).getByRole("alert")).toContainText(
    "Studio cannot read its file"
  );
});
