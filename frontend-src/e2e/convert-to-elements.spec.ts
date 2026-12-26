import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  lastCall,
  onCommand,
  openDashboard,
  openGallery,
  openWithWidgets,
  showStep,
} from "./helpers";
import {
  board,
  button,
  container,
  expectNothingChanged,
  items,
  outline,
  placeOf,
  row,
  text,
} from "./layout-helpers";
import { fingersOn, moveFingers } from "./touch-helpers";
import type { Dashboard, StudioItem, WidgetItem } from "../src/types";

/** An Inklet becomes a group of the elements that it draws now, once the user agrees. */

const CONVERT = "opendisplay_studio/convert_widget";
const PREVIEW = "opendisplay_studio/compose_preview";

const sensorCard = (
  id: string,
  name: string,
  overrides: Partial<WidgetItem> = {}
): StudioItem => ({
  id,
  name,
  kind: "widget",
  locked: false,
  hidden: false,
  widget: {
    type: "sensor-card",
    version: "1.0.0",
    sources: { entities: [{ id: "sensor.living_room_temperature" }] },
    options: { title: "Living room" },
    fallbackSize: { width: 160, height: 80 },
  },
  layout: { padding: 0 },
  frame: { x: 20, y: 20, width: 160, height: 80 },
  ...overrides,
});

const withoutSources = sensorCard("empty", "Empty", {
  frame: { x: 200, y: 20, width: 160, height: 80 },
});
if (withoutSources.kind === "widget") withoutSources.widget.sources = {};

const missingPackage = sensorCard("missing", "Missing", {
  frame: { x: 200, y: 110, width: 160, height: 40 },
});
if (missingPackage.kind === "widget") missingPackage.widget.type = "gone";

/** Its value is read again, and with it a new picture is drawn. */
const reading: StudioItem = {
  ...text("reading", "Reading"),
  expressions: { value: "{{ states('sensor.kitchen_temperature') }}" },
};

const advanced = board("Advanced", [
  sensorCard("living", "Living room"),
  withoutSources,
  missingPackage,
  reading,
  sensorCard("hidden", "Hidden", {
    hidden: true,
    frame: { x: 20, y: 110, width: 160, height: 40 },
  }),
  sensorCard("templated", "Templated", {
    frame: { x: 200, y: 155, width: 100, height: 40 },
    expressions: { visible: "{{ true }}" },
  }),
  container(
    "closed",
    "Closed",
    270,
    undefined,
    [sensorCard("in-hidden", "In hidden")],
    { hidden: true }
  ),
  container("row", "Row", 200, { display: "flex", gap: 8, padding: 0 }, [
    text("label", "Label"),
    sensorCard("arranged", "Arranged", {
      locked: true,
      layoutRules: { w: 100, h: 40 },
    }),
  ]),
]);

const dialog = (page: Page) =>
  page.locator("ods-confirm-dialog").getByRole("dialog");
const entry = (page: Page) =>
  page.getByRole("menuitem", { name: "Convert to elements…" });

const changed = (page: Page) =>
  page.getByText("The dashboard has changed meanwhile, so “Living room”");
const stopped = (page: Page) =>
  page.getByText(
    "“Living room” was not converted, because you went on with something else."
  );
const preparing = (page: Page) =>
  page.getByRole("status").filter({ hasText: "Preparing the elements…" });

const convert = async (page: Page, id: string): Promise<void> => {
  await row(page, id).click({ button: "right" });
  await entry(page).click();
};

const undoCount = async (page: Page): Promise<number> => {
  let steps = 0;
  while (await button(page, "Undo").isEnabled()) {
    await button(page, "Undo").click();
    steps += 1;
  }
  return steps;
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 1100 });
  await page.addInitScript(
    (dashboards: Dashboard[]) => {
      window.__ODS_PROMO__ = { dashboards };
    },
    [advanced]
  );
  await openGallery(page);
  await openDashboard(page, advanced.name);
});

test("an Inklet becomes a group in one step, and one undo brings it back", async ({
  page,
}) => {
  const before = await items(page);
  const place = await placeOf(outline(page, "living"));
  await outline(page, "living").click({ button: "right" });
  await entry(page).click();

  await expect(dialog(page).getByRole("heading")).toHaveText(
    "Convert “Living room” to elements?"
  );
  await expect(dialog(page)).toContainText(
    "It becomes a group of 3 elements that you can edit one by one. " +
      "The values stay as they are now. You can undo this."
  );
  await expectNothingChanged(page);
  await button(page, "Convert").click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, "living")).toHaveClass(/active/);
  await expect(outline(page, "living")).toHaveClass(/selected/);
  expect(await placeOf(outline(page, "living"))).toEqual(place);
  const [group, ...others] = await items(page);
  expect(group).toMatchObject({
    id: "living",
    name: "Living room",
    kind: "container",
    grouped: true,
    children: [
      { kind: "primitive" },
      { kind: "primitive" },
      { name: "21.4 °C" },
    ],
  });
  expect(others).toEqual(before.slice(1));

  // Its sources and options are back too.
  expect(await undoCount(page)).toBe(1);
  expect(await items(page)).toEqual(before);
  await button(page, "Redo").click();
  expect((await items(page))[0].kind).toBe("container");
});

test("Cancel and Escape change nothing", async ({ page }) => {
  const before = await items(page);
  for (const leave of [
    () => button(page, "Cancel").click(),
    () => page.keyboard.press("Escape"),
  ]) {
    await convert(page, "living");
    await expect(dialog(page)).toBeVisible();
    await leave();
    await expect(dialog(page)).toHaveCount(0);
    await expectNothingChanged(page);
  }
  expect(await items(page)).toEqual(before);
});

test("it is offered for an Inklet that shows something", async ({ page }) => {
  await row(page, "label").click({ button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(entry(page)).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Example data and a placeholder are not values of the user, and what is hidden draws nothing.
  for (const id of ["empty", "missing", "hidden", "in-hidden"]) {
    await row(page, id).click({ button: "right" });
    await expect(entry(page)).toBeDisabled();
    await page.keyboard.press("Escape");
  }
});

test("a basic dashboard has no such entry", async ({ page }) => {
  await openWithWidgets(page, "A");
  await showStep(page, "Widgets");
  await page
    .locator("ods-region-layer .slot:not(.empty)")
    .click({ button: "right" });
  await expect(entry(page)).toHaveCount(0);
});

test("one that is locked and arranged keeps its place and its lock", async ({
  page,
}) => {
  const place = await placeOf(outline(page, "arranged"));
  await convert(page, "arranged");
  await button(page, "Convert").click();
  await expect(dialog(page)).toHaveCount(0);
  const container = (await items(page)).find(({ id }) => id === "row");
  expect(container).toMatchObject({
    children: [
      { id: "label" },
      { id: "arranged", grouped: true, locked: true, layoutRules: { w: 100 } },
    ],
  });
  await expect.poll(() => placeOf(outline(page, "arranged"))).toEqual(place);
  expect(await lastCall(page, CONVERT)).toMatchObject({
    item_id: "arranged",
    language: "en",
  });
});

test("a change while Studio waits is kept, and it says that nothing was converted", async ({
  page,
}) => {
  await onCommand(page, CONVERT, "wait");
  await convert(page, "living");
  await row(page, "label").click();
  await page.keyboard.press("Control+d");
  await finishCommands(page, CONVERT);
  await expect(changed(page)).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  expect((await items(page))[0].kind).toBe("widget");
});

test("a change under the question is kept, and nothing is converted", async ({
  page,
}) => {
  await convert(page, "living");
  await expect(dialog(page)).toBeVisible();
  // The user cannot reach the editor behind the dialog. A paste that was asked for before can.
  await page.locator("ods-structure").evaluate((tree) => {
    const detail = { id: "duplicate", itemId: "reading" };
    tree.dispatchEvent(
      new CustomEvent("command", { detail, bubbles: true, composed: true })
    );
  });
  await button(page, "Convert").click();

  await expect(changed(page)).toBeVisible();
  const [first, ...others] = await items(page);
  expect(first.kind).toBe("widget");
  expect(others).toHaveLength(advanced.items.length);
  expect(await undoCount(page)).toBe(1);
});

test("a reason why it cannot be done stays until it is closed", async ({
  page,
}) => {
  await onCommand(page, CONVERT, {
    code: "too_many_elements",
    translation_placeholders: { name: "Living room", count: 423, room: 180 },
  });
  await convert(page, "living");
  const reason = page.getByText(
    "“Living room” has 423 elements. This dashboard has room for 180."
  );
  await expect(reason).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expectNothingChanged(page);
  const pictures = await callCount(page, PREVIEW);
  await page.evaluate(() =>
    window.__ODS_E2E__.setState("sensor.kitchen_temperature", "23.0")
  );
  await expect.poll(() => callCount(page, PREVIEW)).toBeGreaterThan(pictures);
  await expect(reason).toBeVisible();
  await button(page, "Dismiss alert").click();
  await expect(reason).toHaveCount(0);
});

test.describe("an answer that comes late", () => {
  test.beforeEach(async ({ page }) => {
    await onCommand(page, CONVERT, "wait");
    await convert(page, "living");
  });

  const expectStopped = async (page: Page): Promise<void> => {
    await finishCommands(page, CONVERT);
    await expect(stopped(page)).toBeVisible();
    await expect(
      page.getByRole("dialog", { name: "Convert “Living room”" })
    ).toHaveCount(0);
  };

  test("does not ask over the dashboard settings", async ({ page }) => {
    await page.getByRole("button", { name: /^Dashboard settings/ }).click();
    const settings = page.locator("ods-dashboard-settings").getByRole("dialog");
    await expect(settings).toBeVisible();
    await expectStopped(page);
    await expect(settings).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(1);
  });

  test("does not ask over another question", async ({ page }) => {
    await row(page, "label").click();
    await page.keyboard.press("Delete");
    await expect(dialog(page)).toBeVisible();
    await expectStopped(page);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(dialog(page)).toContainText("Delete");
  });

  test("does not ask over an open menu", async ({ page }) => {
    await row(page, "label").click({ button: "right" });
    await expectStopped(page);
    await expect(page.getByRole("menu")).toBeVisible();
  });

  test("ends when the user leaves Design", async ({ page }) => {
    await button(page, "YAML").click();
    await expect(stopped(page)).toBeVisible();
    await finishCommands(page, CONVERT);
    await expect(dialog(page)).toHaveCount(0);
    await button(page, "Design").click();
    await expect(outline(page, "living")).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    await expectNothingChanged(page);
  });

  test("is not told in a dashboard that was left", async ({ page }) => {
    await button(page, "Dashboards").click();
    await finishCommands(page, CONVERT);
    await openDashboard(page, advanced.name);
    await expect(outline(page, "living")).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    await expect(stopped(page)).toHaveCount(0);
  });

  test("does not take the focus from a field", async ({ page }) => {
    const search = page.getByRole("searchbox", { name: "Search layers" });
    await search.fill("La");
    await expectStopped(page);
    await expect(search).toBeFocused();
    await page.keyboard.type("bel");
    await expect(search).toHaveValue("Label");
  });

  test("waits until the pointer is let go", async ({ page }) => {
    const box = await outline(page, "living").boundingBox();
    if (!box) throw new Error("not visible");
    const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
    await page.mouse.move(...middle);
    await page.mouse.down();
    await finishCommands(page, CONVERT);
    await expect.poll(() => callCount(page, CONVERT)).toBe(1);
    await expect(dialog(page)).toHaveCount(0);
    await page.mouse.up();
    await expect(dialog(page)).toBeVisible();
    await button(page, "Cancel").click();

    // One that moves something has changed the dashboard.
    await convert(page, "living");
    await page.mouse.move(...middle);
    await page.mouse.down();
    await finishCommands(page, CONVERT);
    await expect.poll(() => callCount(page, CONVERT)).toBe(2);
    await page.mouse.move(middle[0] + 60, middle[1] + 40, { steps: 5 });
    await page.mouse.up();
    await expect(changed(page)).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    expect((await items(page))[0]).toMatchObject({ kind: "widget" });
  });

  for (const { fingers, does } of [
    { fingers: 1, does: "rests on it" },
    { fingers: 1, does: "moves the view" },
    { fingers: 2, does: "zoom" },
  ]) {
    test(`waits until no finger is left that ${does}`, async ({ page }) => {
      const box = await outline(
        page,
        does === "moves the view" ? "row" : "living"
      ).boundingBox();
      if (!box) throw new Error("It is not visible");
      const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const places = [middle, { x: middle.x + 90, y: middle.y }];
      const touch = await fingersOn(page);
      await touch("touchStart", middle);
      if (does === "moves the view") {
        await moveFingers(touch, [middle], [{ x: middle.x, y: middle.y + 40 }]);
      }
      if (fingers === 2) {
        await touch("touchStart", ...places);
        await moveFingers(touch, places, [
          middle,
          { x: middle.x + 180, y: middle.y },
        ]);
      }
      await finishCommands(page, CONVERT);
      await expect.poll(() => callCount(page, CONVERT)).toBe(1);
      await page.waitForTimeout(200);
      await expect(dialog(page)).toHaveCount(0);

      await touch("touchEnd");
      await expect(dialog(page)).toBeVisible();
    });
  }

  test("tells of a drag that another finger took back once all are lifted", async ({
    page,
  }) => {
    const box = await outline(page, "living").boundingBox();
    if (!box) throw new Error("It is not visible");
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const to = { x: from.x + 40, y: from.y + 30 };
    const touch = await fingersOn(page);
    await touch("touchStart", from);
    await moveFingers(touch, [from], [to]);
    await finishCommands(page, CONVERT);
    await expect.poll(() => callCount(page, CONVERT)).toBe(1);
    await touch("touchStart", to, { x: to.x + 90, y: to.y });
    await page.waitForTimeout(200);
    await expect(dialog(page)).toHaveCount(0);

    await touch("touchEnd");
    await expect(changed(page)).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
  });

  test("ends when the user leaves Design with a finger down", async ({
    page,
  }) => {
    const box = await outline(page, "living").boundingBox();
    if (!box) throw new Error("It is not visible");
    const touch = await fingersOn(page);
    await touch("touchStart", { x: box.x + 30, y: box.y + 30 });
    await finishCommands(page, CONVERT);
    await page.keyboard.press("Control+e");
    await expect(stopped(page)).toBeVisible();
    await touch("touchEnd");
    await expect(dialog(page)).toHaveCount(0);
  });

  test("also waits for a drag in the tree", async ({ page }) => {
    const box = await row(page, "reading").boundingBox();
    if (!box) throw new Error("not visible");
    await page.mouse.move(box.x + 60, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, box.y + box.height / 2 + 12, {
      steps: 4,
    });
    await finishCommands(page, CONVERT);
    await expect.poll(() => callCount(page, CONVERT)).toBe(1);
    await expect(dialog(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.mouse.up();
  });

  test("says that it prepares the elements after a second", async ({
    page,
  }) => {
    await expect(preparing(page)).toHaveCount(0);
    await expect(preparing(page)).toBeVisible();
    // It is not over the picture, and moves nothing.
    const status = await preparing(page).boundingBox();
    const stage = await page.locator(".canvas").boundingBox();
    if (!status || !stage) throw new Error("not visible");
    expect(status.y + status.height).toBeLessThanOrEqual(stage.y);
    await finishCommands(page, CONVERT);
    await expect(dialog(page)).toBeVisible();
    await expect(preparing(page)).toHaveCount(0);
  });

  test("says so until it is stopped or asked again", async ({ page }) => {
    await expect(preparing(page)).toBeVisible();
    await convert(page, "living");
    await expect(preparing(page)).toHaveCount(0);
    await expect(preparing(page)).toBeVisible();
    await button(page, "YAML").click();
    await button(page, "Design").click();
    await expect(outline(page, "living")).toBeVisible();
    await expect(preparing(page)).toHaveCount(0);
  });
});

test("a lost connection is told in the words of Studio", async ({ page }) => {
  await onCommand(page, CONVERT, "drop");
  await convert(page, "living");
  await expect(
    page.getByText("No answer came, so “Living room” was not converted.")
  ).toBeVisible();
  await expect(preparing(page)).toHaveCount(0);
});

test("the group still appears with its template, and the question says so", async ({
  page,
}) => {
  await convert(page, "templated");
  await expect(dialog(page)).toContainText(
    "Its expression for “Visible” stays, so it can still appear and disappear."
  );
});

test("a phone shows the message and the question over an open panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.getByRole("tab", { name: "Elements" }).click();
  const places = () =>
    Promise.all(
      ["Undo", "Redo", "Try another display"].map((name) =>
        button(page, name).boundingBox()
      )
    );
  const before = await places();
  expect(before[1]!.x + before[1]!.width).toBeLessThanOrEqual(360);
  await onCommand(page, CONVERT, "hold");
  await convert(page, "living");
  await expect(preparing(page)).toBeInViewport({ ratio: 1 });
  // What the user may be about to press stays where it is.
  expect(await places()).toEqual(before);

  await finishCommands(page, CONVERT);
  for (const name of ["Convert", "Cancel"]) {
    await expect(
      dialog(page).getByRole("button", { name, exact: true })
    ).toBeInViewport({ ratio: 1 });
  }
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator("ods-panel-sheet .sheet")).toBeVisible();
});
