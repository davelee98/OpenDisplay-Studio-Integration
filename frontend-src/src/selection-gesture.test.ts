import { describe, expect, it } from "vitest";
import {
  boxBetween,
  marqueeSelection,
  moveSelection,
  placedBox,
  snapTargetsFor,
  moveTargets,
  resizeWithSnapping,
  selectableIds,
  selectionBox,
} from "./selection-gesture";
import {
  circleItem,
  containerItem,
  dashboardWith,
  primitiveDefinitions,
  rectangleItem,
  textItem,
  widgetItem,
} from "./test-support";
import { locate, withOffsets } from "./tree";
import type { ItemBounds, StudioItem } from "./types";

const nothingMeasured = () => undefined;

const rectangleLeft = (item: StudioItem | undefined): number | undefined => {
  if (item?.kind !== "primitive" || !("x_start" in item.primitive)) {
    return undefined;
  }
  return item.primitive.x_start;
};

describe("moveSelection", () => {
  it("moves one item by the distance dragged, snapped to the grid", () => {
    const dashboard = dashboardWith([rectangleItem("box")], { snapSize: 10 });
    const targets = moveTargets(
      dashboard,
      ["box"],
      nothingMeasured,
      primitiveDefinitions
    );

    const [moved] = moveSelection(targets, "box", 33, 0, dashboard, true);

    expect(rectangleLeft(moved)).toBe(50);
  });

  it("moves every selected item by the same distance as the main one", () => {
    const dashboard = dashboardWith([rectangleItem("a"), circleItem("b")], {
      snapSize: 10,
    });
    const targets = moveTargets(
      dashboard,
      ["a", "b"],
      nothingMeasured,
      primitiveDefinitions
    );

    const moved = moveSelection(targets, "a", 33, 0, dashboard, true);

    const circle = moved[1];
    expect(rectangleLeft(moved[0])).toBe(50);
    expect(
      circle?.kind === "primitive" && "x" in circle.primitive
        ? circle.primitive.x
        : undefined
    ).toBe(130);
  });

  it("stops the main item one length outside the working area, and the others with it", () => {
    const dashboard = dashboardWith([rectangleItem("a"), rectangleItem("b")]);
    const targets = moveTargets(
      dashboard,
      ["a", "b"],
      nothingMeasured,
      primitiveDefinitions
    );

    const moved = moveSelection(targets, "a", -500, 0, dashboard, false);

    expect(rectangleLeft(moved[0])).toBe(-100);
    expect(rectangleLeft(moved[1])).toBe(-100);
  });

  it("leaves a locked item where it is while the rest move", () => {
    const dashboard = dashboardWith([
      rectangleItem("a"),
      { ...rectangleItem("b"), locked: true },
    ]);
    const targets = moveTargets(
      dashboard,
      ["a", "b"],
      nothingMeasured,
      primitiveDefinitions
    );

    const moved = moveSelection(targets, "a", 10, 0, dashboard, false);

    expect(rectangleLeft(moved[0])).toBe(30);
    expect(rectangleLeft(moved[1])).toBe(20);
  });

  it("moves an item inside a container in the container's own coordinates", () => {
    const dashboard = dashboardWith([
      containerItem("box", [rectangleItem("inside")], { x: 100, y: 50 }),
    ]);
    const targets = moveTargets(
      dashboard,
      ["inside"],
      nothingMeasured,
      primitiveDefinitions
    );

    const [moved] = moveSelection(targets, "inside", 15, 0, dashboard, false);

    expect(rectangleLeft(moved)).toBe(35);
  });

  it("moves a container without touching its children", () => {
    const dashboard = dashboardWith([
      containerItem("box", [rectangleItem("inside")], { x: 100, y: 50 }),
    ]);
    const targets = moveTargets(
      dashboard,
      ["box"],
      nothingMeasured,
      primitiveDefinitions
    );

    const [moved] = moveSelection(targets, "box", 20, 10, dashboard, false);

    expect(moved).toMatchObject({ x: 120, y: 60 });
    expect(
      moved?.kind === "container" && rectangleLeft(moved.children[0])
    ).toBe(20);
  });

  it("does nothing when the main item is not among the targets", () => {
    const dashboard = dashboardWith([rectangleItem("a")]);
    const targets = moveTargets(
      dashboard,
      ["a"],
      nothingMeasured,
      primitiveDefinitions
    );

    expect(moveSelection(targets, "missing", 5, 5, dashboard, false)).toEqual(
      []
    );
  });
});

describe("selectionBox", () => {
  it("is one box around the selected items on the display", () => {
    const dashboard = dashboardWith([
      textItem("free"),
      containerItem("box", [rectangleItem("inside")], { x: 100, y: 50 }),
    ]);

    const box = selectionBox(dashboard, ["inside", "box"], nothingMeasured);

    expect(box).toEqual({ x: 100, y: 50, width: 200, height: 120 });
  });

  it("is undefined when nothing is selected", () => {
    expect(selectionBox(dashboardWith(), [], nothingMeasured)).toBeUndefined();
  });
});

describe("marqueeSelection", () => {
  const dashboard = () =>
    dashboardWith([
      rectangleItem("a"),
      circleItem("b"),
      containerItem("box", [textItem("inside")], { x: 200, y: 200 }),
    ]);

  it("selects what the marquee touches, groups and containers as one item", () => {
    const ids = marqueeSelection(
      dashboard(),
      { x: 90, y: 60, width: 130, height: 160 },
      undefined,
      nothingMeasured
    );

    expect(ids).toEqual(["a", "b", "box"]);
  });

  it("does not select what the marquee misses", () => {
    const ids = marqueeSelection(
      dashboard(),
      { x: 300, y: 0, width: 20, height: 20 },
      undefined,
      nothingMeasured
    );

    expect(ids).toEqual([]);
  });

  it("does not select an item that is hidden", () => {
    const hidden = dashboardWith([{ ...rectangleItem("a"), hidden: true }]);

    expect(
      marqueeSelection(
        hidden,
        { x: 0, y: 0, width: 400, height: 300 },
        undefined,
        nothingMeasured
      )
    ).toEqual([]);
  });

  it("works on the children of the group that was entered", () => {
    const grouped = dashboardWith([
      rectangleItem("outside"),
      containerItem("group", [textItem("one"), textItem("two")], {
        x: 100,
        y: 100,
        grouped: true,
      }),
    ]);

    const ids = marqueeSelection(
      grouped,
      { x: 0, y: 0, width: 400, height: 300 },
      "group",
      nothingMeasured
    );

    expect(ids).toEqual(["one", "two"]);
    expect(locate(grouped.items, "one")?.parent?.id).toBe("group");
  });
});

describe("selectableIds", () => {
  const items = [
    rectangleItem("a"),
    { ...rectangleItem("hidden"), hidden: true },
    { ...circleItem("locked"), locked: true },
    containerItem("group", [textItem("one"), textItem("two")], {
      grouped: true,
    }),
  ];

  it("are those directly on the display, the lowest layer first", () => {
    expect(selectableIds(dashboardWith(items), undefined)).toEqual([
      "a",
      "locked",
      "group",
    ]);
  });

  it("are the elements of the group that was entered", () => {
    expect(selectableIds(dashboardWith(items), "group")).toEqual([
      "one",
      "two",
    ]);
  });

  it("are none in a group that is hidden, itself or with what is around it", () => {
    const group = (hidden: boolean): StudioItem =>
      containerItem("group", [rectangleItem("one")], { grouped: true, hidden });
    const around = containerItem("around", [group(false)], { hidden: true });

    for (const item of [group(true), around]) {
      const dashboard = dashboardWith([item]);
      expect(selectableIds(dashboard, "group")).toEqual([]);
      const everywhere = { x: 0, y: 0, width: 400, height: 300 };
      expect(
        marqueeSelection(dashboard, everywhere, "group", nothingMeasured)
      ).toEqual([]);
    }
  });

  it("are none on an empty display", () => {
    expect(selectableIds(dashboardWith(), undefined)).toEqual([]);
  });
});

/** What the backend placed: the frames of the items, by id. */
const framesOf =
  (frames: Record<string, ItemBounds>) =>
  (item: StudioItem): ItemBounds | undefined =>
    frames[item.id];

const row = (children: StudioItem[], hidden = false) =>
  containerItem("row", children, {
    x: 100,
    y: 50,
    hidden,
    layoutRules: { display: "flex" },
  });

const frame: ItemBounds = { x: 130, y: 60, width: 40, height: 30 };

/** Where the overlay draws an item, and nothing where it draws none. */
const boxOf = (
  items: StudioItem[],
  id: string,
  frames: Record<string, ItemBounds>
): ItemBounds | undefined => {
  const placed = withOffsets(items).find((entry) => entry.item.id === id);
  if (!placed) throw new Error(`No item ${id}`);
  return placedBox(placed, framesOf(frames));
};

describe("placedBox", () => {
  it.each([
    ["a primitive", rectangleItem("inside")],
    ["a text", textItem("inside")],
    ["an Inklet", widgetItem("inside")],
    ["a container", containerItem("inside")],
    ["an automatic container", { ...row([]), id: "inside" }],
  ])("is the backend's frame for %s in an automatic container", (_, item) => {
    expect(boxOf([row([item])], "inside", { inside: frame })).toEqual(frame);
  });

  it("is the backend's frame at any depth below an automatic container", () => {
    const items = [row([containerItem("wrapper", [rectangleItem("deep")])])];

    expect(boxOf(items, "deep", { deep: frame })).toEqual(frame);
  });

  it("is nothing while the backend has no frame for an arranged item", () => {
    expect(boxOf([row([rectangleItem("inside")])], "inside", {})).toBe(
      undefined
    );
  });

  it("is nothing as soon as an arranged item or a container above it is hidden", () => {
    const hidden = { ...rectangleItem("inside"), hidden: true };
    const frames = { inside: frame };

    expect(boxOf([row([hidden])], "inside", frames)).toBe(undefined);
    expect(
      boxOf([row([rectangleItem("inside")], true)], "inside", frames)
    ).toBe(undefined);
  });

  it("follows the fields of the outermost automatic container", () => {
    expect(boxOf([row([])], "row", { row: frame })).toEqual({
      x: 100,
      y: 50,
      width: 200,
      height: 120,
    });
  });

  it("keeps the box of a hidden item in an absolute container", () => {
    const hidden = { ...rectangleItem("inside"), hidden: true };
    const items = [containerItem("box", [hidden], { x: 100, y: 50 })];

    expect(boxOf(items, "inside", {})).toEqual({
      x: 120,
      y: 80,
      width: 100,
      height: 50,
    });
  });
});

describe("selecting in an automatic container", () => {
  const children = [rectangleItem("a"), rectangleItem("b"), textItem("gone")];
  const dashboard = dashboardWith([row(children)]);
  const frames = {
    a: { x: 0, y: 0, width: 50, height: 20 },
    b: { x: 300, y: 200, width: 0, height: 20 },
  };
  const everywhere = { x: -10, y: -10, width: 500, height: 400 };

  it("touches the frames of the backend, not the stored places", () => {
    const touched = (marquee: ItemBounds) =>
      marqueeSelection(dashboard, marquee, "row", framesOf(frames));

    expect(touched({ x: 0, y: 0, width: 10, height: 10 })).toEqual(["a"]);
    expect(touched({ x: 120, y: 80, width: 60, height: 40 })).toEqual([]);
  });

  it("does not touch what has no size or no frame", () => {
    expect(
      marqueeSelection(dashboard, everywhere, "row", framesOf(frames))
    ).toEqual(["a"]);
  });

  it("touches an item again once it has a size", () => {
    const grown = { ...frames, b: { ...frames.b, width: 1 } };

    expect(
      marqueeSelection(dashboard, everywhere, "row", framesOf(grown))
    ).toEqual(["a", "b"]);
  });

  it("draws the box of a selection around what is placed", () => {
    const boxAround = (ids: string[]) =>
      selectionBox(dashboard, ids, framesOf(frames));

    expect(boxAround(["a", "gone"])).toEqual(frames.a);
    expect(boxAround(["gone"])).toBeUndefined();
  });
});

describe("boxBetween", () => {
  it("is the same box whichever way it was dragged", () => {
    const expected = { x: 10, y: 20, width: 30, height: 40 };

    expect(boxBetween({ x: 10, y: 20 }, { x: 40, y: 60 })).toEqual(expected);
    expect(boxBetween({ x: 40, y: 60 }, { x: 10, y: 20 })).toEqual(expected);
  });
});

describe("snapping a circle to the centre of the canvas", () => {
  it("leaves whole-pixel coordinates, which the backend accepts", () => {
    const dashboard = dashboardWith([circleItem("c")], {
      width: 480,
      height: 800,
    });
    const targets = moveTargets(
      dashboard,
      ["c"],
      () => undefined,
      primitiveDefinitions
    );
    const snap = snapTargetsFor(dashboard, ["c"], "c", () => undefined);

    // The circle starts centred on (100, 100); drag its centre to about the canvas centre.
    const items = moveSelection(targets, "c", 139, 301, dashboard, true, snap);

    const circle = items[0];
    if (circle.kind !== "primitive" || circle.primitive.type !== "circle") {
      throw new Error("Expected a circle");
    }
    expect(Number.isInteger(circle.primitive.x)).toBe(true);
    expect(Number.isInteger(circle.primitive.y)).toBe(true);
    expect(Math.abs(circle.primitive.x - 240)).toBeLessThanOrEqual(1);
    expect(Math.abs(circle.primitive.y - 400)).toBeLessThanOrEqual(1);
  });
});

describe("resizeWithSnapping", () => {
  const parent = { x: 0, y: 0, width: 400, height: 300 };
  const options = { snapEnabled: true };

  const rightEdge = (item: StudioItem): number | undefined => {
    if (item.kind !== "primitive" || !("x_end" in item.primitive)) {
      return undefined;
    }
    return item.primitive.x_end;
  };

  it("pulls the dragged edge onto the edge of a sibling and reports the guide", () => {
    // The rectangle spans x 20..119; a sibling's left edge is at 163.
    const dashboard = dashboardWith([rectangleItem("r")], { snapSize: 1 });
    const targets = {
      siblings: [{ x: 163, y: 200, width: 40, height: 40 }],
      parent,
    };

    const resized = resizeWithSnapping(
      rectangleItem("r"),
      "e",
      false,
      { dx: 42, dy: 0 },
      dashboard,
      options,
      targets
    );

    // The box now ends on the line 163; its last pixel, `x_end`, is the one before it.
    expect(rightEdge(resized.item)).toBe(162);
    expect(resized.guides.some((guide) => guide.position === 163)).toBe(true);
  });

  it("leaves the edge where the pointer put it when nothing is within reach", () => {
    const dashboard = dashboardWith([rectangleItem("r")], { snapSize: 1 });
    const targets = {
      siblings: [{ x: 300, y: 200, width: 40, height: 40 }],
      parent,
    };

    const resized = resizeWithSnapping(
      rectangleItem("r"),
      "e",
      false,
      { dx: 42, dy: 0 },
      dashboard,
      options,
      targets
    );

    expect(rightEdge(resized.item)).toBe(161);
    expect(resized.guides).toEqual([]);
  });

  it("does not pull when snapping is off", () => {
    const dashboard = dashboardWith([rectangleItem("r")], { snapSize: 1 });
    const targets = {
      siblings: [{ x: 163, y: 200, width: 40, height: 40 }],
      parent,
    };

    const resized = resizeWithSnapping(
      rectangleItem("r"),
      "e",
      false,
      { dx: 42, dy: 0 },
      dashboard,
      { snapEnabled: false },
      targets
    );

    expect(rightEdge(resized.item)).toBe(161);
  });
});
