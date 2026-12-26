import { expect, test, type Page } from "@playwright/test";
import { callCount, lastCall, libraryItem, openKitchen } from "./helpers";

/** A sensor widget shows an attribute of its entity instead of the state. */

const PREVIEW = "opendisplay_studio/compose_preview";

interface Pick {
  id: string;
  attribute?: string;
}

const attribute = (page: Page) => page.getByLabel("Attribute", { exact: true });
const row = (page: Page, name: string) =>
  page.locator(".layer-row").filter({ hasText: name });

/** What the widget of this type picked, as the dashboard has it now. */
const picksOf = async (page: Page, type: string) => {
  const drawn = (await lastCall(page, PREVIEW))?.dashboard as {
    items: Array<{
      widget?: { type: string; sources: { entities: Pick[] } };
    }>;
  };
  return drawn.items.findLast(({ widget }) => widget?.type === type)?.widget
    ?.sources.entities;
};

const pickEntity = async (page: Page, entityId: string) => {
  await page.getByLabel("Entity", { exact: true }).click();
  await page.getByRole("option", { name: entityId, exact: true }).click();
};

const add = async (page: Page, name: string, entityId: string) => {
  await libraryItem(page, name).click();
  await pickEntity(page, entityId);
  await page.locator("details.pick-fields summary").click();
};

test.beforeEach(async ({ page }) => {
  await openKitchen(page);
});

test("a dial shows an attribute of a thermostat", async ({ page }) => {
  await add(page, "Gauge", "climate.hall");

  // The list of Home Assistant gets the entity whose attributes it offers.
  await expect(attribute(page)).toHaveAttribute("data-entity", "climate.hall");
  await attribute(page).fill("temperature");

  await expect
    .poll(() => picksOf(page, "gauge"))
    .toEqual([{ id: "climate.hall", attribute: "temperature" }]);

  await attribute(page).fill("");
  await expect
    .poll(() => picksOf(page, "gauge"))
    .toEqual([{ id: "climate.hall" }]);
});

test("another entity begins without the attribute", async ({ page }) => {
  await add(page, "Gauge", "climate.hall");
  await attribute(page).fill("temperature");

  await pickEntity(page, "sensor.kitchen_power");

  await expect
    .poll(() => picksOf(page, "gauge"))
    .toEqual([{ id: "sensor.kitchen_power" }]);
  await expect(attribute(page)).toHaveValue("");
});

test("selecting another widget leaves the attributes alone", async ({
  page,
}) => {
  // Home Assistant's list, when it is used again for another entity, drops what that lacks.
  await add(page, "Sensor card", "climate.hall");
  await attribute(page).fill("gone_today");
  const chosen = [{ id: "climate.hall", attribute: "gone_today" }];
  await expect.poll(() => picksOf(page, "sensor-card")).toEqual(chosen);
  await row(page, "Kitchen").click();
  await expect(attribute(page)).toHaveAttribute(
    "data-entity",
    "sensor.kitchen_temperature"
  );
  const drawn = await callCount(page, PREVIEW);

  await row(page, "sensor-card_2").click();

  await expect(attribute(page)).toHaveValue("gone_today");
  // A change would be drawn again, and could be undone.
  await page.waitForTimeout(600);
  expect(await callCount(page, PREVIEW)).toBe(drawn);
});

test("a dashboard file has the attribute of each pick", async ({ page }) => {
  await add(page, "Gauge", "climate.hall");
  await attribute(page).fill("temperature");

  await page
    .getByRole("navigation", { name: "Dashboard view" })
    .getByRole("button", { name: "YAML", exact: true })
    .click();

  await expect(
    page.getByRole("textbox", { name: "Dashboard YAML" })
  ).toHaveValue(/id: climate\.hall\s+attribute: temperature/);
});
