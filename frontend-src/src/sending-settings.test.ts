import { afterEach, describe, expect, it } from "vitest";
import {
  dashboardFormData,
  dashboardFormHelper,
  dashboardFormLabel,
  dashboardFromForm,
  freshDashboard,
  settingsOf,
} from "./dashboards";
import { applyLanguage } from "./i18n";
import { sendingFields } from "./sending-settings";
import { dashboardWith } from "./test-support";
import type {
  Display,
  HaFormSchema,
  OfferedSettings,
  StudioFormSchema,
} from "./types";

/** What the OpenDisplay integration of Home Assistant offers. */
const OFFERED: OfferedSettings = {
  ditherMode: [
    "none",
    "burkes",
    "ordered",
    "floyd_steinberg",
    "atkinson",
    "stucki",
    "sierra",
    "sierra_lite",
    "jarvis_judice_ninke",
  ],
  refreshMode: ["full", "fast"],
};

const displayWith = (values: Partial<Display> = {}): Display =>
  dashboardWith([], values).display;

const fieldsIn = (section: StudioFormSchema): HaFormSchema[] =>
  "schema" in section ? section.schema.flatMap(fieldsIn) : [section];

interface Choice {
  value: string;
  label: string;
}

const choicesOf = (
  name: "ditherMode" | "refreshMode",
  display = displayWith(),
  offered?: OfferedSettings
): Choice[] => {
  const field = sendingFields(display, offered)
    .flatMap(fieldsIn)
    .find((entry) => entry.name === name);
  const { select } = field?.selector as { select: { options: Choice[] } };
  return select.options;
};

const valuesOf = (choices: Choice[]): string[] =>
  choices.map(({ value }) => value);

afterEach(() => applyLanguage("en"));

describe("the choices of how a dashboard is sent", () => {
  it("are in a section that is collapsed at first", () => {
    const [section, ...others] = sendingFields(displayWith(), OFFERED);

    expect(others).toEqual([]);
    expect(section).toMatchObject({ type: "expandable", expanded: false });
    expect(dashboardFormLabel(section)).toBe("Sending");
  });

  it("are the default first and then what is offered", () => {
    expect(valuesOf(choicesOf("ditherMode", undefined, OFFERED))).toEqual([
      "default",
      ...OFFERED.ditherMode,
    ]);
    expect(choicesOf("refreshMode", undefined, OFFERED)).toEqual([
      { value: "default", label: "Default of OpenDisplay" },
      { value: "full", label: "Full" },
      { value: "fast", label: "Fast" },
    ]);
  });

  it("are all of them when it is not known what is offered", () => {
    expect(valuesOf(choicesOf("ditherMode")).at(-1)).toBe("dizzy");
    expect(valuesOf(choicesOf("refreshMode"))).toEqual([
      "default",
      "full",
      "fast",
      "partial",
    ]);
  });

  it("have none that a dashboard cannot store", () => {
    const newer = { ditherMode: ["burkes", "halftone"], refreshMode: [] };

    expect(valuesOf(choicesOf("ditherMode", undefined, newer))).toEqual([
      "default",
      "burkes",
    ]);
    expect(valuesOf(choicesOf("refreshMode", undefined, newer))).toEqual([
      "default",
    ]);
  });

  it("keep the one that is set, and say that it is not supported", () => {
    const display = displayWith({ ditherMode: "dizzy", refreshMode: "fast" });

    expect(choicesOf("ditherMode", display, OFFERED).at(-1)).toEqual({
      value: "dizzy",
      label: "Dizzy (not supported by your OpenDisplay)",
    });
    expect(JSON.stringify(choicesOf("refreshMode", display, OFFERED))).toBe(
      JSON.stringify(choicesOf("refreshMode", displayWith(), OFFERED))
    );
    expect(choicesOf("ditherMode", display).at(-1)?.label).toBe("Dizzy");
  });

  it.each([
    ["de", "Senden", ["Standard von OpenDisplay", "Keine", "Burkes"]],
    ["pl", "Wysyłanie", ["Ustawienie domyślne OpenDisplay", "Brak", "Burkes"]],
  ])("are translated, but for the names: %s", (language, title, labels) => {
    applyLanguage(language);

    const choices = choicesOf("ditherMode", undefined, OFFERED);

    expect(choices.slice(0, 3).map(({ label }) => label)).toEqual(labels);
    const [section] = sendingFields(displayWith(), OFFERED);
    expect(dashboardFormLabel(section)).toBe(title);
  });

  it("are explained, also what does not follow them", () => {
    const help = dashboardFormHelper(0);
    const [section] = sendingFields(displayWith());
    const [dithering, refresh] = fieldsIn(section);

    expect(help(section)).toContain("automation");
    expect(help(dithering)).toContain("nearest color");
    expect(help(dithering)).toContain("preview");
    expect(help(refresh)).toContain("traces");
  });
});

describe("how a dashboard is sent, in the form", () => {
  const sent = { ditherMode: "atkinson", refreshMode: "fast" } as const;

  it("is the default until it is set", () => {
    expect(dashboardFormData(dashboardWith())).toMatchObject({
      ditherMode: "default",
      refreshMode: "default",
    });
    expect(dashboardFormData(dashboardWith([], sent))).toMatchObject(sent);
  });

  it("is set one by one, and stays when something else changes", () => {
    const one = dashboardFromForm(dashboardWith(), { ditherMode: "atkinson" });
    expect(one.display.ditherMode).toBe("atkinson");
    expect(one.display).not.toHaveProperty("refreshMode");

    const both = dashboardFromForm(one, { refreshMode: "fast" });
    const other = dashboardFromForm(both, { name: "Other", width: 640 });
    expect(other.display).toMatchObject(sent);
  });

  // Home Assistant gives no value, or an empty one, for a field without a choice.
  it.each(["default", "", undefined])("is removed with %j", (value) => {
    const before = dashboardWith([], sent);

    const next = dashboardFromForm(before, { ditherMode: value });

    expect(next.display).not.toHaveProperty("ditherMode");
    expect(next.display.refreshMode).toBe("fast");
    expect(before.display.ditherMode).toBe("atkinson");
  });

  it("changes nothing when it is put back as it was", () => {
    const before = dashboardWith([], sent);
    const without = dashboardFromForm(settingsOf(before), {
      ditherMode: "default",
    });

    const back = dashboardFromForm(without, { ditherMode: "atkinson" });

    expect(JSON.stringify(back)).toBe(JSON.stringify(settingsOf(before)));
  });

  it("is not made up for a new dashboard", () => {
    const fresh = freshDashboard("en");

    const { display } = dashboardFromForm(fresh, dashboardFormData(fresh));

    expect(JSON.stringify(display)).toBe(JSON.stringify(fresh.display));
  });
});
