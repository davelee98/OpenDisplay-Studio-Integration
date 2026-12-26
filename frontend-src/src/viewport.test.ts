import { describe, expect, it } from "vitest";
import {
  DEFAULT_VIEWPORT,
  fitViewport,
  MAX_ZOOM,
  MIN_ZOOM,
  panBy,
  pinchViewport,
  toggleFit,
  wheelViewport,
  wheelZoomFactor,
  withZoom,
  zoomAt,
  zoomStep,
} from "./viewport";

const centre = { x: 0, y: 0 };
const plain = { deltaX: 0, deltaY: 0, ctrlKey: false, metaKey: false };

/** Where a display point (from the centre of the display) is on screen. */
const onScreen = (
  viewport: { zoom: number; panX: number; panY: number },
  point: { x: number; y: number }
) => ({
  x: viewport.panX + viewport.zoom * point.x,
  y: viewport.panY + viewport.zoom * point.y,
});

describe("pinchViewport", () => {
  const start = { zoom: 1, panX: 10, panY: -5 };
  const pair = (x: number, y: number, apart: number) =>
    [
      { x: x - apart / 2, y },
      { x: x + apart / 2, y },
    ] as const;
  /** The display point between two fingers. */
  const pointUnder = (viewport: typeof start, x: number, y: number) => ({
    x: (x - viewport.panX) / viewport.zoom,
    y: (y - viewport.panY) / viewport.zoom,
  });

  it("zooms by how far the fingers go apart, around the point between them", () => {
    const after = pinchViewport(start, pair(60, 20, 100), pair(60, 20, 150));

    expect(after.zoom).toBeCloseTo(1.5);
    expect(pointUnder(after, 60, 20)).toEqual(pointUnder(start, 60, 20));
  });

  it("takes that point along when the fingers move", () => {
    const after = pinchViewport(start, pair(60, 20, 100), pair(-30, 90, 50));

    expect(after.zoom).toBeCloseTo(0.5);
    expect(pointUnder(after, -30, 90)).toEqual(pointUnder(start, 60, 20));
  });

  it("only moves the view when the fingers stay as far apart", () => {
    const after = pinchViewport(start, pair(0, 0, 80), pair(25, -10, 80));

    expect(after).toEqual({ zoom: 1, panX: 35, panY: -15 });
  });

  it("keeps the point between the fingers at both limits too", () => {
    const further = pinchViewport(start, pair(60, 20, 40), pair(70, 20, 4000));
    const closer = pinchViewport(start, pair(60, 20, 900), pair(50, 20, 25));

    expect(further.zoom).toBe(MAX_ZOOM);
    expect(closer.zoom).toBe(MIN_ZOOM);
    const point = pointUnder(start, 60, 20);
    expect(pointUnder(further, 70, 20).x).toBeCloseTo(point.x);
    expect(pointUnder(closer, 50, 20).x).toBeCloseTo(point.x);
  });

  it("zooms in from a fit below the minimum without a jump, and not further out", () => {
    const low = { zoom: 0.1, panX: 0, panY: 0 };
    const out = pinchViewport(low, pair(0, 0, 100), pair(0, 0, 110));
    const closer = pinchViewport(low, pair(0, 0, 100), pair(0, 0, 50));

    expect(out.zoom).toBeCloseTo(0.11);
    expect(closer).toEqual(low);
  });

  it("does not jump when the fingers start at the same place", () => {
    const still = pinchViewport(start, pair(0, 0, 0), pair(0, 0, 2));
    const apart = pinchViewport(start, pair(0, 0, 0), pair(0, 0, 40));

    expect(still.zoom).toBe(1);
    expect(apart.zoom).toBeGreaterThan(1);
    expect(apart.zoom).toBeLessThan(MAX_ZOOM);
    expect(Number.isFinite(apart.panX)).toBe(true);
  });
});

describe("withZoom", () => {
  it("keeps the pan and clamps the zoom into range", () => {
    const viewport = { zoom: 1, panX: 10, panY: -5 };
    expect(withZoom(viewport, 2)).toEqual({ zoom: 2, panX: 10, panY: -5 });
    expect(withZoom(viewport, 99).zoom).toBe(MAX_ZOOM);
    expect(withZoom(viewport, 0).zoom).toBe(MIN_ZOOM);
  });

  it("reaches 5 times and 0.25 times", () => {
    expect(MAX_ZOOM).toBe(5);
    expect(MIN_ZOOM).toBe(0.25);
  });
});

describe("a display whose frame hides its edges", () => {
  const stage = { width: 832, height: 832 };
  const area = { width: 800, height: 400, offsetX: 30, offsetY: -10 };

  it("is fitted with its own middle in the middle of the stage", () => {
    const viewport = fitViewport(stage, area);
    expect(viewport.zoom).toBeCloseTo(0.95);
    expect(onScreen(viewport, { x: 30, y: -10 })).toEqual(centre);
    expect(toggleFit(viewport, stage, area)).toEqual(DEFAULT_VIEWPORT);
  });
});

describe("zoomAt", () => {
  it("keeps the point under the cursor where it is on screen", () => {
    const viewport = { zoom: 1, panX: 30, panY: -20 };
    const cursor = { x: 140, y: 60 };
    // The display point that is under the cursor before the zoom.
    const under = {
      x: (cursor.x - viewport.panX) / viewport.zoom,
      y: (cursor.y - viewport.panY) / viewport.zoom,
    };

    const zoomed = zoomAt(viewport, 2, cursor);

    expect(zoomed.zoom).toBe(2);
    expect(onScreen(zoomed, under).x).toBeCloseTo(cursor.x);
    expect(onScreen(zoomed, under).y).toBeCloseTo(cursor.y);
  });

  it("zooms around the centre when the cursor is there, without panning", () => {
    expect(zoomAt(DEFAULT_VIEWPORT, 2, centre)).toEqual({
      zoom: 2,
      panX: 0,
      panY: 0,
    });
  });

  it("does not move the view once the zoom has reached its limit", () => {
    const limit = { zoom: MAX_ZOOM, panX: 12, panY: 7 };

    expect(zoomAt(limit, 3, { x: 100, y: 100 })).toEqual(limit);
  });
});

describe("zoomStep", () => {
  it("zooms by 1.2 times around the centre of the stage", () => {
    expect(zoomStep(DEFAULT_VIEWPORT, 1).zoom).toBeCloseTo(1.2);
    expect(zoomStep(DEFAULT_VIEWPORT, -1).zoom).toBeCloseTo(1 / 1.2);
  });

  const fitted = { zoom: 0.12, panX: 0, panY: 0 };

  it("goes on from a fit below the minimum, and not further out", () => {
    expect(zoomStep(fitted, 1).zoom).toBeCloseTo(0.144);
    expect(zoomStep(fitted, -1).zoom).toBe(0.12);
  });

  it("keeps the minimum for everything else", () => {
    expect(zoomStep({ ...fitted, zoom: 0.26 }, -1).zoom).toBe(MIN_ZOOM);
  });
});

describe("panBy", () => {
  it("moves the view and keeps the zoom", () => {
    expect(panBy({ zoom: 2, panX: 1, panY: 2 }, 10, -4)).toEqual({
      zoom: 2,
      panX: 11,
      panY: -2,
    });
  });
});

describe("fitViewport", () => {
  it("fits above the bars at the lower end", () => {
    const area = { width: 480, height: 800 };
    const above = fitViewport({ width: 360, height: 324 }, area);
    expect(fitViewport({ width: 360, height: 420, below: 96 }, area)).toEqual({
      ...above,
      panY: -48,
    });
    const none = fitViewport({ width: 360, height: 40, below: 96 }, area);
    expect(none.zoom).toBeGreaterThan(0);
  });

  it("fits 95 % of the stage less a margin of 32 px, centred", () => {
    const fitted = fitViewport(
      { width: 832, height: 532 },
      { width: 800, height: 480 }
    );

    expect(fitted.zoom).toBeCloseTo(0.95 * Math.min(800 / 800, 500 / 480));
    expect([fitted.panX, fitted.panY]).toEqual([0, 0]);
  });

  it("never zooms in past the maximum", () => {
    expect(
      fitViewport({ width: 9000, height: 9000 }, { width: 64, height: 64 }).zoom
    ).toBe(MAX_ZOOM);
  });

  it("shows all of the display in a low stage, further out than one can zoom", () => {
    const stage = { width: 360, height: 65 };
    const { zoom } = fitViewport(stage, { width: 800, height: 480 });
    expect(zoom).toBeLessThan(MIN_ZOOM);
    expect(zoom * 480).toBeLessThan(65);
    expect(zoom * 480).toBeGreaterThan(50);
  });

  it("stays a view without any room", () => {
    const { zoom } = fitViewport(
      { width: 360, height: 0 },
      { width: 800, height: 480 }
    );
    expect(zoom).toBeGreaterThan(0);
  });
});

describe("toggleFit", () => {
  const stage = { width: 900, height: 600 };
  const display = { width: 800, height: 480 };

  it("fits, and goes back to 100 % when pressed again", () => {
    const fitted = toggleFit(DEFAULT_VIEWPORT, stage, display);
    expect(fitted).toEqual(fitViewport(stage, display));

    expect(toggleFit(fitted, stage, display)).toEqual(DEFAULT_VIEWPORT);
  });

  it("fits again from any other view", () => {
    const panned = { zoom: 2, panX: 40, panY: 0 };

    expect(toggleFit(panned, stage, display)).toEqual(
      fitViewport(stage, display)
    );
  });
});

describe("wheelViewport", () => {
  it("pans with the plain wheel, in both directions", () => {
    expect(
      wheelViewport(
        DEFAULT_VIEWPORT,
        { ...plain, deltaX: 20, deltaY: 30 },
        centre
      )
    ).toEqual({ zoom: 1, panX: -20, panY: -30 });
  });

  it("zooms toward the cursor with Ctrl or Cmd, in and out", () => {
    const cursor = { x: 200, y: 100 };

    const zoomedIn = wheelViewport(
      DEFAULT_VIEWPORT,
      { ...plain, deltaY: -120, ctrlKey: true },
      cursor
    );
    const zoomedOut = wheelViewport(
      DEFAULT_VIEWPORT,
      { ...plain, deltaY: 120, metaKey: true },
      cursor
    );

    expect(zoomedIn.zoom).toBeGreaterThan(1);
    expect(zoomedOut.zoom).toBeLessThan(1);
    expect(zoomedIn.panX).toBeLessThan(0);
  });

  it("zooms with the plain wheel when Pan is off", () => {
    const zoomed = wheelViewport(
      DEFAULT_VIEWPORT,
      { ...plain, deltaY: -100 },
      centre,
      false
    );

    expect(zoomed.zoom).toBeGreaterThan(1);
  });

  it("counts lines of a wheel in pixels", () => {
    const lines = wheelViewport(
      DEFAULT_VIEWPORT,
      { ...plain, deltaY: 3, deltaMode: 1 },
      centre
    );

    expect(lines.panY).toBe(-48);
  });

  it("zooms by an exponential step, harder for a harder turn, and out as far as in", () => {
    const small = wheelZoomFactor(-30);
    const hard = wheelZoomFactor(-240);

    expect(small).toBeGreaterThan(1);
    expect(Math.log(hard)).toBeGreaterThan(8 * Math.log(small));
    expect(wheelZoomFactor(60) * wheelZoomFactor(-60)).toBeCloseTo(1);
  });
});
