import { describe, expect, it } from "vitest";
import {
  exportFileName,
  importFailure,
  MAX_DASHBOARD_BYTES,
  MAX_FILE_BYTES,
  parseJson,
  readDashboardFile,
  suggestedMapping,
} from "./dashboard-file";
import { strings } from "./strings";

describe("exportFileName", () => {
  it("turns the name of a dashboard into a safe file name", () => {
    expect(exportFileName("Kitchen display")).toBe("kitchen-display.json");
    expect(exportFileName("  Hall / 2nd floor!  ")).toBe("hall-2nd-floor.json");
  });

  it("drops accents, as a name in Polish or German has them", () => {
    expect(exportFileName("Łazienka na parterze")).toBe(
      "lazienka-na-parterze.json"
    );
    expect(exportFileName("Küche")).toBe("kuche.json");
  });

  it("falls back to a name when nothing is left", () => {
    expect(exportFileName("")).toBe("dashboard.json");
    expect(exportFileName("???")).toBe("dashboard.json");
  });
});

describe("importFailure", () => {
  const { app } = strings;

  it("explains the refusals the user can do something about", () => {
    const failure = (code: string) =>
      importFailure({ code, message: "from the backend" });

    expect(failure("file_is_basic")).toBe(app.fileIsBasic);
    expect(failure("file_is_advanced")).toBe(app.fileIsAdvanced);
    expect(failure("mode_unknown")).toBe(app.fileHasNoMode);
    expect(failure("address_stays")).toBe(app.addressStays);
    expect(failure("choice_not_in_file")).toBe(app.choiceNotInFile);
    expect(failure("too_many_addresses")).toBe(app.tooManyAddresses(100));
    expect(failure("grid_lost")).toBe(app.fileLostGrid);
    expect(failure("invalid_dashboard")).toBe("from the backend");
    expect(importFailure({})).toBe(app.importFailed);
  });
});

describe("suggestedMapping", () => {
  it("puts every color on its suggestion", () => {
    expect(
      suggestedMapping([
        { source: "red", suggestion: "black" },
        { source: "yellow", suggestion: "white" },
      ])
    ).toEqual({ red: "black", yellow: "white" });
  });
});

describe("parseJson", () => {
  it("reads JSON and gives nothing for anything else", () => {
    expect(parseJson('{"a": 1}')).toEqual({ a: 1 });
    expect(parseJson("not json")).toBeUndefined();
  });
});

describe("readDashboardFile", () => {
  it("gives the content of a JSON file and refuses any other", async () => {
    expect(await readDashboardFile(new Blob(['{"a": 1}']))).toEqual({ a: 1 });
    await expect(readDashboardFile(new Blob(["text"]))).rejects.toThrow(
      "The file is not a JSON file"
    );
  });

  it("accepts the indented file of a large dashboard, as Export writes it", async () => {
    const polygon = Array.from({ length: 256 }, (_, index) => [index, index]);
    const items = Array.from({ length: 256 }, () => ({
      primitive: { points: polygon },
    }));
    const content = { dashboard: { items } };
    const file = new Blob([JSON.stringify(content, null, 2)]);
    expect(file.size).toBeGreaterThan(MAX_DASHBOARD_BYTES);

    expect(await readDashboardFile(file)).toEqual(content);
  });

  it("refuses JSON nested so deeply that Home Assistant would disconnect", async () => {
    const nested = (levels: number) =>
      new Blob(["[".repeat(levels), "]".repeat(levels)]);

    expect(await readDashboardFile(nested(201))).toHaveLength(1);
    for (const levels of [202, 1_100, 500_000]) {
      await expect(readDashboardFile(nested(levels))).rejects.toThrow(
        "nested too deeply"
      );
    }
  });

  it("refuses a file that grows too large in the message for Home Assistant", async () => {
    const numbers = new Blob([`[${"1e20,".repeat(200_000)}1]`]);
    const letters = new Blob([`["${"é".repeat(1_800_000)}"]`]);
    expect(numbers.size).toBeLessThan(MAX_DASHBOARD_BYTES);
    expect(letters.size).toBeLessThan(MAX_DASHBOARD_BYTES);

    await expect(readDashboardFile(numbers)).rejects.toThrow("at most 3.5 MB");
    expect(await readDashboardFile(letters)).toHaveLength(1);
  });

  it("refuses half of a character, which Home Assistant cannot read", async () => {
    const half = new Blob([String.raw`["\ud83d"]`]);
    const written = new Blob([String.raw`["\\ud83d", "\ud83c\udfe0"]`]);

    await expect(readDashboardFile(half)).rejects.toThrow("not a JSON file");
    expect(await readDashboardFile(written)).toEqual([
      String.raw`\ud83d`,
      "🏠",
    ]);
  });

  it("refuses a file that is too large without reading it", async () => {
    const file = new Blob([new Uint8Array(MAX_FILE_BYTES + 1)]);
    file.text = () => Promise.reject(new Error("The file was read"));

    await expect(readDashboardFile(file)).rejects.toThrow("at most 16.0 MB");
  });
});
