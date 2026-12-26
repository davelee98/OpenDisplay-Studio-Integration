import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LitElement } from "lit";
import { isNarrowWidth, StudioWidth } from "./studio-width";

describe("isNarrowWidth", () => {
  it.each([
    [360, true],
    [899, true],
    [899.5, true],
    [900, false],
    [1440, false],
  ])("%s px: %s", (width, narrow) => {
    expect(isNarrowWidth(width)).toBe(narrow);
  });
});

describe("StudioWidth", () => {
  let report: (width: number) => void;
  const disconnect = vi.fn();

  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(tell: (entries: unknown[]) => void) {
          report = (width) => tell([{ contentRect: { width } }]);
        }
        observe = vi.fn();
        disconnect = disconnect;
      }
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const studio = (width: number) => {
    const host = {
      addController: vi.fn(),
      requestUpdate: vi.fn(),
      getBoundingClientRect: () => ({ width }),
    };
    const changes: boolean[] = [];
    const watched = new StudioWidth(host as unknown as LitElement, (narrow) =>
      changes.push(narrow)
    );
    watched.hostConnected();
    return { host, changes, watched };
  };

  it("knows the width before the first drawing", () => {
    expect(studio(844).watched.isNarrow).toBe(true);
    expect(studio(1100).watched.isNarrow).toBe(false);
  });

  it("tells only when the side of the limit changes", () => {
    const { host, changes, watched } = studio(1100);
    report(1000);
    expect(changes).toEqual([]);
    report(899);
    report(700);
    report(900);
    expect(changes).toEqual([true, false]);
    expect(watched.isNarrow).toBe(false);
    expect(host.requestUpdate).toHaveBeenCalledTimes(2);
  });

  it("does not take a hidden Studio for a narrow one", () => {
    const { changes, watched } = studio(1100);
    report(0);
    expect(changes).toEqual([]);
    expect(watched.isNarrow).toBe(false);
  });

  it("stops watching when Studio leaves the page", () => {
    studio(1100).watched.hostDisconnected();
    expect(disconnect).toHaveBeenCalled();
  });
});
