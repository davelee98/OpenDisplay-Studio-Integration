import { describe, expect, it } from "vitest";
import {
  advancedIsWrong,
  copyName,
  dashboardAccent,
  dashboardDate,
  dashboardTime,
  draftCopy,
  freeName,
  hasSameContent,
  paddingProblem,
  dashboardFormData,
  dashboardFormHelper,
  dashboardFormLabel,
  dashboardFromFile,
  dashboardFromForm,
  languageChoices,
  profileTimeFormat,
  dashboardIsValid,
  drawingFields,
  generalFields,
  largestPadding,
  leavesWorkingArea,
  settingsOf,
  paletteFields,
  sizeFields,
  freshDashboard,
  listDashboards,
  rotationForNumber,
  turnedRotation,
} from "./dashboards";
import { applyLanguage } from "./i18n";
import { sendingFields } from "./sending-settings";
import { dashboardWith, textItem } from "./test-support";
import type { Dashboard, StudioFormSchema } from "./types";

describe("freshDashboard", () => {
  it("is an empty draft sized from the chosen display profile", () => {
    const dashboard = freshDashboard("pl");
    expect(dashboard).toMatchObject({
      id: "",
      status: "draft",
      language: "pl",
      items: [],
      schemaVersion: 1,
    });
    expect(dashboard.display.profileId).toBe("custom");
  });

  it("falls back to English when no language is known", () => {
    expect(freshDashboard("").language).toBe("en");
  });
});

describe("the Media Source picture of a dashboard", () => {
  it("is turned for the display unless the dashboard says otherwise", () => {
    expect(freshDashboard("en").display.mediaAsDesigned).toBe(false);
  });

  it("is a setting of the form that the dashboard is made from", () => {
    const dashboard = dashboardWith([], { mediaAsDesigned: true });

    expect(dashboardFormData(dashboard).mediaAsDesigned).toBe(true);
    const asked = dashboardFromForm(dashboardWith(), { mediaAsDesigned: true });
    expect(asked.display.mediaAsDesigned).toBe(true);
    const undone = dashboardFromForm(dashboard, { mediaAsDesigned: false });
    expect(undone.display.mediaAsDesigned).toBe(false);
  });

  it("is left as it was when the form changes something else", () => {
    const dashboard = dashboardWith([], { mediaAsDesigned: true });

    const next = dashboardFromForm(dashboard, { name: "Other" });

    expect(next.display.mediaAsDesigned).toBe(true);
  });

  it("is offered in the display settings", () => {
    const names = drawingFields(dashboardWith().display).map(
      (entry) => entry.name
    );

    expect(names).toContain("mediaAsDesigned");
  });

  it("says which rotation to give opendisplay.upload_image", () => {
    const helper = dashboardFormHelper(90);
    const field = { name: "mediaAsDesigned", label: "", selector: {} };

    expect(helper(field)).toContain("rotation to 90");
    expect(helper({ ...field, name: "width" })).toBe("");
  });

  it("needs no rotation to be told for a dashboard that is not turned", () => {
    const helper = dashboardFormHelper(0);

    const text = helper({ name: "mediaAsDesigned", label: "", selector: {} });

    expect(text).not.toContain("set rotation");
  });
});

describe("dashboard form", () => {
  it("round-trips the editable display fields", () => {
    const dashboard = dashboardWith([], {
      width: 296,
      height: 128,
      padding: 4,
      snapSize: 8,
    });
    expect(dashboardFormData(dashboard)).toMatchObject({
      name: "Test",
      width: 296,
      height: 128,
      padding: 4,
      snapSize: 8,
    });
  });

  it("turns any edited size into a custom display and rounds numbers", () => {
    const dashboard = dashboardWith([], { profileId: "solum-x" });
    const next = dashboardFromForm(dashboard, { width: 400.6, height: 200.2 });
    expect(next.display).toMatchObject({
      profileId: "custom",
      width: 401,
      height: 200,
    });
    expect(dashboard.display.width).toBe(400);
  });

  it("resets an unsupported palette to black and white and a foreign background to white", () => {
    const dashboard = dashboardWith([], { palette: "bwr", background: "red" });
    const next = dashboardFromForm(dashboard, { palette: "bw" });
    expect(next.display).toMatchObject({ palette: "bw", background: "white" });
  });

  it.each(["accent", "yellow"])(
    "keeps the background %s through an edit of something else",
    (background) => {
      const dashboard = dashboardWith([], { palette: "bwr", background });
      const form = dashboardFormData(dashboard);

      for (const edit of [
        { name: "Other" },
        { language: "de" },
        { padding: 4 },
      ]) {
        const next = dashboardFromForm(dashboard, { ...form, ...edit });
        expect(next.display.background).toBe(background);
      }
    }
  );

  it("keeps the accent color as the background with other colors", () => {
    const dashboard = dashboardWith([], {
      palette: "bwr",
      background: "accent",
    });
    const next = dashboardFromForm(dashboard, { palette: "bwy" });
    expect(next.display.background).toBe("accent");
  });

  it("validates name, size, padding and snap size", () => {
    expect(dashboardIsValid(dashboardWith())).toBe(true);
    expect(dashboardIsValid({ ...dashboardWith(), name: "  " })).toBe(false);
    expect(dashboardIsValid(dashboardWith([], { width: 10 }))).toBe(false);
    expect(dashboardIsValid(dashboardWith([], { padding: 150 }))).toBe(false);
    expect(dashboardIsValid(dashboardWith([], { snapSize: 0 }))).toBe(false);
  });
});

describe("gallery list", () => {
  const named = (name: string, updatedAt: string) => ({
    ...dashboardWith(),
    id: name,
    name,
    updatedAt,
  });
  const all = [
    named("Beta", "2026-01-02"),
    named("alpha", "2026-01-03"),
    named("Gamma", "2026-01-01"),
  ];

  it("sorts by last update, newest first, by default", () => {
    expect(listDashboards(all, "", "updated", "en").map((d) => d.name)).toEqual(
      ["alpha", "Beta", "Gamma"]
    );
  });

  it("sorts by name and filters case-insensitively", () => {
    expect(listDashboards(all, "", "name", "en").map((d) => d.name)).toEqual([
      "alpha",
      "Beta",
      "Gamma",
    ]);
    expect(
      listDashboards(all, " GAM ", "name", "en").map((d) => d.name)
    ).toEqual(["Gamma"]);
  });

  it("does not reorder the source array", () => {
    const copy = [...all];
    listDashboards(all, "", "name", "en");
    expect(all).toEqual(copy);
  });
});

describe("freeName", () => {
  it("keeps a name that no other dashboard has", () => {
    expect(freeName({ name: "Hall" }, [{ name: "Kitchen" }], "en")).toBe(
      "Hall"
    );
  });

  it("names a copy when the name is in use", () => {
    expect(freeName({ name: "Hall" }, [{ name: "hall" }], "en")).toBe(
      "Hall copy"
    );
  });
});

describe("draftCopy", () => {
  it("is a new draft with the same content", () => {
    const original: Dashboard = {
      ...dashboardWith(),
      id: "hall",
      status: "ready",
      createdAt: "sunday",
      updatedAt: "monday",
    };

    expect(draftCopy(original, "Hall copy")).toEqual({
      ...original,
      id: "",
      name: "Hall copy",
      status: "draft",
      createdAt: "",
      updatedAt: "",
    });
  });
});

describe("hasSameContent", () => {
  it("looks at everything but the time of the save", () => {
    const before = { ...freshDashboard("en"), id: "hall", updatedAt: "monday" };
    const after = { ...before, updatedAt: "tuesday" };
    const broken = { id: "hall", name: before.name, updatedAt: "", error: "x" };

    expect(hasSameContent(before, after)).toBe(true);
    expect(hasSameContent(before, { ...after, status: "ready" })).toBe(false);
    expect(hasSameContent(before, { ...after, items: [textItem()] })).toBe(
      false
    );
    expect(hasSameContent(broken, after)).toBe(false);
  });
});

describe("dashboardTime", () => {
  it("has the date and the time, or nothing for no date", () => {
    const at = { updatedAt: "2026-07-27T09:00:00+00:00" };

    expect(dashboardTime(at, "en")).toMatch(/Jul 2[678], 2026, \d+:\d\d/);
    expect(dashboardTime({ updatedAt: "" }, "en")).toBe("");
  });
});

describe("copyName", () => {
  it('appends "copy" and then a counter until the name is free', () => {
    const list = [{ ...dashboardWith(), name: "Kitchen" }];
    expect(copyName(list[0], list, "en")).toBe("Kitchen copy");
    expect(
      copyName(
        list[0],
        [...list, { ...dashboardWith(), name: "kitchen COPY" }],
        "en"
      )
    ).toBe("Kitchen copy 2");
  });

  it("shortens a long name, and the copies still differ", () => {
    const named = (name: string) => ({ ...dashboardWith(), name });
    const original = named(`${"é".repeat(94)}🏠🏠🏠🏠🏠🏠`);
    const first = copyName(original, [original], "en");
    const second = copyName(original, [original, named(first)], "en");

    expect(first).toBe(`${"é".repeat(94)}🏠 copy`);
    expect(second).toBe(`${"é".repeat(93)} copy 2`);
    expect(Array.from(first)).toHaveLength(100);
  });
});

describe("dashboardFromFile", () => {
  const { mode, display, items } = dashboardWith();
  const design = { name: "Kitchen", mode, display, items };

  it("is a new draft with the name, display and elements of the file", () => {
    expect(dashboardFromFile(design, [], "pl")).toEqual({
      ...freshDashboard("pl"),
      ...design,
    });
  });

  it("takes the language and the grid of the file, if it has them", () => {
    const layout = { columns: 1, rows: 1, gap: 0, regions: [] };
    const basic = { ...design, mode: "basic" as const, language: "de", layout };

    expect(dashboardFromFile(basic, [], "pl")).toMatchObject({
      mode: "basic",
      language: "de",
      layout,
    });
  });

  it("is named as a copy only when a dashboard already has the name", () => {
    const named = (name: string) => ({ ...dashboardWith(), name });
    const nameIn = (...names: string[]) =>
      dashboardFromFile(design, names.map(named), "en").name;

    expect(nameIn("Hall")).toBe("Kitchen");
    expect(nameIn("kitchen")).toBe("Kitchen copy");
    expect(nameIn("Kitchen", "Kitchen copy")).toBe("Kitchen copy 2");
  });
});

describe("gallery presentation", () => {
  it("formats the update date in the user language and tolerates an empty one", () => {
    expect(
      dashboardDate(
        { ...dashboardWith(), updatedAt: "2026-09-30T10:00:00Z" },
        "en"
      )
    ).toBe("Sep 30, 2026");
    expect(dashboardDate(dashboardWith(), "en")).toBe("");
  });

  it("picks an accent colour per palette", () => {
    expect(dashboardAccent("bw")).toBe("#202124");
    expect(dashboardAccent("bwr")).toBe(dashboardAccent("bwry"));
    expect(dashboardAccent("spectra6")).not.toBe(dashboardAccent("bwy"));
  });
});

describe("the forms of the settings", () => {
  it("have every field the form data carries but the rotation, which the preview turns", () => {
    const names: string[] = [];
    const collect = (entries: StudioFormSchema[]): void =>
      entries.forEach((entry) =>
        "schema" in entry ? collect(entry.schema) : names.push(entry.name)
      );
    collect(generalFields([], "en"));
    collect(sizeFields());
    collect(paletteFields(["bw"]));
    collect(drawingFields(dashboardWith().display));
    collect(sendingFields(dashboardWith().display));
    names.push("rotation");
    expect(names.sort()).toEqual(
      Object.keys(dashboardFormData(dashboardWith())).sort()
    );
  });

  it("label fields and sections", () => {
    const [name] = generalFields([], "en");
    const [dimensions] = sizeFields();
    expect(dashboardFormLabel(name)).toBe("Dashboard name");
    expect(dashboardFormLabel({ ...dimensions, title: "Section" })).toBe(
      "Section"
    );
  });

  it.each([
    ["en", ["White", "Black", "Red"]],
    ["pl", ["Biały", "Czarny", "Czerwony"]],
  ])(
    "name the background colors in the language of the user: %s",
    (language, names) => {
      applyLanguage(language);
      const { display } = dashboardWith([], { palette: "bwr" });
      const fields = JSON.stringify(drawingFields(display));
      applyLanguage("en");

      for (const name of names) expect(fields).toContain(`"label":"${name}"`);
    }
  );

  it("show the padding at once when the display has no room for it", () => {
    const isShown = (padding: number): boolean =>
      JSON.stringify(
        drawingFields(
          dashboardWith([], { width: 296, height: 128, padding }).display
        )
      ).includes('"expanded":true');

    expect(isShown(63)).toBe(false);
    expect(isShown(64)).toBe(true);
  });
});

describe("largestPadding", () => {
  it.each([128, 129])(
    "is the last one that leaves room in %i pixels",
    (height) => {
      const size = { width: 400, height };
      const largest = largestPadding(size);

      expect(leavesWorkingArea(size, largest)).toBe(true);
      expect(leavesWorkingArea(size, largest + 1)).toBe(false);
    }
  );
});

describe("the settings of a dashboard", () => {
  it("change nothing when they are put back as they are", () => {
    for (const dashboard of [
      dashboardWith([textItem()]),
      { ...dashboardWith([textItem()]), timeFormat: "24" as const },
    ]) {
      const settings = dashboardFromForm(settingsOf(dashboard), {});

      expect(JSON.stringify({ ...dashboard, ...settings })).toBe(
        JSON.stringify(dashboard)
      );
    }
  });
});

describe("dashboard language and time format", () => {
  it("follows the profile on creation, leaving older files alone", () => {
    expect(
      profileTimeFormat({ time_format: "language", language: "en-US" })
    ).toBe("12");
    expect(profileTimeFormat({ time_format: "language", language: "de" })).toBe(
      "24"
    );
    expect(profileTimeFormat({ time_format: "24", language: "en-US" })).toBe(
      "24"
    );
    expect(profileTimeFormat({ time_format: "12", language: "de" })).toBe("12");
    const original = freshDashboard("pl", "custom", "12");
    expect(original.timeFormat).toBe("12");
    expect(dashboardFromFile(original, [], "en").timeFormat).toBe("12");
    delete original.timeFormat;
    expect(dashboardFromFile(original, [], "en")).not.toHaveProperty(
      "timeFormat"
    );
  });

  it("keeps each original language available by its own name", () => {
    for (const code of ["en-GB", "fr", "de"]) {
      const choices = languageChoices(["de", "en", "pl"], code);
      expect(choices.map(({ value }) => value)).toEqual([
        ...new Set(["de", "en", "pl", code]),
      ]);
      expect(choices[0].label).toBe("Deutsch");
    }
  });

  it("applies both settings and never clears a chosen time format", () => {
    const before = dashboardWith();
    const saved = dashboardFromForm(before, {
      language: "pl",
      timeFormat: "12",
    });
    expect(dashboardFormData(saved)).toMatchObject({
      language: "pl",
      timeFormat: "12",
    });
    expect(dashboardFromForm(saved, { timeFormat: undefined }).timeFormat).toBe(
      "12"
    );
  });
});

describe("which way up a display hangs", () => {
  // `tests/test_orientation_card.py` proves these four with pixels.
  it.each([
    [1, 0],
    [2, 90],
    [3, 180],
    [4, 270],
  ] as const)("the number %i at the top left means %i°", (number, rotation) => {
    expect(rotationForNumber(number)).toBe(rotation);
  });

  it("changes as the arrows turn it", () => {
    // Turned to the right, the corner with the 4 comes to the top left, then that with the 3.
    const right = turnedRotation(rotationForNumber(1), 1);
    expect(right).toBe(rotationForNumber(4));
    expect(turnedRotation(right, 1)).toBe(rotationForNumber(3));
    expect(turnedRotation(rotationForNumber(1), -1)).toBe(rotationForNumber(2));
  });
});

describe("what is wrong with a display", () => {
  const display = { ...freshDashboard("en").display, width: 296, height: 128 };

  it.each([
    { wrong: { padding: 64 }, isWrong: true, says: true },
    { wrong: { snapSize: 0 }, isWrong: true, says: false },
    { wrong: { padding: 63 }, isWrong: false, says: false },
    { wrong: { width: 6, padding: 10 }, isWrong: false, says: true },
  ])("is told apart for $wrong", ({ wrong, isWrong, says }) => {
    const changed = { ...display, ...wrong };
    expect(advancedIsWrong(changed)).toBe(isWrong);
    expect(paddingProblem(changed) !== "").toBe(says);
  });
});
