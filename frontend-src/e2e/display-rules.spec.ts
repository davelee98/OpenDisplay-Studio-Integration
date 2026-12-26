import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  back,
  details,
  KEPT,
  loseSecondAnswer,
  NOW,
  openDisplays,
  row,
} from "./displays-helpers";
import {
  callCount,
  changeDisplay,
  finishCommands,
  lastCall,
  onCommand,
} from "./helpers";

/** The rules of a display in its details: what they do, what is wrong and which one runs. */

const SET = "opendisplay_studio/set_display_rule";
const DELETE = "opendisplay_studio/delete_display_rule";
const END = "opendisplay_studio/end_display_rules";
const NO_ANSWER = "No answer came, so Studio does not know";

const LAUNDRY = {
  id: "rule-laundry",
  name: "Washing machine",
  enabled: true,
  triggers: [{ trigger: "state", entity_id: "sensor.washer", to: "done" }],
  show: { dashboardId: "weather" as string | null },
  forMinutes: 10 as number | null,
  until: null as string | null,
  urgent: false,
};
const MORNING = {
  ...LAUNDRY,
  id: "rule-morning",
  name: "Morning",
  forMinutes: null,
  until: "09:00",
};
const DAMAGED = { id: "damaged-1", name: null, problem: "invalid_rule" };
const RUNNING = {
  kind: "rule",
  ruleId: LAUNDRY.id,
  dashboardId: "weather",
  endsAt: "2026-12-24T18:30:00+00:00",
};

const section = (page: Page): Locator => page.locator("ods-display-rules");
const rule = (page: Page, name: string): Locator =>
  section(page).getByRole("listitem").filter({ hasText: name });
const turn = (page: Page, name: string): Locator =>
  section(page).getByRole("switch", { name, exact: true });
const remove = (page: Page, name: string): Locator =>
  section(page).getByRole("button", { name: `Delete: ${name}` });
const question = (page: Page): Locator =>
  page.getByRole("dialog", { name: "Delete this rule?" });
const state = (page: Page): Locator => section(page).getByRole("status");
const edit = (page: Page, name: string): Locator =>
  section(page).getByRole("button", { name: `Edit: ${name}`, exact: true });
const editor = (page: Page): Locator => page.locator("ods-rule-page");
const pageTitle = (page: Page): Locator =>
  editor(page).getByRole("heading", { name: "Edit rule" });
const shown = (page: Page): Locator =>
  editor(page).getByRole("combobox", { name: "What it shows" });
const nameField = (page: Page): Locator =>
  editor(page).getByRole("textbox", { name: "Name" });
const save = (page: Page): Locator =>
  editor(page).locator("ha-button", { hasText: /^\s*Sav/ });
const end = (page: Page): Locator =>
  section(page).getByRole("button", { name: "Show the usual dashboard" });
const title = (page: Page): Locator =>
  section(page).getByRole("heading", { name: "Rules" });

const setRules = (page: Page, rules: object[], more: object = {}) =>
  changeDisplay(page, "hallway", { rules, ...more });
const openRules = async (
  page: Page,
  rules: object[] = [LAUNDRY, MORNING],
  more: object = {}
) => {
  await openDisplays(page);
  await setRules(page, rules, { schedule: KEPT, ...more });
  await expect(title(page)).toBeVisible();
};

test("without a rule there is no section", async ({ page }) => {
  await openDisplays(page);
  await changeDisplay(page, "hallway", { schedule: KEPT });
  await expect(details(page).locator(".next")).toBeVisible();

  await expect(title(page)).toHaveCount(0);
  await expect(section(page)).toHaveText("");
});

test("each rule says what it does", async ({ page }) => {
  await openRules(page, [
    LAUNDRY,
    MORNING,
    { ...LAUNDRY, id: "3", name: "Night", forMinutes: null },
    { ...LAUNDRY, id: "4", name: "Back", show: { dashboardId: null } },
    { ...LAUNDRY, id: "5", name: "Newer", show: { move: "sideways" } },
  ]);

  await expect(section(page).getByRole("listitem")).toHaveCount(5);
  for (const [name, text] of [
    ["Washing machine", "Shows Weather for 10 minutes"],
    ["Morning", "Shows Weather until 09:00"],
    ["Night", "Shows Weather until something else changes it"],
    ["Back", "Goes back to the usual dashboard for 10 minutes"],
    ["Newer", "Changes what the display shows"],
  ]) {
    await expect(rule(page, name)).toContainText(text);
    await expect(turn(page, name)).toBeChecked();
  }
});

test("a rule is turned off and on, also with the keyboard", async ({
  page,
}) => {
  const told = { ...LAUNDRY, problem: "too_often", problemText: "x" };
  await openRules(page, [
    { ...told, ignoredUntil: "2026-12-24T18:40:00+00:00" },
    MORNING,
  ]);
  await turn(page, "Washing machine").click();
  await expect(turn(page, "Washing machine")).not.toBeChecked();
  // Only what the backend takes goes back.
  expect(await lastCall(page, SET)).toEqual({
    type: SET,
    device_id: "hallway",
    rule: { ...LAUNDRY, enabled: false },
  });
  await expect(turn(page, "Morning")).toBeChecked();

  await expect(turn(page, "Washing machine")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(turn(page, "Washing machine")).toBeChecked();
  await expect(turn(page, "Washing machine")).toBeFocused();
  expect(await lastCall(page, SET)).toMatchObject({ rule: LAUNDRY });
});

test("the last of two quick turns wins", async ({ page }) => {
  await openRules(page);
  await onCommand(page, SET, "wait");
  await turn(page, "Morning").click();
  await expect(turn(page, "Morning")).not.toBeChecked();
  await turn(page, "Morning").click();
  await expect(turn(page, "Morning")).toBeChecked();
  // The news about the first turn come meanwhile.
  await setRules(page, [LAUNDRY, { ...MORNING, enabled: false }]);
  await expect(turn(page, "Morning")).toBeChecked();
  await finishCommands(page);

  await expect(turn(page, "Morning")).toBeChecked();
  expect(await callCount(page, SET)).toBe(2);
  expect(await lastCall(page, SET)).toMatchObject({ rule: MORNING });
  await expect(section(page).getByRole("alert")).toHaveCount(0);
});

test("old news do not prove that an unanswered turn was stored", async ({
  page,
}) => {
  await openRules(page);
  await loseSecondAnswer(page, SET);
  await turn(page, "Morning").click();
  await turn(page, "Morning").click();
  const alert = section(page).getByRole("alert");
  await expect(alert).toContainText(NO_ANSWER);
  await expect(turn(page, "Morning")).toBeChecked();
  // The page is drawn again without any news.
  await onCommand(page, DELETE, "drop");
  await expect(alert).toContainText(NO_ANSWER);

  await setRules(page, [LAUNDRY, { ...MORNING, enabled: false }]);
  await expect(turn(page, "Morning")).not.toBeChecked();
  await expect(alert).toHaveCount(0);
});

for (const isStored of [true, false]) {
  test(`no answer to a switch, and it ${isStored ? "is" : "is not"} stored`, async ({
    page,
  }) => {
    await openRules(page);
    await onCommand(page, SET, isStored ? "lose" : "drop");
    await turn(page, "Morning").click();
    const alert = section(page).getByRole("alert");
    if (isStored) {
      await expect(turn(page, "Morning")).not.toBeChecked();
      await expect(alert).toContainText(NO_ANSWER);
      await changeDisplay(page, "hallway", {});
      await expect(alert).toHaveCount(0);
      return;
    }
    await expect(alert).toContainText(`Rule “Morning”: ${NO_ANSWER}`);
    await expect(turn(page, "Morning")).toBeChecked();
    await setRules(page, [LAUNDRY, { ...MORNING, enabled: false }]);
    await expect(turn(page, "Morning")).not.toBeChecked();
    await expect(alert).toHaveCount(0);
  });
}

test("a rule that was deleted elsewhere is refused in words", async ({
  page,
}) => {
  const text = "Rule “Morning”: This rule was already deleted.";
  await openRules(page);
  await onCommand(page, SET, { code: "rule_unknown" });
  await turn(page, "Morning").click();
  await expect(section(page).getByRole("alert")).toHaveText(text);
  await setRules(page, [LAUNDRY]);
  await expect(rule(page, "Morning")).toHaveCount(0);

  // Now the news come first.
  await setRules(page, [LAUNDRY, MORNING]);
  await onCommand(page, DELETE, { code: "rule_unknown" });
  await onCommand(page, DELETE, "wait");
  await remove(page, "Morning").click();
  await question(page).getByRole("button", { name: "Delete rule" }).click();
  await setRules(page, []);
  await finishCommands(page);
  await expect(section(page).getByRole("alert")).toHaveText(text);
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
});

test("a switch keeps what was changed elsewhere", async ({ page }) => {
  await openRules(page);
  const edited = { ...MORNING, until: "10:00", name: "Late morning" };
  await setRules(page, [LAUNDRY, edited]);
  await turn(page, "Late morning").click();

  await expect(turn(page, "Late morning")).not.toBeChecked();
  expect(await lastCall(page, SET)).toMatchObject({
    rule: { ...edited, enabled: false },
  });
});

test("a damaged rule can only be deleted, and others work", async ({
  page,
}) => {
  await openRules(page, [DAMAGED, MORNING]);
  const damaged = rule(page, "Unnamed rule");
  await expect(damaged).toContainText("It can only be deleted.");
  await expect(damaged.getByRole("switch")).toHaveCount(0);
  await turn(page, "Morning").click();
  await expect(turn(page, "Morning")).not.toBeChecked();

  await remove(page, "Unnamed rule").click();
  await question(page).getByRole("button", { name: "Delete rule" }).click();
  await expect(damaged).toHaveCount(0);
  expect(await lastCall(page, DELETE)).toEqual({
    type: DELETE,
    device_id: "hallway",
    rule_id: "damaged-1",
  });
});

const ruleProblems: Record<string, string[][]> = {
  "shows problems with the dashboard named by a rule": [
    [
      "no_normal_dashboard",
      "This display has no usual dashboard to go back to.",
    ],
    ["dashboard_unknown", "so this rule has no dashboard to show."],
    ["dashboard_draft", "The dashboard is a draft."],
    ["dashboard_broken", "The dashboard is broken."],
    ["display_size", "The dashboard has another size than the display."],
  ],
  "shows trigger problems, rate limits and unknown rule errors": [
    ["invalid_trigger", "Home Assistant says: “expected a time”"],
    ["trigger_missing", "is no longer in Home Assistant"],
    [
      "too_often",
      "Ignored until 18:40, because it wanted to change the display 12 times in an hour.",
    ],
    ["from_the_future", "Reload the page."],
  ],
};
for (const [description, problems] of Object.entries(ruleProblems)) {
  test(description, async ({ page }) => {
    await openDisplays(page);
    for (const [problem, text] of problems) {
      await test.step(problem, async () => {
        await setRules(
          page,
          [
            {
              ...LAUNDRY,
              problem,
              ...(problem === "invalid_trigger" && {
                problemText: "expected a time",
              }),
              ...(problem === "too_often" && {
                ignoredUntil: "2026-12-24T18:40:00+00:00",
              }),
            },
            MORNING,
          ],
          { schedule: KEPT }
        );
        await expect(title(page)).toBeVisible();

        await expect(rule(page, "Washing machine")).toContainText(text);
        await expect(rule(page, "Washing machine")).not.toContainText(problem);
        await expect(rule(page, "Morning").getByRole("alert")).toHaveCount(0);
        await expect(turn(page, "Washing machine")).toBeEnabled();
      });
    }
  });
}

test("the dashboard of a rule was deleted", async ({ page }) => {
  await openRules(page, [
    {
      ...LAUNDRY,
      show: { dashboardId: "gone-id" },
      problem: "dashboard_unknown",
    },
  ]);

  await expect(section(page)).toContainText(
    "Shows a deleted dashboard for 10 minutes"
  );
  await expect(section(page)).not.toContainText("gone-id");
});

test("a rule is deleted after a question, and the focus stays near", async ({
  page,
}) => {
  await openRules(page);
  await remove(page, "Morning").focus();
  await page.keyboard.press("Enter");
  await expect(question(page)).toContainText("“Morning”");
  await page.keyboard.press("Escape");
  await expect(question(page)).toHaveCount(0);
  await expect(remove(page, "Morning")).toBeFocused();
  expect(await callCount(page, DELETE)).toBe(0);

  await page.keyboard.press("Enter");
  await question(page).getByRole("button", { name: "Delete rule" }).click();
  await expect(rule(page, "Morning")).toHaveCount(0);
  await expect(title(page)).toBeFocused();

  // With the last rule the whole section goes away.
  await remove(page, "Washing machine").click();
  await question(page).getByRole("button", { name: "Delete rule" }).click();
  await expect(title(page)).toHaveCount(0);
  await expect(
    details(page).getByRole("heading", { name: "Hallway display" })
  ).toBeFocused();
});

test("while a rule is being deleted, nothing else is done with it", async ({
  page,
}) => {
  await openRules(page);
  await onCommand(page, DELETE, "wait");
  await remove(page, "Morning").click();
  await question(page).getByRole("button", { name: "Delete rule" }).click();

  await expect(turn(page, "Morning")).toBeDisabled();
  await expect(remove(page, "Morning")).toHaveAttribute(
    "aria-disabled",
    "true"
  );
  await remove(page, "Morning").click({ force: true });
  await expect(question(page)).toHaveCount(0);
  await expect(turn(page, "Washing machine")).toBeEnabled();
  await finishCommands(page);
  await expect(rule(page, "Morning")).toHaveCount(0);
  expect(await callCount(page, DELETE)).toBe(1);
});

test("the question closes when its rule or its display goes away", async ({
  page,
}) => {
  await openRules(page);
  await remove(page, "Morning").click();
  await expect(question(page)).toBeVisible();
  await setRules(page, [LAUNDRY]);
  await expect(question(page)).toHaveCount(0);
  await expect(title(page)).toBeFocused();

  await openDisplaysAgain(page);
  await remove(page, "Washing machine").click();
  await expect(question(page)).toBeVisible();
  await page.evaluate(() => window.__ODS_E2E__.setDevices(["kitchen"], []));
  await changeDisplay(page, "kitchen", {});
  await expect(question(page)).toHaveCount(0);
  await expect(page.locator("ods-settings-displays .notice")).toHaveText(
    "Hallway display is no longer in Home Assistant."
  );
});

const openDisplaysAgain = async (page: Page) => {
  await openDisplays(page, { devices: ["hallway", "kitchen"] });
  await setRules(page, [LAUNDRY], { schedule: KEPT });
  await row(page, "Hallway display").click();
  await expect(back(page)).toBeVisible();
};

test("the rule that runs is named, and can be ended", async ({ page }) => {
  await openRules(page, [LAUNDRY, MORNING], { running: RUNNING });
  await expect(state(page)).toHaveText("Weather until 18:30");
  await expect(rule(page, "Washing machine")).toContainText("Runs now");
  await expect(rule(page, "Morning")).not.toContainText("Runs now");
  await end(page).focus();
  await page.keyboard.press("Enter");

  await expect(end(page)).toHaveCount(0);
  await expect(state(page)).toBeEmpty();
  await expect(title(page)).toBeFocused();
  await expect(section(page)).not.toContainText("Runs now");
  expect(await lastCall(page, END)).toEqual({
    type: END,
    device_id: "hallway",
  });
});

test("a rule without an end shows no time", async ({ page }) => {
  await openRules(page, [{ ...LAUNDRY, forMinutes: null }], {
    running: { ...RUNNING, endsAt: undefined },
  });
  await expect(state(page)).toHaveText("Weather");
  await expect(end(page)).toBeVisible();
});

test("a rule that shows the usual dashboard needs no way back", async ({
  page,
}) => {
  const usual = { ...LAUNDRY, show: { dashboardId: null } };
  await openRules(page, [usual], {
    running: { ...RUNNING, dashboardId: "day" },
  });
  await expect(state(page)).toHaveText("My day until 18:30");
  await expect(end(page)).toHaveCount(0);
});

test("explains when the usual dashboard is unavailable and offers a way back once restored", async ({
  page,
}) => {
  await openDisplays(page);
  for (const [usual, dashboard, text] of [
    ["none", null, "Choose a usual dashboard to end this rule."],
    [
      "a draft",
      "draft",
      "The usual dashboard cannot be shown now. Choose another one above to end this rule.",
    ],
    [
      "a deleted one",
      "gone",
      "The usual dashboard cannot be shown now. Choose another one above to end this rule.",
    ],
  ] as const) {
    await test.step(usual, async () => {
      await setRules(page, [LAUNDRY], {
        running: RUNNING,
        schedule: dashboard && { ...KEPT, dashboardId: dashboard },
      });
      await expect(title(page)).toBeVisible();
      await expect(state(page)).toHaveText("Weather until 18:30");
      await expect(section(page)).toContainText(text);
      await expect(end(page)).toHaveCount(0);

      await changeDisplay(page, "hallway", { schedule: KEPT });
      await expect(end(page)).toBeVisible();
      await expect(section(page)).not.toContainText(text);
    });
  }
});

test("all times are those of Home Assistant", async ({ page }) => {
  const hint = "These times are those of Home Assistant.";
  await openRules(
    page,
    [
      MORNING,
      {
        ...LAUNDRY,
        problem: "too_often",
        ignoredUntil: "2026-12-24T18:40:00+00:00",
      },
    ],
    { running: RUNNING }
  );
  await expect(section(page)).not.toContainText(hint);
  await page.evaluate(() => {
    const panel = document.querySelector("ods-app") as HTMLElement & {
      hass: object;
    };
    panel.hass = { ...panel.hass, config: { time_zone: "Asia/Tokyo" } };
  });

  await expect(state(page)).toHaveText("Weather until 03:30");
  await expect(rule(page, "Washing machine")).toContainText(
    "Ignored until 03:40"
  );
  await expect(rule(page, "Morning")).toContainText("until 09:00");
  await expect(section(page)).toContainText(hint);
  await edit(page, "Morning").click();
  await expect(editor(page)).toContainText("until 09:00");
  await expect(editor(page)).toContainText(hint);
});

test("a time that is over goes away without any news", async ({ page }) => {
  await openRules(page, [LAUNDRY], {
    running: { ...RUNNING, endsAt: "2026-12-24T18:20:01+00:00" },
  });
  await expect(state(page)).toHaveText("Weather until 18:20");
  await page.clock.setFixedTime(new Date(NOW.getTime() + 1500));

  await expect(state(page)).toHaveText("Weather");
  await expect(end(page)).toBeVisible();
  await expect(section(page)).not.toContainText("Runs now");
});

test("a rule that ends just before the button is pressed", async ({ page }) => {
  await openRules(page, [LAUNDRY], { running: RUNNING });
  await onCommand(page, END, "wait");
  await end(page).click();
  await expect(end(page)).toHaveAttribute("aria-disabled", "true");
  await end(page).click({ force: true });
  await changeDisplay(page, "hallway", { running: null });
  await expect(end(page)).toHaveCount(0);
  await finishCommands(page);

  await expect(section(page).getByRole("alert")).toHaveCount(0);
  expect(await callCount(page, END)).toBe(1);
});

test("in a pause the picture stays after a rule was ended", async ({
  page,
}) => {
  await openRules(page, [LAUNDRY], {
    running: RUNNING,
    pause: { until: "2026-12-24T19:20:00+00:00" },
  });
  const stays =
    "The display is paused, so a rule changes what it shows only after the pause.";
  await expect(section(page)).toContainText(stays);
  await end(page).click();

  await expect(end(page)).toHaveCount(0);
  await expect(details(page)).toContainText("The display keeps what it shows.");
  await expect(details(page)).toContainText("Paused until 19:20");
});

test("Home Assistant restarts while the page is open", async ({ page }) => {
  await openRules(page, [LAUNDRY, MORNING], { running: RUNNING });
  await page.evaluate(() => window.__ODS_E2E__.connection.lose());
  await onCommand(page, END, "drop");
  await end(page).click();
  await expect(section(page).getByRole("alert")).toContainText(NO_ANSWER);
  await expect(rule(page, "Morning")).toBeVisible();
  await changeDisplay(page, "hallway", { rules: [MORNING], running: null });
  await page.evaluate(() => window.__ODS_E2E__.connection.restore());

  await expect(rule(page, "Washing machine")).toHaveCount(0);
  await expect(rule(page, "Morning")).toBeVisible();
  await expect(section(page).getByRole("alert")).toHaveCount(0);
});

test("the question closes when the schedules cannot be read", async ({
  page,
}) => {
  await openRules(page);
  await remove(page, "Morning").click();
  await page.evaluate(() => window.__ODS_E2E__.displays.loseSchedules());
  await expect(question(page)).toHaveCount(0);
  await expect(
    page.locator("ods-settings-displays").getByRole("alert")
  ).toContainText("Studio cannot read its file");
});

test("a failure after the tab was left is told in the page", async ({
  page,
}) => {
  await openRules(page);
  await onCommand(page, SET, { code: "save_unconfirmed" });
  await onCommand(page, SET, "wait");
  await turn(page, "Morning").click();
  await page.getByRole("tab", { name: "Fonts" }).click();
  await finishCommands(page);

  await expect(page.locator("ods-app .guide-news")).toContainText(
    "Settings of Hallway display: Rule “Morning”: Studio could not check that this was saved."
  );
  expect(await page.evaluate(() => window.__ODS_E2E__.displays.listening)).toBe(
    0
  );
});

test("a rule is edited on a page of its own, also with the keyboard", async ({
  page,
}) => {
  await openDisplaysAgain(page);
  await setRules(page, [LAUNDRY, MORNING]);
  await edit(page, "Morning").focus();
  await page.keyboard.press("Enter");
  await expect(pageTitle(page)).toBeFocused();
  await expect(details(page)).toBeHidden();
  await expect(save(page)).toHaveAttribute("disabled");
  await expect(editor(page)).toContainText("Shows Weather until 09:00");
  await expect(editor(page)).toContainText("starts and ends stays as it is");

  // Without a change nothing is asked. Each Escape goes up one level.
  await page.keyboard.press("Escape");
  await expect(edit(page, "Morning")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(pageTitle(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(shown(page)).toBeFocused();
  await shown(page).selectOption({ label: "The usual dashboard" });
  await expect(editor(page)).toContainText(
    "Goes back to the usual dashboard until 09:00"
  );
  await page.keyboard.press("Tab");
  await expect(nameField(page)).toBeFocused();
  await nameField(page).fill(" ");
  await expect(editor(page)).toContainText("Enter a name for the rule.");
  await page.keyboard.press("Enter");
  expect(await callCount(page, SET)).toBe(0);
  await nameField(page).fill("Good morning");

  await onCommand(page, SET, "wait");
  await save(page).click();
  await expect(save(page)).toHaveText("Saving…");
  await expect(nameField(page)).toHaveAttribute("readonly");
  let question = "";
  page.once("dialog", (dialog) => {
    question = dialog.message();
    return dialog.dismiss();
  });
  await page.keyboard.press("Escape");
  await expect(save(page)).toBeFocused();
  expect(question).toBe("The change is still being saved. Leave anyway?");
  await save(page).click();
  await finishCommands(page);
  await expect(editor(page)).toHaveCount(0);
  await expect(edit(page, "Good morning")).toBeFocused();
  expect(await callCount(page, SET)).toBe(1);
  expect(await lastCall(page, SET)).toEqual({
    type: SET,
    device_id: "hallway",
    rule: { ...MORNING, name: "Good morning", show: { dashboardId: null } },
  });
  await page.keyboard.press("Escape");
  await expect(row(page, "Hallway display")).toBeFocused();
});

test("a refused dashboard is told at its field, and the input stays", async ({
  page,
}) => {
  await openRules(page);
  await edit(page, "Morning").click();
  await nameField(page).fill("Good morning");
  await shown(page).selectOption({ label: "My day" });
  await onCommand(page, SET, { code: "dashboard_draft" });
  await save(page).click();
  const refused = "This dashboard is a draft. Set it to Ready first.";
  await expect(shown(page)).toHaveAccessibleDescription(refused);
  await expect(editor(page).getByRole("alert")).toHaveCount(1);
  await expect(nameField(page)).toHaveValue("Good morning");
  await expect(shown(page)).toHaveValue("day");
  // It is about that dashboard only.
  await shown(page).selectOption({ label: "Weather" });
  await expect(editor(page).getByRole("alert")).toHaveCount(0);

  await onCommand(page, SET, { code: "save_unconfirmed" });
  await save(page).click();
  await expect(editor(page).getByRole("alert")).toHaveText(
    "Studio could not check that this was saved. Reload the page to see what is stored."
  );
});

test("leaving a rule asks only with changes, and hides no other failure", async ({
  page,
}) => {
  await openRules(page);
  await onCommand(page, SET, { code: "save_unconfirmed" });
  await onCommand(page, SET, "wait");
  await turn(page, "Washing machine").click();
  await edit(page, "Morning").click();
  await finishCommands(page);
  await page.keyboard.press("Escape");
  await expect(edit(page, "Morning")).toBeFocused();
  await expect(section(page).getByRole("alert")).toContainText(
    "Rule “Washing machine”: Studio could not check"
  );
  const before = await callCount(page, SET);
  await edit(page, "Morning").click();
  await nameField(page).fill("Good morning");
  const questions: string[] = [];
  let isAgreed = false;
  page.on("dialog", (dialog) => {
    questions.push(dialog.message());
    return isAgreed ? dialog.accept() : dialog.dismiss();
  });
  await page.keyboard.press("Escape");
  await expect(nameField(page)).toBeFocused();
  await page.getByRole("tab", { name: "Fonts" }).click();
  await expect(nameField(page)).toHaveValue("Good morning");

  isAgreed = true;
  await editor(page)
    .getByRole("button", { name: "Back to Hallway display" })
    .click();
  await expect(edit(page, "Morning")).toBeFocused();
  expect(questions).toEqual(
    Array(3).fill(
      "Something that you changed for Hallway display is not saved. Leave without it?"
    )
  );
  // Nothing of it is left.
  await page.getByRole("tab", { name: "Fonts" }).click();
  await expect(section(page)).toHaveCount(0);
  expect(questions).toHaveLength(3);
  expect(await callCount(page, SET)).toBe(before);
});

test("a rule without an answer stays open until it is known to be stored", async ({
  page,
}) => {
  await openRules(page);
  await edit(page, "Morning").click();
  await nameField(page).fill("Good morning");
  await onCommand(page, SET, "drop");
  await nameField(page).press("Enter");
  await expect(editor(page).getByRole("alert")).toContainText(NO_ANSWER);
  await expect(nameField(page)).toHaveValue("Good morning");
  await expect(save(page)).not.toHaveAttribute("disabled");

  // It was stored after all, but the user wants something else by now.
  await nameField(page).fill("Sunrise");
  await setRules(page, [LAUNDRY, { ...MORNING, name: "Good morning" }]);
  await expect(editor(page).getByRole("alert")).toHaveCount(0);
  await expect(nameField(page)).toHaveValue("Sunrise");
  await onCommand(page, SET, "drop");
  await save(page).click();
  await expect(editor(page).getByRole("alert")).toContainText(NO_ANSWER);

  await setRules(page, [LAUNDRY, { ...MORNING, name: "Sunrise" }]);
  await expect(editor(page)).toHaveCount(0);
  await expect(edit(page, "Sunrise")).toBeFocused();
  await expect(section(page).getByRole("alert")).toHaveCount(0);
});

test("what happens to a rule elsewhere loses no input", async ({ page }) => {
  await openRules(page);
  await edit(page, "Morning").click();
  await nameField(page).fill("Good morning");
  // An input method that is still composing keeps its text and its Escape.
  await nameField(page).press("End");
  const keyboard = await page.context().newCDPSession(page);
  await keyboard.send("Input.imeSetComposition", {
    text: "ni",
    selectionStart: 2,
    selectionEnd: 2,
  });
  await expect(nameField(page)).toHaveValue("Good morningni");
  await setRules(page, [LAUNDRY, { ...MORNING, until: "11:00" }]);
  await expect(editor(page)).toContainText("Shows Weather until 11:00");
  await expect(nameField(page)).toHaveValue("Good morningni");
  await nameField(page).evaluate((field) =>
    field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        isComposing: true,
        bubbles: true,
        composed: true,
      })
    )
  );
  await expect(nameField(page)).toBeFocused();
  await keyboard.send("Input.insertText", { text: "你" });
  await expect(nameField(page)).toHaveValue("Good morning你");
  await nameField(page).fill("Good morning");

  const others = { until: "10:00", enabled: false };
  await setRules(page, [LAUNDRY, { ...MORNING, ...others }]);
  await expect(editor(page)).toContainText("Shows Weather until 10:00");
  await expect(editor(page).getByRole("alert")).toHaveCount(0);
  await setRules(page, [LAUNDRY, { ...MORNING, ...others, name: "Dawn" }]);
  await expect(editor(page).getByRole("alert")).toContainText(
    "This rule was changed meanwhile."
  );
  await expect(nameField(page)).toHaveValue("Good morning");
  // What comes while a save gets no answer is in the next one.
  await onCommand(page, SET, "drop");
  await onCommand(page, SET, "wait");
  await save(page).click();
  await expect(save(page)).toHaveText("Saving…");
  const later = { until: "12:00", enabled: true };
  await setRules(page, [LAUNDRY, { ...MORNING, ...later, name: "Dawn" }]);
  await finishCommands(page);
  await expect(editor(page)).toContainText(NO_ANSWER);
  await save(page).click();
  await finishCommands(page);
  await expect(editor(page)).toHaveCount(0);
  expect(await lastCall(page, SET)).toMatchObject({
    rule: { ...MORNING, ...later, name: "Good morning" },
  });

  await edit(page, "Good morning").click();
  await nameField(page).fill("Early");
  await setRules(page, [LAUNDRY]);
  await expect(editor(page).getByRole("alert")).toContainText(
    "This rule was deleted meanwhile"
  );
  await expect(nameField(page)).toHaveValue("Early");
  await expect(save(page)).toHaveAttribute("disabled");
  page.on("dialog", (dialog) => dialog.accept());
  await page.keyboard.press("Escape");
  await expect(
    details(page).getByRole("heading", { name: "Hallway display" })
  ).toBeFocused();
});

test("the page of a rule goes away with its display, and says what is lost", async ({
  page,
}) => {
  await openDisplaysAgain(page);
  await edit(page, "Washing machine").click();
  await nameField(page).fill("Laundry");
  await page.evaluate(() => window.__ODS_E2E__.setDevices(["kitchen"], []));
  await changeDisplay(page, "kitchen", {});
  await expect(editor(page)).toHaveCount(0);
  await expect(page.locator("ods-settings-displays .notice")).toHaveText(
    "Hallway display is no longer in Home Assistant. What you had not saved for it is lost."
  );
});

test("a rule that moves a list keeps that when it is edited", async ({
  page,
}) => {
  const next = { ...LAUNDRY, show: { move: "next" }, forMinutes: null };
  await openRules(page, [next]);
  await details(page).getByText("More", { exact: true }).click();
  const topMargin = details(page).getByRole("spinbutton", { name: "Top" });
  await topMargin.fill("12");
  await edit(page, "Washing machine").click();
  await expect(editor(page)).toContainText("Goes to the next dashboard");
  await expect(shown(page)).toHaveCount(0);
  await nameField(page).fill("Right button");
  await save(page).click();
  await expect(rule(page, "Right button")).toBeVisible();
  expect(await lastCall(page, SET)).toMatchObject({
    rule: { ...next, name: "Right button" },
  });
  // The details kept what is not saved there.
  await expect(topMargin).toHaveValue("12");
});

test("it fits a phone in German", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openDisplays(page, {
    language: "de",
    settings: "Einstellungen öffnen",
  });
  const long =
    "When the washing machine in the cellar has finished and nobody is at home";
  await setRules(
    page,
    [
      { ...LAUNDRY, name: long },
      { ...MORNING, name: "Donaudampfschifffahrtsgesellschaft".repeat(2) },
      DAMAGED,
    ],
    { schedule: KEPT, running: RUNNING, pause: { until: null } }
  );
  for (const text of ["Regeln", "Läuft gerade", "Weather bis 18:30"]) {
    await expect(section(page)).toContainText(text);
  }
  for (const button of await section(page).getByRole("button").all()) {
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport({ ratio: 1 });
  }
  await section(page).locator("li button[aria-haspopup]").nth(1).click();
  const content = page.locator("ods-confirm-dialog .content");
  expect(
    await content.evaluate((part) => part.scrollWidth - part.clientWidth)
  ).toBe(0);
  await page.keyboard.press("Escape");
  const settingsPage = page.locator("ods-settings .settings");
  expect(
    await settingsPage.evaluate((part) => part.scrollWidth - part.clientWidth)
  ).toBe(0);

  await section(page)
    .getByRole("button", { name: `Bearbeiten: ${long}` })
    .click();
  await expect(editor(page).getByRole("textbox")).toHaveValue(long);
  await expect(editor(page)).toContainText(/Zeigt Weather/);
  expect(
    await settingsPage.evaluate((part) => part.scrollWidth - part.clientWidth)
  ).toBe(0);
  await editor(page).getByRole("textbox").fill("");
  await expect(editor(page)).toContainText("Gib einen Namen");
  for (const control of await editor(page)
    .locator("button, select, input, ha-button")
    .all()) {
    await control.scrollIntoViewIfNeeded();
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  expect(
    await settingsPage.evaluate((part) => part.scrollWidth - part.clientWidth)
  ).toBe(0);
});
