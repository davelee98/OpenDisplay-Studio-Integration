import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  callCount,
  finishCommands,
  libraryItem,
  onCommand,
  openDashboard,
  openGallery,
} from "./helpers";
import {
  board,
  button,
  childrenOf,
  container,
  expectNothingChanged,
  inklet,
  items,
  LATE,
  namesOf,
  outline,
  placeOf,
  pointAt,
  PREVIEW,
  row,
  status,
  text,
} from "./layout-helpers";
import type { ContainerItem, StudioItem } from "../src/types";

/**
 * Resizing on the canvas in containers that arrange their elements. An element has a handle for
 * each side that it can ask for, and the backend places everything again after the drag.
 */

const handles = (page: Page): Locator => page.locator(".resize-handle");
const handle = (page: Page, side: string): Locator =>
  page.locator(`.resize-${side}`);
const size = (page: Page): Locator => page.locator(".selection-size");

/** Where the outer edge of a handle is across it: at its start, its end or in the middle. */
const shareOf = (side: string, start: string, end: string): number => {
  if (side.includes(start)) return 0;
  return side.includes(end) ? 1 : 0.5;
};

/**
 * A point on the outer edge of a handle, because an element at the side of a container lies over
 * the inner one.
 */
const edgeOf = async (page: Page, side: string): Promise<[number, number]> => {
  const [left, top, width, height] = await placeOf(handle(page, side));
  return [
    left + width * shareOf(side, "w", "e"),
    top + height * shareOf(side, "n", "s"),
  ];
};

/** Takes a handle of the selected element and holds it that far away, on the display. */
const holdHandle = async (
  page: Page,
  side: string,
  dx: number,
  dy: number
): Promise<void> => {
  const [x, y] = await edgeOf(page, side);
  await pointAt(page, x, y);
  await page.mouse.down();
  await pointAt(page, x + dx, y + dy);
};

const dragHandle = async (
  page: Page,
  side: string,
  dx: number,
  dy: number
): Promise<void> => {
  await holdHandle(page, side, dx, dy);
  await page.mouse.up();
};

const sidesOf = async (page: Page, id: string): Promise<string[]> => {
  await row(page, id).click();
  await expect(outline(page, id)).toHaveClass(/selected/);
  return handles(page).evaluateAll((all) =>
    all.map((one) => one.getAttribute("data-resize-handle") ?? "")
  );
};

const rulesOf = async (page: Page, id: string, inside = "box") =>
  (await childrenOf(page, inside)).find((item) => item.id === id)?.layoutRules;

const rectangle = (
  id: string,
  name: string,
  layoutRules?: StudioItem["layoutRules"]
): StudioItem => ({
  ...text(id, name),
  primitive: {
    type: "rectangle",
    x_start: 0,
    y_start: 0,
    x_end: 50,
    y_end: 40,
    fill: null,
    outline: "black",
    width: 1,
    radius: 0,
  },
  layoutRules,
});

const elements = (): StudioItem[] => [
  inklet("title", "Title", { w: 100, h: "50%" }),
  rectangle("shape", "Shape", { w: 50 }),
  text("label", "Label"),
  inklet("locked", "Locked", { w: 20 }),
];

const LAYOUTS: Array<[string, ContainerItem["layoutRules"], string[]]> = [
  ["Row", { display: "flex", gap: 10 }, ["e", "s"]],
  ["Column", { display: "flex", direction: "column" }, ["e", "s"]],
  ["Grid", { display: "grid", columns: 2 }, ["e", "s"]],
  ["Masonry", { display: "masonry", columns: 2 }, ["s"]],
];

const filled = board("Filled", [
  container("box", "Box", 40, { display: "flex", gap: 10 }, [
    inklet("fixed", "Fixed", { w: 100 }),
    inklet("filling", "Filling", { grow: 1 }),
    {
      ...container("panel", "Panel", 0, undefined, [
        { ...inklet("deep", "Deep"), layoutRules: undefined },
      ]),
      layoutRules: { w: 60 },
    },
  ]),
]);

/** A row and a column whose elements ask for more than there is, and one with limits. */
const full = board("Full", [
  container("row", "Row", 10, { display: "flex", gap: 10 }, [
    inklet("wide", "Wide", { w: 200 }),
    inklet("beside", "Beside", { w: 200 }),
    inklet("last", "Last", { w: 100 }),
  ]),
  container(
    "column",
    "Column",
    80,
    { display: "flex", direction: "column" },
    [inklet("high", "High", { h: 100 }), inklet("below", "Below", { h: 100 })],
    { height: 140 }
  ),
  container("limits", "Limits", 230, { display: "flex" }, [
    inklet("limited", "Limited", { w: 100, max_w: "50%", max_h: 60 }),
  ]),
]);

/** A group with a text and a row in it, beside an absolute container around another row. */
const wrapped = board("Wrapped", [
  container(
    "around",
    "Around",
    200,
    undefined,
    [
      {
        ...container("inner", "Inner", 10, { display: "flex" }, [
          inklet("second", "Second", { w: 80 }),
        ]),
        x: 10,
        width: 200,
        height: 40,
      },
    ],
    { height: 80 }
  ),
  container(
    "group",
    "Group",
    40,
    undefined,
    [
      {
        ...container("box", "Box", 10, { display: "flex", gap: 10 }, [
          inklet("first", "First", { w: 80 }),
        ]),
        x: 20,
        width: 200,
        height: 50,
      },
    ],
    { height: 100, grouped: true }
  ),
]);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (dashboards) => {
      window.__ODS_PROMO__ = { dashboards };
    },
    [
      ...LAYOUTS.map(([name, rules]) =>
        board(name, [
          container("box", "Box", 40, rules, elements(), { height: 200 }),
        ])
      ),
      filled,
      full,
      wrapped,
    ]
  );
  await openGallery(page);
});

for (const [name, , sides] of LAYOUTS) {
  test(`an element of a ${name} has handles for what it can ask for`, async ({
    page,
  }) => {
    await openDashboard(page, name);
    expect(await sidesOf(page, "title")).toEqual(sides);
    expect(await sidesOf(page, "shape")).toEqual(sides);
    await expect(page.locator(".rotate-handle, .point-handle")).toHaveCount(0);
    // A text is as large as its letters.
    expect(await sidesOf(page, "label")).toEqual([]);
    await row(page, "locked").hover();
    await button(page, "Lock Locked").click();
    expect(await sidesOf(page, "locked")).toEqual([]);
  });

  test(`a drag in a ${name} writes one side, in one step`, async ({ page }) => {
    await openDashboard(page, name);
    await row(page, "title").click();
    const before = await placeOf(outline(page, "title"));
    const beside = await placeOf(outline(page, "shape"));
    const [left, top, width, height] = before;
    const pictures = await callCount(page, PREVIEW);

    // Only the outline and the size follow the pointer, and only down.
    await holdHandle(page, "s", 40, 30);
    await expect(size(page)).toHaveText(`${width} × ${height + 30}`);
    const held = [left, top, width, height + 30];
    expect(await placeOf(outline(page, "title"))).toEqual(held);
    expect(await placeOf(outline(page, "shape"))).toEqual(beside);
    expect(await callCount(page, PREVIEW)).toBe(pictures);
    await expectNothingChanged(page);

    await page.mouse.up();
    await expect.poll(() => callCount(page, PREVIEW)).toBe(pictures + 1);
    // The percentage gives way to pixels, and the width stays as it was written.
    expect(await rulesOf(page, "title")).toEqual({
      w: 100,
      h: height + 30,
      ...(name === "Column" && { shrink: 0 }),
    });
    await button(page, "Undo").click();
    expect(await rulesOf(page, "title")).toEqual({ w: 100, h: "50%" });
    await expect(button(page, "Undo")).toBeDisabled();
  });
}

test("the others make room after the drag, and Auto takes it back", async ({
  page,
}) => {
  await openDashboard(page, "Row");
  await row(page, "title").click();
  await dragHandle(page, "e", 35, 60);
  await expect
    .poll(async () => (await placeOf(outline(page, "shape")))[0])
    .toBe(185);
  await expect(size(page)).toHaveText("135 × 200");
  expect(await rulesOf(page, "title")).toEqual({
    w: 135,
    h: "50%",
    shrink: 0,
  });
  await expect(row(page, "title")).toHaveClass(/active/);

  await button(page, "Reset width to Auto").click();
  expect(await rulesOf(page, "title")).toEqual({ h: "50%" });
  await button(page, "Undo").click();
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
});

test("an element that fills the rest has no handle on that side", async ({
  page,
}) => {
  await openDashboard(page, "Filled");
  expect(await sidesOf(page, "filling")).toEqual(["s"]);
  expect(await sidesOf(page, "panel")).toEqual(["e", "s"]);
  expect(await sidesOf(page, "deep")).toEqual([]);
});

test("a drag that ends where it began, or with Escape, changes nothing", async ({
  page,
}) => {
  await openDashboard(page, "Row");
  await row(page, "title").click();
  const before = await placeOf(outline(page, "title"));

  const [x, y] = await edgeOf(page, "e");
  await holdHandle(page, "e", 30, 0);
  await expect(size(page)).toHaveText("130 × 200");
  await pointAt(page, x, y);
  await page.mouse.up();
  expect(await placeOf(outline(page, "title"))).toEqual(before);
  await expectNothingChanged(page);

  await holdHandle(page, "s", 0, 30);
  await page.keyboard.press("Escape");
  expect(await placeOf(outline(page, "title"))).toEqual(before);
  await page.mouse.up();
  await expectNothingChanged(page);
  await expect(row(page, "title")).toHaveClass(/active/);

  // Undo during the drag only ends it.
  await dragHandle(page, "s", 0, -20);
  await expect(button(page, "Undo")).toBeEnabled();
  await expect.poll(() => placeOf(outline(page, "title"))).toEqual(before);
  await holdHandle(page, "s", 0, 30);
  await page.keyboard.press("Control+z");
  await page.mouse.up();
  await expect(button(page, "Undo")).toBeEnabled();
  await expect(button(page, "Redo")).toBeDisabled();
});

for (const { direction, id, beside, side, by, start, end } of [
  {
    direction: "row",
    id: "wide",
    beside: "beside",
    side: "e",
    by: [20, 0],
    start: [112, 60],
    end: [172, 60],
  },
  {
    direction: "column",
    id: "high",
    beside: "below",
    side: "s",
    by: [0, 20],
    start: [300, 70],
    end: [300, 130],
  },
] as const) {
  test(`in a ${direction} that is too full, a size set by hand holds`, async ({
    page,
  }) => {
    await openDashboard(page, "Full");
    await row(page, id).click();
    const sizeOf = async (item: string) =>
      (await placeOf(outline(page, item))).slice(2);
    expect(await sizeOf(id)).toEqual(start);
    const room = await sizeOf(beside);
    for (const times of [1, 2, 3]) {
      await dragHandle(page, side, ...by);
      const expected = start.map((length, axis) => length + times * by[axis]);
      await expect.poll(() => sizeOf(id)).toEqual(expected);
      await expect(size(page)).toHaveText(expected.join(" × "));
    }
    expect(await sizeOf(id)).toEqual(end);
    expect(await sizeOf(beside)).not.toEqual(room);
    const key = side === "e" ? "w" : "h";
    const held = side === "e" ? end[0] : end[1];
    expect(await rulesOf(page, id, direction)).toEqual({
      [key]: held,
      shrink: 0,
    });
    // It belongs to the size, so it is not listed as something from YAML.
    await expect(button(page, "Remove Shrink")).toHaveCount(0);
    const name = side === "e" ? "width" : "height";
    await button(page, `Reset ${name} to Auto`).click();
    expect(await rulesOf(page, id, direction)).toBeUndefined();
    for (let step = 0; step < 4; step += 1) {
      await button(page, "Undo").click();
    }
    await expect(button(page, "Undo")).toBeDisabled();
  });
}

test("a drag goes no farther than the limits of the element", async ({
  page,
}) => {
  await openDashboard(page, "Full");
  await row(page, "limited").click();
  await dragHandle(page, "s", 0, 30);
  await expectNothingChanged(page);
  await holdHandle(page, "e", 90, 0);
  await expect(size(page)).toHaveText("150 × 60");
  await page.mouse.up();
  expect(await rulesOf(page, "limited", "limits")).toMatchObject({ w: 150 });
});

test("an Inklet keeps the smallest size of its package", async ({ page }) => {
  await openDashboard(page, "Row");
  await row(page, "title").click();
  await dragHandle(page, "e", -95, 0);
  expect(await rulesOf(page, "title")).toEqual({
    w: 80,
    h: "50%",
    shrink: 0,
  });
});

test("a drag says that the picture is late", async ({ page }) => {
  await openDashboard(page, "Row");
  await row(page, "title").click();
  await onCommand(page, PREVIEW, "wait");
  await dragHandle(page, "e", 20, 0);
  await expect(button(page, "Undo")).toBeEnabled();
  expect(await rulesOf(page, "title")).toEqual({
    w: 120,
    h: "50%",
    shrink: 0,
  });

  // The outline is still the one from before, so nobody knows how large it is now.
  const before = await placeOf(outline(page, "title"));
  await holdHandle(page, "e", 20, 0);
  expect(await placeOf(outline(page, "title"))).toEqual(before);
  await page.mouse.up();
  await expect(page.getByText(LATE)).toBeVisible();
  expect(await rulesOf(page, "title")).toEqual({
    w: 120,
    h: "50%",
    shrink: 0,
  });
  await expect(async () => {
    await finishCommands(page, PREVIEW);
    await expect(size(page)).toHaveText("120 × 200", { timeout: 100 });
  }).toPass();
  await dragHandle(page, "e", 20, 0);
  await expect(page.getByText(LATE)).toHaveCount(0);
  expect(await rulesOf(page, "title")).toEqual({
    w: 140,
    h: "50%",
    shrink: 0,
  });
});

test("a drag goes on from a picture that arrives while it is held", async ({
  page,
}) => {
  await openDashboard(page, "Row");
  await row(page, "title").click();
  await onCommand(page, PREVIEW, "wait");
  await dragHandle(page, "e", 20, 0);
  await holdHandle(page, "e", 30, 0);
  await expect(size(page)).toHaveText("100 × 200");
  await expect(async () => {
    await finishCommands(page, PREVIEW);
    await expect(size(page)).toHaveText("150 × 200", { timeout: 100 });
  }).toPass();
  await page.mouse.up();
  await expect(page.getByText(LATE)).toHaveCount(0);
  expect(await rulesOf(page, "title")).toMatchObject({ w: 150 });
});

test("a change that arrives during a drag of a handle ends it", async ({
  page,
}) => {
  await openDashboard(page, "Row");
  await row(page, "title").click();
  await holdHandle(page, "e", 40, 0);
  await button(page, "Hide Label").dispatchEvent("click");
  await expect(size(page)).toHaveText("100 × 200");
  await page.mouse.up();
  expect(await rulesOf(page, "title")).toEqual({ w: 100, h: "50%" });
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
});

test("the outermost container has all handles, and arranges its elements again", async ({
  page,
}) => {
  await openDashboard(page, "Row");
  expect(await sidesOf(page, "box")).toHaveLength(8);
  const title = await placeOf(outline(page, "title"));
  await holdHandle(page, "nw", 20, 100);
  // Its elements go along with the corner, and get their new size after the drag.
  const [, , ...sameSize] = title;
  expect(await placeOf(outline(page, "title"))).toEqual([60, 140, ...sameSize]);
  await page.mouse.up();
  await expect
    .poll(() => placeOf(outline(page, "title")))
    .toEqual([60, 140, 100, 100]);
  expect(await rulesOf(page, "title")).toEqual({ w: 100, h: "50%" });
  const [box] = await items(page);
  expect(box).toMatchObject({ x: 60, y: 140, width: 280, height: 100 });
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
  await expect.poll(() => placeOf(outline(page, "title"))).toEqual(title);
});

for (const [name, rules, sides] of [
  ["Row", { display: "flex", gap: 8, padding: 8 }, ["e", "s"]],
  ["Grid", { display: "grid", columns: 2, gap: 8, padding: 8 }, ["e", "s"]],
  ["Masonry", { display: "masonry", columns: 2, gap: 8, padding: 8 }, ["s"]],
] as const) {
  test(`a ${name} of Inklets is made and changed without YAML`, async ({
    page,
  }) => {
    await page
      .getByRole("button", { name: "New dashboard", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "New dashboard" });
    await dialog.getByRole("radio", { name: /Custom size/ }).click();
    await dialog
      .getByRole("textbox", { name: "Dashboard name" })
      .fill("Checkpoint");
    await dialog.getByRole("spinbutton", { name: "Width" }).fill("400");
    await dialog.getByRole("spinbutton", { name: "Height" }).fill("300");
    await dialog.getByRole("radio", { name: /Advanced/ }).click();
    await dialog.getByRole("button", { name: "Create dashboard" }).click();
    await libraryItem(page, "Container").click();
    await expect.poll(async () => (await items(page)).length).toBe(1);
    const [{ id }] = await items(page);
    await page
      .locator("ods-layout-rules")
      .getByRole("combobox", { name: "Layout", exact: true })
      .selectOption(name);
    await expect(outline(page, id)).toHaveClass(/selected/);

    // The library adds to the layout that is selected, or after the element in it.
    for (const inkletName of ["Clock and date", "Section title", "Battery"]) {
      const { length } = await childrenOf(page, id);
      await libraryItem(page, inkletName).click();
      await expect
        .poll(async () => (await childrenOf(page, id)).length)
        .toBe(length + 1);
    }
    const [clock, title, battery] = await childrenOf(page, id);
    await row(page, clock.id).click();
    await page.keyboard.press("Alt+ArrowDown");
    await expect(status(page)).toHaveText(`${clock.name}: 2 of 3`);
    expect(await namesOf(page, id)).toEqual([
      title.name,
      clock.name,
      battery.name,
    ]);

    // The backend has drawn it, and the outline is where it says.
    expect(await sidesOf(page, clock.id)).toEqual(sides);
    const leftOf = async (item: StudioItem): Promise<number> =>
      (await placeOf(outline(page, item.id)))[0];
    await expect
      .poll(async () => (await leftOf(clock)) > (await leftOf(title)))
      .toBe(true);
    const [, , width, height] = await placeOf(outline(page, clock.id));
    await dragHandle(page, "s", 0, 20);
    await expect
      .poll(() => rulesOf(page, clock.id, id))
      .toEqual({ h: height + 20 });
    await button(page, "Undo").click();
    expect(await rulesOf(page, clock.id, id)).toBeUndefined();
    await button(page, "Redo").click();
    await expect(size(page)).toContainText(`${width} ×`);

    await button(page, "Save").click();
    await expect(button(page, "Save")).toBeDisabled();
    const [made] = await items(page);
    expect(made.layoutRules).toEqual(rules);
    await button(page, "Dashboards").click();
    await openDashboard(page, "Checkpoint");
    expect(await items(page)).toEqual([made]);
  });
}

test("a group scales the box of a layout in it and nothing further", async ({
  page,
}) => {
  await openDashboard(page, "Wrapped");
  const [, group] = await items(page);
  if (group.kind !== "container") throw new Error("No group");
  const [box] = group.children;
  expect(await sidesOf(page, "group")).toHaveLength(8);
  await dragHandle(page, "se", -150, 50);
  const [, after] = await items(page);
  expect(after).toEqual({
    ...group,
    width: 150,
    height: 150,
    children: [{ ...box, x: 10, y: 15, width: 100, height: 75 }],
  });
  await button(page, "Undo").click();
  await expect(button(page, "Undo")).toBeDisabled();
});

test("an absolute container around a layout is resized without it", async ({
  page,
}) => {
  await openDashboard(page, "Wrapped");
  const [around] = await items(page);
  expect(await sidesOf(page, "around")).toHaveLength(8);
  await dragHandle(page, "e", -40, 0);
  const [after] = await items(page);
  expect(after).toEqual({ ...around, width: 260 });
});
