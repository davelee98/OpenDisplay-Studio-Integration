import { expect, test, type Page } from "@playwright/test";
import { openDashboard, openWithDashboards, storedDashboard } from "./helpers";

/** The bar at the top of the editor in the space it has, with everything it can show. */

/** The room for about fifteen letters of the name of a dashboard. */
const READABLE = 110;
const NAME = "A dashboard with quite a long name for the hall";

/** Which parts of the bar lie over each other or hang out of it, in words. */
const collisions = (page: Page): Promise<string[]> =>
  page.locator("ods-header").evaluate((header) => {
    const bar = header.shadowRoot!.querySelector(".topbar")!;
    const edge = bar.getBoundingClientRect();
    const boxes = [
      ...bar.querySelectorAll(
        ".editor-breadcrumb, .display-button, .view-switch, .editor-actions > *"
      ),
    ]
      .map((part) => ({
        name: part.className || part.localName,
        box: part.getBoundingClientRect(),
      }))
      .filter(({ box }) => box.width > 0);
    const cut = boxes
      .filter(({ box }) => box.left < edge.left || box.right > edge.right)
      .map(({ name }) => `${name} is cut`);
    const covered = boxes.flatMap((one, index) =>
      boxes
        .slice(index + 1)
        .filter(
          (other) =>
            other.box.left < one.box.right - 0.5 &&
            one.box.left < other.box.right - 0.5 &&
            other.box.top < one.box.bottom - 0.5 &&
            one.box.top < other.box.bottom - 0.5
        )
        .map((other) => `${one.name} / ${other.name}`)
    );
    return [...cut, ...covered];
  });

/** How much of a part of the breadcrumb can be seen. */
const seen = (page: Page, selector: string) =>
  page
    .locator("ods-header .editor-breadcrumb")
    .evaluate((breadcrumb, wanted) => {
      const part = breadcrumb.querySelector(wanted)!.getBoundingClientRect();
      const { right } = breadcrumb.getBoundingClientRect();
      return Math.round(Math.min(part.right, right) - part.left);
    }, selector);

const open = async (page: Page, language: string, status: string) => {
  const dashboard = storedDashboard("day", NAME, { status });
  await openWithDashboards(page, [dashboard], {
    devices: ["hallway", "kitchen"],
    address: `/?lang=${language}`,
  });
  // Another display of the same size adds the arrow beside the button.
  await page.evaluate(() =>
    window.__ODS_E2E__.resizeDevices({
      hallway: [800, 480],
      kitchen: [800, 480],
    })
  );
  await page.locator(".dashboard-card-open").first().click();
  await expect.soft(page.locator("ods-send-button .others")).toBeVisible();
};

for (const language of ["en", "de", "pl"]) {
  for (const status of ["draft", "ready"]) {
    test(`the bar has room for all of it: ${language}, ${status}`, async ({
      page,
    }) => {
      await open(page, language, status);

      const problems: string[] = [];
      const note = (width: number, text: string) =>
        problems.push(`${width} px: ${text}`);
      const link = page.locator("ods-header .breadcrumb-link");
      for (let width = 320; width <= 1920; width += 20) {
        await page.setViewportSize({ width, height: 800 });
        for (const text of await collisions(page)) note(width, text);
        const name = await seen(page, ".dashboard-name");
        if (name < READABLE) note(width, `the name has ${name} px`);
        const whole = await link.evaluate((element) => element.offsetWidth);
        if ((await seen(page, ".breadcrumb-link")) < whole) {
          note(width, "the link is cut");
        }
      }
      expect(problems).toEqual([]);
      // The sidebar of Home Assistant takes room that a media query does not see.
      await page.setViewportSize({ width: 1440, height: 800 });
      await page.addStyleTag({ content: "body { padding-left: 256px; }" });
      expect((await page.locator("ods-header").boundingBox())?.width).toBe(
        1184
      );
      expect(await collisions(page), "beside the sidebar").toEqual([]);
    });
  }
}

test("the buttons without a text still have their names", async ({ page }) => {
  await openWithDashboards(page, [storedDashboard("day", "My day")]);
  await openDashboard(page, "My day");
  await page.setViewportSize({ width: 1184, height: 800 });

  for (const [name, title] of [
    ["Export", "Download this dashboard as a file"],
    ["Import", "Replace the elements with those of a dashboard file"],
  ]) {
    const button = page
      .locator("ods-header")
      .getByRole("button", { name, exact: true });
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute("title", title);
  }
});
