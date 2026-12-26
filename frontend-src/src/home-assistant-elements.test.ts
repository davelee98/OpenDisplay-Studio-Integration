import { describe, expect, it } from "vitest";
import { loadHomeAssistantElements } from "./home-assistant-elements";

const registry = (...defined: string[]) => ({
  get: (name: string) => (defined.includes(name) ? HTMLElementStub : undefined),
  whenDefined: () => Promise.resolve(HTMLElementStub),
});
const HTMLElementStub = class {} as unknown as CustomElementConstructor;

/** What `partial-panel-resolver` of Home Assistant 2026.7 and 2026.12 does. */
const resolver = (load?: () => Promise<unknown>) =>
  ({
    _getRoutes: (
      panels: Record<string, { component_name: string; url_path: string }>
    ) => ({
      routes: Object.fromEntries(
        Object.values(panels).map((panel) => [
          panel.url_path,
          panel.component_name === "lovelace" ? { load } : {},
        ])
      ),
    }),
  }) as unknown as HTMLElement;

describe("the elements of Home Assistant", () => {
  it("are loaded with the code of a dashboard page", async () => {
    let loaded = false;
    const names: string[] = [];
    await loadHomeAssistantElements(registry(), (name) => {
      names.push(name);
      return resolver(async () => {
        loaded = true;
      });
    });

    expect(names).toEqual(["partial-panel-resolver"]);
    expect(loaded).toBe(true);
  });

  it("are not loaded twice", async () => {
    await loadHomeAssistantElements(
      registry("ha-form", "ha-menu-button"),
      () => {
        throw new Error("nothing to load");
      }
    );
  });

  it("are loaded when only the button of the sidebar is missing", async () => {
    let loaded = false;
    await loadHomeAssistantElements(registry("ha-form"), () =>
      resolver(async () => {
        loaded = true;
      })
    );
    expect(loaded).toBe(true);
  });

  it.each([
    ["the page cannot be loaded", resolver(() => Promise.reject(new Error()))],
    ["Home Assistant works in another way", {} as HTMLElement],
    ["there is nothing to load", resolver()],
  ])("do not stop the panel when %s", async (_name, element) => {
    await expect(
      loadHomeAssistantElements(registry(), () => element)
    ).resolves.toBeUndefined();
  });
});
