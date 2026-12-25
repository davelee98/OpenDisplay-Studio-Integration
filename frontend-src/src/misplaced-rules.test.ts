import { beforeEach, describe, expect, it } from "vitest";
import { copyItems, pasteItems } from "./clipboard";
import {
  canGroup,
  groupItems,
  reparentByDrop,
  ungroupItem,
} from "./container-ops";
import { moveLayer } from "./dashboard-ops";
import { removeMisplacedRules } from "./misplaced-rules";
import {
  containerItem,
  dashboardWith,
  textItem,
  widgetItem,
  primitiveDefinitions,
} from "./test-support";
import { findItem } from "./tree";
import type { ContainerItem, Dashboard, StudioItem } from "./types";

const box = (
  id: string,
  layoutRules: ContainerItem["layoutRules"],
  children: StudioItem[] = []
): ContainerItem => ({
  ...containerItem(id, children),
  layoutRules,
});

let dashboard: Dashboard;

const rulesOf = (id: string) => findItem(dashboard.items, id)?.layoutRules;

/** What the app does with every change of a dashboard. */
const change = (edit: (dashboard: Dashboard) => void): void => {
  edit(dashboard);
  removeMisplacedRules(dashboard.items);
};

beforeEach(() => {
  const label = { ...textItem("label"), layoutRules: { w: 40, grow: 1 } };
  const inner = box("inner", { display: "grid", columns: 2, gap: 4, w: 50 }, [
    { ...widgetItem("clock"), layoutRules: { h: 20, span: 2 } },
  ]);
  dashboard = dashboardWith([
    box("row", { display: "flex", gap: 8 }, [label, inner]),
    box("cards", { display: "masonry", columns: 2 }),
    containerItem("absolute"),
  ]);
});

describe("removeMisplacedRules", () => {
  it("changes nothing while everything is where its rules apply", () => {
    const before = structuredClone(dashboard);

    change(() => undefined);

    expect(dashboard).toEqual(before);
  });

  it.each([undefined, "absolute"])(
    "removes the rules of an element dropped where nothing is arranged",
    (target) => {
      change((next) => reparentByDrop(next, "label", target));

      expect(findItem(dashboard.items, "label")).not.toHaveProperty(
        "layoutRules"
      );
    }
  );

  it("keeps the rules that the new container knows", () => {
    change((next) => moveLayer(next, "label", "cards", "inside"));
    change((next) => moveLayer(next, "clock", "label", "before"));

    expect(rulesOf("label")).toEqual({ w: 40 });
    expect(rulesOf("clock")).toEqual({ h: 20 });
  });

  it("lets a container that is taken out go on arranging its children", () => {
    change((next) => moveLayer(next, "inner", "row", "before"));

    expect(rulesOf("inner")).toEqual({ display: "grid", columns: 2, gap: 4 });
    expect(rulesOf("clock")).toEqual({ h: 20, span: 2 });
  });

  it("removes the rules of the members of a group", () => {
    let group: string | undefined;
    change((next) => {
      group = groupItems(next, ["label", "inner"]);
    });

    expect(rulesOf("label")).toBeUndefined();
    expect(rulesOf("inner")).toEqual({ display: "grid", columns: 2, gap: 4 });

    change((next) => ungroupItem(next, group ?? ""));
    expect(rulesOf("label")).toBeUndefined();
  });

  it("removes them from a copy that is pasted elsewhere", () => {
    let copies: string[] = [];
    change((next) => {
      const clipboard = copyItems(next, ["label"]);
      copies = pasteItems(
        next,
        clipboard,
        {},
        { delta: { x: 8, y: 8 } },
        primitiveDefinitions
      );
    });

    expect(rulesOf(copies[0] ?? "")).toBeUndefined();
    expect(rulesOf("label")).toEqual({ w: 40, grow: 1 });
  });
});

describe("canGroup", () => {
  it("does not make a group of a container that arranges its children", () => {
    expect(canGroup(dashboard, ["row"])).toBe(false);
    expect(canGroup(dashboard, ["absolute"])).toBe(true);
    expect(canGroup(dashboard, ["row", "absolute"])).toBe(true);
  });
});
