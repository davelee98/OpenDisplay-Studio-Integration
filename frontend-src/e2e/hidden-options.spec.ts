import { expect, test, type Page } from "@playwright/test";
import {
  lastCall,
  libraryItem,
  openKitchen,
  openSection,
  openWithWidgets,
  settingsSection,
  showStep,
} from "./helpers";

/** Options of a widget that show only while another option has a certain value. */

const PREVIEW = "opendisplay_studio/compose_preview";

const choice = (page: Page, name: string) =>
  page.getByRole("combobox", { name, exact: true });
const number = (page: Page, name: string) =>
  page.getByRole("spinbutton", { name, exact: true });
const undo = (page: Page) =>
  page.getByRole("button", { name: "Undo", exact: true });

/** The options of the widget of this type, as the dashboard has them now. */
const optionsOf = async (page: Page, type: string) => {
  const drawn = (await lastCall(page, PREVIEW))?.dashboard as {
    items: Array<{
      widget?: { type: string; options: Record<string, unknown> };
    }>;
  };
  return drawn.items.find(({ widget }) => widget?.type === type)?.widget
    ?.options;
};

const addCalendar = async (page: Page) => {
  await openKitchen(page);
  await libraryItem(page, "Calendar").click();
  await expect(choice(page, "View")).toBeVisible();
};

test("the Calendar shows the options of its view, and the others keep their values", async ({
  page,
}) => {
  await addCalendar(page);
  await openSection(page, /Upcoming and agenda/);
  await number(page, "Days to show (upcoming)").fill("5");
  await number(page, "Days to show (upcoming)").press("Tab");
  await expect(settingsSection(page, /by the hour/)).toHaveCount(0);
  await expect(settingsSection(page, /^\s*Weeks/)).toHaveCount(0);

  await choice(page, "View").focus();
  await choice(page, "View").selectOption("week");

  await expect(choice(page, "View")).toBeFocused();
  await expect(number(page, "Days to show (upcoming)")).toHaveCount(0);
  await expect(number(page, "Days to look ahead")).toHaveCount(0);
  // What every view has does not stand under the heading of another view.
  await expect(settingsSection(page, /Upcoming and agenda/)).toHaveCount(0);
  await openSection(page, /Content/);
  await expect(
    settingsSection(page, /Content/).getByText("Larger text", { exact: true })
  ).toBeVisible();
  await openSection(page, /by the hour/);
  await number(page, "First hour").fill("9");
  await number(page, "First hour").press("Tab");
  await choice(page, "View").selectOption("upcoming");

  await expect(settingsSection(page, /by the hour/)).toHaveCount(0);
  await openSection(page, /Upcoming and agenda/);
  await expect(number(page, "Days to show (upcoming)")).toHaveValue("5");
  await expect
    .poll(() => optionsOf(page, "calendar"))
    .toMatchObject({ view: "upcoming", days: 5, firstHour: 9 });

  // Hiding is no change of its own: one step back for each thing that was changed.
  await undo(page).click();
  await expect(choice(page, "View")).toHaveValue("week");
  await openSection(page, /by the hour/);
  await expect(number(page, "First hour")).toHaveValue("9");
  await undo(page).click();
  await expect(number(page, "First hour")).toHaveValue("7");
  await undo(page).click();
  await expect(choice(page, "View")).toHaveValue("upcoming");
  await openSection(page, /Upcoming and agenda/);
  await expect(number(page, "Days to show (upcoming)")).toHaveValue("5");
  await undo(page).click();
  await expect(number(page, "Days to show (upcoming)")).toHaveValue("3");
});

test("an option goes with the hidden one that it needs", async ({ page }) => {
  await addCalendar(page);
  await openSection(page, /Upcoming and agenda/);
  const text = page.getByRole("textbox", {
    name: "Title bar text (empty for the default)",
  });
  const bar = page.getByRole("switch", {
    name: "Show the title bar (upcoming)",
  });
  await text.fill("Family");
  await text.press("Tab");
  await choice(page, "View").selectOption("agenda");
  await expect(bar).toHaveCount(0);
  await expect(text).toHaveCount(0);

  await choice(page, "View").selectOption("upcoming");
  await expect(text).toHaveValue("Family");
  await bar.click();
  await expect(text).toHaveCount(0);
});

test("the dot speaks of what shows, and a reset puts back the whole section", async ({
  page,
}) => {
  await openKitchen(page);
  await libraryItem(page, "History chart").click();
  const section = settingsSection(page, /Chart/);
  await number(page, "Hours to show").fill("48");
  await number(page, "Hours to show").press("Tab");
  await expect(section.locator(".changed-dot")).toHaveCount(1);

  await choice(page, "Time shown").selectOption("4-weeks");
  await expect(number(page, "Hours to show")).toHaveCount(0);
  await section.getByRole("button", { name: "reset" }).click();

  await expect(number(page, "Hours to show")).toHaveValue("24");
  await expect(section.locator(".changed-dot")).toHaveCount(0);
  await undo(page).click();
  await expect(choice(page, "Time shown")).toHaveValue("4-weeks");
  await expect
    .poll(() => optionsOf(page, "history-chart"))
    .toMatchObject({ span: "4-weeks", hours: 48 });
});

test("a change that only a hidden option has gets no dot", async ({ page }) => {
  await addCalendar(page);
  await openSection(page, /Content/);
  const dot = settingsSection(page, /Content/).locator(".changed-dot");
  const places = page.getByRole("switch", { name: "Show places" });
  await places.click();
  await expect(dot).toHaveCount(1);

  await choice(page, "View").selectOption("weeks");
  await expect(places).toHaveCount(0);
  await expect(dot).toHaveCount(0);

  await choice(page, "View").selectOption("agenda");
  await expect(dot).toHaveCount(1);
});

test("the YAML has the hidden options too", async ({ page }) => {
  await addCalendar(page);
  await choice(page, "View").selectOption("weeks");
  await page
    .locator("ods-header nav")
    .getByRole("button", { name: "YAML" })
    .click();

  const yaml = page.locator("ods-yaml-view textarea");
  await expect(yaml).toHaveValue(/view: weeks/);
  await expect(yaml).toHaveValue(/titleBarText:/);
});

test("a Basic dashboard hides them as well", async ({ page }) => {
  await openWithWidgets(page, "");
  await showStep(page, "Widgets");
  await page.getByRole("button", { name: "Region A", exact: true }).click();
  await page
    .locator("ods-library .catalog-item")
    .filter({ hasText: "Clock and date" })
    .click();
  const weekday = page.getByRole("switch", { name: "Show weekday" });
  await expect(weekday).toBeVisible();

  await choice(page, "Show").selectOption("time");
  await expect(weekday).toHaveCount(0);
  await choice(page, "Show").selectOption("date");
  await expect(weekday).toBeVisible();
});

test("the settings fit the narrowest window that has them", async ({
  page,
}) => {
  await addCalendar(page);
  await page.setViewportSize({ width: 901, height: 740 });
  for (const view of ["week", "weeks", "agenda", "upcoming"]) {
    await choice(page, "View").selectOption(view);
    const settings = page.locator("ods-inspector .properties");
    expect(
      await settings.evaluate(
        (element) => element.scrollWidth - element.clientWidth
      )
    ).toBe(0);
  }
});
