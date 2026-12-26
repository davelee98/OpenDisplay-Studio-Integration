import { describe, expect, it } from "vitest";
import {
  catalogCascadePosition,
  changeLayout,
  changeLayoutRule,
  createPrimitiveItem,
  createWidgetItem,
  makeAbsolute,
  moveLayer,
  removeItem,
  setDisplayBackground,
  setDisplayNumber,
  setItemExpression,
  setItemNumber,
  toggleItemState,
  resetPrimitiveFields,
  setPrimitiveField,
  updatePrimitiveFields,
} from "./dashboard-ops";
import { itemBounds } from "./geometry";
import { planLayoutChange, type LayoutChoice } from "./layout-controls";
import { removeMisplacedRules } from "./misplaced-rules";
import {
  circleItem,
  containerItem,
  dashboardWith,
  primitiveItem,
  rectangleItem,
  textItem,
  widgetItem,
  primitiveDefinitions,
  widgetDefinition,
} from "./test-support";
import { alignInParent } from "./align";
import { findItem } from "./tree";
import type { Binding, ContainerItem, Dashboard, StudioItem } from "./types";

const sensor = widgetDefinition("sensor-card");

describe("setItemNumber", () => {
  it("moves a rectangle while keeping its size, up to the far edge of the working area", () => {
    const dashboard = dashboardWith([rectangleItem("r")]);
    setItemNumber(dashboard, "r", "x", 1000, primitiveDefinitions);
    expect(itemBounds(dashboard.items[0])).toMatchObject({
      x: 400,
      width: 100,
    });
  });

  it("sizes a widget beyond the canvas, up to twice the display", () => {
    const dashboard = dashboardWith([widgetItem("w")]);

    setItemNumber(dashboard, "w", "width", 600, primitiveDefinitions);
    expect(itemBounds(dashboard.items[0]).width).toBe(600);

    setItemNumber(dashboard, "w", "width", 5000, primitiveDefinitions);
    expect(itemBounds(dashboard.items[0]).width).toBe(800);
  });

  it("sizes a rectangle beyond the canvas, up to twice the display", () => {
    const dashboard = dashboardWith([rectangleItem("r")]);

    setItemNumber(dashboard, "r", "height", 500, primitiveDefinitions);
    expect(itemBounds(dashboard.items[0]).height).toBe(500);

    setItemNumber(dashboard, "r", "height", 5000, primitiveDefinitions);
    // From y 30 to y 600, the last place that can be stored.
    expect(itemBounds(dashboard.items[0]).height).toBe(571);
  });

  it("changes the circle radius and the QR module size", () => {
    const dashboard = dashboardWith([circleItem("c")]);
    setItemNumber(dashboard, "c", "radius", 30, primitiveDefinitions);
    expect(itemBounds(dashboard.items[0]).width).toBe(61);
  });

  it("leaves locked items untouched", () => {
    const item = rectangleItem("r");
    item.locked = true;
    const dashboard = dashboardWith([item]);
    setItemNumber(dashboard, "r", "x", 200, primitiveDefinitions);
    expect(itemBounds(dashboard.items[0]).x).toBe(20);
  });
});

describe("display settings", () => {
  it.each(["padding", "snapSize"] as const)(
    "keeps automatic roots and their wrappers in place when changing %s",
    (key) => {
      const frame = { x: key === "padding" ? 0 : -20, y: 0, width: 400 };
      const row = containerItem("row", [], {
        ...frame,
        layoutRules: { display: "flex" },
      });
      const wrapper = containerItem(
        "wrapper",
        [
          containerItem("nested", [], {
            layoutRules: { display: "grid", columns: 2 },
          }),
        ],
        frame
      );
      const free = containerItem("free", [], frame);
      const dashboard = dashboardWith([row, wrapper, free]);
      const before = structuredClone([row, wrapper]);
      setDisplayNumber(dashboard, key, 10, primitiveDefinitions);
      expect(dashboard.display[key]).toBe(10);
      expect([row, wrapper]).toEqual(before);
      expect(free.x).toBe(key === "padding" ? 10 : 0);
    }
  );

  it("clamps padding to half of the smaller side", () => {
    const dashboard = dashboardWith();
    setDisplayNumber(dashboard, "padding", 9999, primitiveDefinitions);
    expect(dashboard.display.padding).toBe(149);
  });

  it("sets the background to a color of the palette", () => {
    const dashboard = dashboardWith([], { palette: "bwr" });

    setDisplayBackground(dashboard, "red");

    expect(dashboard.display.background).toBe("red");
  });

  it("ignores a background the palette does not have", () => {
    const dashboard = dashboardWith([], { palette: "bw" });

    setDisplayBackground(dashboard, "red");

    expect(dashboard.display.background).toBe("white");
  });

  it("keeps the device when only the padding changes", () => {
    const dashboard = dashboardWith([], { deviceId: "d1" });

    setDisplayNumber(dashboard, "padding", 10, primitiveDefinitions);

    expect(dashboard.display.deviceId).toBe("d1");
  });
});

describe("item list operations", () => {
  it("toggles hidden and locked, and removes an item", () => {
    const dashboard = dashboardWith([rectangleItem("a"), textItem("b")]);
    toggleItemState(dashboard, "a", "hidden");
    toggleItemState(dashboard, "a", "locked");
    expect(dashboard.items[0]).toMatchObject({ hidden: true, locked: true });
    removeItem(dashboard, "a");
    expect(dashboard.items.map((item) => item.id)).toEqual(["b"]);
  });

  it("reorders layers: the layer list shows the top item first", () => {
    const dashboard = dashboardWith([
      rectangleItem("bottom"),
      textItem("middle"),
      circleItem("top"),
    ]);
    moveLayer(dashboard, "bottom", "top", "before");
    expect(dashboard.items.map((item) => item.id)).toEqual([
      "middle",
      "top",
      "bottom",
    ]);
    moveLayer(dashboard, "bottom", "middle", "after");
    expect(dashboard.items.map((item) => item.id)).toEqual([
      "bottom",
      "middle",
      "top",
    ]);
  });

  it("ignores a reorder that names an unknown layer", () => {
    const dashboard = dashboardWith([rectangleItem("a")]);
    moveLayer(dashboard, "a", "missing", "after");
    expect(dashboard.items.map((item) => item.id)).toEqual(["a"]);
  });
});

describe("creating items from the catalog", () => {
  it("centres a new widget on the drop point inside the working area", () => {
    const item = createWidgetItem(sensor, 200, 150, dashboardWith());
    expect(item).toMatchObject({
      kind: "widget",
      widget: {
        type: "sensor-card",
        version: sensor.version,
        sources: { entities: [] },
        options: { showIcon: true, decimals: "auto" },
      },
    });
    expect(item.frame).toEqual({ x: 60, y: 70, width: 280, height: 160 });
  });

  it("never makes a widget larger than the working area", () => {
    const item = createWidgetItem(
      sensor,
      10,
      10,
      dashboardWith([], { width: 100, height: 80 })
    );
    expect(item.frame).toMatchObject({ width: 100, height: 80, x: 0, y: 0 });
  });

  it("centres a new primitive on the drop point", () => {
    const item = createPrimitiveItem(
      primitiveDefinitions,
      "circle",
      200,
      150,
      dashboardWith()
    );
    expect(item).toMatchObject({
      kind: "primitive",
      primitive: { type: "circle", x: 200, y: 150 },
    });
  });

  it("returns undefined for an unsupported primitive type", () => {
    expect(
      createPrimitiveItem(
        primitiveDefinitions,
        "hexagon",
        10,
        10,
        dashboardWith()
      )
    ).toBeUndefined();
  });

  it("cascades click-added items so they do not stack exactly", () => {
    const empty = catalogCascadePosition(dashboardWith(), true);
    const busy = catalogCascadePosition(
      dashboardWith([rectangleItem("a"), textItem("b")]),
      true
    );
    expect(empty).toEqual({ x: 25, y: 25 });
    expect(busy.x).toBeGreaterThan(empty.x);
  });
});

describe("editing point primitives through their definition", () => {
  it("keeps a text size within the limits its definition declares", () => {
    const dashboard = dashboardWith([textItem("t")]);
    setItemNumber(dashboard, "t", "size", 9999, primitiveDefinitions);
    expect(dashboard.items[0]).toMatchObject({ primitive: { size: 256 } });
    setItemNumber(dashboard, "t", "size", 1, primitiveDefinitions);
    expect(dashboard.items[0]).toMatchObject({ primitive: { size: 6 } });
  });

  it("lets a circle leave the working area when its centre moves, by its size at most", () => {
    const dashboard = dashboardWith([circleItem("c")]);
    setItemNumber(dashboard, "c", "x", 9999, primitiveDefinitions);
    expect(itemBounds(dashboard.items[0]).x).toBe(400);
    setItemNumber(dashboard, "c", "x", -9999, primitiveDefinitions);
    expect(itemBounds(dashboard.items[0]).x).toBe(-41);
  });

  it("ignores a key that is not a layout field of the primitive", () => {
    const dashboard = dashboardWith([circleItem("c")]);
    const before = structuredClone(dashboard);
    setItemNumber(dashboard, "c", "boxsize", 5, primitiveDefinitions);
    expect(dashboard).toEqual(before);
  });

  it.each([
    ["arc", "start_angle", 721, 720],
    ["arc", "end_angle", -400, -360],
    ["arc", "end_angle", 22.5, 22.5],
    ["multiline", "offset_y", 0, 1],
    ["multiline", "offset_y", 9999, 512],
    ["multiline", "offset_y", 40, 40],
  ] as const)("keeps %s.%s within its limits", (type, key, typed, stored) => {
    const dashboard = dashboardWith([primitiveItem(type, "p")]);
    updatePrimitiveFields(
      dashboard,
      "p",
      { [key]: typed },
      primitiveDefinitions
    );
    expect(dashboard.items[0]).toMatchObject({ primitive: { [key]: stored } });
  });

  it("stores an empty optional colour as none when the form reports transparent", () => {
    const dashboard = dashboardWith([rectangleItem("r", { fill: "red" })]);
    updatePrimitiveFields(
      dashboard,
      "r",
      { fill: "transparent" },
      primitiveDefinitions
    );
    expect(dashboard.items[0]).toMatchObject({ primitive: { fill: null } });
  });
});

describe("setItemExpression", () => {
  it("starts an expression from the current value, and keeps the literal", () => {
    const dashboard = dashboardWith([textItem("t")]);

    setItemExpression(dashboard, "t", "size", undefined);

    const item = dashboard.items[0];
    expect(item?.expressions).toEqual({ size: "{{ 32 }}" });
    expect(item?.kind === "primitive" && item.primitive).toMatchObject({
      size: 32,
    });
  });

  it("stores the template exactly as typed", () => {
    const dashboard = dashboardWith([textItem("t")]);

    setItemExpression(
      dashboard,
      "t",
      "value",
      "{{ states('sensor.t')|round }}"
    );

    expect(dashboard.items[0]?.expressions).toEqual({
      value: "{{ states('sensor.t')|round }}",
    });
  });

  it("returns a field to its literal and drops an empty map", () => {
    const dashboard = dashboardWith([textItem("t")]);
    setItemExpression(dashboard, "t", "size", undefined);

    setItemExpression(dashboard, "t", "size", null);

    expect(dashboard.items[0]).not.toHaveProperty("expressions");
  });

  it("starts visibility from whether the item is shown now", () => {
    const shown = dashboardWith([textItem("t")]);
    const hiddenItem = { ...textItem("h"), hidden: true };
    const hidden = dashboardWith([hiddenItem]);

    setItemExpression(shown, "t", "visible", undefined);
    setItemExpression(hidden, "h", "visible", undefined);

    expect(shown.items[0]?.expressions).toEqual({ visible: "{{ true }}" });
    expect(hidden.items[0]?.expressions).toEqual({ visible: "{{ false }}" });
  });

  it("leaves a locked item alone", () => {
    const dashboard = dashboardWith([{ ...textItem("t"), locked: true }]);

    setItemExpression(dashboard, "t", "size", undefined);

    expect(dashboard.items[0]).not.toHaveProperty("expressions");
  });
});

describe("a text that shows an entity", () => {
  const boundDashboard = (): Dashboard => {
    const value: Binding = {
      kind: "entity",
      entity: "sensor.kitchen",
      decimals: "auto",
      unit: "auto",
      before: "",
      after: "",
    };
    return dashboardWith([{ ...textItem("t"), bindings: { value } }]);
  };

  it.each<[string, (dashboard: Dashboard) => void]>([
    [
      "a template",
      (dashboard) => setItemExpression(dashboard, "t", "value", "{{ 1 }}"),
    ],
    [
      "a template that starts from the text",
      (dashboard) => setItemExpression(dashboard, "t", "value", undefined),
    ],
    [
      "a typed text",
      (dashboard) =>
        setPrimitiveField(dashboard, "t", "value", "New", primitiveDefinitions),
    ],
    [
      "a reset",
      (dashboard) => resetPrimitiveFields(dashboard, "t", { value: "Text" }),
    ],
  ])("shows %s instead of it", (_name, edit) => {
    const dashboard = boundDashboard();

    edit(dashboard);

    expect(dashboard.items[0]).not.toHaveProperty("bindings");
  });

  it("keeps the entity when something else changes", () => {
    const dashboard = boundDashboard();
    const { bindings } = structuredClone(dashboard.items[0]);

    setPrimitiveField(dashboard, "t", "size", 40, primitiveDefinitions);
    setItemExpression(dashboard, "t", "x", "{{ 1 }}");
    setItemExpression(dashboard, "t", "value", null);
    resetPrimitiveFields(dashboard, "t", { size: 20 });

    expect(dashboard.items[0].bindings).toEqual(bindings);
  });
});

describe("resetPrimitiveFields", () => {
  it("puts fields back to their values and drops the expressions that drove them", () => {
    const item = {
      ...textItem("t"),
      expressions: { color: "{{ 'red' }}", size: "{{ 30 }}" },
    };
    const dashboard = dashboardWith([item]);
    setPrimitiveField(dashboard, "t", "size", 40, primitiveDefinitions);

    resetPrimitiveFields(dashboard, "t", { size: 20, color: "black" });

    expect(dashboard.items[0]).toMatchObject({
      primitive: { size: 20, color: "black" },
    });
    expect(dashboard.items[0]).not.toHaveProperty("expressions");
  });

  it("keeps the expressions of the fields it does not reset", () => {
    const item = {
      ...textItem("t"),
      expressions: { x: "{{ 5 }}", size: "{{ 3 }}" },
    };
    const dashboard = dashboardWith([item]);

    resetPrimitiveFields(dashboard, "t", { size: 20 });

    expect(dashboard.items[0]).toMatchObject({ expressions: { x: "{{ 5 }}" } });
  });

  it("leaves a locked element alone", () => {
    const base = textItem("t");
    const locked = {
      ...base,
      locked: true,
      primitive: { ...base.primitive, size: 33 },
    };
    const dashboard = dashboardWith([locked]);

    resetPrimitiveFields(dashboard, "t", { size: 20 });

    expect(dashboard.items[0]).toMatchObject({ primitive: { size: 33 } });
  });
});

describe("setPrimitiveField", () => {
  it("sets a stored value, which the definitions have already allowed", () => {
    const dashboard = dashboardWith([textItem("t")]);

    setPrimitiveField(dashboard, "t", "color", "red", primitiveDefinitions);

    expect(dashboard.items[0]).toMatchObject({ primitive: { color: "red" } });
  });

  it("keeps a text where it is drawn when its anchor changes", () => {
    const dashboard = dashboardWith([textItem("t")]);
    const measured = { x: 0, y: 0, width: 100, height: 40 };
    const before = itemBounds(dashboard.items[0], measured);

    setPrimitiveField(
      dashboard,
      "t",
      "anchor",
      "mm",
      primitiveDefinitions,
      measured
    );

    expect(itemBounds(dashboard.items[0], measured)).toEqual(before);
    expect(dashboard.items[0]).toMatchObject({ primitive: { anchor: "mm" } });
  });

  it("changes only the anchor in an automatic container, which decides the place", () => {
    const row = containerItem("row", [textItem("t")], {
      layoutRules: { display: "flex" },
    });
    const dashboard = dashboardWith([row]);
    const measured = { x: 0, y: 0, width: 1000, height: 40 };

    setPrimitiveField(
      dashboard,
      "t",
      "anchor",
      "rb",
      primitiveDefinitions,
      measured
    );

    expect(findItem(dashboard.items, "t")).toMatchObject({
      primitive: { anchor: "rb", x: 10, y: 10 },
    });
  });

  it("changes only the anchor when the position is driven by an expression", () => {
    const item = { ...textItem("t"), expressions: { x: "{{ 5 }}" } };
    const dashboard = dashboardWith([item]);
    const measured = { x: 0, y: 0, width: 100, height: 40 };

    setPrimitiveField(
      dashboard,
      "t",
      "anchor",
      "mm",
      primitiveDefinitions,
      measured
    );

    expect(dashboard.items[0]).toMatchObject({
      primitive: { anchor: "mm", x: 10, y: 10 },
    });
  });

  it("does nothing to a locked element", () => {
    const dashboard = dashboardWith([{ ...textItem("t"), locked: true }]);

    setPrimitiveField(dashboard, "t", "color", "red", primitiveDefinitions);

    expect(dashboard.items[0]).toMatchObject({ primitive: { color: "black" } });
  });
});

describe("the layout of a container", () => {
  const arranging = (id: string): ContainerItem =>
    containerItem(id, [widgetItem()], {
      x: 10,
      layoutRules: { display: "grid", columns: ["2fr", "1fr"], gap: 4 },
    });

  it("moves a group without touching what is in it", () => {
    // Its end is an expression, so the stored one may be the same as its start.
    const flat = {
      ...rectangleItem("flat", { x_start: 20, x_end: 20 }),
      expressions: { x_end: "{{ 40 }}" },
    };
    const group = containerItem("group", [flat, arranging("grid")], {
      grouped: true,
    });
    const dashboard = dashboardWith([group]);
    const before = structuredClone(group.children);
    setItemNumber(dashboard, "group", "x", 40, primitiveDefinitions);
    expect(group.x).toBe(40);
    expect(group.children).toEqual(before);
  });

  it("changes nothing of a locked container", () => {
    const grid = { ...arranging("grid"), locked: true };
    const dashboard = dashboardWith([grid]);
    const before = structuredClone(grid);
    changeLayoutRule(dashboard, "grid", "gap", 9);
    changeLayout(dashboard, "grid", "row", primitiveDefinitions);
    makeAbsolute(dashboard, { ...grid, x: 0, children: [] });
    expect(dashboard.items).toEqual([before]);
  });

  it("arranges the elements of an absolute container as they lie on the display", () => {
    const clock = { ...widgetItem("clock"), layoutRules: { grow: 1 } };
    clock.frame = { x: 60, y: 0, width: 30, height: 20 };
    const box = containerItem("box", [clock, textItem("label")]);
    const dashboard = dashboardWith([box]);
    changeLayout(dashboard, "box", "row", primitiveDefinitions);
    expect(dashboard.items).toEqual([
      {
        ...box,
        layoutRules: { display: "flex", gap: 8, padding: 8 },
        children: [
          textItem("label"),
          { ...clock, layoutRules: { grow: 1, w: 30, h: 20 } },
        ],
      },
    ]);
  });

  it("changes nothing if an element cannot be arranged, nor in a group", () => {
    const pattern = primitiveItem("rectangle_pattern", "pattern");
    const dashboard = dashboardWith([
      containerItem("box", [widgetItem(), pattern]),
      containerItem("group", [textItem()], { grouped: true }),
    ]);
    const before = structuredClone(dashboard);
    changeLayout(dashboard, "box", "row", primitiveDefinitions);
    changeLayout(dashboard, "group", "row", primitiveDefinitions);
    expect(dashboard).toEqual(before);
  });

  it("keeps the shown size of a container that another one arranges", () => {
    const inner = containerItem("inner", []);
    const row = containerItem("row", [inner], {
      layoutRules: { display: "flex" },
    });
    const dashboard = dashboardWith([row]);
    const bounds = { inner: { x: 0, y: 0, width: 90, height: 60 } };
    changeLayout(dashboard, "inner", "column", primitiveDefinitions, bounds);
    expect(findItem(dashboard.items, "inner")?.layoutRules).toEqual({
      display: "flex",
      direction: "column",
      gap: 8,
      padding: 8,
      w: 90,
      h: 60,
    });
  });

  it("takes the places of the elements when a container becomes absolute", () => {
    const clock = { ...widgetItem("clock"), layoutRules: { w: 40, grow: 1 } };
    const row = containerItem("row", [clock], {
      layoutRules: { display: "flex", gap: 8, w: "50%" },
    });
    const dashboard = dashboardWith([containerItem("outer", [row])]);
    const frame = { x: 8, y: 8, width: 40, height: 104 };
    const freed = { ...row, width: 150, children: [{ ...clock, frame }] };
    makeAbsolute(dashboard, freed);
    // Every change drops the rules that have no meaning where an element is now.
    expect(findItem(dashboard.items, "row")).toEqual({
      ...row,
      width: 150,
      layoutRules: { w: "50%" },
      children: [{ ...clock, frame }],
    });

    delete row.layoutRules;
    makeAbsolute(dashboard, { ...freed, children: [] });
    expect(findItem(dashboard.items, "row")).toMatchObject({ children: [] });
  });

  it("changes the rule of an arranged element, unless it is locked", () => {
    const row = containerItem(
      "row",
      [textItem("free"), { ...textItem("locked"), locked: true }],
      { layoutRules: { display: "flex" } }
    );
    const dashboard = dashboardWith([row]);
    changeLayoutRule(dashboard, "free", "w", "50%");
    changeLayoutRule(dashboard, "locked", "w", "50%");
    expect(findItem(dashboard.items, "free")?.layoutRules).toEqual({
      w: "50%",
    });
    expect(findItem(dashboard.items, "locked")).not.toHaveProperty(
      "layoutRules"
    );
  });

  describe("a size that is set by hand", () => {
    const inLayout = (
      display: ContainerItem["layoutRules"],
      layoutRules?: StudioItem["layoutRules"]
    ) => {
      const item = { ...widgetItem("clock"), layoutRules };
      const row = containerItem("box", [item], { layoutRules: display });
      const dashboard = dashboardWith([row]);
      const rules = () => findItem(dashboard.items, "clock")?.layoutRules;
      const set = (key: "w" | "h", value: unknown) => {
        changeLayoutRule(dashboard, "clock", key, value);
        return rules();
      };
      const arrange = (choice: LayoutChoice) => {
        const container = findItem(dashboard.items, "box");
        if (container?.kind !== "container") throw new Error("No box");
        const { discarded } = planLayoutChange(container, choice);
        changeLayout(dashboard, "box", choice, primitiveDefinitions);
        removeMisplacedRules(dashboard.items);
        return { discarded, rules: rules() };
      };
      return { set, arrange };
    };
    const ROW = { display: "flex" } as const;
    const COLUMN = { display: "flex", direction: "column" } as const;

    it("holds along the direction, and not across it", () => {
      expect(inLayout(ROW).set("w", 90)).toEqual({ w: 90, shrink: 0 });
      expect(inLayout(ROW).set("h", 90)).toEqual({ h: 90 });
      expect(inLayout(COLUMN).set("h", 90)).toEqual({ h: 90, shrink: 0 });
      expect(inLayout(COLUMN).set("w", 90)).toEqual({ w: 90 });
      const authored = inLayout(ROW, { shrink: 0.5 });
      expect(authored.set("w", 90)).toEqual({ w: 90, shrink: 0 });
    });

    it.each(["grid", "masonry"] as const)("changes nothing in a %s", (mode) => {
      const rules = { display: mode, columns: 2 };
      expect(inLayout(rules).set("w", 90)).toEqual({ w: 90 });
      expect(inLayout(rules).set("h", 90)).toEqual({ h: 90 });
    });

    it.each([null, "auto", "50%"])("gives way again with %s", (value) => {
      const size = value === "50%" ? { w: value } : {};
      const held = inLayout(ROW, { w: 90, h: 30, shrink: 0 });
      expect(held.set("h", null)).toEqual({ w: 90, shrink: 0 });
      expect(held.set("w", value) ?? {}).toEqual(size);
      // Any other value is not from the hand.
      const authored = inLayout(ROW, { w: 90, shrink: 0.5 });
      expect(authored.set("w", value)).toEqual({ ...size, shrink: 0.5 });
    });

    it("does not hold the other side after a change of the direction", () => {
      const held = { w: 90, h: 30, shrink: 0 };
      for (const choice of ["column", "grid", "masonry"] as const) {
        const changed = inLayout(ROW, held).arrange(choice);
        // Nothing from YAML is lost, so there is no question.
        expect(changed).toEqual({ discarded: [], rules: { w: 90, h: 30 } });
      }
      expect(inLayout(ROW, held).arrange("row").rules).toEqual(held);
      const authored = { w: "50%", shrink: 0 } as const;
      expect(inLayout(ROW, authored).arrange("column").rules).toEqual(authored);
    });
  });

  it("changes only the container it is about", () => {
    const dashboard = dashboardWith([arranging("one"), arranging("two")]);
    const before = structuredClone(dashboard.items);
    changeLayoutRule(dashboard, "one", "gap", 9);
    changeLayout(dashboard, "one", "masonry", primitiveDefinitions);
    expect(dashboard.items).toEqual([
      {
        ...before[0],
        layoutRules: { display: "masonry", columns: 2, gap: 9 },
      },
      before[1],
    ]);
  });

  /** The stored place after typing one; the display is 400 by 300. */
  const typed = (
    items: ContainerItem[],
    id: string,
    key: "x" | "y",
    value: number
  ): number | undefined => {
    const dashboard = dashboardWith(items);
    setItemNumber(dashboard, id, key, value, primitiveDefinitions);
    const item = findItem(dashboard.items, id);
    return item?.kind === "container" ? item[key] : undefined;
  };

  it.each([
    [-600, -400, -300],
    [-350, -350, -300],
    [0, 0, 0],
    [700, 700, 600],
    [9999, 800, 600],
  ])("stores the place %i as the backend accepts it", (value, x, y) => {
    const large = { ...arranging("grid"), width: 800, height: 600 };
    expect(typed([large], "grid", "x", value)).toBe(x);
    expect(typed([large], "grid", "y", value)).toBe(y);
  });

  it("does not add the places of the containers around an automatic one", () => {
    const inside = (outer: Partial<ContainerItem>) => [
      containerItem("outer", [arranging("grid")], { x: 600, y: 500, ...outer }),
    ];
    expect(typed(inside({}), "grid", "x", 0)).toBe(0);
    expect(typed(inside({}), "grid", "y", 0)).toBe(0);
    // What arranges the absolute container ignores its stored place.
    const arranged = containerItem("root", inside({}), {
      layoutRules: { display: "flex" },
    });
    expect(typed([arranged], "grid", "x", 25)).toBe(25);
  });

  it("limits an absolute container only where the backend refuses its place", () => {
    const large = (id: string, children: ContainerItem[] = []) =>
      containerItem(id, children, { width: 800 });
    expect(typed([large("box")], "box", "x", -600)).toBe(-400);
    expect(typed([large("box")], "box", "x", -300)).toBe(-300);
    expect(typed([large("box")], "box", "x", 9999)).toBe(400);
    const outer = containerItem("outer", [containerItem("box")], { x: 600 });
    expect(typed([outer], "box", "x", 0)).toBe(-200);
  });

  it("aligns a large container to a place the backend accepts", () => {
    const large = containerItem("box", [], { width: 800 });
    const outer = containerItem("outer", [large], { width: 100 });
    const dashboard = dashboardWith([outer]);
    alignInParent(dashboard, "box", "rt", primitiveDefinitions);
    expect(large.x).toBe(-400);
  });
});
