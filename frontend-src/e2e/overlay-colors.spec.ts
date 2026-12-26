import { expect, test, type Page } from "@playwright/test";
import palettes from "../../custom_components/opendisplay_studio/palettes.json" with { type: "json" };
import { openDashboard, openGallery, withoutRandomUuid } from "./helpers";
import { board, outline, row, text } from "./layout-helpers";

/**
 * The frame of the selected element lies on a picture that can have any color of a display.
 * It has two lines, and one of them has to show there in every theme.
 */

interface Theme {
  primary: string;
  card: string;
  text: string;
}
type Color = [red: number, green: number, blue: number, alpha: number];

const THEMES: Record<string, Theme> = {
  "default light": { primary: "#009ac7", card: "#ffffff", text: "#141414" },
  "default dark": { primary: "#009ac7", card: "#1c1c1c", text: "#e1e1e1" },
  "near white": { primary: "#f5f5f5", card: "#ffffff", text: "#212121" },
  amber: { primary: "#ffc107", card: "#ffffff", text: "#212121" },
  glass: {
    primary: "#03a9f4",
    card: "rgba(255, 255, 255, 0.1)",
    text: "#ffffff",
  },
};
const DISPLAY_COLORS = [
  ...new Set(
    Object.values(palettes).flatMap(({ colors }) =>
      colors.map(({ hex }) => hex)
    )
  ),
];
/** What the frame had before it took the colors of the theme. */
const FORMER_LINES = ["#00aef0", "#ffffff"];

const luminance = ([red, green, blue]: Color): number => {
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
};
const contrast = (one: Color, other: Color): number => {
  const [dark, light] = [luminance(one), luminance(other)].sort(
    (first, second) => first - second
  );
  return (light + 0.05) / (dark + 0.05);
};
const fromHex = (hex: string): Color => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
  255,
];

const open = async (page: Page, { primary, card, text: ink }: Theme) => {
  await withoutRandomUuid(page);
  await page.addInitScript(
    (dashboards) => {
      window.__ODS_PROMO__ = { dashboards };
    },
    [board("Colors", [text("title", "Title")])]
  );
  await openGallery(page);
  await page.evaluate(
    (theme) => {
      for (const [name, value] of Object.entries(theme)) {
        document.documentElement.style.setProperty(name, value);
      }
    },
    {
      "--primary-color": primary,
      "--card-background-color": card,
      "--primary-text-color": ink,
    }
  );
  await openDashboard(page, "Colors");
  await row(page, "title").click();
};

/** A color of an element as the browser paints it. */
const painted = (page: Page, selector: string, property: string) =>
  outline(page, "title")
    .locator(selector)
    .first()
    .evaluate((element, name) => {
      const value = getComputedStyle(element).getPropertyValue(name);
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("No canvas to paint on");
      // A shadow names its color first; its lengths begin after that.
      context.fillStyle = value.replace(/( -?[\d.]+px)+.*$/, "");
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data] as Color;
    }, property);

for (const [name, theme] of Object.entries(THEMES)) {
  test(`the selection frame, handles and badges stay readable in ${name}`, async ({
    page,
  }) => {
    await open(page, theme);

    await test.step("the frame stands out on every display color", async () => {
      const lines = [
        await painted(page, "xpath=.", "border-top-color"),
        await painted(page, "xpath=.", "box-shadow"),
      ];

      for (const line of lines) expect(line[3], "opaque").toBe(255);
      for (const hex of DISPLAY_COLORS) {
        const best = (candidates: Color[]) =>
          Math.max(...candidates.map((line) => contrast(line, fromHex(hex))));
        const needed = Math.min(3, best(FORMER_LINES.map(fromHex)));
        expect(best(lines), hex).toBeGreaterThanOrEqual(needed - 0.01);
      }
    });

    await test.step("the handles and badges have enough contrast", async () => {
      const line = await painted(page, "xpath=.", "border-top-color");
      for (const handle of ["[data-resize-handle]", "[data-rotate-handle]"]) {
        const fill = await painted(page, handle, "background-color");
        expect(fill[3], `${handle} is filled`).toBe(255);
        expect(contrast(fill, line)).toBeGreaterThan(2.5);
      }
      await row(page, "title").hover();
      await page.getByRole("button", { name: "Lock Title" }).click();
      for (const badge of [".selection-size", ".lock-badge"]) {
        const back = await painted(page, badge, "background-color");
        const ink = await painted(page, badge, "color");
        expect(back[3], `${badge} is filled`).toBe(255);
        expect(contrast(back, ink), badge).toBeGreaterThan(4.5);
      }
    });
  });
}
