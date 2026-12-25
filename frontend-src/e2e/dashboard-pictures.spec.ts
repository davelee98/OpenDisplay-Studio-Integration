import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  onCommand,
  openDashboard,
  openDashboardMenu,
} from "./helpers";

/** The pictures on the cards of the list of dashboards, drawn by the backend one by one. */

const COMMAND = "opendisplay_studio/dashboard_picture";

const showList = (page: Page) =>
  expect(
    page.getByRole("heading", { name: "Dashboards", exact: true })
  ).toBeVisible();

/** Opens the list; every drawing waits for `finishPicture` when they are `held`. */
const openList = async (page: Page, drawings: "held" | "at once") => {
  await page.goto(drawings === "held" ? "/?hold-pictures" : "/");
  await showList(page);
};

const backToList = async (page: Page) => {
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  await showList(page);
};

const openSettings = (page: Page) =>
  page.locator(".dashboard-settings-button").click();

const leaveSettings = async (page: Page) => {
  await page.getByRole("button", { name: "Back to dashboards" }).click();
  await showList(page);
};

const card = (page: Page, name: string) =>
  page
    .getByRole("button", { name: `Open dashboard ${name}`, exact: true })
    .locator("xpath=..");

const picture = (page: Page, name: string) =>
  card(page, name).locator("ods-display-preview image");

const drawing = (page: Page, name: string) =>
  card(page, name).locator("ods-display-preview .skeleton-title");

/** The text of the picture on a card: the harness draws an SVG. */
const drawnText = async (page: Page, name: string): Promise<string> =>
  decodeURIComponent((await picture(page, name).getAttribute("href")) ?? "");

/** The dashboards that were asked for so far, drawn or only looked up. */
const askedFor = (page: Page, draw: boolean) =>
  page.evaluate(
    ([command, wanted]) =>
      window.__ODS_E2E__
        .calls()
        .filter((call) => call.type === command && call.draw === wanted)
        .map((call) => String(call.dashboard_id)),
    [COMMAND, draw] as const
  );

const finishPicture = (page: Page, error?: string) =>
  page.evaluate((reason) => window.__ODS_E2E__.finishPicture(reason), error);

/** Gives the page time to ask for more than it should. */
const giveTime = (page: Page) => page.waitForTimeout(150);

const setName = async (page: Page, name: string) => {
  const field = page.getByRole("textbox", { name: "Dashboard name" });
  await field.fill(name);
  await field.press("Enter");
};

/** Lists this many dashboards of one size, the first of them on top. */
const listMany = (page: Page, count: number) =>
  page.addInitScript((amount) => {
    const dashboards = Array.from({ length: amount }, (_, index) => ({
      id: `many-${index}`,
      schemaVersion: 1,
      name: `Board ${index}`,
      mode: "advanced",
      status: "draft",
      language: "en",
      display: {
        profileId: "custom",
        width: 800,
        height: 480,
        palette: "bw",
        background: "white",
        padding: 0,
        snapSize: 5,
        rotation: 0,
        deviceId: null,
        mediaAsDesigned: false,
      },
      items: [],
      createdAt: "2026-09-20T10:00:00+00:00",
      updatedAt: `2026-09-20T10:00:${59 - index}+00:00`,
    }));
    window.__ODS_PROMO__ = { dashboards: dashboards as never };
  }, count);

test("appear one after another in place of the drawing of a display", async ({
  page,
}) => {
  await openList(page, "held");
  await expect.poll(() => askedFor(page, true)).toEqual(["demo"]);
  await expect(drawing(page, "Kitchen display")).toHaveCount(1);
  await expect(picture(page, "Kitchen display")).toHaveCount(0);
  expect((await askedFor(page, false)).sort()).toEqual([
    "demo",
    "hallway",
    "office",
  ]);

  await finishPicture(page);
  await expect(picture(page, "Kitchen display")).toHaveCount(1);
  await expect(drawing(page, "Kitchen display")).toHaveCount(0);
  expect(await drawnText(page, "Kitchen display")).toContain("Kitchen");
  await expect(picture(page, "Hallway overview")).toHaveCount(0);
  await expect.poll(() => askedFor(page, true)).toEqual(["demo", "hallway"]);

  await finishPicture(page);
  await expect(picture(page, "Hallway overview")).toHaveCount(1);
  await finishPicture(page);
  await expect(picture(page, "Office status")).toHaveCount(1);
  await giveTime(page);
  expect(await askedFor(page, true)).toEqual(["demo", "hallway", "office"]);
  expect(await askedFor(page, false)).toHaveLength(3);
});

test("fill the screen of the display, also of a turned one", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const display = {
      profileId: "custom",
      width: 480,
      height: 800,
      palette: "bw",
      background: "white",
      padding: 0,
      snapSize: 5,
      rotation: 90,
      deviceId: null,
      mediaAsDesigned: false,
    };
    const tall = {
      id: "tall",
      schemaVersion: 1,
      name: "Tall",
      mode: "advanced",
      status: "draft",
      language: "en",
      display,
      items: [],
      createdAt: "2026-09-20T10:00:00+00:00",
      updatedAt: "2026-09-20T10:00:00+00:00",
    };
    window.__ODS_PROMO__ = { dashboards: [tall] as never };
  });
  await openList(page, "at once");
  await expect(picture(page, "Tall")).toHaveCount(1);

  const [shown, screen] = await Promise.all(
    ["image", ".screen"].map((part) =>
      card(page, "Tall").locator(`ods-display-preview ${part}`).boundingBox()
    )
  );

  expect(shown!.height).toBeGreaterThan(shown!.width);
  for (const side of ["x", "y", "width", "height"] as const) {
    expect(Math.abs(shown![side] - screen![side])).toBeLessThan(1);
  }
});

test("a last word of the list about its cards does not reach the editor", async ({
  page,
}) => {
  await openList(page, "at once");
  await expect(picture(page, "Office status")).toHaveCount(1);
  const before = await callCount(page, COMMAND);

  await page.locator("ods-gallery").evaluate((gallery) => {
    const open = gallery
      .shadowRoot!.querySelector("ods-dashboard-card")!
      .shadowRoot!.querySelector<HTMLElement>(".dashboard-card-open")!;
    open.click();
    gallery.dispatchEvent(
      new CustomEvent("dashboards-seen", {
        detail: { dashboardIds: ["office"] },
      })
    );
  });

  await expect(page.locator("ods-canvas")).toHaveCount(1);
  await giveTime(page);
  expect(await callCount(page, COMMAND)).toBe(before);
});

test("of a display that another panel turned do not show on the old one", async ({
  page,
}) => {
  await openList(page, "held");
  await expect.poll(() => askedFor(page, true)).toEqual(["demo"]);
  await page.evaluate(() => {
    const hallway = window.__ODS_E2E__
      .dashboards()
      .find(({ id }) => id === "hallway")!;
    const { width, height } = hallway.display;
    window.__ODS_E2E__.saveElsewhere("hallway", {
      display: {
        ...hallway.display,
        width: height,
        height: width,
        rotation: 90,
      },
    });
  });
  await finishPicture(page);
  await expect.poll(() => askedFor(page, true)).toEqual(["demo", "hallway"]);
  await finishPicture(page);
  await finishPicture(page);
  await expect(picture(page, "Office status")).toHaveCount(1);

  await expect(picture(page, "Hallway overview")).toHaveCount(0);
  await expect(drawing(page, "Hallway overview")).toHaveCount(1);
});

test("are drawn only for cards on the screen, and for others after scrolling", async ({
  page,
}) => {
  await listMany(page, 40);
  await openList(page, "at once");
  await expect(picture(page, "Board 0")).toHaveCount(1);
  await giveTime(page);
  expect(await askedFor(page, false)).not.toContain("many-39");
  expect((await askedFor(page, false)).length).toBeLessThan(20);

  await card(page, "Board 39").scrollIntoViewIfNeeded();

  await expect(picture(page, "Board 39")).toHaveCount(1);
});

test("of cards that were scrolled past are skipped", async ({ page }) => {
  await listMany(page, 40);
  await openList(page, "held");
  await expect.poll(() => askedFor(page, true)).toEqual(["many-0"]);

  await card(page, "Board 39").scrollIntoViewIfNeeded();
  await expect.poll(() => askedFor(page, false)).toContain("many-39");
  await finishPicture(page);

  await expect.poll(() => askedFor(page, true)).toHaveLength(2);
  expect(Number((await askedFor(page, true))[1].slice(5))).toBeGreaterThan(20);
});

test("follow the dashboards when a search moves them to other cards", async ({
  page,
}) => {
  await openList(page, "at once");
  await expect(picture(page, "Office status")).toHaveCount(1);
  const office = await drawnText(page, "Office status");
  expect(await drawnText(page, "Kitchen display")).not.toBe(office);

  await page.getByRole("searchbox", { name: "Search dashboards" }).fill("off");

  await expect(card(page, "Kitchen display")).toHaveCount(0);
  expect(await drawnText(page, "Office status")).toBe(office);
});

test("are not drawn any more once a dashboard is open", async ({ page }) => {
  await openList(page, "held");
  await expect.poll(() => askedFor(page, true)).toEqual(["demo"]);

  await openDashboard(page, "Hallway overview");
  await finishPicture(page);
  await giveTime(page);
  expect(await askedFor(page, true)).toEqual(["demo"]);

  await backToList(page);
  await expect(picture(page, "Kitchen display")).toHaveCount(1);
  await expect.poll(() => askedFor(page, true)).toEqual(["demo", "hallway"]);
});

test("stop when the settings of a card open its dashboard, and in Settings", async ({
  page,
}) => {
  await openList(page, "held");
  await expect.poll(() => askedFor(page, true)).toEqual(["demo"]);
  const menu = await openDashboardMenu(page, "Office status");
  await menu
    .getByRole("menuitem", { name: "Dashboard settings", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Dashboard settings" })
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await finishPicture(page);
  await giveTime(page);
  expect(await askedFor(page, true)).toEqual(["demo"]);

  await backToList(page);
  await expect.poll(() => askedFor(page, true)).toEqual(["demo", "hallway"]);
  await openSettings(page);
  await finishPicture(page);
  await giveTime(page);
  expect(await askedFor(page, true)).toEqual(["demo", "hallway"]);
});

test("show what was saved in the editor, and nothing that was not", async ({
  page,
}) => {
  await openList(page, "at once");
  await expect(picture(page, "Office status")).toHaveCount(1);
  const before = await drawnText(page, "Kitchen display");

  await openDashboard(page, "Kitchen display");
  await page.locator(".selection").first().click();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Delete element" }).click();
  await expect(page.locator(".selection")).toHaveCount(0);
  await backToList(page);
  await giveTime(page);
  expect(await drawnText(page, "Kitchen display")).toBe(before);

  await openDashboard(page, "Kitchen display");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(save).toBeDisabled();
  await backToList(page);

  await expect
    .poll(() => drawnText(page, "Kitchen display"))
    .not.toContain("Kitchen");
});

test("stay until the new one is there", async ({ page }) => {
  await openList(page, "held");
  for (const name of ["Kitchen display", "Hallway overview", "Office status"]) {
    await finishPicture(page);
    await expect(picture(page, name)).toHaveCount(1);
  }
  const before = await drawnText(page, "Kitchen display");
  const menu = await openDashboardMenu(page, "Kitchen display");
  await menu.getByRole("menuitem", { name: "Rename", exact: true }).click();
  await page.getByRole("textbox", { name: /^Rename dashboard/ }).fill("Cook");
  await page.keyboard.press("Enter");

  await expect.poll(async () => (await askedFor(page, true)).length).toBe(4);
  expect(await drawnText(page, "Cook")).toBe(before);
  await finishPicture(page);
  await giveTime(page);
  expect(await askedFor(page, true)).toHaveLength(4);
});

test("a late answer does not land after the list was left and changed", async ({
  page,
}) => {
  await openList(page, "at once");
  await expect(picture(page, "Office status")).toHaveCount(1);
  await openDashboard(page, "Kitchen display");
  await onCommand(page, COMMAND, "wait");
  await backToList(page);
  await openDashboard(page, "Kitchen display");
  await setName(page, "Cook");
  const save = page.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(save).toBeDisabled();
  await finishCommands(page, COMMAND);
  await giveTime(page);
  // The answers to the lookups before the save lead to no drawing.
  expect(await askedFor(page, true)).toHaveLength(3);
});

test("a failure keeps the drawing, shows no alert and is tried again later", async ({
  page,
}) => {
  await openList(page, "held");
  await expect.poll(() => askedFor(page, true)).toEqual(["demo"]);
  await finishPicture(page, "no such font");
  await expect.poll(() => askedFor(page, true)).toEqual(["demo", "hallway"]);
  await finishPicture(page);
  await expect(picture(page, "Hallway overview")).toHaveCount(1);

  await expect(drawing(page, "Kitchen display")).toHaveCount(1);
  await expect(page.locator("ha-alert")).toHaveCount(0);
  await finishPicture(page);
  await giveTime(page);
  expect(await askedFor(page, true)).toEqual(["demo", "hallway", "office"]);

  await openSettings(page);
  await leaveSettings(page);
  await expect
    .poll(async () => (await askedFor(page, true)).at(-1))
    .toBe("demo");
});

test("are drawn again after the widgets were loaded again", async ({
  page,
}) => {
  await openList(page, "at once");
  await expect(picture(page, "Office status")).toHaveCount(1);
  await openSettings(page);
  await leaveSettings(page);
  await giveTime(page);
  expect(await askedFor(page, true)).toHaveLength(3);

  await openSettings(page);
  await page.getByRole("tab", { name: /Widgets/ }).click();
  await page.getByRole("button", { name: "Reload widgets" }).click();
  await leaveSettings(page);

  await expect.poll(async () => (await askedFor(page, true)).length).toBe(6);

  await onCommand(page, "opendisplay_studio/reload_widgets", "wait");
  await openSettings(page);
  await page.getByRole("tab", { name: /Widgets/ }).click();
  await page.getByRole("button", { name: "Reload widgets" }).click();
  await leaveSettings(page);
  await giveTime(page);
  expect(await askedFor(page, true)).toHaveLength(6);
  await finishCommands(page);
  await expect.poll(async () => (await askedFor(page, true)).length).toBe(9);
});

test("are not asked for again when a state of Home Assistant changes", async ({
  page,
}) => {
  await openList(page, "at once");
  await expect(picture(page, "Office status")).toHaveCount(1);
  const before = await callCount(page, COMMAND);

  await page.evaluate(() =>
    window.__ODS_E2E__.setState("sensor.kitchen_temperature", "30")
  );
  await giveTime(page);

  expect(await callCount(page, COMMAND)).toBe(before);
});

test("are not asked for a broken dashboard, and not after a deletion", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.addEventListener("load", () =>
      window.__ODS_E2E__.breakDashboard("demo", "an option is gone")
    );
  });
  await openList(page, "at once");
  await expect(page.locator("ods-broken-card")).toHaveCount(1);
  await expect(picture(page, "Office status")).toHaveCount(1);
  expect(await askedFor(page, false)).not.toContain("demo");

  const menu = await openDashboardMenu(page, "Office status");
  await menu.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete dashboard", exact: true })
    .click();
  await expect(card(page, "Office status")).toHaveCount(0);
  await giveTime(page);
  expect(await askedFor(page, false)).toEqual(["hallway", "office"]);
});

test("come back after Home Assistant took the panel off the page", async ({
  page,
}) => {
  await openList(page, "at once");
  await expect(picture(page, "Office status")).toHaveCount(1);
  const before = await callCount(page, COMMAND);

  await page.evaluate(() => {
    const panel = document.querySelector("ods-app")!;
    const parent = panel.parentElement!;
    panel.remove();
    parent.append(panel);
  });

  await expect.poll(() => callCount(page, COMMAND)).toBe(before + 3);
  await expect(picture(page, "Office status")).toHaveCount(1);
});
