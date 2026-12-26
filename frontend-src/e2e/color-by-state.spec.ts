import { expect, test, type Page } from "@playwright/test";
import {
  lastCall,
  libraryItem,
  openKitchen,
  openSection,
  settingsSection,
} from "./helpers";

/** A Sensor card colors its value by the state, which Home Assistant's list offers. */

const PREVIEW = "opendisplay_studio/compose_preview";
const SECTION = /Color by state/;

const howMany = (page: Page) =>
  page.getByRole("combobox", { name: "Number of states", exact: true });
const state = (page: Page, number: number) =>
  page.getByLabel(`State ${number}`, { exact: true });

/** The options and picks of the card that was added last, as the dashboard has them. */
const cardOf = async (page: Page) => {
  const drawn = (await lastCall(page, PREVIEW))?.dashboard as {
    items: Array<{
      widget?: {
        type: string;
        options: Record<string, unknown>;
        sources: Record<string, Array<Record<string, string>>>;
      };
    }>;
  };
  const card = drawn.items.findLast(
    ({ widget }) => widget?.type === "sensor-card"
  );
  return card?.widget;
};

const pick = async (page: Page, label: string, entityId: string) => {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole("option", { name: entityId, exact: true }).click();
};

test.beforeEach(async ({ page }) => {
  await openKitchen(page);
  await libraryItem(page, "Sensor card").click();
  await pick(page, "Entity", "climate.hall");
});

test("only as many states show as the user wants to color", async ({
  page,
}) => {
  await openSection(page, SECTION);
  await expect(howMany(page)).toHaveValue("none");
  await expect(state(page, 1)).toHaveCount(0);

  await howMany(page).selectOption("2");

  await expect(state(page, 2)).toBeVisible();
  await expect(state(page, 3)).toHaveCount(0);
  await expect(
    settingsSection(page, SECTION).getByText("Color 2", { exact: true })
  ).toBeVisible();
});

test("the list has the states of the entity on the card", async ({ page }) => {
  await openSection(page, SECTION);
  await howMany(page).selectOption("1");

  await expect(state(page, 1)).toHaveAttribute("data-entity", "climate.hall");
  await state(page, 1).fill("heat");

  await expect
    .poll(async () => (await cardOf(page))?.options)
    .toMatchObject({ coloredStates: "1", state1: "heat" });

  // Home Assistant's list has no value at all when it is emptied.
  await state(page, 1).fill("");
  await expect.poll(async () => (await cardOf(page))?.options.state1).toBe("");
});

test("the list has the values of the attribute that the card shows", async ({
  page,
}) => {
  await page.locator("details.pick-fields summary").click();
  await page.getByLabel("Attribute", { exact: true }).fill("hvac_action");
  await openSection(page, SECTION);
  await howMany(page).selectOption("1");

  await expect(state(page, 1)).toHaveAttribute("data-attribute", "hvac_action");
});

test("a second entity gives the card a second line", async ({ page }) => {
  await pick(page, "Second line", "sensor.kitchen_temperature");

  await expect
    .poll(async () => (await cardOf(page))?.sources)
    .toEqual({
      entities: [{ id: "climate.hall" }],
      secondary: [{ id: "sensor.kitchen_temperature" }],
    });
});

test("another entity on the card keeps the colors and brings its own states", async ({
  page,
}) => {
  await page.locator("details.pick-fields summary").click();
  await page.getByLabel("Label", { exact: true }).fill("Upstairs");
  await page.getByLabel("Attribute", { exact: true }).fill("hvac_action");
  await openSection(page, SECTION);
  await howMany(page).selectOption("1");
  await state(page, 1).fill("heating");

  await pick(page, "Entity", "sensor.kitchen_temperature");

  // The label says what the place is for. The attribute was the other entity's.
  await expect
    .poll(async () => (await cardOf(page))?.sources.entities)
    .toEqual([{ id: "sensor.kitchen_temperature", label: "Upstairs" }]);
  await expect(state(page, 1)).toHaveAttribute(
    "data-entity",
    "sensor.kitchen_temperature"
  );
  await expect(state(page, 1)).not.toHaveAttribute("data-attribute");
  expect((await cardOf(page))?.options).toMatchObject({
    coloredStates: "1",
    state1: "heating",
  });
});
