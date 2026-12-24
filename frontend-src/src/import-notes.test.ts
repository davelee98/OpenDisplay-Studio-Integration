import { describe, expect, it } from "vitest";
import { importNotes } from "./import-notes";
import { strings } from "./strings";

const NOTHING = { missingWidgets: [], missingFonts: [], gridLost: false };

describe("importNotes", () => {
  it("has nothing to say about a file that arrives whole", () => {
    expect(importNotes(NOTHING)).toEqual([]);
  });

  it("tells about the lost grid, the missing widgets and the missing fonts", () => {
    const text = strings.importDialog;

    expect(
      importNotes({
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
