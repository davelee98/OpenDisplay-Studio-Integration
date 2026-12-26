import { describe, expect, it } from "vitest";
import { basicStepOf, panelTabs } from "./panel-tabs";

const places = (mode: "advanced" | "basic") =>
  panelTabs(mode).map(({ id, slot }) => [id, slot]);

describe("panelTabs", () => {
  it("has a tab for the library, the tree and the properties of Advanced", () => {
    expect(places("advanced")).toEqual([
      ["add", "start"],
      ["elements", "end"],
      ["properties", "end"],
    ]);
  });

  it("has a tab for each step and for the properties of Basic", () => {
    expect(places("basic")).toEqual([
      ["layout", "start"],
      ["widgets", "start"],
      ["properties", "end"],
    ]);
  });
});

describe("basicStepOf", () => {
  it("gives the step that a tab stands for", () => {
    expect(basicStepOf("layout")).toBe("layout");
    expect(basicStepOf("widgets")).toBe("widgets");
  });

  it("gives Widgets for the properties, where a tap selects and never joins", () => {
    expect(basicStepOf("properties")).toBe("widgets");
  });
});
