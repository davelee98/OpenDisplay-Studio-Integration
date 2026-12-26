import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LitElement } from "lit";
import { WhenShown } from "./when-shown";

describe("WhenShown", () => {
  let resize: () => void;

  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(tell: () => void) {
          resize = tell;
        }
        observe = vi.fn();
        disconnect = vi.fn();
      }
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const watched = (clientHeight: number) => {
    const part = { clientHeight };
    const action = vi.fn();
    const host = { addController: vi.fn() };
    const whenShown = new WhenShown(
      host as unknown as LitElement,
      () => part as HTMLElement,
      action
    );
    return { part, action, whenShown };
  };

  it("acts at once on a part that is shown", () => {
    const { action, whenShown } = watched(200);
    whenShown.ask();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("waits for a hidden part, and acts once however often it was asked", () => {
    const { part, action, whenShown } = watched(0);
    whenShown.ask();
    whenShown.ask();
    resize();
    expect(action).not.toHaveBeenCalled();

    part.clientHeight = 200;
    resize();
    expect(action).toHaveBeenCalledTimes(1);
    part.clientHeight = 0;
    resize();
    part.clientHeight = 200;
    resize();
    expect(action).toHaveBeenCalledTimes(1);
  });
});
