import { describe, expect, it } from "vitest";
import { canvasFrames } from "./canvas-frames";
import {
  dropPlaceAt,
  movedBy,
  moveOutOfLayout,
  moveToSlot,
  type CanvasScene,
} from "./drop-place";
import {
  containerItem,
  dashboardWith,
  primitiveDefinitions,
  rectangleItem,
  textItem,
} from "./test-support";
import { findItem } from "./tree";
import type { ContainerItem, ItemBounds, StudioItem } from "./types";

type Bounds = Record<string, ItemBounds>;

const box = (
  x: number,
  y: number,
  width: number,
  height: number
): ItemBounds => ({ x, y, width, height });

const row = (
  id: string,
  children: StudioItem[],
  overrides: Partial<ContainerItem> = {}
): ContainerItem =>
  containerItem(id, children, {
    layoutRules: { display: "flex" },
    ...overrides,
  });

const PICTURED: Bounds = {
  row: box(100, 50, 200, 120),
  a: box(100, 50, 50, 120),
  panel: box(150, 50, 80, 120),
  b: box(230, 50, 50, 120),
  other: box(0, 200, 300, 60),
  far: box(0, 200, 60, 60),
};

/** A row with an absolute container between two texts, and another row below it. */
const layoutItems = (): StudioItem[] => [
  row("row", [textItem("a"), containerItem("panel"), textItem("b")]),
  row("other", [textItem("far")], { x: 0, y: 200, width: 300, height: 60 }),
  rectangleItem("free"),
];

const sceneOf = (
  items: StudioItem[],
  overrides: Partial<CanvasScene> = {},
  itemBounds = PICTURED
): CanvasScene => {
  const dashboard = dashboardWith(items);
  return {
    dashboard,
    preview: {
      composedFrom: dashboard,
      itemBounds,
    } as CanvasScene["preview"],
    definitions: primitiveDefinitions,
    measure: (item, arranged) =>
      arranged ? canvasFrames(items, itemBounds)[item.id] : undefined,
    edge: 8,
    ...overrides,
  };
};

const dropAt = (scene: CanvasScene, id: string, x: number, y: number) => {
  const item = findItem(scene.dashboard.items, id);
  if (!item) throw new Error(`No element ${id}`);
  return dropPlaceAt(scene, item, { x, y });
};

describe("what letting go of an element on the canvas does", () => {
  it("reorders it, and stays out of the way where it is already", () => {
    const scene = sceneOf(layoutItems());
    expect(dropAt(scene, "a", 270, 80)).toMatchObject({
      kind: "layout",
      containerId: "row",
      slot: { beside: { id: "b", edge: "after" } },
    });
    expect(dropAt(scene, "a", 110, 80)).toEqual({
      kind: "nothing",
      containerId: "row",
    });
  });

  it("takes it into, out of and between layouts", () => {
    const scene = sceneOf(layoutItems());
    expect(dropAt(scene, "free", 101, 80)).toMatchObject({
      slot: { beside: { id: "a", edge: "before" } },
    });
    expect(dropAt(scene, "a", 200, 230)).toMatchObject({
      containerId: "other",
      slot: { beside: { id: "far", edge: "after" } },
    });
    expect(dropAt(scene, "a", 390, 10)).toEqual({ kind: "absolute" });
    expect(dropAt(scene, "a", 190, 80)).toEqual({
      kind: "absolute",
      containerId: "panel",
    });
  });

  it("counts the sides of a container in a row as beside it", () => {
    const scene = sceneOf(layoutItems());
    expect(dropAt(scene, "free", 155, 80)).toMatchObject({
      kind: "layout",
      slot: { beside: { id: "a", edge: "after" } },
    });
    expect(dropAt(scene, "free", 160, 80)).toMatchObject({ kind: "absolute" });
    // The upper side does not face another element.
    expect(dropAt(scene, "free", 190, 52)).toMatchObject({ kind: "absolute" });
  });

  it("says why a container does not take it", () => {
    const [first, second, free] = layoutItems();
    const turned: StudioItem = {
      ...free,
      expressions: { x_start: "{{ 5 }}" },
    };
    expect(
      dropAt(sceneOf([first, second, turned]), "free", 110, 80)
    ).toMatchObject({ kind: "refused", refusal: { reason: "placement" } });
  });

  it("says why an absolute container does not take it", () => {
    const [first, second, free] = layoutItems();
    const sometimes: StudioItem = {
      ...free,
      expressions: { visible: "{% if true %}1{% endif %}" },
    };
    const scene = sceneOf([first, second, sometimes]);
    expect(dropAt(scene, "free", 190, 80)).toMatchObject({
      kind: "refused",
      refusal: { reason: "placement", layout: "absolute" },
    });
    expect(dropAt(scene, "free", 390, 10)).toEqual({ kind: "absolute" });
  });

  it("passes over a locked layout, but still changes the order in it", () => {
    const [first, ...rest] = layoutItems();
    const scene = sceneOf([{ ...first, locked: true }, ...rest]);
    expect(dropAt(scene, "free", 110, 80)).toEqual({ kind: "absolute" });
    expect(dropAt(scene, "a", 270, 80)).toMatchObject({ kind: "layout" });
  });

  it("goes past what is not on the canvas", () => {
    const [first, ...rest] = layoutItems();
    const hidden = sceneOf([{ ...first, hidden: true }, ...rest]);
    expect(dropAt(hidden, "free", 110, 80)).toEqual({ kind: "absolute" });
    const { panel, ...withoutPanel } = PICTURED;
    expect(panel).toBeDefined();
    const missing = sceneOf(layoutItems(), {}, withoutPanel);
    expect(dropAt(missing, "free", 190, 80)).toMatchObject({
      kind: "layout",
      containerId: "row",
    });
  });

  it("takes the container on top, and a group only while it is open", () => {
    const grouped = containerItem("group", [textItem("inside")], {
      grouped: true,
    });
    const items = [...layoutItems(), grouped];
    expect(dropAt(sceneOf(items), "free", 110, 80)).toMatchObject({
      kind: "layout",
    });
    const entered = sceneOf(items, { enteredGroupId: "group" });
    expect(dropAt(entered, "free", 110, 80)).toEqual({
      kind: "absolute",
      containerId: "group",
    });
  });

  it("knows nothing while the picture shows another layout", () => {
    const scene = sceneOf(layoutItems());
    const before = dashboardWith([row("row", [textItem("a")])]);
    const stale = {
      ...scene,
      preview: { ...scene.preview, composedFrom: before },
    } as CanvasScene;
    expect(dropAt(stale, "free", 110, 80)).toEqual({
      kind: "unknown",
      containerId: "row",
    });
    // Also when it would stay in its place, which nobody can tell now.
    expect(dropAt(stale, "a", 110, 80)).toMatchObject({ kind: "unknown" });
    // Where it is now is not known either, so neither is where it would go.
    expect(dropAt(stale, "a", 390, 10)).toEqual({ kind: "unknown" });
    expect(dropAt(stale, "free", 390, 10)).toEqual({ kind: "absolute" });
    expect(dropAt({ ...scene, preview: undefined }, "free", 390, 10)).toEqual({
      kind: "absolute",
    });
  });

  it("still knows a layout that only moved, or that nothing in it changed", () => {
    const items = layoutItems();
    const scene = sceneOf(items);
    const moved = [{ ...items[0], x: 110 }, items[1], textItem("free")];
    expect(
      dropAt(
        {
          ...scene,
          dashboard: dashboardWith(moved as StudioItem[]),
          measure: (item, arranged) =>
            arranged
              ? canvasFrames(moved as StudioItem[], PICTURED)[item.id]
              : undefined,
        },
        "a",
        285,
        80
      )
    ).toMatchObject({
      kind: "layout",
      slot: { marker: { x: 290 }, beside: { id: "b", edge: "after" } },
    });
  });
});

describe("the move that a drop makes", () => {
  it("goes beside an element, or into an empty container", () => {
    const marker = { x: 0, y: 0, length: 1, isVertical: true };
    const beside = { id: "b", edge: "before" } as const;
    expect(moveToSlot("a", "row", { marker, beside })).toEqual({
      itemId: "a",
      targetId: "b",
      edge: "before",
    });
    expect(moveToSlot("a", "row", { marker })).toEqual({
      itemId: "a",
      targetId: "row",
      edge: "inside",
    });
  });

  it("puts an element on top of the container that it leaves, or of everything", () => {
    const items = [
      containerItem("around", [row("row", [textItem("a")])]),
      containerItem("elsewhere"),
    ];
    const by = { x: 5, y: 6 };
    const targetOf = (containerId?: string) => {
      const { targetId, edge } = moveOutOfLayout(items, "a", containerId, by);
      return [targetId, edge];
    };
    expect(targetOf()).toEqual(["around", "before"]);
    expect(targetOf("around")).toEqual(["row", "before"]);
    expect(targetOf("elsewhere")).toEqual(["elsewhere", "inside"]);
  });

  it("counts how far an element was moved together with the pointer", () => {
    const before = [rectangleItem("a")];
    const after = [rectangleItem("a", { x_start: 25, x_end: 124 })];
    expect(movedBy(before, after, "a")).toEqual({ x: 5, y: 0 });
    expect(movedBy(before, [], "a")).toEqual({ x: 0, y: 0 });
  });
});
