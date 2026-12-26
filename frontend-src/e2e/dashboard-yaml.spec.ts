import { parse } from "yaml";
import { expect, test, type Page } from "@playwright/test";
import {
  callCount,
  exportAs,
  fileWithAddresses,
  finishCommands,
  importFile,
  lastCall,
  libraryItem,
  onCommand,
  openDashboard,
  openGallery,
  openKitchen,
  openWithWidgets,
  PHOTO_ADDRESS,
  storedDashboardFile,
  TEMPLATE_ADDRESS,
  watchRequests,
  widgetVersion,
  withoutRandomUuid,
} from "./helpers";

/** The YAML tab: a draft of the whole dashboard, which only Apply puts in the dashboard. */

const PREVIEW = "opendisplay_studio/compose_preview";
const READ = "opendisplay_studio/read_dashboard_file";
const PREPARE = "opendisplay_studio/prepare_import";
const NOTICE =
  "Positions reflect the current layout. Use dashboard YAML or Media Source to retain automatic reflow.";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: "Design" | "YAML" | "ODL") =>
  page
    .getByRole("navigation", { name: "Dashboard view" })
    .getByRole("button", { name, exact: true });
const editor = (page: Page) =>
  page.getByRole("textbox", { name: "Dashboard YAML" });
const problem = (page: Page) =>
  page.locator("ods-yaml-view ha-alert[alert-type=error]");
const leaveDialog = (page: Page) => page.locator("ods-confirm-dialog");
const review = (page: Page) => page.locator("ods-import-dialog");
const layers = (page: Page) => page.locator(".layer-row");
const nameField = (page: Page) =>
  page.getByRole("textbox", { name: "Dashboard name" });

const openYaml = async (page: Page): Promise<string> => {
  await tab(page, "YAML").click();
  await expect(editor(page)).toBeVisible();
  return editor(page).inputValue();
};

/** Changes a part of the text that is in it. */
const edit = async (page: Page, from: string | RegExp, to: string) => {
  const text = await editor(page).inputValue();
  const next = text.replace(from, () => to);
  expect(next).not.toBe(text);
  await editor(page).fill(next);
};

const apply = async (page: Page) => {
  await button(page, "Apply").click();
  await expect(page.locator("ods-yaml-view")).toHaveCount(0);
};

/** Where the elements are in the picture, as the outlines on the canvas show it. */
const outlines = (page: Page) =>
  page
    .locator(".selection[data-item-id]")
    .evaluateAll((elements) =>
      elements.map((element) => [
        (element as HTMLElement).dataset.itemId,
        (element as HTMLElement).style.cssText,
      ])
    );

const picture = (page: Page) =>
  page
    .getByAltText("Authoritative rendered display preview")
    .getAttribute("src");

const odl = async (page: Page) => {
  await tab(page, "ODL").click();
  const text = await page
    .getByRole("textbox", { name: "Generated ODL YAML" })
    .inputValue();
  await tab(page, "Design").click();
  return text;
};

/** Everything that a draft must not change. */
const appliedState = async (page: Page) => ({
  outlines: await outlines(page),
  picture: await picture(page),
  odl: await odl(page),
  canUndo: await button(page, "Undo").isEnabled(),
  canRedo: await button(page, "Redo").isEnabled(),
  canSave: await button(page, "Save").isEnabled(),
  previews: await callCount(page, PREVIEW),
});

const storedDashboards = (page: Page) =>
  page.evaluate(() => window.__ODS_E2E__.dashboards());

test.describe("in an Advanced dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await withoutRandomUuid(page);
    await openKitchen(page);
  });

  test("Apply is one undo step, and Save stays a step of its own", async ({
    page,
  }) => {
    const before = await layers(page).count();
    const [stored] = await storedDashboards(page);
    const text = await openYaml(page);
    expect(parse(text)).toEqual({
      format: "opendisplay-studio-dashboard",
      version: 2,
      dashboard: expect.objectContaining({ name: "Kitchen display" }),
    });
    await expect(button(page, "Apply")).toBeDisabled();

    const { items } = parse(storedDashboardFile("three-layouts")).dashboard;
    const file = parse(text);
    file.dashboard.name = "Bathroom";
    file.dashboard.language = "pl";
    file.dashboard.timeFormat = "12";
    file.dashboard.display.ditherMode = "atkinson";
    file.dashboard.items.push(items[0]);
    await editor(page).fill(JSON.stringify(file, null, 2));
    await apply(page);

    await expect(layers(page)).toHaveCount(before + 3);
    await expect(nameField(page)).toHaveValue("Bathroom");
    const sent = (await lastCall(page, PREVIEW))?.dashboard;
    expect(sent).toMatchObject({
      id: stored.id,
      mode: "advanced",
      status: stored.status,
      language: "pl",
      timeFormat: "12",
      updatedAt: stored.updatedAt,
      display: { ditherMode: "atkinson" },
    });
    expect(await storedDashboards(page)).toContainEqual(stored);

    await button(page, "Undo").click();
    await expect(layers(page)).toHaveCount(before);
    await expect
      .poll(async () => (await lastCall(page, PREVIEW))?.dashboard?.display)
      .not.toHaveProperty("ditherMode");
    await expect(nameField(page)).toHaveValue("Kitchen display");
    await expect(button(page, "Undo")).toBeDisabled();
    await button(page, "Redo").click();
    await expect(layers(page)).toHaveCount(before + 3);

    const applied = await openYaml(page);
    await button(page, "Save").click();
    await expect(button(page, "Save")).toBeDisabled();
    await button(page, "Dashboards").click();
    await openDashboard(page, "Bathroom");
    expect(await openYaml(page)).toBe(applied);
  });

  test("starts from the changes that are not saved", async ({ page }) => {
    await nameField(page).fill("Not saved");

    expect(await openYaml(page)).toContain("name: Not saved\n");
    await nameField(page).fill("Still not saved");
    await expect(editor(page)).toHaveValue(/name: Still not saved\n/);
  });

  test("typing, a refused text and Cancel change nothing", async ({ page }) => {
    await nameField(page).fill("Earlier change");
    await nameField(page).blur();
    await page.locator('.selection[data-item-id="temperature"]').click();
    const previews = await callCount(page, PREVIEW);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => callCount(page, PREVIEW)).toBeGreaterThan(previews);
    await button(page, "Undo").click();
    await expect
      .poll(() => callCount(page, PREVIEW))
      .toBeGreaterThan(previews + 1);
    const before = await appliedState(page);
    expect(before).toMatchObject({ canUndo: true, canRedo: true });

    const text = await openYaml(page);
    await edit(page, "name: Earlier change", "name: [");
    // These keys belong to the text here, not to the dashboard and its selection.
    await page.keyboard.press("Control+z");
    await page.keyboard.press("Delete");
    await editor(page).fill(text.replace(/^dashboard:$/m, "dashboard: ["));
    await button(page, "Apply").click();
    await expect(problem(page)).toContainText("not valid YAML. Look at line");
    await button(page, "Cancel").click();

    expect(await appliedState(page)).toEqual(before);
    await expect(nameField(page)).toHaveValue("Earlier change");
    expect(await openYaml(page)).toContain("name: Earlier change\n");
  });

  test("a mistake selects its line, and the corrected text can be applied", async ({
    page,
  }) => {
    await openYaml(page);
    await edit(page, "  language: en\n", "  language: {{ en }}\n");
    await button(page, "Apply").click();

    await expect(problem(page)).toContainText("template without quotes");
    await expect(editor(page)).toBeFocused();
    const selected = await editor(page).evaluate((area: HTMLTextAreaElement) =>
      area.value.slice(area.selectionStart, area.selectionEnd)
    );
    expect(selected).toBe("  language: {{ en }}");

    await edit(page, "{{ en }}", "de");
    await apply(page);
    expect((await lastCall(page, PREVIEW))?.dashboard).toMatchObject({
      language: "de",
    });
  });

  test("a refusal of the backend keeps the text for another try", async ({
    page,
  }) => {
    await openYaml(page);
    await edit(page, "name: Kitchen display", "name: Hall");
    const draft = await editor(page).inputValue();
    await onCommand(page, READ, "refuse");
    await button(page, "Apply").click();

    await expect(problem(page)).toContainText("dashboard limit reached");
    await expect(editor(page)).toHaveValue(draft);
    await expect(nameField(page)).toHaveValue("Kitchen display");

    await page.evaluate(() => window.__ODS_E2E__.replaceHass());
    await apply(page);
    await expect(nameField(page)).toHaveValue("Hall");
  });

  test("the mode cannot be changed", async ({ page }) => {
    await openYaml(page);
    await edit(page, "mode: advanced", "mode: basic");
    await button(page, "Apply").click();

    await expect(problem(page)).toContainText("stays Basic or Advanced");
  });

  for (const [part, line] of [
    ["mode", "  mode: advanced"],
    ["elements", "  items:"],
  ]) {
    test(`a text without its ${part} says so`, async ({ page }) => {
      await openYaml(page);
      await edit(page, line, line.replace(":", "x:"));
      await button(page, "Apply").click();

      await expect(problem(page)).toContainText(`The file has no ${part}`);
    });
  }

  for (const target of ["ODL", "Design", "Dashboards", "Import"]) {
    test(`${target} asks first when the text has changes`, async ({ page }) => {
      const leave = () =>
        target === "ODL" || target === "Design"
          ? tab(page, target).click()
          : button(page, target).click();
      await openYaml(page);
      await edit(page, "name: Kitchen display", "name: Hall");
      const draft = await editor(page).inputValue();

      await leave();
      await leaveDialog(page)
        .getByRole("button", { name: "Keep editing" })
        .click();
      await expect(editor(page)).toHaveValue(draft);

      await leave();
      const chooser =
        target === "Import" ? page.waitForEvent("filechooser") : undefined;
      await leaveDialog(page)
        .getByRole("button", { name: "Discard changes" })
        .click();
      await chooser;
      await expect(page.locator("ods-yaml-view")).toHaveCount(0);
      if (target === "Dashboards") {
        await expect(button(page, "Open dashboard Hall")).toHaveCount(0);
        await openDashboard(page, "Kitchen display");
      }
      await expect(nameField(page)).toHaveValue("Kitchen display");
    });
  }

  test("a tab can be left by applying, unless the text is wrong", async ({
    page,
  }) => {
    const applyAndLeave = async () => {
      await tab(page, "ODL").click();
      await leaveDialog(page)
        .getByRole("button", { name: "Apply", exact: true })
        .click();
    };
    await openYaml(page);
    await edit(page, "name: Kitchen display", "name: [");
    await applyAndLeave();
    await expect(problem(page)).toBeVisible();
    await expect(tab(page, "YAML")).toHaveAttribute("aria-pressed", "true");

    await edit(page, "name: [", "name: Hall");
    await applyAndLeave();
    await expect(page.locator("ods-code-view")).toHaveCount(1);
    await expect(nameField(page)).toHaveValue("Hall");
  });

  test("shortcuts are typed in the text and run outside of it", async ({
    page,
  }) => {
    await openYaml(page);
    await editor(page).focus();
    await page.keyboard.press("Control+e");
    await expect(editor(page)).toBeVisible();

    await tab(page, "YAML").focus();
    await page.keyboard.press("Delete");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.keyboard.press("Control+e");
    await expect(page.locator("ods-code-view")).toHaveCount(1);
    await page.keyboard.press("?");
    await expect(page.locator("ods-shortcuts-dialog")).toHaveCount(1);
  });

  test("an answer that comes after Cancel is not applied", async ({ page }) => {
    await openYaml(page);
    await edit(page, "name: Kitchen display", "name: Hall");
    await onCommand(page, READ, "wait");
    await button(page, "Apply").click();
    await expect(button(page, "Applying…")).toBeDisabled();
    await expect(editor(page)).toHaveJSProperty("readOnly", true);

    await button(page, "Cancel").click();
    await finishCommands(page);
    await page.waitForTimeout(50);

    await expect(nameField(page)).toHaveValue("Kitchen display");
    await expect(button(page, "Undo")).toBeDisabled();
  });

  for (const from of ["Design", "ODL"] as const) {
    test(`an import begun in ${from} does not come over the YAML`, async ({
      page,
    }) => {
      await tab(page, from).click();
      await onCommand(page, PREPARE, "wait");
      await importFile(page, storedDashboardFile("version-2-advanced"));
      await page.waitForTimeout(50);
      await openYaml(page);
      await edit(page, "name: Kitchen display", "name: Hall");
      const draft = await editor(page).inputValue();
      await finishCommands(page);
      await page.waitForTimeout(50);

      await expect(review(page)).toHaveCount(0);
      await expect(editor(page)).toHaveValue(draft);
      await apply(page);
      await expect(nameField(page)).toHaveValue("Hall");
      await expect(layers(page)).toHaveCount(1);
    });
  }

  test("only a comment is no undo step and keeps what can be redone", async ({
    page,
  }) => {
    for (const name of ["Text", "Rectangle"]) {
      await libraryItem(page, name).click();
    }
    await button(page, "Undo").click();
    await expect(layers(page)).toHaveCount(2);

    await openYaml(page);
    await edit(page, /^dashboard:$/m, "# My dashboard\ndashboard:");
    await apply(page);

    await button(page, "Redo").click();
    await expect(layers(page)).toHaveCount(3);
    await button(page, "Undo").click();
    await button(page, "Undo").click();
    await expect(layers(page)).toHaveCount(1);
    await expect(button(page, "Undo")).toBeDisabled();
  });

  test("another size unlinks the display and says so", async ({ page }) => {
    await expect(button(page, "Send to device")).toBeVisible();
    await openYaml(page);
    await edit(page, "width: 800", "width: 400");
    await apply(page);

    await expect(page.locator("ha-alert.notice")).toContainText(
      "no longer linked to its display"
    );
    await expect(button(page, "Send to device")).toHaveCount(0);
    expect((await lastCall(page, PREVIEW))?.dashboard).toMatchObject({
      display: { width: 400, deviceId: null, profileId: "custom" },
    });

    await button(page, "Undo").click();
    await expect(button(page, "Send to device")).toBeVisible();
  });

  test("the picture of another size goes, also after Undo and Redo", async ({
    page,
  }) => {
    const image = page.getByAltText("Authoritative rendered display preview");
    const width = async () => (await image.boundingBox())?.width ?? 0;
    const before = await width();
    await openYaml(page);
    await edit(page, "width: 800", "width: 200");
    await apply(page);
    await expect(image).toBeVisible();
    await expect.poll(width).not.toBe(before);
    const narrow = await width();

    for (const [action, expected] of [
      ["Undo", before],
      ["Redo", narrow],
    ] as const) {
      await onCommand(page, PREVIEW, "wait");
      await button(page, action).click();
      await expect(image).toHaveCount(0);
      await page.waitForTimeout(200);
      await finishCommands(page);
      await expect(image).toBeVisible();
      await expect.poll(width).toBeCloseTo(expected, 0);
      await page.evaluate(() => window.__ODS_E2E__.replaceHass());
    }
  });

  test("the link that is gone is told in the list too", async ({ page }) => {
    await openYaml(page);
    await edit(page, "width: 800", "width: 400");
    await button(page, "Dashboards").click();
    await leaveDialog(page)
      .getByRole("button", { name: "Apply", exact: true })
      .click();

    await expect(page.locator("ods-gallery")).toHaveCount(1);
    await expect(page.locator("ha-alert.notice")).toContainText(
      "no longer linked to its display"
    );
  });

  test.describe("the view of the canvas", () => {
    const view = (page: Page) =>
      page.locator(".canvas-viewport").evaluate(
        (element) =>
          element.style.transform
            .match(/-?[\d.]+/g)
            ?.map((value) => Number(value).toFixed(3))
            .join(" ") ?? ""
      );
    /** What the view is when the whole display is in it. */
    const fitted = async (page: Page) => {
      await button(page, "Reset").click();
      await button(page, "Fit").click();
      return view(page);
    };

    test("fits another size that was applied on the way to ODL", async ({
      page,
    }) => {
      await openYaml(page);
      await edit(page, "width: 800", "width: 200");
      await tab(page, "ODL").click();
      await leaveDialog(page)
        .getByRole("button", { name: "Apply", exact: true })
        .click();
      await expect(page.locator("ods-code-view")).toHaveCount(1);
      await tab(page, "Design").click();
      await page.waitForTimeout(200);

      const shown = await view(page);
      expect(shown).toBe(await fitted(page));
    });

    test("is not moved by a picture that comes late", async ({ page }) => {
      await openYaml(page);
      await edit(page, "width: 800", "width: 200");
      await onCommand(page, PREVIEW, "wait");
      await apply(page);
      await button(page, "Undo").click();
      await page.waitForTimeout(200);
      const atUndo = await view(page);
      await button(page, "Zoom in").click();
      const zoomed = await view(page);
      expect(zoomed).not.toBe(atUndo);
      await finishCommands(page);
      await page.waitForTimeout(200);

      expect(await view(page)).toBe(zoomed);
    });

    test("stays when the size does", async ({ page }) => {
      await button(page, "Zoom in").click();
      const zoomed = await view(page);
      await openYaml(page);
      await edit(page, "name: Kitchen display", "name: Hall");
      await apply(page);
      await page.waitForTimeout(200);
      expect(await view(page)).toBe(zoomed);

      await button(page, "Undo").click();
      await page.waitForTimeout(300);
      expect(await view(page)).toBe(zoomed);
    });
  });

  test("a name typed in the header while the text is applied stays", async ({
    page,
  }) => {
    await openYaml(page);
    await edit(page, "  language: en\n", "  language: de\n");
    await onCommand(page, READ, "wait");
    await button(page, "Apply").click();
    await nameField(page).fill("Hall");
    await nameField(page).blur();
    await page.waitForTimeout(50);
    await finishCommands(page);

    await expect(page.locator("ods-yaml-view")).toHaveCount(0);
    await expect(nameField(page)).toHaveValue("Hall");
    expect((await lastCall(page, PREVIEW))?.dashboard).toMatchObject({
      name: "Hall",
      language: "de",
    });
  });

  test("Save during an edit stores the dashboard and keeps the text", async ({
    page,
  }) => {
    await nameField(page).fill("Hall");
    await nameField(page).blur();
    await openYaml(page);
    await edit(page, "  language: en\n", "  language: de\n");
    const draft = await editor(page).inputValue();
    await button(page, "Save").click();
    await expect(button(page, "Save")).toBeDisabled();

    const [stored] = await storedDashboards(page);
    expect(stored).toMatchObject({ name: "Hall", language: "en" });
    await expect(editor(page)).toHaveValue(draft);
    await apply(page);
    await expect(button(page, "Save")).toBeEnabled();
  });

  test("the newer version of a conflict takes the place of the text", async ({
    page,
  }) => {
    await nameField(page).fill("Mine");
    await nameField(page).blur();
    await openYaml(page);
    await edit(page, "  language: en\n", "  language: de\n");
    await page.evaluate(() =>
      window.__ODS_E2E__.saveElsewhere("demo", { name: "Theirs" })
    );
    await button(page, "Save").click();
    await page.getByRole("button", { name: /^Open the newer version/ }).click();

    await expect(nameField(page)).toHaveValue("Theirs");
    const text = await openYaml(page);
    expect(text).toContain("name: Theirs\n");
    expect(text).toContain("language: en\n");
    await expect(button(page, "Apply")).toBeDisabled();
    await expect(leaveDialog(page)).toHaveCount(0);
  });

  test("a message goes as soon as the text changes", async ({ page }) => {
    await openYaml(page);
    await edit(page, "name: Kitchen display", "name: [");
    await button(page, "Apply").click();
    await expect(problem(page)).toBeVisible();

    await edit(page, "name: [", "name: Kitchen display");
    await expect(problem(page)).toHaveCount(0);
    await expect(button(page, "Apply")).toBeDisabled();
  });

  test("leaving the page asks only while the text has changes", async ({
    page,
  }) => {
    const asks = () =>
      page.evaluate(() => {
        const leave = new Event("beforeunload", { cancelable: true });
        return !window.dispatchEvent(leave);
      });
    await nameField(page).fill("Not saved");
    await openYaml(page);
    expect(await asks()).toBe(false);

    const change = () => edit(page, "name: Not saved", "name: Hall");
    await change();
    await expect.poll(asks).toBe(true);
    await button(page, "Cancel").click();
    await expect.poll(asks).toBe(false);

    await openYaml(page);
    await change();
    await apply(page);
    await expect.poll(asks).toBe(false);

    await openYaml(page);
    await edit(page, "name: Hall", "name: Bath");
    await expect.poll(asks).toBe(true);
    await page.evaluate(() => {
      const panel = document.querySelector("ods-app");
      const parent = panel?.parentElement;
      panel?.remove();
      Object.assign(window, {
        putBack: () => panel && parent?.append(panel),
      });
    });
    expect(await asks()).toBe(false);
    await page.evaluate(() =>
      (window as unknown as { putBack: () => void }).putBack()
    );
    await expect.poll(asks).toBe(true);
  });

  test("a refusal after the panel is gone does not guard the page", async ({
    page,
  }) => {
    await openYaml(page);
    await edit(page, "name: Kitchen display", "name: Hall");
    await onCommand(page, READ, "refuse");
    await onCommand(page, READ, "wait");
    await button(page, "Apply").click();
    await page.waitForTimeout(50);

    const asks = await page.evaluate(async () => {
      const panel = document.querySelector("ods-app");
      panel?.remove();
      window.dispatchEvent(new Event("finish-commands"));
      await new Promise((resolve) => window.setTimeout(resolve, 200));
      const leave = new Event("beforeunload", { cancelable: true });
      return !window.dispatchEvent(leave);
    });
    expect(asks).toBe(false);
  });

  test("the browser warns before a reload loses the text", async ({ page }) => {
    await openYaml(page);
    await editor(page).press("End");
    await page.keyboard.type("# note");
    const warnings: string[] = [];
    page.on("dialog", (dialog) => {
      warnings.push(dialog.type());
      void dialog.accept();
    });
    await page.reload();

    expect(warnings).toEqual(["beforeunload"]);
  });

  test("an address that becomes a template is reviewed", async ({ page }) => {
    const file = parse(await openYaml(page));
    const [, spy] = JSON.parse(fileWithAddresses()).dashboard.items;
    const literal = { ...spy, expressions: undefined };
    literal.primitive = { ...spy.primitive, url: TEMPLATE_ADDRESS };
    file.dashboard.items.push(literal);
    await editor(page).fill(JSON.stringify(file));
    await button(page, "Apply").click();
    await review(page)
      .getByRole("button", { name: "Apply", exact: true })
      .click();
    await expect(layers(page)).toHaveCount(2);

    await openYaml(page);
    file.dashboard.items[1] = spy;
    await editor(page).fill(JSON.stringify(file));
    await button(page, "Apply").click();
    await expect(review(page)).toContainText(TEMPLATE_ADDRESS);
  });

  test("new web addresses are reviewed before anything loads them", async ({
    page,
  }) => {
    const requests = watchRequests(page);
    const text = await openYaml(page);
    const file = parse(text);
    const before = file.dashboard.items.length;
    file.dashboard.items.push(
      ...JSON.parse(fileWithAddresses()).dashboard.items
    );
    const previews = await callCount(page, PREVIEW);
    await editor(page).fill(JSON.stringify(file));
    await button(page, "Apply").click();

    await expect(review(page)).toContainText("Check the new web addresses");
    await expect(review(page)).toContainText(PHOTO_ADDRESS);
    await expect(review(page)).toContainText(TEMPLATE_ADDRESS);
    await review(page).getByRole("button", { name: "Cancel" }).click();
    await expect(editor(page)).toHaveValue(JSON.stringify(file));
    expect(await callCount(page, PREVIEW)).toBe(previews);

    await button(page, "Apply").click();
    const spy = review(page).getByRole("checkbox", { name: /spy\.example/ });
    await spy.check();
    await page.evaluate(() => window.__ODS_E2E__.replaceHass());
    await expect(spy).toBeChecked();
    await review(page)
      .getByRole("button", { name: "Apply", exact: true })
      .click();
    await expect(layers(page)).toHaveCount(before + 2);
    const applied = JSON.stringify((await lastCall(page, PREVIEW))?.dashboard);
    expect(applied).toContain(PHOTO_ADDRESS);
    expect(applied).not.toContain("spy.example");
    expect(requests).toEqual([]);

    // The photo is part of the dashboard now, so it is not asked about again.
    await openYaml(page);
    await edit(page, "name: Kitchen display", "name: Hall");
    await apply(page);
    await expect(nameField(page)).toHaveValue("Hall");
    await expect(review(page)).toHaveCount(0);
  });
});

test("a Basic dashboard keeps its mode and grid", async ({ page }) => {
  await openWithWidgets(page, "AB");
  const text = await openYaml(page);
  const { dashboard } = parse(text);
  expect(dashboard.mode).toBe("basic");
  const { gap } = dashboard.layout;
  await edit(page, `gap: ${gap}`, `gap: ${gap + 4}`);
  await apply(page);

  await expect(page.locator("ods-basic-steps")).toBeVisible();
  const sent = (await lastCall(page, PREVIEW))?.dashboard;
  expect(sent).toMatchObject({
    mode: "basic",
    layout: { ...dashboard.layout, gap: gap + 4 },
  });
  await button(page, "Undo").click();
  expect(await openYaml(page)).toBe(text);
  await tab(page, "Design").click();
  await button(page, "Redo").click();
  const applied = await openYaml(page);
  expect(parse(applied).dashboard.layout.gap).toBe(gap + 4);

  await button(page, "Save").click();
  await expect(button(page, "Save")).toBeDisabled();
  await button(page, "Dashboards").click();
  await button(page, "Open dashboard Hall").click();
  expect(await openYaml(page)).toBe(applied);
});

test("a refused text and Cancel change nothing in a Basic dashboard", async ({
  page,
}) => {
  await openWithWidgets(page, "AB");
  // The picture of the last widget is composed a moment later.
  await page.waitForTimeout(300);
  const canUndo = await button(page, "Undo").isEnabled();
  const text = await openYaml(page);
  const previews = await callCount(page, PREVIEW);

  await edit(page, "mode: basic", "mode: advanced");
  await button(page, "Apply").click();
  await expect(problem(page)).toContainText("stays Basic or Advanced");
  await edit(page, "mode: advanced", "mode: [");
  await button(page, "Apply").click();
  await expect(problem(page)).toContainText("not valid YAML");
  await button(page, "Cancel").click();

  await expect(page.locator("ods-basic-steps")).toBeVisible();
  expect(await callCount(page, PREVIEW)).toBe(previews);
  expect(await button(page, "Undo").isEnabled()).toBe(canUndo);
  expect(await openYaml(page)).toBe(text);
});

test.describe("Checkpoint 3", () => {
  const RULES = parse(storedDashboardFile("three-layouts")).dashboard;

  test.beforeEach(async ({ page }) => {
    await openKitchen(page);
  });

  for (const how of ["Apply", "import"]) {
    test(`Flexbox, Grid and Masonry keep their rules after ${how} and an Inklet edit`, async ({
      page,
    }) => {
      if (how === "Apply") {
        await openYaml(page);
        await editor(page).fill(storedDashboardFile("three-layouts", "yaml"));
        await apply(page);
      } else {
        await importFile(page, storedDashboardFile("three-layouts"));
        await review(page)
          .getByRole("button", { name: "Import", exact: true })
          .click();
      }
      await expect(layers(page)).toHaveCount(11);

      // Design protects the automatic place on the canvas (L3.5). The
      // container fills the rest of the row, so only its height can be dragged (L5.2c).
      await page.locator('.layer-row[data-item-id="rest"]').click();
      await expect(page.getByText(/container decides the place/)).toBeVisible();
      const handle = page.locator(".resize-handle");
      await expect(handle).toHaveCount(1);
      await expect(handle).toHaveAttribute("data-resize-handle", "s");
      await page.keyboard.press("ArrowRight");

      await page.locator('.layer-row[data-item-id="heading"]').click();
      const input = page
        .locator("ods-inspector")
        .getByLabel("Text", { exact: true });
      await input.fill("Living room");
      await input.press("Enter");
      const expected = structuredClone(RULES.items);
      const { widget } = expected[0].children[0];
      widget.options.text = "Living room";
      widget.version = widgetVersion(widget.type);
      for (const format of ["YAML", "JSON"] as const) {
        const { dashboard } = parse((await exportAs(page, format)).text);
        expect(dashboard.items).toEqual(expected);
      }
      expect(parse(await openYaml(page)).dashboard.items).toEqual(expected);
      await tab(page, "Design").click();
      await button(page, "Undo").click();
      await button(page, "Undo").click();
      await expect(button(page, "Undo")).toBeDisabled();
      await button(page, "Redo").click();
      await button(page, "Redo").click();
      expect(parse(await openYaml(page)).dashboard.items).toEqual(expected);
    });
  }

  test("only an automatic layout has the notice beside its ODL", async ({
    page,
  }) => {
    await tab(page, "ODL").click();
    await expect(page.locator("ods-code-view")).toHaveCount(1);
    await expect(page.getByText(NOTICE)).toHaveCount(0);

    await openYaml(page);
    await editor(page).fill(storedDashboardFile("three-layouts", "yaml"));
    await apply(page);
    await tab(page, "ODL").click();
    await expect(page.getByText(NOTICE)).toBeVisible();
    const text = page.getByRole("textbox", { name: "Generated ODL YAML" });
    await expect(text).toHaveValue(/type/);
    await button(page, "Copy generated ODL YAML").click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(await text.inputValue());
    expect(copied).not.toContain("Positions reflect");
  });
});

test("the tabs and Apply fit on a narrow page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openGallery(page);
  await openDashboard(page, "Kitchen display");
  await tab(page, "YAML").click();

  await expect(button(page, "Apply")).toBeInViewport({ ratio: 1 });
  await expect(tab(page, "ODL")).toBeInViewport({ ratio: 1 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
