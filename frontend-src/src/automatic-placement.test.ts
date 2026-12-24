import { describe, expect, it } from "vitest";
import { directPlacementBlocker } from "./automatic-placement";
import {
  containerItem,
  primitiveDefinitions,
  primitiveItem,
  textItem,
  widgetItem,
} from "./test-support";
import type { StudioItem } from "./types";

const blocker = (item: StudioItem) =>
  directPlacementBlocker(item, primitiveDefinitions);

describe("directPlacementBlocker", () => {
  it("blocks only the rectangle pattern and the debug grid by type", () => {
    const blocked = primitiveDefinitions
      .filter((definition) => !definition.automaticPlacement)
      .map(({ type }) => type);

    expect(blocked).toEqual(["rectangle_pattern", "debug_grid"]);
    expect(primitiveDefinitions).toHaveLength(16);
  });

  it("allows text, widgets and containers", () => {
    expect(blocker(textItem())).toBeUndefined();
    expect(blocker(widgetItem())).toBeUndefined();
    expect(blocker(containerItem())).toBeUndefined();
  });

  it("names the type of a primitive that needs an absolute container", () => {
    expect(blocker(primitiveItem("debug_grid", "grid"))).toEqual({
      field: "type",
      wrapperHelps: true,
    });
  });

  it("names a rotation, but not one that leaves the element upright", () => {
    const turned = textItem();
    turned.primitive.rotation = 45;
    const upright = textItem();
    upright.primitive.rotation = 0;

    expect(blocker(turned)).toEqual({ field: "rotation", wrapperHelps: true });
    expect(blocker(upright)).toBeUndefined();
  });

  it("names a template that places the element, but no other template", () => {
    const placed = { ...textItem(), expressions: { x: "{{ 4 }}" } };
    const turned = { ...textItem(), expressions: { rotation: "{{ 45 }}" } };
    const sized = { ...textItem(), expressions: { size: "{{ 20 }}" } };

    expect(blocker(placed)).toEqual({ field: "x", wrapperHelps: true });
    expect(blocker(turned)).toEqual({ field: "rotation", wrapperHelps: true });
    expect(blocker(sized)).toBeUndefined();
  });

  it("says that no container helps a template for points", () => {
    const polygon = {
      ...primitiveItem("polygon", "shape", { rotation: 45 }),
      expressions: { points: "{{ [[0, 0], [9, 0], [9, 9]] }}" },
    };

    expect(blocker(polygon)).toEqual({ field: "points", wrapperHelps: false });
  });

  it("says that no container helps a coordinate that is not a single expression", () => {
    const placed = {
      ...textItem(),
      expressions: { x: "{% if true %}1{% endif %}" },
    };

    expect(blocker(placed)).toEqual({ field: "x", wrapperHelps: false });
  });

  it.each([textItem(), widgetItem(), containerItem()])(
    "says that no container helps a $kind whose visibility is not a single expression",
    (item) => {
      const statement = { visible: "{% if true %}true{% endif %}" };
      const single = { visible: "{{ true }}" };

      expect(blocker({ ...item, expressions: statement })).toEqual({
        field: "visible",
        wrapperHelps: false,
      });
      expect(blocker({ ...item, expressions: single })).toBeUndefined();
    }
  );
});
