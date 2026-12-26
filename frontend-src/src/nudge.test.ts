import { describe, expect, it } from "vitest";
import { itemBounds, workingArea } from "./geometry";
import { nudgeItems, snappedStep, type Movable } from "./nudge";
import {
  containerItem,
  dashboardWith,
  primitiveDefinitions as definitions,
  rectangleItem,
} from "./test-support";
import { findItem } from "./tree";
import type { Dashboard, StudioItem } from "./types";

/** Shift and an arrow key with columns that start at 8, 74, 140 … and 734. */
const COLUMNS = { columns: 12, rows: 8, margin: 8, gap: 8 };
const LAST = 734;

const rectangle = (id: string, x: number, locked = false): StudioItem => {
  const item = { ...rectangleItem(id), locked };
  Object.assign(item.primitive, {
    x_start: x,
    y_start: 67,
    x_end: x + 19,
    y_end: 86,
  });
  return item;
};
const boardWith = (items: StudioItem[]): Dashboard =>
  dashboardWith(items, { width: 800, height: 480, columnGrid: COLUMNS });
const anyone: Movable = () => true;

/** Where the items are after Shift and an arrow to the side. */
const pressed = (
  dashboard: Dashboard,
  ids: string[],
  direction: "left" | "right",
  movable = anyone
): number[] => {
  const step = snappedStep(dashboard, ids, direction, () => undefined, movable);
  const dx = direction === "right" ? step : -step;
  const area = workingArea(dashboard);
  nudgeItems(dashboard, ids, dx, 0, area, movable, definitions);
  return ids.map((id) => {
    const item = findItem(dashboard.items, id);
    if (!item) throw new Error(`No item ${id}`);
    return itemBounds(item).x;
  });
};

describe("Shift and an arrow with columns", () => {
  it("steps by what moves, not by a locked element beside it", () => {
    const dashboard = boardWith([
      rectangle("locked", 31, true),
      rectangle("free", 100),
    ]);
    expect(pressed(dashboard, ["locked", "free"], "right")).toEqual([31, 140]);
  });

  it("does not count what an expression places", () => {
    const dashboard = boardWith([
      rectangle("driven", 31),
      rectangle("free", 100),
    ]);
    const movable: Movable = ({ id }) => id !== "driven";
    expect(pressed(dashboard, ["driven", "free"], "right", movable)).toEqual([
      31, 140,
    ]);
  });

  it("does not count a container that is as wide as the display", () => {
    const wide = containerItem("wide", [], {
      x: 0,
      y: 0,
      width: 800,
      height: 60,
      fillsWidth: true,
    });
    const dashboard = boardWith([wide, rectangle("free", 100)]);
    expect(pressed(dashboard, ["wide", "free"], "right")).toEqual([0, 140]);
  });

  it("stops at the last column and at the first one", () => {
    const right = boardWith([rectangle("a", 660)]);
    const places = [1, 2, 3, 4].map(() => pressed(right, ["a"], "right")[0]);
    expect(places).toEqual([668, LAST, LAST, LAST]);

    const left = boardWith([rectangle("a", 100)]);
    const back = [1, 2, 3, 4].map(() => pressed(left, ["a"], "left")[0]);
    expect(back).toEqual([74, 8, 8, 8]);
  });

  it("steps by the snap size in a container and without columns", () => {
    const holder = containerItem("box", [rectangle("a", 100)], {
      x: 0,
      y: 0,
      width: 700,
      height: 450,
    });
    expect(pressed(boardWith([holder]), ["a"], "right")).toEqual([105]);
    const plain = dashboardWith([rectangle("a", 100)], {
      width: 800,
      height: 480,
    });
    expect(pressed(plain, ["a"], "right")).toEqual([105]);
  });
});
