import { describe, expect, it } from "vitest";
import fixture from "../../tests/fixtures/insertion_places.json";
import {
  insertionSlot,
  type InsertionSlot,
  type Marker,
} from "./insertion-slot";
import { containerItem, textItem } from "./test-support";
import type { ContainerItem, ItemBounds, StudioItem } from "./types";

/**
 * The fixture says where the layout engine puts an element at every place in the order
 * (`tests/test_insertion_places.py`). A marker has to be right beside that.
 */

/** A marker is in the middle of a gap, or in the space that is free between two lines. */
const NEAR = 10;
/** The steps in which the pointer goes over a layout. Down to 6 they find the same places. */
const STEP = 12;

type Layout = (typeof fixture.layouts)[number];
type Frames = Record<string, ItemBounds>;

const frameOf = ([x, y, width, height]: number[]): ItemBounds => ({
  x,
  y,
  width,
  height,
});

const containerOf = ({ rules, children }: Layout): ContainerItem =>
  containerItem("box", children as StudioItem[], {
    layoutRules: rules as ContainerItem["layoutRules"],
  });

const framesOf = ({ frames }: Layout): Frames =>
  Object.fromEntries(
    Object.entries(frames).map(([id, frame]) => [id, frameOf(frame)])
  );

const layoutNamed = (name: string): Layout => {
  const layout = fixture.layouts.find((one) => one.name === name);
  if (!layout) throw new Error(`No layout ${name}`);
  return layout;
};

const boxOf = ({ x, y, length, isVertical }: Marker): ItemBounds => ({
  x,
  y,
  width: isVertical ? 0 : length,
  height: isVertical ? length : 0,
});

const gapBetween = (one: ItemBounds, other: ItemBounds): number =>
  Math.hypot(
    Math.max(one.x - other.x - other.width, other.x - one.x - one.width, 0),
    Math.max(one.y - other.y - other.height, other.y - one.y - one.height, 0)
  );

/** How many of the others that are shown come before the place. */
const placeOf = (
  { beside }: InsertionSlot,
  container: ContainerItem,
  item: StudioItem
): number => {
  if (beside?.edge !== "after") return 0;
  const others = container.children.filter(
    ({ id, hidden }) => !hidden && id !== item.id
  );
  return others.findIndex(({ id }) => id === beside.id) + 1;
};

/** Every place that the pointer finds for an element, with the first marker for it. */
const placesFound = (
  container: ContainerItem,
  item: ContainerItem,
  frames: Frames
): Map<number, Marker> => {
  const found = new Map<number, Marker>();
  const { width, height } = item;
  for (let y = 40; y <= 300; y += STEP) {
    for (let x = 100; x <= 800; x += STEP) {
      const arriving = { item, size: { width, height } };
      const slot = insertionSlot(container, arriving, frames, { x, y });
      if (!slot) continue;
      const place = placeOf(slot, container, item);
      if (!found.has(place)) found.set(place, slot.marker);
    }
  }
  return found;
};

/** What a marker says about a place that the layout engine does not. */
const wrongMarkers = (found: Map<number, Marker>, real: number[][]): string[] =>
  [...found].flatMap(([place, marker]) => {
    const isNear = gapBetween(boxOf(marker), frameOf(real[place])) <= NEAR;
    return isNear
      ? []
      : [`${place}: ${JSON.stringify(marker)}, really ${real[place]}`];
  });

/** Lines that fill up again once an element has left them, so its place moves as well. */
const REFLOWING = [
  "row with space between",
  "wrapped row",
  "wrapped row with stretched lines",
  "grid with spans",
];

describe("the place in a layout under the pointer", () => {
  it.each(fixture.layouts.map((layout) => [layout.name, layout] as const))(
    "is where the backend puts a new element: %s",
    (_name, layout) => {
      const container = containerOf(layout);
      const frames = framesOf(layout);
      for (const [size, real] of Object.entries(layout.added)) {
        const item = fixture.new[size as keyof typeof fixture.new];
        const found = placesFound(container, item as ContainerItem, frames);
        expect(wrongMarkers(found, real), size).toEqual([]);
        if (size !== "small") continue;
        const places = [...found.keys()].sort((one, other) => one - other);
        expect(places).toEqual([...real.keys()]);
      }
    }
  );

  it.each(
    fixture.layouts
      .filter(({ name }) => !REFLOWING.includes(name))
      .map((layout) => [layout.name, layout] as const)
  )("is where the backend puts one that is in there: %s", (_name, layout) => {
    const container = containerOf(layout);
    const frames = framesOf(layout);
    for (const [id, real] of Object.entries(layout.moved)) {
      const item = container.children.find((child) => child.id === id);
      const found = placesFound(container, item as ContainerItem, frames);
      expect(wrongMarkers(found, real), id).toEqual([]);
      expect(found.size, id).toBeGreaterThan(0);
    }
  });

  const slotAt = (
    container: ContainerItem,
    item: StudioItem,
    frames: Frames,
    x: number,
    y: number
  ): InsertionSlot | undefined =>
    insertionSlot(
      container,
      { item, size: { width: 20, height: 20 } },
      frames,
      { x, y }
    );

  it("is none where the element is already", () => {
    const layout = layoutNamed("row");
    const container = containerOf(layout);
    const [first, second] = container.children;
    const frames = framesOf(layout);
    const { x, y } = frames[second.id];
    expect(slotAt(container, second, frames, x + 20, y + 20)).toBeUndefined();
    // Directly beside it are the places that it has already.
    expect(slotAt(container, second, frames, x - 4, y)).toBeUndefined();
    expect(slotAt(container, first, frames, x + 80, y)?.beside).toEqual({
      id: second.id,
      edge: "after",
    });
  });

  it("goes over a wrapped row line by line", () => {
    const layout = layoutNamed("wrapped row");
    const container = containerOf(layout);
    const frames = framesOf(layout);
    const besideAt = (x: number, y: number): string | undefined =>
      slotAt(container, textItem("new"), frames, x, y)?.beside?.id;
    // The end of the first line, and the beginning of the second one.
    expect(besideAt(440, 60)).toBe("item-3");
    expect(besideAt(256, 150)).toBe("item-4");
  });

  it("follows the rows of the picture when a grid needs more than it asks for", () => {
    const layout = layoutNamed("grid with fewer rows than it needs");
    const container = containerOf(layout);
    const frames = framesOf(layout);
    const { x, y, height } = frames["item-3"];
    // Two rows alone would share the height, and the second one would begin lower.
    expect(slotAt(container, textItem("new"), frames, x + 1, y + 2)).toEqual({
      beside: { id: "item-2", edge: "after" },
      marker: { x, y, length: height, isVertical: true },
    });
  });

  const box = { x: 100, y: 40, width: 200, height: 100 };
  const emptyWith = (
    layoutRules: ContainerItem["layoutRules"],
    children: StudioItem[] = []
  ): ContainerItem => containerItem("box", children, { layoutRules });

  it.each([
    [
      { display: "flex", padding: 10 },
      { x: 110, y: 50, isVertical: true },
    ],
    [
      { display: "flex", padding: 10, justify: "center" },
      { x: 200, y: 50, isVertical: true },
    ],
    [
      { display: "flex", padding: 10, justify: "end" },
      { x: 290, y: 50, isVertical: true },
    ],
    [
      { display: "flex", direction: "column" },
      { x: 100, y: 40, isVertical: false },
    ],
    [
      { display: "grid", columns: 2 },
      { x: 100, y: 40, isVertical: true },
    ],
    [
      { display: "masonry", columns: 2 },
      { x: 100, y: 40, isVertical: false },
    ],
  ] as const)("is the beginning of an empty container: %o", (rules, marker) => {
    const container = emptyWith(rules as ContainerItem["layoutRules"]);
    const slot = slotAt(container, textItem("new"), { box }, 250, 120);
    expect(slot?.beside).toBeUndefined();
    expect(slot?.marker).toMatchObject(marker);
  });

  it("counts what is hidden, by hand or by a template, but does not look for it", () => {
    const hidden = { ...textItem("hidden"), hidden: true };
    const container = emptyWith({ display: "flex" }, [
      hidden,
      textItem("by-template"),
      textItem("shown"),
    ]);
    const shown = { x: 100, y: 40, width: 50, height: 100 };
    const besideAt = (x: number): InsertionSlot["beside"] =>
      slotAt(container, textItem("new"), { box, shown }, x, 60)?.beside;
    expect(besideAt(102)).toEqual({ id: "hidden", edge: "before" });
    expect(besideAt(160)).toEqual({ id: "shown", edge: "after" });
  });

  it("is below a last row of a grid that nothing fills", () => {
    const short = {
      ...containerItem("short"),
      layoutRules: { h: 30, span: 2 },
    };
    const container = emptyWith({ display: "grid", columns: 2, gap: 6 }, [
      short as StudioItem,
    ]);
    const frames = { box, short: { x: 100, y: 40, width: 200, height: 30 } };
    const slot = slotAt(container, textItem("new"), frames, 150, 136);
    expect(slot).toEqual({
      beside: { id: "short", edge: "after" },
      marker: { x: 100, y: 140, length: 97, isVertical: false },
    });
  });

  it("is none while nobody knows where the container is", () => {
    const container = emptyWith({ display: "flex" });
    expect(slotAt(container, textItem("new"), {}, 150, 60)).toBeUndefined();
  });
});
