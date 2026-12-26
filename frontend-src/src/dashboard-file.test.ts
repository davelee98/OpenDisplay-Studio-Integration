import { describe, expect, it } from "vitest";
import {
  DASHBOARD_FILE_ACCEPT,
  dashboardFile,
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
    expect(exportFileName("Kitchen display", "json")).toBe(
      "kitchen-display.json"
    );
    expect(exportFileName("  Hall / 2nd floor!  ", "json")).toBe(
      "hall-2nd-floor.json"
    );
  });

  it("drops accents, as a name in Polish or German has them", () => {
    expect(exportFileName("Łazienka na parterze", "json")).toBe(
      "lazienka-na-parterze.json"
    );
    expect(exportFileName("Küche", "json")).toBe("kuche.json");
  });

  it("falls back to a name when nothing is left", () => {
    expect(exportFileName("", "json")).toBe("dashboard.json");
    expect(exportFileName("???", "json")).toBe("dashboard.json");
    expect(exportFileName("???", "json", "group")).toBe("group.json");
  });
});

describe("the format of a file", () => {
  const content = { name: "on", list: [1, null] };

  it("gives YAML its own file name, type and text", () => {
    expect(exportFileName("Küche", "yaml")).toBe("kuche.yaml");
    expect(dashboardFile(content, "json")).toEqual({
      text: '{\n  "name": "on",\n  "list": [\n    1,\n    null\n  ]\n}',
      type: "application/json",
    });
    expect(dashboardFile(content, "yaml")).toEqual({
      text: 'name: "on"\nlist:\n  - 1\n  - null\n',
      type: "application/yaml",
    });
  });

  it.each(["a.yaml", "a.yml", "A.YAML", "a.json.Yml"])(
    "reads %s as YAML",
    async (name) => {
      const file = new File(['name: "on"\nlist: [1, ~]'], name);

      expect(await readDashboardFile(file)).toEqual(content);
    }
  );

  it("knows YAML by its type when the name does not say it", async () => {
    const file = new File(["a: 1"], "download", { type: "text/yaml" });

    expect(await readDashboardFile(file)).toEqual({ a: 1 });
  });

  it.each(["a.json", "yaml", "a.yaml.json", "a.txt"])(
    "reads %s as JSON",
    async (name) => {
      await expect(readDashboardFile(new File(["a: 1"], name))).rejects.toThrow(
        "not a JSON file"
      );
    }
  );

  it("offers both in the file chooser", () => {
    const accepted = DASHBOARD_FILE_ACCEPT.split(",");

    for (const kind of [".json", ".yaml", ".yml", "application/json"]) {
      expect(accepted).toContain(kind);
    }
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

describe("importFailure for the file of a group", () => {
  const { app, groupFile } = strings;
  const failure = (code: string) =>
    importFailure({ code, message: "from the backend" });

  it.each([
    ["not_a_dashboard_file", app.notADashboardFile],
    ["file_too_new", app.fileTooNew],
    ["file_is_group", groupFile.isGroup],
    ["file_is_dashboard", groupFile.isDashboard],
    ["not_a_group_file", groupFile.notAGroupFile],
    ["too_many_elements", groupFile.tooManyElements(256)],
    ["nested_too_deep", groupFile.tooDeep(8)],
    ["incomplete_file", "from the backend"],
    ["invalid_group", groupFile.invalid("from the backend")],
  ])("explains %s", (code, text) => {
    expect(failure(code)).toBe(text);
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

  const yamlFile = (...parts: BlobPart[]) => new File(parts, "a.yaml");

  it("sets the same limits for YAML", async () => {
    const levels = (count: number) => "[".repeat(count) + "]".repeat(count);

    expect(await readDashboardFile(yamlFile(levels(201)))).toHaveLength(1);
    await expect(readDashboardFile(yamlFile(levels(202)))).rejects.toThrow(
      "nested too deeply"
    );
    await expect(
      readDashboardFile(yamlFile("a: ", "x".repeat(MAX_DASHBOARD_BYTES)))
    ).rejects.toThrow("at most 3.5 MB");
    await expect(
      readDashboardFile(yamlFile(new Uint8Array(MAX_FILE_BYTES + 1)))
    ).rejects.toThrow("at most 16.0 MB");
    await expect(
      readDashboardFile(yamlFile(String.raw`a: "\ud83d"`))
    ).rejects.toThrow("not a YAML file");
  });

  it("refuses a number that is not finite in both formats", async () => {
    const files = [
      new File(['{"a": [1e400]}'], "a.json"),
      ...[".inf", "-.INF", ".nan", "1e400"].map((number) =>
        yamlFile(`a: [${number}]`)
      ),
    ];

    for (const file of files) {
      await expect(readDashboardFile(file)).rejects.toThrow("too large");
    }
  });

  it("reads a file with a mark of its encoding in both formats", async () => {
    const json = new File(['\ufeff{"a": 1}'], "a.json");

    expect(await readDashboardFile(json)).toEqual({ a: 1 });
    expect(await readDashboardFile(yamlFile("\ufeffa: 1"))).toEqual({ a: 1 });
  });

  it("reads the largest dashboard that Export can write as YAML", async () => {
    const points = Array.from({ length: 256 }, (_, index) => [index, index]);
    const items = Array.from({ length: 256 }, () => ({
      primitive: { points },
    }));
    const content = { dashboard: { items } };
    const { text } = dashboardFile(content, "yaml");

    expect(await readDashboardFile(yamlFile(text))).toEqual(content);
    // Reading so many values takes seconds on a slow computer, as in CI.
  }, 30_000);
});

describe("an Inklet's saved fallback size", () => {
  const file = (fallbackSize: unknown) => {
    const widget = { type: "gone", fallbackSize };
    const children = [{ kind: "widget", name: "Meter", widget }];
    const dashboard = { items: [{ kind: "container", children }] };
    return new File([JSON.stringify({ dashboard })], "test.json");
  };

  it.each([
    null,
    { width: 0, height: 1 },
    { width: 1, height: 4097 },
    { width: 1.5, height: 1 },
    { width: "1", height: 1 },
    { width: 1 },
    { width: 1, height: 1, extra: 1 },
  ])("refuses %j", async (size) => {
    await expect(readDashboardFile(file(size))).rejects.toThrow(
      /Meter.*widget\.fallbackSize/
    );
  });

  it.each([
    [{ name: " Meter ", id: "a" }, "Meter"],
    [{ name: "  ", id: "a" }, "a"],
    [{ name: "x".repeat(101), id: "a" }, "a"],
    [{ name: 5, id: "" }, "items[0].children[1]"],
  ])("calls the widget %j what the backend calls it", async (names, label) => {
    const widget = { type: "gone", fallbackSize: null };
    const children = [{ kind: "text" }, { kind: "widget", ...names, widget }];
    const items = [{ kind: "container", children }];
    const content = JSON.stringify({ dashboard: { items } });

    await expect(
      readDashboardFile(new File([content], "test.json"))
    ).rejects.toThrow(strings.app.invalidFallbackSize(label));
  });

  it("accepts both limits", async () => {
    await expect(
      readDashboardFile(file({ width: 1, height: 4096 }))
    ).resolves.toBeDefined();
  });
});

describe("readDashboardFile with the file of a group", () => {
  it("checks the size of a widget in it as in a dashboard", async () => {
    const widget = { type: "clock", fallbackSize: { width: 0, height: 20 } };
    const group = {
      kind: "container",
      name: "Block",
      children: [{ kind: "widget", name: "Clock", widget }],
    };
    const file = new Blob([JSON.stringify({ group })]);

    await expect(readDashboardFile(file)).rejects.toThrow(
      "Clock.widget.fallbackSize"
    );
  });
});
