import type { Page } from "@playwright/test";

/** Fingers on the canvas, sent to the browser as a touch screen does. */

export interface Point {
  x: number;
  y: number;
}

const RADIUS_OF_FINGER = 12;
const STEPS = [0.25, 0.5, 0.75, 1];
/** After a flick a browser takes the next tap for the one that stops it, and makes no click. */
const REST_BEFORE_LIFT = 100;

export const between = (from: Point, to: Point, share: number): Point => ({
  x: from.x + (to.x - from.x) * share,
  y: from.y + (to.y - from.y) * share,
});

/**
 * Puts fingers down, moves or lifts them. Each call names every finger that is on the screen
 * afterwards, in the same order; one that is missing at the end was lifted.
 */
export const fingersOn = async (page: Page) => {
  const browser = await page.context().newCDPSession(page);
  return (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    ...places: Point[]
  ) =>
    browser.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: places.map((place, id) => ({
        ...place,
        id,
        radiusX: RADIUS_OF_FINGER,
        radiusY: RADIUS_OF_FINGER,
      })),
    });
};

export type Fingers = Awaited<ReturnType<typeof fingersOn>>;

/** Moves fingers that are down from their first places to others. */
export const moveFingers = async (
  touch: Fingers,
  from: Point[],
  to: Point[]
) => {
  for (const share of STEPS) {
    await touch(
      "touchMove",
      ...from.map((place, index) => between(place, to[index], share))
    );
  }
};

/** Drags with one finger, whose press a browser likes to give to a button that is close. */
export const dragWithFinger = async (
  page: Page,
  from: Point,
  dx: number,
  dy: number
) => {
  const touch = await fingersOn(page);
  await touch("touchStart", from);
  await moveFingers(touch, [from], [{ x: from.x + dx, y: from.y + dy }]);
  await page.waitForTimeout(REST_BEFORE_LIFT);
  await touch("touchEnd");
};

export const tap = async (page: Page, at: Point, times = 1) => {
  const touch = await fingersOn(page);
  for (let count = 0; count < times; count += 1) {
    await touch("touchStart", at);
    await touch("touchEnd");
  }
};
