import { describe, expect, it } from "vitest";
import { YamlLineError } from "./dashboard-yaml";
import { freshDashboard } from "./dashboards";
import { dashboardWith, textItem } from "./test-support";
import type { Dashboard, DashboardDesign, WebAddress } from "./types";
import {
  applyDesign,
  dashboardYaml,
  unknownAddresses,
  yamlFile,
  yamlProblem,
} from "./yaml-draft";
import { readDashboardFile } from "./dashboard-file";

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

  it("changes the language and removes a time format that is gone", () => {
    const next = applied(open, {
      ...design,
      language: "pl",
      timeFormat: undefined,
    });

    expect(next.language).toBe("pl");
    expect(next).not.toHaveProperty("timeFormat");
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

describe("web addresses", () => {
  it("are asked about unless the open dashboard has them already", () => {
    const address = (id: string): WebAddress => ({
      id,
      address: id,
      servers: [],
      serverUnknown: true,
      template: false,
      images: [],
      widgets: [],
    });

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
