import type { Locator, Page } from "@playwright/test";
import { openWithDashboards, SCHEDULE, storedDashboard } from "./helpers";

/** What the tests of the tab "Displays" share. The time stands still at `NOW`. */

export const NOW = new Date("2026-12-24T18:20:00Z");
export const DAY = storedDashboard("day", "My day");
export const WEATHER = storedDashboard("weather", "Weather");
export const DRAFT = storedDashboard("draft", "Half done", { status: "draft" });
export const SMALL = storedDashboard("small", "Badge", {
  display: { ...DAY.display, width: 296, height: 128, deviceId: "kitchen" },
});
export const KEPT = { ...SCHEDULE, dashboardId: "day", automatic: true };

interface Start {
  dashboards?: Array<typeof DAY>;
  devices?: string[];
  language?: string;
  tab?: string;
  settings?: string;
  /** More for the address of the page. */
  address?: string;
}

/** The details of one display. With only one display they are open at once. */
export const details = (page: Page, name = "Hallway display"): Locator =>
  page.locator("ods-display-details").filter({
    has: page.getByRole("heading", { name, exact: true }),
  });

/** One line of the list of all displays. */
export const row = (page: Page, name: string): Locator =>
  page.locator("ods-display-overview").getByRole("button", { name });
export const back = (page: Page): Locator =>
  page.getByRole("button", { name: "All displays" });

/**
 * Answers the first of two quick commands of a type, but its news stay away. The second gets no
 * answer, because the connection is lost.
 */
export const loseSecondAnswer = (page: Page, type: string) =>
  page.evaluate((command) => {
    const panel = document.querySelector("ods-app") as HTMLElement & {
      hass: { callWS: (message: { type: string }) => Promise<unknown> };
    };
    const { hass } = panel;
    let answerFirst: ((value: null) => void) | undefined;
    const callWS = async (message: { type: string }): Promise<unknown> => {
      if (message.type !== command) return hass.callWS(message);
      if (!answerFirst) {
        return new Promise((resolve) => {
          answerFirst = resolve;
        });
      }
      answerFirst(null);
      throw { code: 3, message: "Connection lost" };
    };
    panel.hass = { ...hass, callWS };
  }, type);

export const openDisplays = async (
  page: Page,
  {
    dashboards = [DAY, WEATHER, DRAFT, SMALL],
    devices = ["hallway"],
    language = "en",
    tab = "Displays",
    settings = "Open settings",
    address = "",
  }: Start = {}
) => {
  await page.clock.setFixedTime(NOW);
  await openWithDashboards(page, dashboards, {
    devices,
    address: `/?lang=${language}${address}`,
  });
  await page.getByRole("button", { name: settings }).click();
  await page.getByRole("tab", { name: tab }).click();
};
