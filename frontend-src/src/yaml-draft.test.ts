import { describe, expect, it } from "vitest";
import { YamlLineError } from "./dashboard-yaml";
import { freshDashboard } from "./dashboards";
import { dashboardWith, textItem } from "./test-support";
import type { Dashboard, DashboardDesign, WebAddress } from "./types";
import {
  applyDesign,
  changesNothing,
  dashboardContent,
  dashboardYaml,
  unknownAddresses,
  yamlFile,
  yamlProblem,
} from "./yaml-draft";
import { readDashboardFile } from "./dashboard-file";
import shared from "../../tests/fixtures/applied_yaml.json";

const FILES = import.meta.glob<string>(
  "../../tests/fixtures/dashboard_files/*.yaml",
  { eager: true, query: "?raw", import: "default" }
);

const read = async (text: string) =>
  (await readDashboardFile(yamlFile(text))) as { dashboard: DashboardDesign };

const applied = (open: Dashboard, design: DashboardDesign, name = open.name) =>
  applyDesign(structuredClone(open), structuredClone(design), name);

describe("the YAML of the open dashboard", () => {
  it.each(Object.entries(FILES))(
    "is what a YAML export of %s has, without its date",
    async (_path, exported) => {
      const { dashboard } = await read(exported);
      const open = { ...freshDashboard("en"), ...dashboard };
      open.display = { ...open.display, deviceId: "kitchen" };

      expect(dashboardYaml(open)).toBe(
        exported.replace(/^exportedAt: .*\n/m, "")
      );
    }
  );

  it("leaves out what belongs to this installation", () => {
    const text = dashboardYaml({ ...dashboardWith(), status: "ready" });

    for (const key of ["deviceId", "status", "updatedAt", "id: d1"]) {
      expect(text).not.toContain(key);
    }
  });
});

describe("applying a design to the open dashboard", () => {
  const open: Dashboard = {
    ...dashboardWith([textItem("old")], { deviceId: "kitchen" }),
    status: "ready",
    timeFormat: "24",
  };
  const { name, mode, language, timeFormat, display } = open;
  const design: DashboardDesign = {
    name,
    mode,
    language,
    timeFormat,
    display: { ...display, deviceId: null },
    items: [textItem("new")],
  };

  it("keeps the identity, status and device", () => {
    expect(applied(open, design)).toEqual({ ...open, items: design.items });
  });

  it("makes the dashboard that the tests of the backend draw", () => {
    const { open: before, design: read, applied: after } = shared;

    expect(
      applied(before as Dashboard, read as unknown as DashboardDesign)
    ).toEqual(after);
  });

  it("changes the language and removes a time format that is gone", () => {
    const next = applied(open, {
      ...design,
      language: "pl",
      timeFormat: undefined,
    });

    expect(next.language).toBe("pl");
    expect(next).not.toHaveProperty("timeFormat");
  });

  it("adds, changes and removes how the picture is sent", () => {
    const withDisplay = (settings: Partial<Dashboard["display"]>) => ({
      ...design,
      display: { ...design.display, ...settings },
    });
    const both = { ditherMode: "none", refreshMode: "fast" } as const;

    const added = applied(open, withDisplay(both));
    expect(added.display).toEqual({ ...display, ...both });
    expect(dashboardYaml(added)).toContain("ditherMode: none\n");

    const changed = applied(added, withDisplay({ refreshMode: "partial" }));
    expect(changed.display).toEqual({ ...display, refreshMode: "partial" });

    const removed = applied(changed, design);
    expect(removed.display).toEqual(display);
    expect("refreshMode" in removed.display).toBe(false);
  });

  it("keeps the language when the text has none", () => {
    const next = applied(
      { ...open, language: "de" },
      { ...design, language: undefined }
    );

    expect(next.language).toBe("de");
  });

  it("keeps a name that was changed in the header since", () => {
    const renamed = { ...open, name: "Hall" };

    expect(applied(renamed, design, open.name).name).toBe("Hall");
    expect(applied(renamed, { ...design, name: "Bath" }, name).name).toBe(
      "Bath"
    );
  });

  it("lets go of the device when the display gets another size", () => {
    const wider = { ...design.display, width: display.width + 1 };

    const next = applied(open, { ...design, display: wider });

    expect(next.display).toMatchObject({
      deviceId: null,
      profileId: "custom",
      width: display.width + 1,
    });
  });

  it("keeps the device when the picture is turned with its size", () => {
    const { width, height } = display;
    const turned = { ...design.display, width: height, height: width };

    const next = applied(open, {
      ...design,
      display: { ...turned, rotation: 90 },
    });

    expect(next.display).toMatchObject({ deviceId: "kitchen", rotation: 90 });
  });
});

describe("a text without changes", () => {
  const open = { ...dashboardWith([textItem("a")]), timeFormat: undefined };
  const file = () => structuredClone(dashboardContent(open));

  it("is known whatever the order of its keys is", () => {
    const { dashboard, ...rest } = file();
    const items = dashboard.items.map((item) =>
      Object.fromEntries(Object.entries(item).reverse())
    );
    const reordered = { dashboard: { items, ...dashboard }, ...rest };
    reordered.dashboard.items = items as typeof dashboard.items;

    expect(changesNothing(reordered, open, open.name)).toBe(true);
  });

  it("stays without changes when the header changes the name", () => {
    const renamed = { ...open, name: "Hall" };

    expect(changesNothing(file(), renamed, open.name)).toBe(true);
    expect(changesNothing(file(), renamed, "Hall")).toBe(false);
  });

  it("has changes when an element has other values or another place", () => {
    const changed = file();
    changed.dashboard.items = [textItem("b")];

    expect(changesNothing(changed, open, open.name)).toBe(false);
    expect(changesNothing(undefined, open, open.name)).toBe(false);
  });
});

describe("web addresses", () => {
  const address = (id: string, uses = ["image"]): WebAddress => ({
    id,
    address: id,
    servers: [],
    serverUnknown: true,
    template: false,
    uses,
    images: [],
    widgets: [],
  });

  it("are asked about when they are used in a new way", () => {
    const known = [address("a"), address("b", ["widget:a"]), address("c")];
    const used = [
      address("a", ["image", "imageTemplate"]),
      address("b", ["widget:b"]),
      address("c"),
    ];

    expect(unknownAddresses(used, known).map(({ id }) => id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("are asked about unless the open dashboard has them already", () => {
    expect(
      unknownAddresses([address("a"), address("b")], [address("a")])
    ).toEqual([address("b")]);
  });
});

describe("a problem with the text", () => {
  it("has the line when the text is not YAML", async () => {
    const failure = await read("a: 1\nb: [").catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(YamlLineError);
    expect(yamlProblem(failure)).toEqual({
      message: expect.stringContaining("line 2"),
      line: 2,
    });
  });

  it("names the element and field the backend refuses", () => {
    expect(
      yamlProblem({ code: "invalid_dashboard", message: "Rest.grow is wrong" })
    ).toEqual({ message: "Rest.grow is wrong", line: undefined });
  });

  it("says what the text lacks", () => {
    const missing = {
      code: "incomplete_file",
      message: "The file has no mode",
    };

    expect(yamlProblem(missing).message).toBe("The file has no mode");
  });

  it("says that the editor of a dashboard cannot be changed", () => {
    expect(yamlProblem({ code: "file_is_basic", message: "" }).message).toMatch(
      /stays Basic or Advanced/
    );
  });

  it("does not talk about importing when an address cannot be left out", () => {
    const { message } = yamlProblem({ code: "address_stays", message: "" });

    expect(message).not.toMatch(/import/i);
  });
});
