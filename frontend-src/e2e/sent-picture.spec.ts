import { expect, test, type Locator, type Page } from "@playwright/test";
import { details, KEPT, openDisplays } from "./displays-helpers";
import {
  callCount,
  changeDisplay,
  finishCommands,
  lastCall,
  onCommand,
  setLastSends,
} from "./helpers";

/** The picture of one of the last sends is looked at and sent again. */

const SHOW = "opendisplay_studio/sent_picture";
const RESEND = "opendisplay_studio/resend_picture";
const AT = "2026-12-24T14:05:00Z";
const WEATHER = {
  id: "w",
  at: "2026-12-24T14:00:00Z",
  endedAt: "2026-12-24T14:06:00Z",
  dashboardId: "weather",
  dashboardName: "Weather",
  picture: "kept",
};

const list = (page: Page): Locator => page.locator("ods-last-sends");
const rows = (page: Page): Locator => list(page).getByRole("listitem");
const show = (page: Page): Locator =>
  rows(page).getByRole("button", { name: /^Show the picture/ });
const dialog = (page: Page): Locator => page.getByRole("dialog");
const resend = (page: Page): Locator =>
  dialog(page).getByRole("button", { name: "Send again" });
const picture = (page: Page): Locator => dialog(page).getByRole("img");
const close = (page: Page): Promise<void> => page.keyboard.press("Escape");

/** The picture of the send, which began later than its entry. */
const setPicture = (
  page: Page,
  values: { digest?: string; rotation?: number } = {}
) =>
  page.evaluate(
    (changes) =>
      window.__ODS_E2E__.lastSends.setPicture("hallway", "w", changes),
    { at: AT, ...values }
  );
const start = async (page: Page, sends = [WEATHER]) => {
  await openDisplays(page);
  await setLastSends(page, "hallway", sends);
  await setPicture(page);
};
const open = async (page: Page) => {
  await show(page).first().click();
  await expect(picture(page)).toBeVisible();
};
/** The width and the height of the picture as it is shown, one divided by the other. */
const shape = async (page: Page): Promise<number> => {
  const { width, height } = (await picture(page).boundingBox())!;
  return width / height;
};

const pageErrors: string[] = [];
test.beforeEach(({ page }) => {
  pageErrors.length = 0;
  page.on("pageerror", ({ message }) => pageErrors.push(message));
});
test.afterEach(() => expect(pageErrors).toEqual([]));

test("shows a picture with its time, its display and its fate", async ({
  page,
}) => {
  await start(page);
  expect(await callCount(page, SHOW)).toBe(0);
  await open(page);

  await expect(
    dialog(page).getByRole("heading", { name: "Weather" })
  ).toBeVisible();
  await expect(dialog(page)).toContainText(
    "Picture of 14:05 for Hallway display"
  );
  await expect(dialog(page)).toContainText("Updated because somebody");
  await expect(dialog(page)).toContainText(
    "Hallway display gets exactly this picture, with the data of 14:05."
  );
  await expect(dialog(page)).not.toContainText("returns");
  expect(await callCount(page, SHOW)).toBe(1);
  expect(await callCount(page, RESEND)).toBe(0);
});

test("sends exactly that picture again", async ({ page }) => {
  await start(page);
  await setPicture(page, { digest: "seen" });
  await changeDisplay(page, "hallway", { schedule: KEPT });
  await open(page);
  await expect(dialog(page)).toContainText(
    "“My day” returns with the next update."
  );
  await onCommand(page, RESEND, "wait");
  await resend(page).click();
  await expect(dialog(page)).toContainText("Sending…");
  await resend(page).or(dialog(page).getByText("Sending…")).first().click();
  await finishCommands(page);

  await expect(dialog(page).getByRole("alert")).toContainText(
    "The picture is on the display"
  );
  await expect(dialog(page)).toContainText(
    "Hallway display is kept up to date with “My day”, which returns at the next update."
  );
  expect(await callCount(page, RESEND)).toBe(1);
  expect(await lastCall(page, RESEND)).toEqual({
    type: RESEND,
    device_id: "hallway",
    send_id: "w",
    digest: "seen",
  });
  // It is a send of its own, and the earlier one stays as it was.
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).first()).toContainText(
    "somebody sent the picture of 14:05 again"
  );
  // Nothing was closed, so it can be sent once more.
  await resend(page).click();
  await finishCommands(page);
  await expect(rows(page)).toHaveCount(3);
});

test("in a pause the picture stays", async ({ page }) => {
  await start(page);
  await changeDisplay(page, "hallway", {
    schedule: KEPT,
    pause: { until: null },
  });
  await open(page);
  await expect(dialog(page)).not.toContainText("returns");
  await resend(page).click();

  await expect(dialog(page)).toContainText(
    "Hallway display is paused. This picture stays until the pause ends, or until you send another one."
  );
});

test("follows a picture that waits for a sleeping display", async ({
  page,
}) => {
  await openDisplays(page, { address: "&asleep" });
  await setLastSends(page, "hallway", [WEATHER]);
  await changeDisplay(page, "hallway", { pause: { until: null } });
  await open(page);
  await resend(page).click();
  const said = dialog(page).getByRole("alert");
  await expect(said).toContainText("The display is asleep");
  await expect(said).toContainText("This picture stays");
  await page.evaluate(() =>
    window.__ODS_E2E__.dropPicture("hallway", "expired")
  );

  await expect(said).toContainText("it did not wake up in time");
  await expect(said).not.toContainText("This picture stays");
});

for (const [rotation, isUpright] of [
  [0, false],
  [90, true],
  [180, false],
  [270, true],
] as const) {
  test(`turns the picture back by ${rotation}°`, async ({ page }) => {
    await start(page);
    await setPicture(page, { rotation });
    await open(page);

    // The display is 800 x 480, so a dashboard turned by 90° is 480 x 800.
    expect(await shape(page)).toBeCloseTo(isUpright ? 0.6 : 5 / 3, 1);
    await expect(picture(page).locator("image")).toHaveAttribute(
      "transform",
      new RegExp(`rotate\\(-?${rotation}\\)`)
    );
  });
}

const GONE = "Older pictures are no longer there.";
for (const [reasons, why] of [
  [["no_room", "no_room"], "Studio keeps only the latest ones."],
  [
    ["restarted", "restarted"],
    "Studio keeps pictures only until Home Assistant restarts.",
  ],
  [
    ["no_room", "restarted"],
    "Studio keeps only the latest ones, and only until Home Assistant restarts.",
  ],
] as const) {
  test(`says once that pictures are gone: ${reasons.join()}`, async ({
    page,
  }) => {
    const gone = reasons.map((state, index) => ({
      ...WEATHER,
      id: `gone-${index}`,
      picture: state,
    }));
    await start(page, [...gone, WEATHER]);

    await expect(rows(page)).toHaveCount(3);
    await expect(list(page).getByText(GONE)).toHaveText(`${GONE} ${why}`);
    await expect(rows(page).getByText("no longer there")).toHaveCount(0);
    await expect(show(page)).toHaveCount(1);
  });
}

test("says of a picture that is gone only once its row is shown", async ({
  page,
}) => {
  const sends = Array.from({ length: 6 }, (_, index) => ({
    ...WEATHER,
    id: `send-${index}`,
    endedAt: `2026-12-24T14:0${index}:00Z`,
    picture: index === 0 ? "no_room" : "kept",
  }));
  await start(page, sends);
  await expect(rows(page)).toHaveCount(5);
  await expect(list(page)).not.toContainText(GONE);
  await list(page).getByRole("button", { name: "Show all 6" }).click();

  await expect(list(page)).toContainText(GONE);
});

test("nothing is offered where nothing was drawn", async ({ page }) => {
  await start(page, [{ ...WEATHER, picture: null as unknown as string }]);

  await expect(rows(page)).toHaveCount(1);
  await expect(show(page)).toHaveCount(0);
  await expect(rows(page)).not.toContainText("picture");
});

test("a picture that goes away stays to be seen", async ({ page }) => {
  await start(page);
  await open(page);
  await setLastSends(page, "hallway", [{ ...WEATHER, picture: "no_room" }]);
  await expect(picture(page)).toBeVisible();
  await resend(page).click();

  await expect(dialog(page).getByRole("alert")).toHaveText(
    "The picture is no longer there. Studio keeps only the latest ones."
  );
  await expect(resend(page)).toHaveCount(0);
  await expect(picture(page)).toBeVisible();
  await close(page);
  // Its button is gone, so the row has the focus.
  await expect(dialog(page)).toHaveCount(0);
  await expect(rows(page)).toBeFocused();
});

test("a newer picture is never sent unseen", async ({ page }) => {
  await start(page);
  await setPicture(page, { digest: "old" });
  await open(page);
  await setPicture(page, { digest: "new" });
  await resend(page).click();
  await expect(dialog(page).getByRole("alert")).toContainText(
    "Look at it before you send it."
  );
  await expect(resend(page)).toHaveCount(0);
  await expect(rows(page)).toHaveCount(1);
  await dialog(page)
    .getByRole("button", { name: "Show the newer picture" })
    .click();

  await expect(resend(page)).toBeVisible();
  await expect(dialog(page).getByRole("alert")).toHaveCount(0);
  await resend(page).click();
  await expect(rows(page)).toHaveCount(2);
  expect(await lastCall(page, RESEND)).toMatchObject({ digest: "new" });
});

test("a refusal is told, and it can be tried again", async ({ page }) => {
  await start(page);
  await open(page);
  await page.evaluate(() => window.__ODS_E2E__.refuseSends(["hallway"]));
  await resend(page).click();
  await expect(dialog(page).getByRole("alert")).toHaveText(
    "The display refused it"
  );
  await page.evaluate(() => window.__ODS_E2E__.acceptSends());
  await resend(page).click();

  await expect(dialog(page).getByRole("alert")).toContainText(
    "The picture is on the display"
  );
});

test("no answer does not say that it failed", async ({ page }) => {
  await start(page);
  await open(page);
  await onCommand(page, RESEND, "lose");
  await resend(page).click();

  await expect(dialog(page).getByRole("alert")).toContainText(
    "Studio does not know whether the picture was sent"
  );
});

test("a display out of reach gets nothing, with the reason", async ({
  page,
}) => {
  await start(page);
  await changeDisplay(page, "hallway", { isLoaded: false });
  await open(page);

  await expect(resend(page)).toBeDisabled();
  await expect(dialog(page)).toContainText(
    "Home Assistant has to reach the display before you can send to it."
  );
});

test("a picture that did not load can be asked for again", async ({ page }) => {
  await start(page);
  await onCommand(page, SHOW, "drop");
  await show(page).click();
  await expect(dialog(page).getByRole("alert")).toHaveText(
    "The picture could not be loaded."
  );
  await expect(resend(page)).toHaveCount(0);
  await dialog(page).getByRole("button", { name: "Try again" }).click();

  await expect(picture(page)).toBeVisible();
  await expect(resend(page)).toBeVisible();
});

test("the keyboard stays inside and comes back to the row", async ({
  page,
}) => {
  await start(page, [
    { ...WEATHER, id: "newer", endedAt: "2026-12-24T15:00:00Z" },
    WEATHER,
  ]);
  const button = show(page).nth(1);
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(picture(page)).toBeVisible();
  for (let presses = 0; presses < 6; presses += 1) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => {
        let focused = document.activeElement;
        const seen: string[] = [];
        while (focused) {
          seen.push(focused.localName);
          focused = focused.shadowRoot?.activeElement ?? null;
        }
        return seen.includes("ods-sent-picture") || seen.length === 1;
      })
    ).toBe(true);
  }
  await close(page);

  await expect(dialog(page)).toHaveCount(0);
  await expect(button).toBeFocused();
  await expect(page.locator("ods-settings .settings")).toBeVisible();
});

test("the row waits for the focus although newer sends push it out", async ({
  page,
}) => {
  const older = Array.from({ length: 4 }, (_, index) => ({
    ...WEATHER,
    id: `newer-${index}`,
    endedAt: `2026-12-24T15:0${index}:00Z`,
  }));
  await start(page, [...older, WEATHER]);
  await expect(rows(page)).toHaveCount(5);
  await show(page).nth(4).click();
  await resend(page).click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await close(page);

  await expect(rows(page)).toHaveCount(6);
  await expect(show(page).nth(5)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(rows(page)).toHaveCount(5);
});

for (const [language, tab, settings, look, again] of [
  ["en", "Displays", "Open settings", "Show the picture", "Send again"],
  [
    "de",
    "Displays",
    "Einstellungen öffnen",
    "Bild ansehen",
    "Noch einmal senden",
  ],
  ["pl", "Wyświetlacze", "Otwórz ustawienia", "Pokaż obraz", "Wyślij ponownie"],
] as const) {
  test(`it fits a phone in ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openDisplays(page, { language, tab, settings });
    const name = "Upstairs landing beside the big window";
    await changeDisplay(page, "hallway", { name, schedule: KEPT });
    await setLastSends(page, "hallway", [
      {
        ...WEATHER,
        dashboardName: "Everything_for_the_big_window_upstairs_and_the_garden",
      },
    ]);
    await setPicture(page, { rotation: 90 });
    await details(page, name).getByRole("button", { name: look }).click();
    await expect(picture(page)).toBeVisible();
    await dialog(page).getByRole("button", { name: again }).click();
    await expect(dialog(page).getByRole("alert")).toBeVisible();
    const box = page.locator("ods-sent-picture .dialog");

    await expect(box).toBeInViewport({ ratio: 1 });
    expect(
      await box.evaluate((part) => part.scrollWidth - part.clientWidth)
    ).toBe(0);
    await expect(
      dialog(page).getByRole("button", { name: again })
    ).toBeInViewport({ ratio: 1 });
    const settingsPage = page.locator("ods-settings .settings");
    expect(
      await settingsPage.evaluate((part) => part.scrollWidth - part.clientWidth)
    ).toBe(0);
  });
}

const newer = (page: Page): Locator =>
  dialog(page).getByRole("button", { name: "Show the newer picture" });
/** The picture that is open got a newer one in its place, and the dialog says so. */
const openChanged = async (page: Page) => {
  await start(page);
  await setPicture(page, { digest: "old" });
  await open(page);
  await setPicture(page, { digest: "new" });
  await resend(page).click();
  await expect(newer(page)).toBeVisible();
};

test("a double click does not send the newer picture", async ({ page }) => {
  await openChanged(page);
  await newer(page).dblclick();
  await expect(resend(page)).toBeEnabled();

  expect(await callCount(page, RESEND)).toBe(1);
});

for (const [what, clickCount] of [
  ["slow second click", 1],
  ["second click of two", 2],
] as const) {
  test(`a ${what} does not send the newer picture`, async ({ page }) => {
    await openChanged(page);
    await newer(page).click();
    await expect(resend(page)).toBeVisible();
    const { x, y, width, height } = (await resend(page).boundingBox())!;
    await page.mouse.click(x + width / 2, y + height / 2, { clickCount });
    await expect(resend(page)).toBeEnabled();
    expect(await callCount(page, RESEND)).toBe(1);
    await resend(page).click();

    await expect(rows(page)).toHaveCount(2);
  });
}

for (const [what, command] of [
  ["loads", SHOW],
  ["sends", RESEND],
] as const) {
  test(`it can be closed while it ${what}`, async ({ page }) => {
    await start(page);
    if (command === RESEND) await open(page);
    await onCommand(page, command, "wait");
    if (command === RESEND) await resend(page).click();
    else await show(page).click();
    await expect(dialog(page)).toBeVisible();
    await close(page);
    await expect(dialog(page)).toHaveCount(0);
    await finishCommands(page);
    // The errors of the page count at the end, so its last render has to be over.
    await page.waitForTimeout(100);

    await expect(dialog(page)).toHaveCount(0);
    await expect(show(page).last()).toBeFocused();
    await expect(page.locator("ods-app .guide-news")).toHaveCount(0);
  });
}

for (const [code, text] of [
  ["picture_gone", "The picture is no longer there."],
  [
    "picture_changed",
    "Nothing was sent. This send was tried again meanwhile and has a newer picture now.",
  ],
  ["send_failed", "in the words of the backend"],
] as const) {
  test(`a problem after it was closed is told in the page: ${code}`, async ({
    page,
  }) => {
    await start(page);
    await open(page);
    await onCommand(page, RESEND, { code });
    await onCommand(page, RESEND, "wait");
    await resend(page).click();
    await close(page);
    await finishCommands(page);

    await expect(page.locator("ods-app .guide-news")).toContainText(
      `Picture of 14:05 for Hallway display: ${text}`
    );
    await expect(page.locator("ods-app .guide-news")).not.toContainText(
      "Look at it"
    );
  });
}

test("a short list gets no button to show all of it", async ({ page }) => {
  await start(page);
  await open(page);
  await close(page);
  await expect(show(page)).toBeFocused();
  await setLastSends(page, "hallway", [{ ...WEATHER, count: 2 }]);
  await expect(rows(page)).toContainText("2 times");

  await expect(list(page).getByRole("button")).toHaveCount(1);
});

test("a double click opens it and does not close it", async ({ page }) => {
  await start(page);
  await show(page).dblclick();
  await expect(picture(page)).toBeVisible();

  await expect(dialog(page)).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(dialog(page)).toHaveCount(0);
});

test("says again what returns once another picture came", async ({ page }) => {
  await start(page);
  await changeDisplay(page, "hallway", { schedule: KEPT });
  await open(page);
  await resend(page).click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await page.evaluate(() =>
    window.__ODS_E2E__.sendElsewhere("hallway", "Office")
  );

  await expect(dialog(page).getByRole("alert")).toHaveCount(0);
  await expect(dialog(page)).toContainText(
    "“My day” returns with the next update."
  );
});
