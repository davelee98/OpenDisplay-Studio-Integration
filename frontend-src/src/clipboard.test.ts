import { describe, expect, it } from "vitest";
import {
  besideOthers,
  COPY_OFFSET,
  copyItems,
  duplicateItems,
  pasteIntoLayout,
  pasteItems,
  pasteNeedsPlaces,
  pasteTarget,
  withPlaces,
} from "./clipboard";
import { itemBounds } from "./geometry";
import { nudgeItems } from "./nudge";
import {
  circleItem,
  containerItem,
  dashboardWith,
  primitiveDefinitions,
  rectangleItem,
  textItem,
  widgetItem,
} from "./test-support";
import { allItems, bringToFront, locate, sendToBack, stepItems } from "./tree";
import type { ContainerItem, Dashboard, StudioItem } from "./types";

const ids = (items: StudioItem[]) => items.map((item) => item.id);

const textAt = (item: StudioItem | undefined) =>
  item?.kind === "primitive" && "x" in item.primitive
    ? { x: item.primitive.x, y: item.primitive.y }
    : undefined;

const sample = (): Dashboard =>
  dashboardWith([
    textItem("a"),
    containerItem("panel", [textItem("inside")], { x: 100, y: 50 }),
    textItem("b"),
  ]);

describe("copyItems", () => {
  it("keeps an Inklet's fallback size through paste and duplicate", () => {
    const item = widgetItem();
    const fallbackSize = { width: 120, height: 70 };
    item.widget.fallbackSize = fallbackSize;
    const dashboard = dashboardWith([item]);

    const data = copyItems(dashboard, [item.id]);
    const pasted = pasteItems(
      dashboard,
      data,
      {},
      { delta: { x: 1, y: 1 } },
      primitiveDefinitions
    );
    const duplicate = duplicateItems(
      dashboard,
      [item.id],
      primitiveDefinitions
    );

    expect([...pasted, ...duplicate]).toHaveLength(2);
    for (const id of [...pasted, ...duplicate]) {
      expect(locate(dashboard.items, id)?.item).toMatchObject({
        widget: { fallbackSize },
      });
    }
  });

  it("copies an element with its position on the display", () => {
    const data = copyItems(sample(), ["inside"]);

    expect(ids(data.items)).toEqual(["inside"]);
    expect(textAt(data.items[0])).toEqual({ x: 110, y: 60 });
  });

  it("copies a container with everything in it, once", () => {
    const data = copyItems(sample(), ["panel", "inside"]);

    expect(ids(data.items)).toEqual(["panel"]);
    const panel = data.items[0];
    expect(panel?.kind === "container" && ids(panel.children)).toEqual([
      "inside",
    ]);
  });

  it("keeps the drawing order, whatever order the elements were selected in", () => {
    expect(ids(copyItems(sample(), ["b", "a"]).items)).toEqual(["a", "b"]);
  });

  it("does not change the dashboard", () => {
    const dashboard = sample();
    const before = structuredClone(dashboard);

    copyItems(dashboard, ["a", "panel"]);

    expect(dashboard).toEqual(before);
  });
});

describe("pasteTarget", () => {
  it("is the selected plain container", () => {
    expect(pasteTarget(sample(), ["panel"])).toEqual({ parentId: "panel" });
  });

  it("is next to the selected element, in its container", () => {
    expect(pasteTarget(sample(), ["inside"])).toEqual({
      parentId: "panel",
      afterId: "inside",
    });
    expect(pasteTarget(sample(), ["a"])).toEqual({
      parentId: undefined,
      afterId: "a",
    });
  });

  it("is next to a selected group, not inside it", () => {
    const dashboard = dashboardWith([
      containerItem("g", [], { grouped: true }),
    ]);

    expect(pasteTarget(dashboard, ["g"])).toEqual({
      parentId: undefined,
      afterId: "g",
    });
  });

  it("is the top level when nothing is selected", () => {
    expect(pasteTarget(sample(), [])).toEqual({});
  });
});

describe("pasteItems", () => {
  it("adds copies with new ids and names, moved by the offset", () => {
    const dashboard = sample();
    const data = copyItems(dashboard, ["a"]);

    const [id] = pasteItems(
      dashboard,
      data,
      {},
      {
        delta: { x: COPY_OFFSET, y: COPY_OFFSET },
      },
      primitiveDefinitions
    );

    const pasted = locate(dashboard.items, id ?? "")?.item;
    expect(id).not.toBe("a");
    expect(pasted?.name).toBe("text_4");
    expect(textAt(pasted)).toEqual({ x: 18, y: 18 });
    expect(dashboard.items.at(-1)?.id).toBe(id);
  });

  it("puts copies directly above the selected element", () => {
    const dashboard = sample();
    const data = copyItems(dashboard, ["a"]);

    pasteItems(
      dashboard,
      data,
      { afterId: "a" },
      { delta: { x: 8, y: 8 } },
      primitiveDefinitions
    );

    expect(dashboard.items.map((item) => item.name)).toEqual([
      "a",
      "text_4",
      "panel",
      "b",
    ]);
  });

  it("puts copies inside a container, in its own coordinates, keeping the place on the display", () => {
    const dashboard = sample();
    const data = copyItems(dashboard, ["a"]);

    const [id] = pasteItems(
      dashboard,
      data,
      { parentId: "panel" },
      {
        delta: { x: 0, y: 0 },
      },
      primitiveDefinitions
    );

    const found = locate(dashboard.items, id ?? "");
    expect(found?.parent?.id).toBe("panel");
    expect(textAt(found?.item)).toEqual({ x: 10 - 100, y: 10 - 50 });
  });

  it("gives everything in a pasted container a new id", () => {
    const dashboard = sample();
    const data = copyItems(dashboard, ["panel"]);

    const [id] = pasteItems(
      dashboard,
      data,
      {},
      { delta: { x: 8, y: 8 } },
      primitiveDefinitions
    );

    const known = allItems(dashboard.items).map((item) => item.id);
    expect(new Set(known).size).toBe(known.length);
    const copy = locate(dashboard.items, id ?? "")?.item;
    expect(copy?.kind === "container" && copy.children).toHaveLength(1);
  });

  it("puts the box of the copies at a point for Paste Here", () => {
    const dashboard = sample();
    const data = copyItems(dashboard, ["a", "b"]);

    const pasted = pasteItems(
      dashboard,
      data,
      {},
      {
        anchor: { x: 300, y: 200 },
      },
      primitiveDefinitions
    );

    expect(textAt(locate(dashboard.items, pasted[0] ?? "")?.item)).toEqual({
      x: 300,
      y: 200,
    });
  });

  it("can be pasted into another dashboard", () => {
    const source = sample();
    const target = dashboardWith([circleItem("c")]);
    const data = copyItems(source, ["a"]);

    pasteItems(
      target,
      data,
      {},
      { delta: { x: 8, y: 8 } },
      primitiveDefinitions
    );

    expect(target.items).toHaveLength(2);
    expect(target.items[1]?.name).toBe("text_1");
  });

  it("pastes nothing from an empty clipboard", () => {
    expect(
      pasteItems(
        sample(),
        { items: [] },
        {},
        { delta: { x: 0, y: 0 } },
        primitiveDefinitions
      )
    ).toEqual([]);
  });
});

describe("duplicateItems", () => {
  it("puts a copy directly above the original, offset, and returns its id", () => {
    const dashboard = sample();

    const [id] = duplicateItems(dashboard, ["a"], primitiveDefinitions);

    expect(dashboard.items.map((item) => item.name)).toEqual([
      "a",
      "text_4",
      "panel",
      "b",
    ]);
    expect(textAt(locate(dashboard.items, id ?? "")?.item)).toEqual({
      x: 18,
      y: 18,
    });
  });

  it("keeps a copy in the container of its original, in the same coordinates", () => {
    const dashboard = sample();

    const [id] = duplicateItems(dashboard, ["inside"], primitiveDefinitions);

    const found = locate(dashboard.items, id ?? "");
    expect(found?.parent?.id).toBe("panel");
    expect(textAt(found?.item)).toEqual({ x: 18, y: 18 });
  });

  it("copies every selected element, each next to its own original", () => {
    const dashboard = sample();

    const copies = duplicateItems(dashboard, ["a", "b"], primitiveDefinitions);

    expect(copies).toHaveLength(2);
    expect(dashboard.items).toHaveLength(5);
  });
});

describe("copies in an automatic container", () => {
  const FLEX = { display: "flex" } as const;
  const GRID = { display: "grid", columns: 2 } as const;
  const listed = (dashboard: Dashboard, id: string): StudioItem[] => {
    const item = locate(dashboard.items, id)?.item;
    return item?.kind === "container" ? item.children : [];
  };
  const layouts = (): Dashboard =>
    dashboardWith([
      containerItem(
        "row",
        [
          { ...textItem("a"), layoutRules: { w: 40, grow: 2 } },
          { ...textItem("hidden"), hidden: true },
          textItem("b"),
        ],
        { layoutRules: FLEX }
      ),
      containerItem("grid", [textItem("c")], { layoutRules: GRID }),
      containerItem("plain", [], { x: 20, y: 30 }),
      widgetItem("clock"),
    ]);
  const pasted = (dashboard: Dashboard, copied: string[], selected: string) => {
    const target = pasteTarget(dashboard, [selected]);
    const data = copyItems(dashboard, copied);
    expect(pasteNeedsPlaces(dashboard, data, target)).toBe(false);
    return pasteIntoLayout(dashboard, data, target, primitiveDefinitions);
  };

  it("go after the original without an offset, and keep its rules", () => {
    const dashboard = layouts();
    const [id] = duplicateItems(dashboard, ["a"], primitiveDefinitions);
    const row = listed(dashboard, "row");
    expect(ids(row)).toEqual(["a", id, "hidden", "b"]);
    expect(row[1]).toMatchObject({ layoutRules: { w: 40, grow: 2 } });
    expect(textAt(row[1])).toEqual({ x: 10, y: 10 });
  });

  it("let a size that holds go where it is not along the direction", () => {
    const layoutRules = { w: 40, h: 20, shrink: 0 };
    const dashboard = dashboardWith([
      containerItem("row", [{ ...textItem("a"), layoutRules }], {
        layoutRules: FLEX,
      }),
      containerItem("column", [], {
        layoutRules: { ...FLEX, direction: "column" },
      }),
    ]);
    const rulesIn = (target: string) => {
      const [id] = pasted(dashboard, ["a"], target);
      return locate(dashboard.items, id)?.item.layoutRules;
    };
    expect(rulesIn("row")).toEqual(layoutRules);
    expect(rulesIn("column")).toEqual({ w: 40, h: 20 });
  });

  it("go after the selected element, or last into the selected container", () => {
    const dashboard = layouts();
    const [first] = pasted(dashboard, ["a"], "hidden");
    expect(ids(listed(dashboard, "row"))).toEqual(["a", "hidden", first, "b"]);
    expect(locate(dashboard.items, first)?.item.layoutRules).toEqual({
      w: 40,
      grow: 2,
    });
    const [last] = pasted(dashboard, ["a"], "grid");
    expect(ids(listed(dashboard, "grid"))).toEqual(["c", last]);
  });

  it("get their drawn size when they come from outside", () => {
    const dashboard = layouts();
    const [inRow] = pasted(dashboard, ["clock"], "row");
    const [inGrid] = pasted(dashboard, ["clock"], "grid");
    const rules = (id: string) => locate(dashboard.items, id)?.item.layoutRules;
    expect(rules(inRow)).toEqual({ w: 200, h: 100 });
    expect(rules(inGrid)).toEqual({ h: 100 });
  });

  it("are all left out when one of them cannot be there", () => {
    const dashboard = layouts();
    const driven = { ...textItem("driven"), expressions: { x: "{{ 1 }}" } };
    dashboard.items.push(driven);
    const before = structuredClone(dashboard);
    expect(pasted(dashboard, ["clock", "driven"], "row")).toEqual([]);
    expect(dashboard).toEqual(before);
  });

  it("need the place of the original to go anywhere else", () => {
    const dashboard = layouts();
    const data = copyItems(dashboard, ["b", "clock"]);
    const top = { parentId: undefined };
    const plain = { parentId: "plain" };
    expect(pasteNeedsPlaces(dashboard, data, top)).toBe(true);
    expect(pasteNeedsPlaces(dashboard, data, plain)).toBe(true);
    const free = copyItems(dashboard, ["clock"]);
    expect(pasteNeedsPlaces(dashboard, free, plain)).toBe(false);

    const placed = withPlaces(data, {
      bounds: { row: { x: 100, y: 50, width: 200, height: 120 } },
      freed: [
        {
          container: containerItem("row", [textItem("b")]) as ContainerItem,
          changed: [],
        },
      ],
    });
    expect(textAt(placed.items[0])).toEqual({ x: 110, y: 60 });
    expect(placed.items[1]).toMatchObject({ frame: { x: 10, y: 10 } });
    expect(placed.source).toBeUndefined();
    const delta = { x: COPY_OFFSET, y: COPY_OFFSET };
    const [id] = pasteItems(
      dashboard,
      placed,
      plain,
      { delta },
      primitiveDefinitions
    );
    expect(textAt(locate(dashboard.items, id)?.item)).toEqual({ x: 98, y: 38 });
  });

  it("land in an absolute container where a layout has put that", () => {
    const inside = containerItem("inside", [], { x: 3, y: 4 });
    const dashboard = dashboardWith([
      containerItem("row", [inside], { layoutRules: FLEX }),
      textItem("a"),
    ]);
    const data = copyItems(dashboard, ["a"]);
    const target = { parentId: "inside" };
    expect(pasteNeedsPlaces(dashboard, data, target)).toBe(true);
    const bounds = { inside: { x: 200, y: 60, width: 20, height: 20 } };
    const delta = { x: 0, y: 0 };
    const [id] = pasteItems(
      dashboard,
      data,
      target,
      { delta },
      primitiveDefinitions,
      bounds
    );
    expect(textAt(locate(dashboard.items, id)?.item)).toEqual({
      x: 10 - 200,
      y: 10 - 60,
    });
  });

  it("stay where the backend accepts them, each on its own", () => {
    const dashboard = dashboardWith([
      containerItem("plain", [], { x: 20, y: 30 }),
    ]);
    const { width, height } = dashboard.display;
    const child = textItem("child");
    const far = containerItem("far", [child], { x: width * 5, y: 40 });
    const label = textItem("label");
    label.primitive = { ...label.primitive, x: width * 5, y: height * 5 };
    const data = { items: [far, label, widgetItem("near")] };
    for (const parentId of [undefined, "plain"]) {
      const target = { parentId };
      const pastedIds = pasteItems(
        dashboard,
        data,
        target,
        {
          delta: { x: 0, y: 0 },
        },
        primitiveDefinitions
      );
      const [box, text, near] = pastedIds.map(
        (id) => locate(dashboard.items, id)?.item
      );
      const origin = parentId ? { x: 20, y: 30 } : { x: 0, y: 0 };
      expect(box).toMatchObject({ x: width * 2, y: 40 - origin.y });
      // What is in a container keeps its place there.
      const [inside] = box?.kind === "container" ? box.children : [];
      expect(textAt(inside)).toEqual(textAt(child));
      expect(textAt(text).x).toBeLessThanOrEqual(width * 2);
      expect(textAt(text).y).toBeLessThanOrEqual(height * 2);
      expect(near).toMatchObject({
        frame: { x: 10 - origin.x, y: 10 - origin.y },
      });
    }
  });

  it("keep their offset when a long text leaves the display", () => {
    const long = textItem("long");
    const value = "The garbage is collected on Tuesday. ".repeat(20);
    long.primitive = { ...long.primitive, value };
    const dashboard = dashboardWith([long]);
    expect(itemBounds(long).width).toBeGreaterThan(dashboard.display.width * 3);
    const delta = { x: COPY_OFFSET, y: COPY_OFFSET };
    const copies = [
      ...duplicateItems(dashboard, ["long"], primitiveDefinitions),
      ...pasteItems(
        dashboard,
        copyItems(dashboard, ["long"]),
        {},
        { delta },
        primitiveDefinitions
      ),
    ];
    for (const id of copies) {
      const copy = locate(dashboard.items, id)?.item;
      expect(textAt(copy)).toEqual({ x: 18, y: 18 });
    }
  });

  it("store a place that the backend accepts in a layout too", () => {
    const dashboard = layouts();
    const { width } = dashboard.display;
    const inklet = widgetItem("inklet");
    if (inklet.kind === "widget") inklet.frame.x = width / 2;
    const group = containerItem("group", [textItem("member")], {
      x: width / 2,
      grouped: true,
    });
    dashboard.items.push(
      containerItem("far", [inklet, group], { x: width * 2, y: 0 })
    );
    const [first, second] = pasted(dashboard, ["inklet", "group"], "row");
    expect(locate(dashboard.items, first)?.item).toMatchObject({
      frame: { x: width * 2 },
    });
    expect(locate(dashboard.items, second)?.item).toMatchObject({
      x: width * 2,
      children: [{ primitive: { x: 10, y: 10 } }],
    });
  });

  it("do not leave what the backend accepts when one is duplicated", () => {
    const start = dashboardWith([]);
    const x = start.display.width * 2;
    start.items.push(containerItem("edge", [], { x, y: 0 }));
    const [id] = duplicateItems(start, ["edge"], primitiveDefinitions);
    expect(locate(start.items, id)?.item).toMatchObject({ x, y: COPY_OFFSET });
  });

  it("move one place along the list, which starts with the first element", () => {
    const dashboard = layouts();
    const order = () => ids(listed(dashboard, "row"));
    stepItems(dashboard, ["b"], "up");
    expect(order()).toEqual(["a", "b", "hidden"]);
    stepItems(dashboard, ["a", "b"], "down");
    expect(order()).toEqual(["hidden", "a", "b"]);
    stepItems(dashboard, ["a", "b"], "down");
    expect(order()).toEqual(["hidden", "a", "b"]);
    // One selection in both kinds of lists goes the same way in the tree.
    stepItems(dashboard, ["b", "plain"], "up");
    expect(order()).toEqual(["hidden", "b", "a"]);
    expect(ids(dashboard.items)).toEqual(["row", "grid", "clock", "plain"]);
    bringToFront(dashboard, ["hidden"]);
    expect(order()).toEqual(["b", "a", "hidden"]);
    sendToBack(dashboard, ["a"]);
    expect(order()).toEqual(["a", "b", "hidden"]);
  });
});

describe("ordering", () => {
  const order = (dashboard: Dashboard) => ids(dashboard.items);
  const three = (): Dashboard =>
    dashboardWith([textItem("a"), textItem("b"), textItem("c"), textItem("d")]);

  it("brings elements to the front, keeping their order", () => {
    const dashboard = three();

    bringToFront(dashboard, ["b", "a"]);

    expect(order(dashboard)).toEqual(["c", "d", "a", "b"]);
  });

  it("sends elements to the back, keeping their order", () => {
    const dashboard = three();

    sendToBack(dashboard, ["c", "d"]);

    expect(order(dashboard)).toEqual(["c", "d", "a", "b"]);
  });

  it("moves an element one place up or down, and stops at the ends", () => {
    const dashboard = three();

    stepItems(dashboard, ["b"], "up");
    expect(order(dashboard)).toEqual(["a", "c", "b", "d"]);
    stepItems(dashboard, ["b"], "down");
    stepItems(dashboard, ["b"], "down");
    stepItems(dashboard, ["b"], "down");
    expect(order(dashboard)).toEqual(["b", "a", "c", "d"]);
    stepItems(dashboard, ["d"], "up");
    expect(order(dashboard)).toEqual(["b", "a", "c", "d"]);
  });

  it("moves a selection together without swapping its members with each other", () => {
    const dashboard = three();

    stepItems(dashboard, ["a", "b"], "up");

    expect(order(dashboard)).toEqual(["c", "a", "b", "d"]);
  });

  it("works inside a container", () => {
    const dashboard = dashboardWith([
      containerItem("box", [textItem("x"), textItem("y")]),
    ]);

    bringToFront(dashboard, ["x"]);

    const box = dashboard.items[0];
    expect(box?.kind === "container" && ids(box.children)).toEqual(["y", "x"]);
  });
});

describe("nudgeItems", () => {
  const area = { x: 0, y: 0, width: 400, height: 300 };
  const anyone = () => true;

  it("moves the selection by the step", () => {
    const dashboard = dashboardWith([textItem("a"), textItem("b")]);

    const moved = nudgeItems(
      dashboard,
      ["a", "b"],
      1,
      0,
      area,
      anyone,
      primitiveDefinitions
    );

    expect(moved).toBe(true);
    expect(textAt(dashboard.items[0])?.x).toBe(11);
    expect(textAt(dashboard.items[1])?.x).toBe(11);
  });

  it("lets an element hang out of the working area, by its own size at most", () => {
    const dashboard = dashboardWith([rectangleItem("r")]);

    nudgeItems(dashboard, ["r"], -500, 0, area, anyone, primitiveDefinitions);

    const rectangle = dashboard.items[0];
    expect(
      rectangle?.kind === "primitive" && "x_start" in rectangle.primitive
        ? rectangle.primitive.x_start
        : undefined
    ).toBe(-100);
  });

  it("leaves locked items and items that are pinned where they are", () => {
    const dashboard = dashboardWith([
      { ...textItem("locked"), locked: true },
      textItem("pinned"),
      textItem("free"),
    ]);

    nudgeItems(
      dashboard,
      ["locked", "pinned", "free"],
      5,
      0,
      area,
      (item) => item.id !== "pinned",
      primitiveDefinitions
    );

    expect(textAt(dashboard.items[0])?.x).toBe(10);
    expect(textAt(dashboard.items[1])?.x).toBe(10);
    expect(textAt(dashboard.items[2])?.x).toBe(15);
  });

  it("does nothing, and says so, when nothing can move", () => {
    const dashboard = dashboardWith([{ ...textItem("a"), locked: true }]);

    expect(
      nudgeItems(dashboard, ["a"], 1, 1, area, anyone, primitiveDefinitions)
    ).toBe(false);
  });
});

describe("an element that keeps its name", () => {
  const header = containerItem("header", [textItem("a")]);
  header.name = "Header";
  const data = { items: [header], keepsNames: true };
  const namesOf = (dashboard: Dashboard, pasted: string[]) => {
    const item = locate(dashboard.items, pasted[0])?.item;
    return item?.kind === "container"
      ? [item.name, ...item.children.map(({ name }) => name)]
      : [];
  };
  const paste = (dashboard: Dashboard) =>
    pasteItems(
      dashboard,
      data,
      {},
      { delta: { x: 0, y: 0 } },
      primitiveDefinitions
    );

  it("has it in the dashboard, and only what is in it is named anew", () => {
    const dashboard = dashboardWith([]);

    expect(namesOf(dashboard, paste(dashboard))).toEqual(["Header", "text_1"]);
  });

  it("gets the name of a copy when another element has it", () => {
    const dashboard = dashboardWith([]);
    paste(dashboard);

    expect(namesOf(dashboard, paste(dashboard))[0]).toBe("Header copy");
    expect(namesOf(dashboard, paste(dashboard))[0]).toBe("Header copy 2");
  });

  it("keeps it in a container that arranges its elements", () => {
    const row = containerItem("row", [], {
      layoutRules: { display: "flex", gap: 4 },
    });
    const dashboard = dashboardWith([row]);
    const pasted = pasteIntoLayout(
      dashboard,
      data,
      { parentId: "row" },
      primitiveDefinitions
    );

    expect(namesOf(dashboard, pasted)).toEqual(["Header", "text_1"]);
  });
});

describe("a template that comes to the dashboard", () => {
  const panelAt = (id: string, x: number, y: number) =>
    containerItem(id, [], { x, y });

  it("keeps the place it had when nothing starts there", () => {
    const dashboard = dashboardWith([panelAt("one", 10, 20)]);

    expect(besideOthers(dashboard, panelAt("new", 10, 21))).toEqual({
      x: 0,
      y: 0,
    });
  });

  it("goes beside the copies that are there already", () => {
    const dashboard = dashboardWith([
      panelAt("one", 10, 20),
      panelAt("two", 10 + COPY_OFFSET, 20 + COPY_OFFSET),
    ]);

    expect(besideOthers(dashboard, panelAt("new", 10, 20))).toEqual({
      x: 2 * COPY_OFFSET,
      y: 2 * COPY_OFFSET,
    });
  });

  it("goes before the element it was dropped before", () => {
    const dashboard = dashboardWith([textItem("a"), textItem("b")]);
    const [pasted] = pasteItems(
      dashboard,
      { items: [panelAt("new", 0, 0)] },
      { beforeId: "b" },
      { anchor: { x: 30, y: 40 } },
      primitiveDefinitions
    );

    expect(ids(dashboard.items)).toEqual(["a", pasted, "b"]);
    expect(locate(dashboard.items, pasted)?.item).toMatchObject({
      x: 30,
      y: 40,
    });
  });
});
