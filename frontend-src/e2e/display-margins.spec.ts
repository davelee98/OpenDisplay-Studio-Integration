import { expect, test, type Locator, type Page } from "@playwright/test";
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
import { fingersOn } from "./touch-helpers";

/** What the frame of a display hides: the fields in its details, and the edges on the canvas. */

const SET = "opendisplay_studio/set_display_margins";
const COMPOSE = "opendisplay_studio/compose_preview";
const NAME = "Hallway display";
const MARGINS = { top: 40, right: 0, bottom: 0, left: 80 };
const NO_MARGINS = { top: 0, right: 0, bottom: 0, left: 0 };
const PORTRAIT = { width: 480, height: 800, rotation: 90 };

const DAY = storedDashboard("day", "My day");
const TALL = storedDashboard("tall", "Tall", {
  display: { ...DAY.display, ...PORTRAIT },
});
const UNLINKED = storedDashboard("free", "Free", {
  display: { ...DAY.display, deviceId: null },
});
const BASIC = storedDashboard("basic", "Rooms", {
  mode: "basic",
  layout: {
    columns: 2,
    rows: 1,
    gap: 8,
    regions: [
      { id: "a", row: 0, column: 0, rowSpan: 1, columnSpan: 1 },
      { id: "b", row: 0, column: 1, rowSpan: 1, columnSpan: 1 },
    ],
  },
});

const fields = (page: Page) => page.locator("ods-display-margins");
const field = (page: Page, edge: string) =>
  fields(page).getByRole("spinbutton", { name: edge, exact: true });
const saveButton = (page: Page, name = "Save") =>
  fields(page).getByRole("button", { name, exact: true });
const drawn = (page: Page) => fields(page).locator("svg .visible");
const cover = (page: Page) => page.locator("ods-frame-cover");
const canvas = (page: Page) => page.locator(".canvas");
const picture = (page: Page) => page.locator(".canvas > img");

interface Start {
  dashboards?: Array<typeof DAY>;
  language?: string;
  settings?: string;
  tab?: string;
  more?: string;
}

const openMore = async (
  page: Page,
  {
    dashboards = [DAY],
    language = "en",
    settings = "Open settings",
    tab = "Displays",
    more = "More",
  }: Start = {}
) => {
  await openWithDashboards(page, dashboards, {
    address: `/?lang=${language}`,
  });
  await page.getByRole("button", { name: settings }).click();
  await page.getByRole("tab", { name: tab }).click();
  await page
    .locator("ods-display-details")
    .getByText(more, { exact: true })
    .click();
};

const turn = (page: Page, side: "left" | "right") =>
  fields(page)
    .getByRole("button", { name: `Turn 90° to the ${side}` })
    .click();

const boxOf = async (part: Locator) => {
  const box = await part.boundingBox();
  if (!box) throw new Error("It is not visible");
  return box;
};

test.describe("the pixels that the frame hides", () => {
  test("are typed at the edges, drawn at once and stored with the button", async ({
    page,
  }) => {
    await openMore(page);
    const before = await boxOf(drawn(page));
    await expect(field(page, "Top")).toHaveValue("0");
    await expect(saveButton(page)).toBeDisabled();

    await field(page, "Left").fill("200");
    await expect
      .poll(async () => (await boxOf(drawn(page))).width)
      .toBeCloseTo(before.width * 0.75, 0);
    expect((await boxOf(drawn(page))).height).toBeCloseTo(before.height, 0);
    expect(await callCount(page, SET)).toBe(0);

    await saveButton(page).click();
    await expect(saveButton(page)).toBeDisabled();
    expect(await lastCall(page, SET)).toEqual({
      type: SET,
      device_id: "hallway",
      margins: { top: 0, right: 0, bottom: 0, left: 200 },
    });
    await expect(field(page, "Left")).toHaveValue("200");
    // The button cannot be pressed now, so the focus is where the user can go on.
    await expect(field(page, "Top")).toBeFocused();
  });

  test("are those of the display as it hangs", async ({ page }) => {
    await openMore(page, { dashboards: [DAY, TALL] });
    await changeDisplay(page, "hallway", {
      schedule: { ...SCHEDULE, dashboardId: "tall", automatic: true },
      margins: { top: 0, right: 30, bottom: 0, left: 0 },
    });
    // The top of an upright dashboard that is turned by 90 degrees is the right edge.
    await expect(field(page, "Top")).toHaveValue("30");
    await expect
      .poll(async () => {
        const { width, height } = await boxOf(drawn(page));
        return height > width;
      })
      .toBe(true);

    await field(page, "Right").fill("12");
    await turn(page, "left");
    // What was at the top is at the left now, and what was at the right is at the top.
    await expect(field(page, "Left")).toHaveValue("30");
    await expect(field(page, "Top")).toHaveValue("12");
    await saveButton(page).click();

    expect((await lastCall(page, SET))?.margins).toEqual({
      top: 0,
      right: 30,
      bottom: 12,
      left: 0,
    });
  });

  test("move with the drawing when it is turned", async ({ page }) => {
    await openMore(page);
    await field(page, "Top").fill("100");
    await turn(page, "right");

    await expect(field(page, "Right")).toHaveValue("100");
    await expect(field(page, "Top")).toHaveValue("0");
    // The display is still turning for a moment.
    await expect
      .poll(async () => {
        const all = await boxOf(fields(page).locator("svg .screen"));
        const seen = await boxOf(drawn(page));
        const left = seen.x - all.x;
        const right = all.width - seen.width - left;
        return { left: Math.round(left), isRightHidden: right > 5 };
      })
      .toEqual({ left: 0, isRightHidden: true });
  });

  test("are stored for the edges of the display itself", async ({ page }) => {
    await openMore(page, { dashboards: [UNLINKED] });
    await turn(page, "right");
    await field(page, "Top").fill("40");
    await saveButton(page).click();

    // The left edge of a display is at the top once it is turned to the right.
    expect((await lastCall(page, SET))?.margins).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 40,
    });
  });

  test("leave half of the display free, and it says how much is possible", async ({
    page,
  }) => {
    await openMore(page);
    await field(page, "Left").fill("300");
    await field(page, "Right").fill("101");
    await expect(fields(page)).toContainText(
      "Left and right can be at most 400 pixels together."
    );
    await expect(saveButton(page)).toBeDisabled();
    await field(page, "Right").press("Enter");
    expect(await callCount(page, SET)).toBe(0);

    await field(page, "Right").fill("100");
    await expect(fields(page)).not.toContainText("at most");
    await field(page, "Bottom").fill("241");
    await expect(fields(page)).toContainText(
      "Top and bottom can be at most 240 pixels together."
    );
  });

  test("can be entered with the keyboard alone", async ({ page }) => {
    await openMore(page);
    await field(page, "Top").focus();
    await page.keyboard.type("12");
    await page.keyboard.press("Tab");
    await expect(field(page, "Left")).toBeFocused();
    await page.keyboard.type("-7");
    await page.keyboard.press("Tab");
    await expect(field(page, "Right")).toBeFocused();
    // What is no number of pixels counts as none.
    await expect(field(page, "Left")).toHaveValue("0");
    await field(page, "Right").fill("");
    await page.keyboard.press("Enter");

    expect((await lastCall(page, SET))?.margins).toMatchObject({
      top: 12,
      right: 0,
      left: 0,
    });
    await expect(field(page, "Right")).toBeFocused();
  });

  test("stay as they are typed while other news come", async ({ page }) => {
    await openMore(page);
    await field(page, "Top").fill("15");
    await changeDisplay(page, "hallway", { power: "external" });
    await expect(page.locator("ods-display-details")).toContainText("Cable");
    await expect(field(page, "Top")).toHaveValue("15");
    await expect(saveButton(page)).toBeEnabled();
  });

  test("are kept in the fields when they were refused", async ({ page }) => {
    await openMore(page);
    await onCommand(page, SET, { code: "invalid_margins" });
    await field(page, "Top").fill("15");
    await saveButton(page).click();
    await expect(fields(page)).toContainText(
      "These pixels do not fit the display. Nothing changed."
    );
    await expect(field(page, "Top")).toHaveValue("15");
    await expect(saveButton(page)).toBeEnabled();
  });

  test("are not in doubt any more once the display has them", async ({
    page,
  }) => {
    await openMore(page);
    await onCommand(page, SET, "lose");
    await field(page, "Top").fill("15");
    await saveButton(page).click();

    await expect.poll(() => callCount(page, SET)).toBe(1);
    await expect(saveButton(page)).toBeDisabled();
    await expect(field(page, "Top")).toHaveValue("15");
    const alert = fields(page).locator("ha-alert");
    await expect(alert).toHaveCount(0);

    await field(page, "Top").fill("16");
    await expect(saveButton(page)).toBeEnabled();
    await expect(alert).toContainText("No answer came");
    // The news that come with the new connection settle it.
    await changeDisplay(page, "hallway", {});
    await expect(alert).toHaveCount(0);
  });

  test("stay in doubt while the display does not have them", async ({
    page,
  }) => {
    await openMore(page);
    await onCommand(page, SET, "drop");
    await field(page, "Top").fill("15");
    await saveButton(page).click();

    await expect(fields(page)).toContainText("If it stays, save again.");
    await expect(field(page, "Top")).toHaveValue("15");
    // The number that is stored needs no save, so nothing is said of the one before.
    await field(page, "Top").fill("0");
    await expect(fields(page).locator("ha-alert")).toHaveCount(0);
  });

  test("are told of in the page if the tab was left", async ({ page }) => {
    await openMore(page);
    await onCommand(page, SET, "late-refusal");
    await field(page, "Top").fill("15");
    await saveButton(page).click();
    await expect(saveButton(page, "Saving…")).toBeVisible();
    await page.getByRole("button", { name: "Back to dashboards" }).click();
    await finishCommands(page);
    await expect(page.locator("ods-app")).toContainText(
      `Settings of ${NAME}: No answer came`
    );
  });

  test("cannot be changed while the display is not loaded", async ({
    page,
  }) => {
    await openMore(page);
    await changeDisplay(page, "hallway", {
      isLoaded: false,
      width: null,
      height: null,
      margins: MARGINS,
    });
    await expect(field(page, "Top")).toHaveValue("40");
    for (const edge of ["Top", "Right", "Bottom", "Left"]) {
      await expect(field(page, edge)).toBeDisabled();
    }
    await expect(saveButton(page)).toBeDisabled();
    await expect(fields(page)).toContainText(
      "Home Assistant has to reach the display before you can change this."
    );
  });

  test("can be stored again if Studio cannot use them", async ({ page }) => {
    await openMore(page);
    await changeDisplay(page, "hallway", {
      marginsError: "Hall: margins.top must be a whole number",
    });
    const warning = page.locator("ods-display-details ha-alert");
    await expect(warning).toContainText(
      "check the pixels that the frame hides"
    );
    await expect(warning).not.toContainText("margins.top");

    await saveButton(page).click();
    await expect(warning).toHaveCount(0);
    expect(await callCount(page, SET)).toBe(1);
  });

  test("have to wait for the display if Studio cannot use them", async ({
    page,
  }) => {
    await openMore(page);
    await changeDisplay(page, "hallway", {
      isLoaded: false,
      width: null,
      height: null,
      marginsError: "Hall: margins.top must be a whole number",
    });
    const warning = page.locator("ods-display-details ha-alert");
    await expect(warning).toContainText(
      "Once Home Assistant reaches the display, open More"
    );
  });

  test("stay at their edge of the display while it turns", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await openMore(page);
    await field(page, "Left").fill("200");
    await field(page, "Top").fill("100");
    // How much of the area of the display is drawn as visible, and if that is ever outside.
    const watched = fields(page).evaluate(async (host) => {
      const svg = host.shadowRoot
        ?.querySelector("ods-display-preview")
        ?.shadowRoot?.querySelector("svg");
      const part = (name: string) =>
        svg?.querySelector(name) as SVGGraphicsElement;
      const area = (name: string) => {
        const { a, b, c, d } = part(name).getCTM() as DOMMatrix;
        const { width, height } = part(name).getBBox();
        return width * height * Math.abs(a * d - b * c);
      };
      const shares: number[] = [];
      const started = performance.now();
      while (performance.now() - started < 1000) {
        await new Promise(requestAnimationFrame);
        shares.push(area(".visible") / area(".screen"));
      }
      return { shares, count: shares.length };
    });
    await turn(page, "right");
    const { shares, count } = await watched;
    expect(count).toBeGreaterThan(5);
    // 600 of 800 and 380 of 480 pixels.
    for (const share of shares) expect(share).toBeCloseTo(0.594, 2);
  });
});

for (const [language, settings, tab, more] of [
  ["en", "Open settings", "Displays", "More"],
  ["de", "Einstellungen öffnen", "Displays", "Mehr"],
  ["pl", "Otwórz ustawienia", "Wyświetlacze", "Więcej"],
]) {
  test(`the fields fit a phone in ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openMore(page, { language, settings, tab, more });
    await fields(page).getByRole("spinbutton").first().fill("300");
    await expect(fields(page).locator("ha-alert")).toBeVisible();
    const body = page.locator("ods-settings .settings");
    expect(
      await body.evaluate((part) => part.scrollWidth - part.clientWidth)
    ).toBe(0);
    const whole = await boxOf(page.locator("ods-display-details"));
    for (const part of await fields(page).locator("label, button").all()) {
      const box = await boxOf(part);
      expect(box.x).toBeGreaterThanOrEqual(whole.x);
      expect(box.x + box.width).toBeLessThanOrEqual(whole.x + whole.width);
    }
  });
}

/** Opens a dashboard on a display whose frame hides 40 pixels at the top and 80 at the left. */
const openFramed = async (page: Page, dashboard = DAY) => {
  await page.setViewportSize({ width: 1500, height: 1000 });
  await openWithDashboards(page, [dashboard]);
  await changeDisplay(page, "hallway", { margins: MARGINS });
  await openDashboard(page, dashboard.name);
  await expect(cover(page)).toBeVisible();
};

/** The dashboard in the picture is exactly under the canvas, so its overlay fits. */
const expectPictureUnderCanvas = async (page: Page) => {
  // 720 of 800 pixels are free across, so the dashboard is 720 x 432 and 4 px lower.
  const all = await boxOf(picture(page));
  const dashboard = await boxOf(canvas(page));
  const pixel = all.width / 800;
  expect(all.x + 80 * pixel).toBeCloseTo(dashboard.x, 0);
  expect(all.y + 44 * pixel).toBeCloseTo(dashboard.y, 0);
  expect(720 * pixel).toBeCloseTo(dashboard.width, 0);
  expect(432 * pixel).toBeCloseTo(dashboard.height, 0);
};

const dragBy = async (page: Page, part: Locator, dx: number, dy: number) => {
  const box = await boxOf(part);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
};

const numberField = (page: Page, label: string) =>
  page.getByRole("spinbutton", { name: label, exact: true });

test.describe("the canvas of a display whose frame hides its edges", () => {
  test("shows them around the dashboard, and the whole display fits", async ({
    page,
  }) => {
    await openFramed(page);
    await expectPictureUnderCanvas(page);
    await expect(cover(page)).toContainText(`Hidden by the frame of ${NAME}`);
    await expect(cover(page)).toHaveAttribute("aria-hidden", "true");
    const hidden = cover(page).locator(".hidden");
    // 80 of 800 pixels at the left, and 40 of 480 at the top.
    await expect(hidden).toHaveCSS(
      "clip-path",
      /10% 8\.33333%, 100% 8\.33333%/
    );
    const stage = await boxOf(page.locator(".canvas-stage"));
    const display = await boxOf(cover(page));
    expect(display.x).toBeGreaterThan(stage.x);
    expect(display.x + display.width / 2).toBeCloseTo(
      stage.x + stage.width / 2,
      0
    );
    expect(display.y + display.height / 2).toBeCloseTo(
      stage.y + stage.height / 2,
      0
    );
  });

  test("fits the view again only when the finger is lifted", async ({
    page,
  }) => {
    await openFramed(page);
    const view = page.locator(".canvas-viewport");
    // The dashboard is not in the middle, because the frame hides more at one side.
    await expect(view).not.toHaveAttribute("style", /translate\(0px, 0px\)/);
    const framed = await view.getAttribute("style");
    // The next picture is that of a display without a frame. It comes while a finger is down.
    await changeDisplay(page, "hallway", { margins: NO_MARGINS });
    await onCommand(page, COMPOSE, "wait");
    await libraryItem(page, "Rectangle").click();
    const stage = await boxOf(page.locator(".canvas-stage"));
    const touch = await fingersOn(page);
    await touch("touchStart", { x: stage.x + 20, y: stage.y + 20 });
    await page.waitForTimeout(500);
    await finishCommands(page, COMPOSE);
    await expect(cover(page)).toHaveCount(0);
    expect(await view.getAttribute("style")).toBe(framed);
    await touch("touchEnd");
    await expect(view).not.toHaveAttribute("style", framed ?? "");
  });

  for (const zoom of ["fitted", "at 100 %"]) {
    test(`moves and resizes elements by the pixels of the dashboard, ${zoom}`, async ({
      page,
    }) => {
      await openFramed(page);
      if (zoom !== "fitted") {
        await page.getByRole("button", { name: "Fit", exact: true }).click();
        await expect(page.locator(".zoom-readout")).toHaveText("100%");
      }
      await page.getByRole("button", { name: /^Snap/ }).click();
      await libraryItem(page, "Rectangle").click();
      await expectPictureUnderCanvas(page);
      const pixel = (await boxOf(canvas(page))).width / 800;
      const x = Number(await numberField(page, "X").inputValue());
      const y = Number(await numberField(page, "Y").inputValue());
      const width = Number(await numberField(page, "Width").inputValue());

      const selected = page.locator(".selection.selected");
      await dragBy(page, selected, 60 * pixel, 45 * pixel);
      await expect(numberField(page, "X")).toHaveValue(String(x + 60));
      await expect(numberField(page, "Y")).toHaveValue(String(y + 45));
      const handle = selected.locator('[data-resize-handle="e"]');
      await dragBy(page, handle, 30 * pixel, 0);
      await expect(numberField(page, "Width")).toHaveValue(String(width + 30));

      const box = await boxOf(selected);
      const dashboard = await boxOf(canvas(page));
      expect((box.x - dashboard.x) / pixel).toBeCloseTo(x + 60, 0);
    });
  }

  test("moves the lines of a Basic dashboard as before", async ({ page }) => {
    await openFramed(page, BASIC);
    await expectPictureUnderCanvas(page);
    const line = page.getByRole("separator", {
      name: "Line between columns 1 and 2",
    });
    const pixel = (await boxOf(canvas(page))).width / 800;
    const before = await boxOf(line.locator(".piece").first());
    await dragBy(page, line.locator(".piece").first(), -100 * pixel, 0);
    await expect
      .poll(async () => (await boxOf(line.locator(".piece").first())).x)
      .toBeCloseTo(before.x - 100 * pixel, 0);
  });

  test("shows nothing of it without hidden pixels", async ({ page }) => {
    await openWithDashboards(page, [DAY]);
    await openDashboard(page, "My day");
    await expect(picture(page)).toBeVisible();
    await expect(cover(page)).toHaveCount(0);
    expect(await boxOf(picture(page))).toEqual(await boxOf(canvas(page)));
  });

  test("lets what hangs out of the dashboard show through", async ({
    page,
  }) => {
    await openFramed(page);
    const gaps = await cover(page)
      .locator(".hidden")
      .evaluate((part) => getComputedStyle(part).backgroundImage);
    expect(gaps).toContain("rgba(0, 0, 0, 0)");
  });

  test("gets a new picture after they were saved, and nothing is unsaved", async ({
    page,
  }) => {
    await openWithDashboards(page, [DAY]);
    await openDashboard(page, "My day");
    await expect(picture(page)).toBeVisible();
    await page.getByRole("button", { name: "Dashboards", exact: true }).click();
    await page.getByRole("button", { name: "Open settings" }).click();
    await page.getByRole("tab", { name: "Displays" }).click();
    await page.getByText("More", { exact: true }).click();
    await field(page, "Top").fill("40");
    await field(page, "Left").fill("80");
    const drawnBefore = await callCount(page, COMPOSE);
    await saveButton(page).click();
    await expect.poll(() => callCount(page, COMPOSE)).toBe(drawnBefore + 1);

    await page.getByRole("button", { name: "Back to dashboards" }).click();
    await openDashboard(page, "My day");
    await expect(cover(page)).toBeVisible();
    await expectPictureUnderCanvas(page);
    await expect(page.getByRole("button", { name: /^Undo/ })).toBeDisabled();
    const save = page.getByRole("button", { name: "Save", exact: true });
    await expect(save).toBeDisabled();
  });
});
