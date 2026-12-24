import { expect, test, type Locator, type Page } from "@playwright/test";
import { COMMANDS, type Shortcut } from "../src/commands";
import {
  callCount,
  libraryItem,
  openDashboard,
  openDashboardMenu,
  openGallery,
  openWithWidgets,
} from "./helpers";

/**
 * While something floats over the editor, the keyboard belongs to it: no shortcut changes the
 * dashboard behind it, wherever the focus is.
 */

const UPDATE = "opendisplay_studio/update_dashboard";

const item = (page: Page, id: string): Locator =>
  page.locator(`.selection[data-item-id="${id}"]`);
const row = (page: Page, id: string): Locator =>
  page.locator(`.layer-row[data-item-id="${id}"]`);
const popover = (page: Page): Locator => page.locator("ods-popover");
const menu = (page: Page): Locator => page.getByRole("menu");

/** A shortcut as Playwright writes it. */
const keyOf = ({ key, mod, shift }: Shortcut): string =>
  [mod && "Control", (shift || key === "?") && "Shift", key]
    .filter(Boolean)
    .join("+");

/** Every shortcut of Studio, except Escape, which closes the part that floats. */
const SHORTCUTS = [
  ...new Set(COMMANDS.flatMap((command) => command.shortcuts).map(keyOf)),
].filter((key) => key !== "Escape");

const attributes = (elements: Locator, name: string) =>
  elements.evaluateAll(
    (found, attribute) =>
      found.map((element) => element.getAttribute(attribute)),
    name
  );

/** What a shortcut could change: the elements, the selection, the view and the clipboard. */
const editorState = async (page: Page) => ({
  rows: await page.locator(".layer-row strong").allTextContents(),
  rowClasses: await attributes(page.locator(".layer-row"), "class"),
  positions: (await attributes(page.locator(".selection"), "style")).map(
    // A size can still change when the picture arrives.
    (style) => style?.split(";").slice(0, 2)
  ),
  viewport: await attributes(page.locator(".canvas-viewport"), "style"),
  canUndo: await page.getByRole("button", { name: /^Undo/ }).isEnabled(),
  canRedo: await page.getByRole("button", { name: /^Redo/ }).isEnabled(),
  canSave: await page
    .getByRole("button", { name: "Save", exact: true })
    .isEnabled(),
  zoom: await page.locator(".zoom-readout").allTextContents(),
  dialogs: await page
    .locator("ods-confirm-dialog, ods-conflict-dialog, ods-shortcuts-dialog")
    .count(),
  renaming: await page.getByRole("textbox", { name: "Element name" }).count(),
  clipboard: await page.evaluate(() => JSON.stringify({ ...localStorage })),
  saves: await callCount(page, UPDATE),
});

/** Leaves something to undo, to redo, to save and to paste. */
const prepare = async (page: Page, id: string) => {
  await row(page, "dot").click();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+d");
  await page.keyboard.press("Control+d");
  await page.keyboard.press("Control+z");
  await row(page, id).click();
};

const blur = (page: Page) =>
  page.evaluate(() => {
    let focused = document.activeElement;
    while (focused?.shadowRoot?.activeElement) {
      focused = focused.shadowRoot.activeElement;
    }
    if (focused instanceof HTMLElement) focused.blur();
  });

const openMenu = (element: Locator) =>
  element.click({ button: "right", position: { x: 6, y: 6 } });

/** Presses every shortcut and compares the editor with how it was before. */
const expectNoShortcutActs = async (
  page: Page,
  floating: Locator,
  keys = SHORTCUTS
) => {
  const before = await editorState(page);
  expect(before).toMatchObject({ canUndo: true, canRedo: true, canSave: true });
  for (const key of keys) await page.keyboard.press(key);
  expect(await editorState(page)).toEqual(before);
  await expect(floating).toBeVisible();
};

const field = (page: Page, name: string): Locator =>
  page
    .locator(".properties")
    .getByRole("button", { name, exact: true })
    .first();

/** The pickers of the inspector, and the element that has each. */
const PICKERS = [
  { name: "anchor", label: "Anchor" },
  { name: "font", label: "Font" },
  { name: "color", label: "Color" },
  { name: "icon", label: "MDI icon name", fromLibrary: "Icon" },
  { name: "image", label: "Image", fromLibrary: "Image" },
];

/** Selects an element that has the picker; gives its id. */
const selectElementFor = async (page: Page, fromLibrary?: string) => {
  if (!fromLibrary) return "reading";
  await libraryItem(page, fromLibrary).click();
  const added = page.locator(".layer-row.active");
  await expect(added).toHaveCount(1);
  return (await added.getAttribute("data-item-id")) ?? "";
};

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 1100 });
  await openGallery(page);
  await openDashboard(page, "Hallway overview");
  await expect(
    page.getByAltText("Authoritative rendered display preview")
  ).toBeVisible();
});

test("the shortcuts act while nothing floats over the editor", async ({
  page,
}) => {
  await prepare(page, "reading");

  for (const key of ["Control+y", "Control+c", "Control+d", "Delete"]) {
    const state = await editorState(page);
    await page.keyboard.press(key);
    expect(await editorState(page), `after ${key}`).not.toEqual(state);
  }
});

for (const { name, label, fromLibrary } of PICKERS) {
  test.describe(`the ${name} picker`, () => {
    test.beforeEach(async ({ page }) => {
      await prepare(page, await selectElementFor(page, fromLibrary));
      await field(page, label).click();
      await expect(popover(page)).toBeVisible();
    });

    test("keeps shortcuts from the dashboard, wherever the focus is", async ({
      page,
    }) => {
      await expectNoShortcutActs(page, popover(page));

      await popover(page).locator("h3").click();
      await expectNoShortcutActs(page, popover(page));

      await blur(page);
      await expectNoShortcutActs(page, popover(page));
    });

    test("closes on Escape only, and then the shortcuts act again", async ({
      page,
    }) => {
      await popover(page).locator("h3").click();
      await page.keyboard.press("Escape");
      await expect(popover(page)).toHaveCount(0);
      await expect(page.locator(".selection.selected")).toHaveCount(1);
      await expect(field(page, label)).toBeFocused();

      await page.keyboard.press("Delete");
      await expect(page.locator("ods-confirm-dialog")).toHaveCount(1);
    });
  });
}

test.describe("keys inside a popover", () => {
  test("Space presses a button in it, also after a click", async ({ page }) => {
    await row(page, "reading").click();
    await field(page, "Anchor").click();
    await popover(page).locator("h3").click();
    const center = popover(page).getByRole("button", {
      name: "Center",
      exact: true,
    });
    await center.focus();

    await page.keyboard.press("Space");

    await expect(popover(page)).toHaveCount(0);
    await expect(field(page, "Anchor")).toContainText("Center");
  });

  test("a field in it can be typed in, and edited with its own keys", async ({
    page,
  }) => {
    await libraryItem(page, "Icon").click();
    await field(page, "MDI icon name").click();
    const search = popover(page).getByRole("searchbox");
    await search.click();

    await page.keyboard.type("home?");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Delete");
    await expect(search).toHaveValue("hom");
    await page.keyboard.press("Control+z");
    await expect(search).not.toHaveValue("hom");
    await expect(page.locator(".layer-row.active")).toHaveCount(1);
  });

  test("Ctrl+S is not left to the browser", async ({ page }) => {
    await row(page, "reading").click();
    await field(page, "Anchor").click();
    await page.evaluate(() => {
      const report = (event: KeyboardEvent) => {
        document.title = `${event.key} ${event.defaultPrevented}`;
      };
      document.addEventListener("keydown", report);
    });

    await page.keyboard.press("Control+s");
    await expect(page).toHaveTitle("s true");
    await page.keyboard.press("Tab");
    await expect(page).toHaveTitle("Tab false");
  });
});

test("the Export list keeps shortcuts from the dashboard, wherever the focus is", async ({
  page,
}) => {
  await prepare(page, "cluster");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  await expect(popover(page)).toBeVisible();
  // Enter on a format chooses it.
  const withoutEnter = SHORTCUTS.filter((key) => key !== "Enter");
  await expectNoShortcutActs(page, popover(page), withoutEnter);

  await popover(page).locator("h3").click();
  await expectNoShortcutActs(page, popover(page));

  await blur(page);
  await expectNoShortcutActs(page, popover(page));
});

test.describe("the context menu", () => {
  for (const [place, element] of [
    ["canvas", (page: Page) => item(page, "left")],
    ["tree", (page: Page) => row(page, "cluster")],
  ] as const) {
    test(`of the ${place} keeps shortcuts from the dashboard, wherever the focus is`, async ({
      page,
    }) => {
      await prepare(page, "cluster");
      await openMenu(element(page));
      await expect(menu(page)).toBeFocused();
      await expect(menu(page)).toContainText("Enter group");
      const withoutEnter = SHORTCUTS.filter((key) => key !== "Enter");
      await expectNoShortcutActs(page, menu(page), withoutEnter);

      await blur(page);
      await expectNoShortcutActs(page, menu(page));

      await page.keyboard.press("Escape");
      await expect(menu(page)).toHaveCount(0);
      await expect(item(page, "cluster")).toHaveClass(/selected/);
    });
  }

  test("is walked through with the arrow keys and Tab, and Enter runs an entry", async ({
    page,
  }) => {
    await openMenu(row(page, "dot"));
    const entry = (name: RegExp) => page.getByRole("menuitem", { name });

    await page.keyboard.press("ArrowDown");
    await expect(entry(/^Copy/)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(page.getByRole("menuitem").last()).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(entry(/^Copy/)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    // Paste is dimmed.
    await expect(entry(/^Move up/)).toBeFocused();
    for (let step = 0; step < 5; step += 1) {
      await page.keyboard.press("ArrowDown");
    }
    await expect(entry(/^Rename/)).toBeFocused();
    await page.keyboard.press("Enter");

    const name = page.getByRole("textbox", { name: "Element name" });
    await expect(name).toBeFocused();
    await name.fill("Point");
    await page.keyboard.press("Enter");
    await expect(row(page, "dot")).toContainText("Point");
  });

  test("runs an entry with Space, and Delete opens a question that has the focus", async ({
    page,
  }) => {
    await openMenu(item(page, "reading"));
    await page.getByRole("menuitem", { name: /^Delete/ }).focus();

    await page.keyboard.press("Space");

    await expect(menu(page)).toHaveCount(0);
    const question = page.locator("ods-confirm-dialog");
    await expect(question.getByRole("dialog")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(question).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(
      page.getByRole("button", { name: "Save", exact: true })
    ).toBeEnabled();
  });
});

test("keys in a list that Home Assistant opens outside of Studio do not reach the dashboard", async ({
  page,
}) => {
  await prepare(page, "cluster");
  await page.evaluate(() => {
    const list = document.createElement("div");
    list.setAttribute("role", "listbox");
    list.innerHTML = "<button id='entry'>sensor.hall</button>";
    list.addEventListener("keydown", (event) => {
      list.dataset.keys = `${list.dataset.keys ?? ""} ${event.key}`;
    });
    document.body.append(list);
    list.querySelector("button")?.focus();
  });
  const entry = page.locator("#entry");

  await expectNoShortcutActs(page, entry);

  await expect(page.locator("[data-keys]")).toHaveAttribute(
    "data-keys",
    /Delete.*ArrowDown/
  );
});

test.describe("a question that a save or a change asks", () => {
  /** The focus starts on the dialog, and leaves it when its element goes away. */
  const expectDialogKeepsShortcuts = async (page: Page, question: Locator) => {
    await expect(question).toBeFocused();
    await expectNoShortcutActs(page, question);
    await blur(page);
    await expectNoShortcutActs(page, question);
  };

  test("about a newer version keeps shortcuts from the dashboard", async ({
    page,
  }) => {
    await prepare(page, "cluster");
    await page.evaluate(() =>
      window.__ODS_E2E__.saveElsewhere("hallway", { name: "Theirs" })
    );
    await page.keyboard.press("Control+s");

    await expectDialogKeepsShortcuts(
      page,
      page.getByRole("dialog", { name: "There is a newer version" })
    );
  });

  test("about widgets that do not fit keeps shortcuts from the dashboard", async ({
    page,
  }) => {
    await openWithWidgets(page, "ABCD");
    await page.keyboard.press("Control+z");
    await page.getByRole("radio", { name: "Two columns", exact: true }).click();

    await expectDialogKeepsShortcuts(
      page,
      page.locator("ods-confirm-dialog").getByRole("dialog")
    );
  });
});

test.describe("Space and drag moves the view, not the element", () => {
  const dragWithSpace = async (page: Page) => {
    const box = await item(page, "reading").boundingBox();
    if (!box) throw new Error("The element is not visible");
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.keyboard.down("Space");
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 40, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up("Space");
  };

  const expectViewMoves = async (page: Page) => {
    const position = await attributes(item(page, "reading"), "style");
    const view = page.locator(".canvas-viewport");
    const before = await attributes(view, "style");

    await dragWithSpace(page);

    expect(await attributes(view, "style")).not.toEqual(before);
    expect(await attributes(item(page, "reading"), "style")).toEqual(position);
  };

  test.beforeEach(async ({ page }) => {
    await page.getByRole("button", { name: "Code", exact: true }).click();
    await page.getByRole("button", { name: "Design", exact: true }).click();
  });

  for (const keys of [
    ["Escape"],
    ["ArrowDown", "Escape"],
    ["ArrowDown", "Enter"],
  ]) {
    test(`after ${keys.join(" and ")} in a context menu`, async ({ page }) => {
      await openMenu(item(page, "reading"));
      for (const key of keys) await page.keyboard.press(key);
      await expect(menu(page)).toHaveCount(0);

      await expectViewMoves(page);
    });
  }

  test("after Tab and Escape in a popover", async ({ page }) => {
    await item(page, "reading").click();
    await field(page, "Anchor").click();
    for (const key of ["Tab", "Tab", "Escape"]) await page.keyboard.press(key);
    await expect(popover(page)).toHaveCount(0);

    await expectViewMoves(page);
  });

  test("after Escape in a dialog", async ({ page }) => {
    await item(page, "reading").click();
    for (const key of ["Delete", "Tab", "Escape"]) {
      await page.keyboard.press(key);
    }
    await expect(page.locator("ods-confirm-dialog")).toHaveCount(0);

    await expectViewMoves(page);
  });
});

test("Space still presses a button that was reached with the keyboard, after a menu", async ({
  page,
}) => {
  const snap = page.getByRole("button", { name: /^Snap/ });
  const pressed = await snap.getAttribute("aria-pressed");
  await snap.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(snap).toBeFocused();
  await item(page, "reading").dispatchEvent("contextmenu");
  await page.keyboard.press("Escape");
  await expect(snap).toBeFocused();

  await page.keyboard.press("Space");

  expect(await snap.getAttribute("aria-pressed")).not.toBe(pressed);
});

test("Escape closes only the part that was opened last", async ({ page }) => {
  await row(page, "reading").click();
  await field(page, "Anchor").click();
  await row(page, "reading").dispatchEvent("contextmenu");
  await expect(menu(page)).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);
  await expect(popover(page)).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
});

for (const [first, second] of [
  ["Hallway overview", "Kitchen display"],
  ["Kitchen display", "Hallway overview"],
] as const) {
  test(`the menu of ${second} gives the focus to its button, after ${first}`, async ({
    page,
  }) => {
    await openGallery(page);
    await openDashboardMenu(page, first);
    await openDashboardMenu(page, second);
    await expect(menu(page)).toBeFocused();

    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("Escape");

    await expect(menu(page)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: `Dashboard actions for ${second}` })
    ).toBeFocused();
  });
}
