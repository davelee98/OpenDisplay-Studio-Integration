import { describe, expect, it } from "vitest";
import {
  hasGroupReport,
  hasSomethingToTell,
  importNotes,
} from "./import-notes";
import { strings } from "./strings";

const NOTHING = {
  missingWidgets: [],
  missingFonts: [],
  webAddresses: [],
  gridLost: false,
};

describe("importNotes", () => {
  it("has nothing to say about a file that arrives whole", () => {
    expect(importNotes(NOTHING)).toEqual([]);
  });

  it("tells about the lost grid, the missing widgets and the missing fonts", () => {
    const text = strings.importDialog;

    expect(
      importNotes({
        ...NOTHING,
        missingWidgets: ["ghost"],
        missingFonts: ["Own.ttf", "Other.ttf"],
        gridLost: true,
      })
    ).toEqual([
      { ...text.gridLost, names: [] },
      { ...text.missingWidgets, names: ["ghost"] },
      { ...text.missingFonts, names: ["Own.ttf", "Other.ttf"] },
    ]);
  });
});

describe("hasSomethingToTell", () => {
  const address = {
    id: "1",
    address: "https://a.example",
    servers: ["a.example"],
    serverUnknown: false,
    template: false,
    images: ["photo"],
    widgets: [],
  };

  it("asks about anything the report has, also only a web address", () => {
    expect(hasSomethingToTell(NOTHING)).toBe(false);
    expect(hasSomethingToTell({ ...NOTHING, gridLost: true })).toBe(true);
    expect(
      hasSomethingToTell({
        ...NOTHING,
        webAddresses: [address],
      })
    ).toBe(true);
  });
});

describe("hasGroupReport", () => {
  const plain = { report: NOTHING, colorsToMap: [], adjusted: false };

  it("is about the report, the colors and the size", () => {
    const missing = { ...NOTHING, missingFonts: ["Own.ttf"] };
    const color = { source: "red", suggestion: "black" };

    expect(hasGroupReport(plain)).toBe(false);
    expect(hasGroupReport({ ...plain, report: missing })).toBe(true);
    expect(hasGroupReport({ ...plain, colorsToMap: [color] })).toBe(true);
    expect(hasGroupReport({ ...plain, adjusted: true })).toBe(true);
  });
});
