import { expect, test, type Page } from "@playwright/test";
import {
  conflictDialog,
  saveElsewhere,
  slots,
  undo,
  widgetsInRegions,
} from "./basic-helpers";
import {
  finishCommands,
  importFile,
  onCommand,
  openWithWidgets,
  showStep,
  storedDashboardFile,
} from "./helpers";

/** Moving a widget of a basic dashboard to another region: by dragging and with the keyboard. */

const A = 0;
const B = 1;
const D = 3;

interface Point {
  x: number;
  y: number;
}

/** A place in the middle of a region, given by the position of its letter. */
const middleOf = async (page: Page, region: number): Promise<Point> => {
  const box = await slots(page).nth(region).boundingBox();
  if (!box) throw new Error("The region is not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Takes the widget of a region and holds it over a point, without letting go. */
const holdOver = async (page: Page, region: number, target: Point) => {
  const start = await middleOf(page, region);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 6 });
};

const drag = async (page: Page, from: number, to: number) => {
  await holdOver(page, from, await middleOf(page, to));
  await page.mouse.up();
};

const openToMove = async (page: Page, letters: string) => {
  await openWithWidgets(page, letters);
  await showStep(page, "Widgets");
};

const target = (page: Page) => page.locator("ods-region-layer .slot.target");
const ghost = (page: Page) => page.locator("ods-region-layer .ghost");
const selected = (page: Page) =>
  page.locator("ods-region-layer .slot.selected");
const status = (page: Page) =>
  page.locator("ods-region-layer").getByRole("status");

/** The transform of the view, which moves when the canvas is panned. */
const view = (page: Page) =>
  page.locator(".canvas-viewport").getAttribute("style");

test("a widget is dragged to a free region, and stays selected there", async ({
  page,
}) => {
  await openToMove(page, "AB");
  const before = await view(page);

  await holdOver(page, A, await middleOf(page, D));
  await expect(ghost(page)).toContainText("sensor-card_1");
  await expect(target(page)).toHaveAttribute("aria-label", "Region D");
  await expect(target(page)).toContainText("Move here");
  await page.mouse.up();

  await expect(ghost(page)).toHaveCount(0);
  await expect(selected(page)).toHaveAttribute("aria-label", "Region D");
  await expect(page.locator("ods-inspector")).toContainText("sensor-card_1");
  await expect(status(page)).toHaveText("sensor-card_1 moved to region D");
  expect(await view(page)).toBe(before);
  expect(await widgetsInRegions(page)).toEqual([
    "",
    "sensor-card_2",
    "",
    "sensor-card_1",
  ]);
});

test("dropped on a taken region the two swap, and one undo puts both back", async ({
  page,
}) => {
  await openToMove(page, "AB");

  await holdOver(page, A, await middleOf(page, B));
  await expect(target(page)).toContainText("Swap with sensor-card_2");
  await page.mouse.up();

  await expect(status(page)).toHaveText(
    "sensor-card_1 moved to region B, sensor-card_2 to region A"
  );
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_2",
    "sensor-card_1",
    "",
    "",
  ]);
  await undo(page).click();
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
  ]);
});

test("the picture shows the widgets in their new places", async ({ page }) => {
  await openToMove(page, "A");
  const picture = page.getByAltText("Authoritative rendered display preview");
  const before = await picture.getAttribute("src");

  await drag(page, A, D);

  await expect(picture).not.toHaveAttribute("src", before ?? "");
  const call = await page.evaluate(() =>
    window.__ODS_E2E__
      .calls()
      .findLast((sent) => sent.type === "opendisplay_studio/compose_preview")
  );
  const items = (call?.dashboard as { items: { region: string }[] }).items;
  expect(items.map(({ region }) => region)).toEqual(["region-4"]);
});

test("dropped outside, on its own region or after Escape nothing changes", async ({
  page,
}) => {
  await openToMove(page, "AB");
  await slots(page).nth(B).click();
  const start = await middleOf(page, A);

  await holdOver(page, A, { x: 5, y: 400 });
  await expect(target(page)).toHaveCount(0);
  await page.mouse.up();
  await holdOver(page, A, { x: start.x + 20, y: start.y + 20 });
  await expect(target(page)).toHaveCount(0);
  await page.mouse.up();
  await holdOver(page, A, await middleOf(page, D));
  await page.keyboard.press("Escape");
  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.move(start.x, start.y);
  await page.mouse.up();

  // No click came out of it either: the other region is still the selected one.
  await expect(selected(page)).toHaveAttribute("aria-label", "Region B");
  await undo(page).click();
  // The only thing to undo is adding the second widget.
  expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
});

test("a panel over the canvas is not a region", async ({ page }) => {
  await openToMove(page, "A");
  // Zoomed in, the regions reach under the panels beside the canvas.
  await page.getByRole("button", { name: "3×" }).click();
  const inspector = await page.locator("ods-inspector aside").boundingBox();
  if (!inspector) throw new Error("The inspector is not visible");
  const stage = await page.locator(".canvas-stage").boundingBox();
  if (!stage) throw new Error("The canvas is not visible");

  await page.mouse.move(stage.x + 40, stage.y + 40);
  await page.mouse.down();
  await page.mouse.move(inspector.x + 60, stage.y + 60, { steps: 6 });
  await expect(ghost(page)).toHaveCount(1);
  await expect(target(page)).toHaveCount(0);
  await page.mouse.up();

  await expect(ghost(page)).toHaveCount(0);
  await expect(status(page)).toHaveText("");
});

test("a click still selects, and an empty region cannot be dragged", async ({
  page,
}) => {
  await openToMove(page, "AB");

  await slots(page).nth(A).click();
  await expect(selected(page)).toHaveAttribute("aria-label", "Region A");
  await holdOver(page, D, await middleOf(page, B));
  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.up();

  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
  ]);
});

for (const key of ["Space", "Control"]) {
  test(`${key} and drag moves the view and no widget`, async ({ page }) => {
    await openToMove(page, "A");
    await slots(page).nth(A).click();
    // The focus goes with the widget, and Space still belongs to the view.
    await page.keyboard.press("ArrowRight");
    await expect(selected(page)).toHaveAttribute("aria-label", "Region B");
    const before = await view(page);

    await page.keyboard.down(key);
    await holdOver(page, B, await middleOf(page, D));
    await expect(ghost(page)).toHaveCount(0);
    await page.mouse.up();
    await page.keyboard.up(key);

    expect(await view(page)).not.toBe(before);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    expect(await widgetsInRegions(page)).toEqual(["", "sensor-card_1", "", ""]);
  });
}

test("a finger drags a widget too", async ({ page }) => {
  await openToMove(page, "A");
  const from = await middleOf(page, A);
  const to = await middleOf(page, D);
  const touches = await page.context().newCDPSession(page);
  const touch = (type: string, points: Point[]) =>
    touches.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: points,
    });

  await touch("touchStart", [from]);
  for (const step of [0.25, 0.5, 0.75, 1]) {
    await touch("touchMove", [
      {
        x: from.x + (to.x - from.x) * step,
        y: from.y + (to.y - from.y) * step,
      },
    ]);
  }
  await expect(target(page)).toHaveAttribute("aria-label", "Region D");
  await touch("touchEnd", []);

  expect(await widgetsInRegions(page)).toEqual(["", "", "", "sensor-card_1"]);
});

test("an arrow key moves the selected widget on, and one undo is one step back", async ({
  page,
}) => {
  await openToMove(page, "AB");
  await slots(page).nth(A).click();
  const before = await view(page);

  await page.keyboard.press("ArrowRight");
  await expect(slots(page).nth(B)).toBeFocused();
  await expect(status(page)).toHaveText(
    "sensor-card_1 moved to region B, sensor-card_2 to region A"
  );
  await page.keyboard.press("ArrowDown");
  await expect(slots(page).nth(D)).toBeFocused();
  await expect(status(page)).toHaveText("sensor-card_1 moved to region D");
  // At the edge of the display there is nowhere to go.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(selected(page)).toHaveAttribute("aria-label", "Region D");
  expect(await view(page)).toBe(before);

  await undo(page).click();
  await expect(selected(page)).toHaveAttribute("aria-label", "Region B");
  await expect(status(page)).toHaveText("");
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_2",
    "sensor-card_1",
    "",
    "",
  ]);
});

test("a key that is held moves the widget once", async ({ page }) => {
  await openWithWidgets(page, "A");
  const columns = page
    .locator("ods-layout-panel")
    .getByRole("spinbutton", { name: "Columns" });
  await columns.fill("4");
  await columns.press("Enter");
  await showStep(page, "Widgets");
  await slots(page).nth(A).click();

  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.down("ArrowRight");
  await page.keyboard.up("ArrowRight");

  await expect(selected(page)).toHaveAttribute("aria-label", "Region B");
});

test("arrow keys move nothing while typing or on the Layout tab", async ({
  page,
}) => {
  await openToMove(page, "A");
  await slots(page).nth(A).click();
  const search = page.locator("ods-library").getByRole("searchbox");
  await search.fill("card");
  await search.press("ArrowLeft");
  await showStep(page, "Layout");
  await page.keyboard.press("ArrowRight");

  expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
});

/** What can float over the Basic editor, which has no context menu, and how it is opened. */
const FLOATING = [
  {
    name: "the Export list",
    part: "ods-popover",
    open: (page: Page) =>
      page.getByRole("button", { name: "Export", exact: true }).click(),
  },
  {
    name: "a picker of the inspector",
    part: "ods-popover",
    open: async (page: Page) => {
      const inspector = page.locator("ods-inspector");
      await inspector.getByText("Appearance", { exact: true }).click();
      await inspector.getByRole("button", { name: /color/i }).first().click();
    },
  },
  {
    name: "the question about deleting",
    part: "ods-confirm-dialog",
    open: (page: Page) => page.keyboard.press("Delete"),
  },
  {
    name: "the keyboard help",
    part: "ods-shortcuts-dialog",
    open: (page: Page) => page.keyboard.press("?"),
  },
];

for (const { name, part, open } of FLOATING) {
  test(`arrow keys move no widget behind ${name}, and do again once it is closed`, async ({
    page,
  }) => {
    await openToMove(page, "A");
    await slots(page).nth(A).click();
    await open(page);
    await expect(page.locator(part)).toHaveCount(1);

    for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
      await page.keyboard.press(key);
      await expect(selected(page)).toHaveAttribute("aria-label", "Region A");
    }
    await expect(status(page)).toHaveText("");
    await page.keyboard.press("Escape");
    await expect(page.locator(part)).toHaveCount(0);

    await page.keyboard.press("ArrowRight");
    await expect(status(page)).toHaveText("sensor-card_1 moved to region B");
  });
}

test("a moved widget keeps its new place when the layout changes", async ({
  page,
}) => {
  await openToMove(page, "AB");
  await drag(page, A, D);
  await showStep(page, "Layout");

  await page
    .locator("ods-layout-panel")
    .getByRole("radio", { name: "Two rows", exact: true })
    .click();

  // In reading order the second widget is the first one now.
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_2",
    "sensor-card_1",
  ]);
});

test("the help names the arrow keys by what they do here", async ({ page }) => {
  await openToMove(page, "A");
  await slots(page).nth(A).click();

  await page.keyboard.press("?");

  await expect(
    page.getByRole("dialog", { name: "Keyboard shortcuts" })
  ).toContainText("Move to the region on the left");
});

/** The version 2 file, with the ids that the widgets of the open dashboard have. */
const fileWithSameWidgets = async (page: Page): Promise<string> => {
  const file = JSON.parse(storedDashboardFile("version-2-basic"));
  const ids = await page.evaluate(() => {
    const call = window.__ODS_E2E__
      .calls()
      .findLast((sent) => sent.type === "opendisplay_studio/compose_preview");
    const { items } = call?.dashboard as { items: { id: string }[] };
    return items.map(({ id }) => id);
  });
  file.dashboard.items.forEach((item: { id: string }, index: number) => {
    item.id = ids[index];
  });
  return JSON.stringify(file);
};

test("a drag ends when a newer version is opened, and moves nothing in it", async ({
  page,
}) => {
  await openToMove(page, "AB");
  await page.keyboard.press("Control+s");
  await expect(
    page.getByRole("button", { name: "Save", exact: true })
  ).toBeDisabled();
  // There and back: something to save, with every widget in its old region.
  await slots(page).nth(A).click();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await saveElsewhere(page);
  const free = await middleOf(page, D);
  await holdOver(page, A, free);
  await expect(ghost(page)).toHaveCount(1);

  await page.keyboard.press("Control+s");
  await conflictDialog(page)
    .getByRole("button", { name: /^Open the newer version/ })
    .press("Enter");
  await expect(conflictDialog(page)).toHaveCount(0);

  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.move(free.x + 5, free.y + 5, { steps: 3 });
  await expect(target(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(undo(page)).toBeDisabled();
  expect(await widgetsInRegions(page)).toEqual([
    "sensor-card_1",
    "sensor-card_2",
    "",
    "",
  ]);
});

for (const moved of [true, false]) {
  const state = moved ? "drag" : "press that is not a drag yet";
  test(`a ${state} ends when a file replaces the widgets, and moves none of them`, async ({
    page,
  }) => {
    await openToMove(page, "AB");
    const file = await fileWithSameWidgets(page);
    await onCommand(page, "opendisplay_studio/prepare_import", "wait");
    await importFile(page, file);
    await holdOver(page, A, await middleOf(page, moved ? D : A));
    await expect(ghost(page)).toHaveCount(moved ? 1 : 0);

    await finishCommands(page);
    const importDialog = page.locator("ods-import-dialog");
    for (const name of ["Next", "Skip"]) {
      await importDialog
        .getByRole("button", { name, exact: true })
        .press("Enter");
    }
    await finishCommands(page);
    await expect(importDialog).toHaveCount(0);

    const free = await middleOf(page, D);
    await page.mouse.move(free.x, free.y, { steps: 3 });
    await expect(ghost(page)).toHaveCount(0);
    await page.mouse.up();
    expect(await widgetsInRegions(page)).toEqual([
      "sensor-card_1",
      "sensor-card_2",
      "",
      "",
    ]);
    // The import is one step; the one before it added the second widget.
    await undo(page).click();
    await undo(page).click();
    expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
  });
}

test("a widget let go behind an open question stays where it is", async ({
  page,
}) => {
  await openToMove(page, "A");
  await slots(page).nth(A).click();
  await holdOver(page, A, await middleOf(page, D));
  await expect(target(page)).toHaveCount(1);
  await page.keyboard.press("Delete");
  const question = page.locator("ods-confirm-dialog");
  await expect(question).toHaveCount(1);

  await page.mouse.up();
  await page.keyboard.press("Escape");

  await expect(question).toHaveCount(0);
  expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
});

test("a drag ends when the Layout tab is opened", async ({ page }) => {
  await openToMove(page, "A");
  await holdOver(page, A, await middleOf(page, D));
  await expect(ghost(page)).toHaveCount(1);
  const tab = (name: string) =>
    page.locator("ods-basic-steps").getByRole("button", { name, exact: true });

  await tab("Layout").press("Enter");
  await expect(slots(page)).toHaveCount(0);
  await tab("Widgets").press("Enter");

  await expect(slots(page)).toHaveCount(4);
  await expect(ghost(page)).toHaveCount(0);
  await page.mouse.up();
  expect(await widgetsInRegions(page)).toEqual(["sensor-card_1", "", "", ""]);
});

test("nothing is offered or moved until the regions are those of the layout", async ({
  page,
}) => {
  await openWithWidgets(page, "ABC");
  await page.evaluate(() => window.__ODS_E2E__.holdLayoutFrames());
  for (const column of [1, 2]) {
    await page
      .getByRole("button", { name: `Cell in row 1 and column ${column}` })
      .click();
  }
  await showStep(page, "Widgets");
  const C = 2;
  const free = await middleOf(page, D);

  await holdOver(page, C, free);
  await expect(ghost(page)).toHaveCount(1);
  await expect(target(page)).toHaveCount(0);
  await page.mouse.up();
  await expect(status(page)).toHaveText("");

  await holdOver(page, C, free);
  await page.evaluate(() => window.__ODS_E2E__.releaseLayoutFrames());
  // The second widget went there when its region was joined with the first one.
  await expect(target(page)).toContainText("Swap with sensor-card_2");
  await page.mouse.up();
  await expect(status(page)).toContainText("sensor-card_2 to region");
});
