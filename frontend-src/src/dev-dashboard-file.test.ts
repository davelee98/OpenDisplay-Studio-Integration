import { describe, expect, it } from "vitest";
import version1Basic from "../../tests/fixtures/dashboard_files/version-1-basic.json";
import version1Empty from "../../tests/fixtures/dashboard_files/version-1-empty.json";
import version2Advanced from "../../tests/fixtures/dashboard_files/version-2-advanced.json";
import version2Basic from "../../tests/fixtures/dashboard_files/version-2-basic.json";
import groupVersion1 from "../../tests/fixtures/group_files/version-1.json";
import sharedEntities from "../../tests/fixtures/entity_choices.json";
import shared from "../../tests/fixtures/web_addresses.json";
import { MAX_WEB_ADDRESSES } from "./dashboard-file";
import { freshDashboard } from "./dashboards";
import {
  exportedFile,
  exportedGroup,
  preparedGroup,
  preparedImport,
  readNewDashboard,
} from "./dev-dashboard-file";
import { MAX_ENTITIES } from "./dev-entity-choices";
import { addressId } from "./dev-web-addresses";
import { primitiveDefinitions } from "./test-support";
import { allItems } from "./tree";
import type { ContainerItem, ImportChoices, StudioItem } from "./types";

/** The harness has to agree with the files the tests of the backend use. */

const INSTALLED = {
  widgets: ["sensor-card"],
  fonts: ["ppb.ttf"],
  defaults: {},
  sources: {},
  entities: [],
};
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
      ...INSTALLED,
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

  it("take the defaults of an installed widget", () => {
    const installed = {
      ...INSTALLED,
      defaults: { "sensor-card": { later: "default" } },
    };

    const [item] = readNewDashboard(version2Basic, installed).design.items;

    expect(item).toMatchObject({ widget: { options: { later: "default" } } });
  });
});

/** The elements that are left, each with the options and sources of a widget. */
const settingsById = (items: StudioItem[]): Record<string, unknown> =>
  Object.fromEntries(
    allItems(items).map((item) => {
      if (item.kind !== "widget") return [item.id, null];
      const { options, sources } = item.widget;
      return [item.id, { options, sources }];
    })
  );

describe("the web addresses of the harness", () => {
  const installed = {
    ...INSTALLED,
    widgets: Object.keys(shared.installed),
    fonts: [],
    defaults: shared.installed,
  };
  const fileWith = (items: unknown[]) => ({
    ...version2Advanced,
    dashboard: { ...version2Advanced.dashboard, items },
  });

  it.each(shared.cases)("$name", ({ items, leaveOut, found, kept, error }) => {
    const file = fileWith(items);
    const read = (addresses: string[]) => {
      const { webAddresses } = readNewDashboard(file, installed).report;
      const idOf = (address: string) =>
        webAddresses.find((entry) => entry.address === address)?.id ?? address;
      return readNewDashboard(file, installed, {
        leaveOut: addresses.map(idOf),
      });
    };
    if (error !== undefined) {
      expect(codeOf(() => read(leaveOut))).toBe(error);
      return;
    }
    const { design, report } = read(leaveOut);

    const withoutIds = report.webAddresses.map((entry) => ({
      ...entry,
      id: undefined,
      uses: undefined,
    }));
    expect(withoutIds).toEqual(found);
    if (kept) expect(settingsById(design.items)).toEqual(kept);
  });

  it.each([false, true])(
    "are refused when too many (in one text: %s)",
    (inOneText) => {
      expect(MAX_WEB_ADDRESSES).toBe(shared.limit);
      const [widget] = shared.cases.flatMap(({ items }) =>
        items.filter(({ kind }) => kind === "widget")
      );
      const read = (count: number) => () => {
        const all = Array.from(
          { length: count },
          (_, n) => `https://a${n}.example`
        );
        const options = { all: inOneText ? all.join(" ") : all };
        const item = {
          ...widget,
          widget: { type: "ghost", options, sources: {} },
        };
        return readNewDashboard(fileWith([item]), installed);
      };

      expect(codeOf(read(MAX_WEB_ADDRESSES))).toBeUndefined();
      expect(codeOf(read(MAX_WEB_ADDRESSES + 1))).toBe("too_many_addresses");
    }
  );
});

/** What each element gets its data from, as the tests of the backend note it. */
const bindingsById = (items: StudioItem[]): Record<string, unknown> =>
  Object.fromEntries(
    allItems(items).map((item) => {
      if (item.kind === "widget") return [item.id, item.widget.sources];
      if (item.kind === "container") return [item.id, null];
      const { primitive } = item;
      const series =
        primitive.type === "plot"
          ? (primitive.data as Array<{ entity: string }>)
          : undefined;
      const url = primitive.type === "dlimg" ? primitive.url : null;
      return [
        item.id,
        item.expressions?.value ?? series?.map(({ entity }) => entity) ?? url,
      ];
    })
  );

interface SharedUses {
  usedBy: Array<{ name: string; leftOutWith: string[] }>;
}

/** The uses a case expects; it has addresses where the harness has ids. */
const withAddressIds = <T extends SharedUses>(asked: T[]): T[] =>
  asked.map((question) => ({
    ...question,
    usedBy: question.usedBy.map(({ name, leftOutWith }) => ({
      name,
      leftOutWith: leftOutWith.map(addressId),
    })),
  }));

describe("the entities of the harness", () => {
  const sources = { ...sharedEntities.installed, ...sharedEntities.packages };
  const installed = {
    ...INSTALLED,
    widgets: Object.keys(sources),
    sources,
    entities: sharedEntities.here,
  };
  const { dashboard } = version2Advanced;

  it.each(sharedEntities.cases)(
    "$name",
    ({ items, slots, choices, found, kept, error }) => {
      const file = {
        ...version2Advanced,
        dashboard: { ...dashboard, items },
        slots,
      };
      const read = (chosen?: Partial<ImportChoices>) =>
        readNewDashboard(file, installed, chosen);
      const answer = choices as Partial<ImportChoices>;
      if (error !== undefined) {
        expect(codeOf(() => read(answer))).toBe(error);
        return;
      }

      if (found) {
        expect(read().entities).toEqual({
          ...found,
          entities: withAddressIds<SharedUses>(found.entities),
          templates: withAddressIds<SharedUses>(found.templates),
        });
      }
      expect(bindingsById(read(answer).design.items)).toEqual(kept);
    }
  );

  it("are not asked for when there are more than the limit", () => {
    expect(MAX_ENTITIES).toBe(sharedEntities.limit);
    const read = (count: number) => {
      const data = Array.from({ length: count }, (_, index) => ({
        entity: `sensor.n${index}`,
      }));
      const primitive = { type: "plot", data };
      const items = [{ id: "a", name: "a", kind: "primitive", primitive }];
      const file = { ...version2Advanced, dashboard: { ...dashboard, items } };
      return readNewDashboard(file, installed);
    };

    expect(read(MAX_ENTITIES).entities.entities).toHaveLength(MAX_ENTITIES);
    const { design, entities } = read(MAX_ENTITIES + 1);
    expect(entities).toMatchObject({ entities: [], tooMany: true });
    expect(JSON.stringify(design.items)).toContain(`sensor.n${MAX_ENTITIES}`);
  });
});

describe("the files of groups in the harness", () => {
  const { group, display, exportedAt } = groupVersion1;
  const own = {
    ...freshDashboard("en").display,
    ...display,
    palette: "spectra6" as const,
  };
  const prepared = (
    file: unknown,
    target = own,
    choices: Partial<ImportChoices> = {}
  ) => preparedGroup(file, target, choices, INSTALLED, primitiveDefinitions);

  it("are written as the backend writes them", () => {
    const block = group as unknown as ContainerItem;
    const written = exportedGroup(block, own, exportedAt);

    expect(JSON.parse(JSON.stringify(written))).toEqual(groupVersion1);
  });

  it("keep their place on a display that is as large", () => {
    const plan = prepared(groupVersion1);

    expect(plan.adjusted).toBe(false);
    expect(plan.colorsToMap).toEqual([]);
    expect(plan.group).toMatchObject({ x: 420, y: 220, width: 360 });
    expect(plan.report.missingFonts).toEqual(["missing.ttf"]);
    expect(plan.report.webAddresses).toHaveLength(1);
  });

  it("are made smaller for a small display, with its colors", () => {
    const small = { ...own, width: 300, height: 120, palette: "bw" as const };
    const plan = prepared(groupVersion1, small, {
      colorMap: { blue: "black" },
    });

    expect(plan.adjusted).toBe(true);
    expect(plan.colorsToMap).toEqual([]);
    expect(plan.group).toMatchObject({ x: 120, y: 0, width: 180, height: 120 });
  });

  it("refuse what is no group, and a dashboard refuses a group", () => {
    const many = Array.from({ length: 256 }, () => group.children[0]);
    const deep = Array.from({ length: 8 }).reduce<unknown>(
      (inner) => ({ ...group, children: [inner] }),
      group
    );
    const code = (file: unknown) => codeOf(() => prepared(file));

    expect(code(version2Advanced)).toBe("file_is_dashboard");
    expect(code({ hello: "world" })).toBe("not_a_group_file");
    expect(code({ ...groupVersion1, version: 2 })).toBe("file_too_new");
    expect(
      code({ ...groupVersion1, group: { ...group, children: many } })
    ).toBe("too_many_elements");
    expect(code({ ...groupVersion1, group: deep })).toBe("nested_too_deep");
    expect(codeOf(() => readNewDashboard(groupVersion1, INSTALLED))).toBe(
      "file_is_group"
    );
  });
});
