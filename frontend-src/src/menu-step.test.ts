import { describe, expect, it } from "vitest";
import { menuStep } from "./menu-step";

const press = (key: string, current: number, count = 3, shiftKey = false) =>
  menuStep({ key, shiftKey }, current, count);

describe("moving through a menu", () => {
  it("starts at the first entry with down and at the last one with up", () => {
    expect(press("ArrowDown", -1)).toBe(0);
    expect(press("ArrowUp", -1)).toBe(2);
  });

  it("goes on at the other end", () => {
    expect(press("ArrowDown", 0)).toBe(1);
    expect(press("ArrowDown", 2)).toBe(0);
    expect(press("ArrowUp", 0)).toBe(2);
    expect(press("ArrowUp", 2)).toBe(1);
  });

  it("goes to the ends with Home and End", () => {
    expect(press("Home", 2)).toBe(0);
    expect(press("End", 0)).toBe(2);
  });

  it("stays in the menu with Tab", () => {
    expect(press("Tab", 2)).toBe(0);
    expect(press("Tab", 0, 3, true)).toBe(2);
  });

  it("leaves other keys and a menu without entries alone", () => {
    expect(press("Delete", 0)).toBeUndefined();
    expect(press("Enter", 0)).toBeUndefined();
    expect(press("ArrowDown", -1, 0)).toBeUndefined();
  });
});
