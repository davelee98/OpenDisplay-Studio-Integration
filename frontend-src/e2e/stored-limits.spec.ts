import { expect, test, type Page } from "@playwright/test";
import {
  lastCall,
  openDashboard,
  openDashboardMenu,
  openWithDashboards,
  storedDashboard,
} from "./helpers";

/** The editor stops where the backend would refuse to store what it makes. */

const UPDATE = "opendisplay_studio/update_dashboard";

const base = (id: string) => ({ id, name: id, locked: false, hidden: false });

const rectangle = (id: string, x: number, width: number) => ({
  ...base(id),
  kind: "primitive",
  primitive: {
    type: "rectangle",
    x_start: x,
    y_start: 100,
    x_end: x + width - 1,
    y_end: 180,
    fill: "black",
    outline: "black",
    width: 1,
    radius: 0,
  },
});

const container = (
  id: string,
  x: number,
  grouped: boolean,
  children: unknown[]
) => ({
  ...base(id),
  kind: "container",
  x,
  // Below each other, so that both can be taken hold of.
  y: grouped ? 0 : 200,
  width: 100,
  height: 300,
  grouped,
  background: null,
  children,
});

/** The display is 800 pixels wide, so a place can be stored from -800 to 1600. */
const items = [
  container("Thin", 100, false, [rectangle("Wide", -20, 1420)]),
  {
    ...base("Line"),
    kind: "primitive",
    primitive: {
      type: "line",
      x_start: 100,
      y_start: 440,
      x_end: 300,
      y_end: 440,
      fill: "black",
      width: 2,
    },
  },
  rectangle("West", -700, 720),
  rectangle("East", 780, 400),
  container("Far", 1100, false, [
    rectangle("Inside", -790, 100),
    rectangle("Beside", -600, 100),
  ]),
  container("Set", 300, true, [rectangle("Long", 0, 400)]),
];

const row = (page: Page, id: string) =>
  page.locator(`.layer-row[data-item-id="${id}"]`);
const outline = (page: Page, id: string) =>
  page.locator(`.selection[data-item-id="${id}"]`);

interface Saved {
  items: Array<{ primitive?: Record<string, number> }>;
}

const savedItems = async (page: Page): Promise<Saved> => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => lastCall(page, UPDATE)).toBeTruthy();
  const call = await lastCall(page, UPDATE);
  return (call as { dashboard: Saved }).dashboard;
};

const centerOf = async (page: Page, selector: string) => {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const dragBy = async (page: Page, selector: string, dx: number) => {
  const { x, y } = await centerOf(page, selector);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 10 });
  await page.mouse.up();
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 1000 });
  await openWithDashboards(page, [storedDashboard("wide", "Wide", { items })]);
  await openDashboard(page, "Wide");
});

test("elements that lie too far apart are not grouped, and it says why", async ({
  page,
}) => {
  await row(page, "West").click();
  await row(page, "East").click({ modifiers: ["Shift"] });
  await page.keyboard.press("Control+g");

  await expect(
    page.getByText("These elements lie too far apart.")
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("a selection stops at the last place that can be stored", async ({
  page,
}) => {
  await row(page, "Inside").click();
  await row(page, "Beside").click({ modifiers: ["Shift"] });
  await dragBy(page, '.selection[data-item-id="Inside"]', -150);

  expect(await savedItems(page)).toMatchObject({
    items: [
      {},
      {},
      {},
      {},
      { children: [{ primitive: { x_start: -800, x_end: -701 } }, {}] },
      {},
    ],
  });
});

test("a group stops growing when something in it could not be stored", async ({
  page,
}) => {
  await row(page, "Set").click();
  const width = page.getByRole("spinbutton", { name: "Width", exact: true });
  await width.fill("1600");
  await width.press("Enter");

  // The rectangle in it is four times as wide as the group.
  await expect(width).toHaveValue("401");
  await expect(outline(page, "Set")).toBeVisible();
});

test("aligning stops at the last place that can be stored", async ({
  page,
}) => {
  await row(page, "Wide").click();
  await page
    .getByRole("button", { name: "Align right edges", exact: true })
    .click();

  expect(await savedItems(page)).toMatchObject({
    items: expect.arrayContaining([
      expect.objectContaining({
        children: [
          expect.objectContaining({
            primitive: expect.objectContaining({ x_start: -800, x_end: 619 }),
          }),
        ],
      }),
    ]),
  });
});

test("one end of a line is not dragged onto the other", async ({ page }) => {
  await row(page, "Line").click();
  const start = await centerOf(page, "[data-point-handle='0']");
  const end = await centerOf(page, "[data-point-handle='1']");
  await page.mouse.move(end.x, end.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 40, start.y, { steps: 5 });
  await page.mouse.move(start.x, start.y);
  await page.mouse.up();

  const [, line] = (await savedItems(page)).items;
  const { x_start, x_end } = line.primitive ?? {};
  expect(x_start).toBe(100);
  expect(x_end).toBeGreaterThan(100);
});

const FACE = "\u{1F642}";

test("a name has at most 100 characters in every field", async ({ page }) => {
  const long = FACE.repeat(130);
  const most = FACE.repeat(100);
  const name = page.getByRole("textbox", { name: "Dashboard name" });
  await name.click();
  await name.press("Control+a");
  await page.keyboard.insertText(long);
  await expect(name).toHaveValue(most);

  await row(page, "West").click();
  await page.keyboard.press("F2");
  const layer = page.locator(".layer-row .rename");
  await expect(layer).toBeFocused();
  await page.keyboard.insertText(long);
  await expect(layer).toHaveValue(most);
  await page.keyboard.press("Enter");
  await expect(row(page, "West").locator("strong")).toHaveText(most);

  await savedItems(page);
  await page.getByRole("button", { name: "Dashboards", exact: true }).click();
  const menu = await openDashboardMenu(page, most);
  await menu.getByRole("menuitem", { name: "Rename", exact: true }).click();
  const card = page.getByRole("textbox", { name: /^Rename dashboard/ });
  await card.press("Control+a");
  await page.keyboard.insertText(`${FACE.repeat(110)}!`);
  await expect(card).toHaveValue(most);
});

test("a name that is still being composed is cut only when it is done", async ({
  page,
}) => {
  const name = page.getByRole("textbox", { name: "Dashboard name" });
  await name.fill("n".repeat(99));
  await name.press("End");
  const session = await page.context().newCDPSession(page);
  const text = "\u304b\u306a";
  await session.send("Input.imeSetComposition", {
    text,
    selectionStart: 2,
    selectionEnd: 2,
  });
  await expect(name).toHaveValue(`${"n".repeat(99)}${text}`);
  await session.send("Input.insertText", { text });
  await expect(name).toHaveValue(`${"n".repeat(99)}${text[0]}`);
});

test("the settings say when a name is too long", async ({ page }) => {
  await page.locator("ods-header .display-button").click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByRole("textbox", { name: "Name" });
  await name.fill("n".repeat(101));

  await expect(dialog).toContainText("It can have at most 100 characters.");
  const apply = dialog.getByRole("button", { name: "Apply" });
  await expect(apply).toBeDisabled();
  await name.fill("n".repeat(100));
  await expect(apply).toBeEnabled();
});
