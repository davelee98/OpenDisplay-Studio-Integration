import { describe, expect, it } from "vitest";
import version1Basic from "../../tests/fixtures/dashboard_files/version-1-basic.json";
import version1Empty from "../../tests/fixtures/dashboard_files/version-1-empty.json";
import version2Advanced from "../../tests/fixtures/dashboard_files/version-2-advanced.json";
import version2Basic from "../../tests/fixtures/dashboard_files/version-2-basic.json";
import { freshDashboard } from "./dashboards";
import {
  exportedFile,
  preparedImport,
  readNewDashboard,
} from "./dev-dashboard-file";

/** The harness has to agree with the files the tests of the backend use. */

const INSTALLED = { widgets: ["sensor-card"], fonts: ["ppb.ttf"] };
const PHOTO = "https://a.example/a.png";
const PHOTOS = [
  { id: "a", url: PHOTO },
  {
    id: "b",
    url: "/local/b.png",
    expressions: { url: "https://b.example/{{ now() }}" },
  },
].map(({ id, url, ...item }) => ({
  ...item,
  id,
  name: id,
  kind: "primitive",
  primitive: { type: "dlimg", url, x: 0, y: 0, xsize: 9, ysize: 9 },
}));
const NOTHING = {
  missingWidgets: [],
  missingFonts: [],
  webAddresses: [],
  gridLost: false,
};

const created = (file: unknown) => ({
  ...freshDashboard("en"),
  ...readNewDashboard(file, INSTALLED).design,
});

const codeOf = (action: () => unknown): unknown => {
  try {
    action();
  } catch (error) {
    return Reflect.get(Object(error), "code");
  }
  return undefined;
};

describe("the dashboard files of the harness", () => {
  it.each([version2Advanced, version2Basic])(
    "are written as the backend writes them",
    (file) => {
      const written = exportedFile(created(file), file.exportedAt);

      expect(JSON.parse(JSON.stringify(written))).toEqual(file);
    }
  );

  it("of version 1 are advanced and lose the grid they do not have", () => {
    expect(created(version1Empty).mode).toBe("advanced");
    expect(readNewDashboard(version1Empty, INSTALLED).report).toEqual(NOTHING);

    const { design, report } = readNewDashboard(version1Basic, INSTALLED);
    expect(report.gridLost).toBe(true);
    expect(design.mode).toBe("advanced");
    expect(design.items.some((item) => "region" in item)).toBe(false);
  });

  it("report the widgets and fonts that are not installed", () => {
    const { report } = readNewDashboard(version2Basic, {
      widgets: [],
      fonts: [],
    });

    expect(report).toEqual({
      missingWidgets: ["sensor-card"],
      missingFonts: ["ppb.ttf"],
      webAddresses: [],
      gridLost: false,
    });
  });

  it("replace a dashboard only in the same editor", () => {
    const into = (mode: "advanced" | "basic") => (file: unknown) =>
      codeOf(() =>
        preparedImport(file, { ...created(file), mode }, {}, INSTALLED)
      );

    expect(into("basic")(version2Basic)).toBeUndefined();
    expect(into("advanced")(version2Basic)).toBe("file_is_basic");
    expect(into("basic")(version2Advanced)).toBe("file_is_advanced");
    expect(into("advanced")(version1Basic)).toBe("grid_lost");
    expect(into("basic")(version1Empty)).toBe("mode_unknown");
  });

  it("name the web addresses, and leave out what uses one", () => {
    const file = {
      ...version2Advanced,
      dashboard: { ...version2Advanced.dashboard, items: PHOTOS },
    };
    const names = ({ report }: { report: { webAddresses: object[] } }) =>
      report.webAddresses.map((entry) => Reflect.get(entry, "address"));

    const all = readNewDashboard(file, INSTALLED);
    const fewer = readNewDashboard(file, INSTALLED, { leaveOut: [PHOTO] });

    expect(names(all)).toEqual([PHOTO, "https://b.example/{{ now() }}"]);
    expect(names(fewer)).toEqual(["https://b.example/{{ now() }}"]);
    expect(fewer.design.items).toHaveLength(1);
  });
});
