import { expect, it } from "vitest";
import { alignInParent } from "./align";
import {
  applyMoves,
  planAlign,
  planDistribute,
  type AlignEdge,
  type ArrangeOptions,
} from "./align-selection";
import {
  groupRefusal,
  insertionRefusal,
  moveInTree,
  settleDrop,
  ungroupRefusal,
} from "./automatic-children";
import { copyItems, duplicateItems, pasteItems } from "./clipboard";
import {
  createContainerItem,
  groupItems,
  insertOnDisplay,
  ungroupItem,
} from "./container-ops";
import {
  createPrimitiveItem,
  renameItem,
  resetPrimitiveFields,
  setDisplayNumber,
  setItemExpression,
  setFullSide,
  setItemNumber,
  setPrimitiveField,
  updatePrimitiveFields,
} from "./dashboard-ops";
import { canFill, fillDisplay } from "./display-fill";
import { workingArea } from "./geometry";
import { definitionFor } from "./item-fields";
import { nudgeItems } from "./nudge";
import { editablePoints } from "./polygon-points";
import { RESIZE_HANDLES } from "./resize";
import {
  dragPoint,
  moveSelection,
  moveTargets,
  resizeWithSnapping,
} from "./selection-gesture";
import { isStorable } from "./stored-limits";
import {
  dashboardWith,
  primitiveDefinitions as definitions,
  widgetItem,
} from "./test-support";
import { allItems, isContainer, isWithin, locate, replaceItem } from "./tree";
import type { Binding, Dashboard, StudioItem } from "./types";

/**
 * Many edits by chance, always the same ones, as the editor makes them. The dashboards that
 * come out are in a fixture, and `tests/test_edited_dashboards.py` checks that the backend
 * accepts each of them. `npx vitest run edited-dashboards -u` writes them again.
 */

const FIXTURE = "../../tests/fixtures/edited_dashboards.json";
const KITCHEN: Binding = {
  kind: "entity",
  entity: "sensor.kitchen",
  decimals: 1,
  unit: "auto",
  before: "Kitchen: ",
  after: "",
};
const DASHBOARDS = 30;
const EDITS = 40;
const SIZES = [
  { width: 400, height: 300 },
  { width: 296, height: 128 },
  { width: 480, height: 800 },
];
const EDGES_TO_ALIGN: AlignEdge[] = [
  "left",
  "center",
  "right",
  "top",
  "middle",
  "bottom",
];
const PLACES = ["lt", "mt", "rt", "lm", "mm", "rm", "lb", "mb", "rb"];
const COORDINATES = ["x_start", "y_start", "x_end", "y_end"];
const EDGES = ["before", "after", "inside"] as const;
const TYPES = definitions
  .map(({ type }) => type)
  .filter((type) => type !== "debug_grid");

/** Numbers that look like chance and are the same in every run (mulberry32). */
const numbersFrom = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

class RandomEditor {
  private readonly dashboard: Dashboard;

  constructor(
    private readonly next: () => number,
    size: { width: number; height: number }
  ) {
    this.dashboard = dashboardWith([], { ...size, padding: 10 });
  }

  public editedBy(edits: number): Dashboard {
    for (let edit = 0; edit < edits; edit += 1) {
      this.one(this.actions)();
      // As the editor does after each change.
      fillDisplay(this.dashboard);
      this.checkAll();
    }
    return this.dashboard;
  }

  /** The backend checks only the last state, so what the editor knows is checked in between. */
  private checkAll(): void {
    const { items, display } = this.dashboard;
    const isAccepted = items.every((item) =>
      isStorable(item, display, definitions)
    );
    if (!isAccepted) throw new Error(JSON.stringify(this.dashboard));
  }

  private readonly fill = (): void => {
    const containers = this.dashboard.items.filter((item) => canFill(item));
    if (containers.length === 0) return;
    const { id } = this.one(containers);
    const side = this.one(["fillsWidth", "fillsHeight"] as const);
    setFullSide(this.dashboard, id, side, this.next() < 0.7);
  };

  private readonly add = (): void => {
    const [x, y] = [this.between(0, 400), this.between(0, 300)];
    const type = this.one([...TYPES, "container", "container", "widget"]);
    let item: StudioItem | undefined;
    if (type === "container") item = createContainerItem(this.dashboard, x, y);
    else if (type === "widget") item = { ...widgetItem(), name: "Clock" };
    else item = createPrimitiveItem(definitions, type, x, y, this.dashboard);
    if (!item) return;
    if (item.kind === "widget") item.widget.type = "clock";
    item.id = `new-${this.next()}`;
    const parent = this.container();
    if (insertionRefusal(this.dashboard, [item], parent, definitions)) return;
    insertOnDisplay(this.dashboard, item, parent, definitions);
  };

  private readonly drag = (): void => {
    const ids = this.selection();
    const targets = moveTargets(
      this.dashboard,
      ids,
      () => undefined,
      definitions
    );
    const [dx, dy] = [this.distance(), this.distance()];
    const isSnapped = this.next() < 0.5;
    const moved = moveSelection(
      targets,
      ids[0],
      dx,
      dy,
      this.dashboard,
      isSnapped
    );
    for (const item of moved) replaceItem(this.dashboard, item);
    if (ids.length > 1) return;
    const parent = this.container(ids[0]);
    const { items } = this.dashboard;
    const dragged = locate(items, ids[0])?.item;
    if (!dragged) return;
    // Where it cannot go, it is back where the drag began.
    const [{ original }] = targets;
    if (insertionRefusal(this.dashboard, [dragged], parent, definitions)) {
      replaceItem(this.dashboard, original);
      return;
    }
    settleDrop(this.dashboard, ids[0], parent, definitions);
  };

  private readonly resize = (): void => {
    const [id] = this.selection();
    const found = locate(this.dashboard.items, id);
    if (!found) return;
    const { item } = resizeWithSnapping(
      structuredClone(found.item),
      this.one([...RESIZE_HANDLES]),
      this.next() < 0.2,
      { dx: this.distance(), dy: this.distance() },
      this.dashboard,
      { snapEnabled: this.next() < 0.5, definitions, offset: found.offset }
    );
    replaceItem(this.dashboard, item);
  };

  private readonly nudge = (): void => {
    const [dx, dy] = [this.distance(), this.distance()];
    const area = workingArea(this.dashboard);
    nudgeItems(
      this.dashboard,
      this.selection(),
      dx,
      dy,
      area,
      () => true,
      definitions
    );
  };

  private readonly typeNumber = (): void => {
    const [id] = this.selection();
    const key = this.one(["x", "y", "width", "height", "padding"]);
    setItemNumber(this.dashboard, id, key, this.distance(), definitions);
  };

  private readonly typeValue = (): void => {
    const [id] = this.selection();
    const item = locate(this.dashboard.items, id)?.item;
    if (item?.kind !== "primitive") return;
    const { fields = [] } = definitionFor(item, definitions) ?? {};
    const numbers = fields.filter(({ shape }) => shape === "number");
    const names = [
      ...numbers,
      ...fields.filter(({ key }) => COORDINATES.includes(key)),
    ];
    if (names.length === 0) return;
    const values = { [this.one(names).key]: this.distance() };
    updatePrimitiveFields(this.dashboard, id, values, definitions);
  };

  private readonly arrange = (): void => {
    const ids = this.siblings();
    const options: ArrangeOptions = {
      target: this.one(["selection", "parent"] as const),
      measure: () => undefined,
      movable: () => true,
    };
    const axis = this.one(["horizontal", "vertical"] as const);
    const moves =
      this.next() < 0.5
        ? planAlign(this.dashboard, ids, this.one(EDGES_TO_ALIGN), options)
        : planDistribute(this.dashboard, ids, axis, options);
    applyMoves(this.dashboard, moves, definitions);
  };

  /** A template for a coordinate, or none again; its literal can be anything until then. */
  private readonly template = (): void => {
    const [id] = this.selection();
    const item = locate(this.dashboard.items, id)?.item;
    if (item?.kind !== "primitive") return;
    const { fields = [] } = definitionFor(item, definitions) ?? {};
    const keys = fields.flatMap(({ shape, key }) =>
      shape === "coordinate" ? [key] : []
    );
    if (keys.length === 0) return;
    const key = this.one(keys);
    const template = item.expressions?.[key] ? null : "{{ 100 }}";
    setItemExpression(this.dashboard, id, key, template);
  };

  /** A text shows an entity as from a file, until it gets a template, a text or a reset. */
  private readonly showEntity = (): void => {
    const texts = allItems(this.dashboard.items).flatMap((item) =>
      item.kind === "primitive" && item.primitive.type === "text" ? [item] : []
    );
    if (texts.length === 0) return;
    const item = this.one(texts);
    const { dashboard } = this;
    if (!item.bindings) {
      resetPrimitiveFields(dashboard, item.id, { value: "Text" });
      item.bindings = { value: KITCHEN };
      return;
    }
    this.one([
      () => setItemExpression(dashboard, item.id, "value", undefined),
      () => resetPrimitiveFields(dashboard, item.id, { value: "Text" }),
      () => setPrimitiveField(dashboard, item.id, "value", "New", definitions),
    ])();
  };

  /** Sometimes exactly onto the next point. */
  private readonly pullPoint = (): void => {
    const [id] = this.selection();
    const found = locate(this.dashboard.items, id);
    if (found?.item.kind !== "primitive") return;
    const points = editablePoints(found.item.primitive);
    if (!points) return;
    const index = this.between(0, points.length - 1);
    const [x, y] = points[index];
    const [nextX, nextY] = points[(index + 1) % points.length];
    const by =
      this.next() < 0.3
        ? { x: nextX - x, y: nextY - y }
        : { x: this.distance(), y: this.distance() };
    const moved = dragPoint(found.item, index, by, this.dashboard, {
      offset: found.offset,
      snapEnabled: false,
      definitions,
    });
    if (moved) replaceItem(this.dashboard, moved);
  };

  private readonly movePoints = (): void => {
    const [id] = this.selection();
    const item = locate(this.dashboard.items, id)?.item;
    if (item?.kind !== "primitive" || item.primitive.type !== "polygon") return;
    const points = item.primitive.points.map(() => [
      this.distance(),
      this.distance(),
    ]);
    setPrimitiveField(this.dashboard, id, "points", points, definitions);
  };

  private readonly anchor = (): void => {
    const [id] = this.selection();
    const item = locate(this.dashboard.items, id)?.item;
    if (item?.kind !== "primitive" || !("anchor" in item.primitive)) return;
    setPrimitiveField(
      this.dashboard,
      id,
      "anchor",
      this.one(PLACES),
      definitions
    );
  };

  private readonly align = (): void => {
    alignInParent(
      this.dashboard,
      this.selection()[0],
      this.one(PLACES),
      definitions
    );
  };

  private readonly group = (): void => {
    const ids = this.siblings();
    if (groupRefusal(this.dashboard, ids, definitions)) return;
    groupItems(this.dashboard, ids);
  };

  private readonly ungroup = (): void => {
    const groups = allItems(this.dashboard.items).filter(
      (item) => isContainer(item) && item.grouped
    );
    if (groups.length === 0) return;
    const { id } = this.one(groups);
    if (ungroupRefusal(this.dashboard, id, definitions)) return;
    ungroupItem(this.dashboard, id);
  };

  private readonly copy = (): void => {
    const ids = this.selection();
    if (allItems(this.dashboard.items).length > 8) return;
    if (this.next() < 0.5) {
      duplicateItems(this.dashboard, ids, definitions);
      return;
    }
    const data = copyItems(this.dashboard, ids);
    const parentId = this.container();
    if (insertionRefusal(this.dashboard, data.items, parentId, definitions)) {
      return;
    }
    const anchor = { x: this.between(0, 400), y: this.between(0, 300) };
    pasteItems(this.dashboard, data, { parentId }, { anchor }, definitions);
  };

  private readonly reorder = (): void => {
    const [itemId] = this.selection();
    const [targetId] = this.selection();
    if (isWithin(this.dashboard.items, targetId, itemId)) return;
    moveInTree(
      this.dashboard,
      { itemId, targetId, edge: this.one([...EDGES]) },
      definitions
    );
  };

  private readonly rename = (): void => {
    const [id] = this.selection();
    renameItem(this.dashboard, id, "ä🙂 ".repeat(this.between(0, 50)));
  };

  private readonly pad = (): void => {
    const key = this.one(["padding", "snapSize"] as const);
    setDisplayNumber(this.dashboard, key, this.next() * 60, definitions);
  };

  /** What moves and sizes comes more often than the rest. */
  private readonly actions = [
    this.drag,
    this.drag,
    this.resize,
    this.resize,
    this.nudge,
    this.typeNumber,
    this.typeNumber,
    this.typeValue,
    this.movePoints,
    this.pullPoint,
    this.arrange,
    this.arrange,
    this.template,
    this.template,
    this.showEntity,
    this.anchor,
    this.align,
    this.group,
    this.group,
    this.ungroup,
    this.copy,
    this.reorder,
    this.rename,
    this.pad,
    this.fill,
  ].map((edit) => () => {
    if (this.dashboard.items.length < 4) this.add();
    if (this.dashboard.items.length > 0) edit();
  });

  private one<Value>(values: Value[]): Value {
    return values[Math.floor(this.next() * values.length)];
  }

  private between(first: number, last: number): number {
    return first + Math.floor(this.next() * (last - first + 1));
  }

  /** A few pixels, or farther than anything can be stored. */
  private distance(): number {
    return this.next() < 0.3
      ? this.between(-20, 20)
      : this.between(-1300, 1300);
  }

  private siblings(): string[] {
    const { items } = this.dashboard;
    const { siblings } = locate(items, this.one(allItems(items)).id) ?? {};
    const chosen = (siblings ?? items).filter(() => this.next() < 0.6);
    return (chosen.length > 0 ? chosen : items.slice(0, 1)).map(({ id }) => id);
  }

  private selection(): string[] {
    const ids = this.siblings();
    return this.next() < 0.5 ? ids : ids.slice(0, 1);
  }

  /** A container that is not in `movedId`, or the top level. */
  private container(movedId = ""): string | undefined {
    const { items } = this.dashboard;
    const containers = allItems(items).filter(
      (item) =>
        isContainer(item) && !item.grouped && !isWithin(items, item.id, movedId)
    );
    return this.next() < 0.3 || containers.length === 0
      ? undefined
      : this.one(containers).id;
  }
}

/** The ids of new elements are different in every run. */
const withFixedIds = (dashboard: Dashboard): Dashboard => {
  for (const [index, item] of allItems(dashboard.items).entries()) {
    item.id = `item-${index + 1}`;
  }
  return dashboard;
};

it("makes the dashboards of the fixture, which the backend accepts", async () => {
  const lines = Array.from({ length: DASHBOARDS }, (_, seed) => {
    const editor = new RandomEditor(
      numbersFrom(seed),
      SIZES[seed % SIZES.length]
    );
    return JSON.stringify(withFixedIds(editor.editedBy(EDITS)));
  });
  await expect(`[\n${lines.join(",\n")}\n]\n`).toMatchFileSnapshot(FIXTURE);
});
