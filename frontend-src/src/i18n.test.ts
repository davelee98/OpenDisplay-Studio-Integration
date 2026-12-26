import { afterEach, describe, expect, it } from "vitest";
import { applyLanguage, baseLanguage } from "./i18n";
import { strings } from "./strings";
import { polish } from "./strings.pl";

afterEach(() => applyLanguage("en"));

describe("applyLanguage", () => {
  it("speaks Polish when Home Assistant does", () => {
    applyLanguage("pl");

    expect(strings.common.save).toBe("Zapisz");
    expect(strings.gallery.newDashboard).toBe("Nowy dashboard");
  });

  it("translates what the editor shows around the canvas, not only the dialogs", () => {
    applyLanguage("pl");

    expect(strings.structure.searchPlaceholder).toBe("Szukaj warstw…");
    expect(strings.dashboardStatus.ready).toBe("Gotowy");
    expect(strings.header.help).toBe("Skróty klawiszowe");
    expect(strings.structure.root(3)).toBe("Główny poziom (3 widgety)");
  });

  it("speaks German when Home Assistant does", () => {
    applyLanguage("de");

    expect(strings.common.save).toBe("Speichern");
    expect(strings.gallery.count(1)).toBe("1 Dashboard");
    expect(strings.gallery.count(3)).toBe("3 Dashboards");
  });

  it("follows the language whatever its region", () => {
    applyLanguage("pl-PL");

    expect(strings.common.save).toBe("Zapisz");
  });

  it("falls back to English for a language it has no translation for", () => {
    applyLanguage("fr");

    expect(strings.common.save).toBe("Save");
  });

  it("goes back to English when the language changes back", () => {
    applyLanguage("pl");
    applyLanguage("en");

    expect(strings.common.save).toBe("Save");
    expect(strings.gallery.count(2)).toBe("2 dashboards");
  });

  it("keeps English for whatever a translation leaves out", () => {
    applyLanguage("pl");

    expect(strings.expression.placeholder).toBe(
      "{{ states('sensor.example') }}"
    );
    expect(strings.common.size(4, 5)).toBe("4 × 5");
  });

  it("shows a text that Polish lacks in English", () => {
    const { common } = polish;
    polish.common = { ...common };
    delete polish.common.save;
    try {
      applyLanguage("pl");

      expect(strings.common.save).toBe("Save");
      expect(strings.header.help).toBe("Skróty klawiszowe");
    } finally {
      polish.common = common;
    }
  });

  it("uses Polish plural forms for counts", () => {
    applyLanguage("pl");

    expect(strings.gallery.count(1)).toBe("1 dashboard");
    expect(strings.gallery.count(3)).toBe("3 dashboardy");
    expect(strings.gallery.count(5)).toBe("5 dashboardów");
    expect(strings.gallery.count(12)).toBe("12 dashboardów");
    expect(strings.gallery.count(22)).toBe("22 dashboardy");
  });
});

describe("baseLanguage", () => {
  it("drops the region and case", () => {
    expect(baseLanguage("pl-PL")).toBe("pl");
    expect(baseLanguage("EN")).toBe("en");
    expect(baseLanguage("")).toBe("en");
  });
});
