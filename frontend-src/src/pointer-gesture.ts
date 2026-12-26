export interface GestureTarget {
  addEventListener(type: string, listener: (event: PointerEvent) => void): void;
  removeEventListener(
    type: string,
    listener: (event: PointerEvent) => void
  ): void;
}

type ScreenPoint = Pick<PointerEvent, "clientX" | "clientY">;
type GestureOrigin = ScreenPoint &
  Pick<PointerEvent, "pointerId" | "pointerType">;

/** A finger that taps trembles more than a mouse that clicks, by so many px. */
const FINGER_TREMBLE = 8;

/** A device can have a mouse, a pen and a touch screen, so each press tells what it is. */
export const isFinger = (event: Pick<PointerEvent, "pointerType">): boolean =>
  event.pointerType === "touch";

const isWithin = (
  distance: number,
  from: ScreenPoint,
  to: ScreenPoint
): boolean =>
  Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY) < distance;

/** Whether a finger that was put down in one place and is now in another only taps. */
export const isTapOfFinger = (from: ScreenPoint, to: ScreenPoint): boolean =>
  isWithin(FINGER_TREMBLE, from, to);

interface PointerGestureOptions {
  /** The press that began it. Movement is measured from here, and only of this pointer. */
  origin: GestureOrigin;
  /**
   * Distance in px before the gesture counts as started; 0 starts on the first move. A finger
   * has to go further than any other pointer.
   */
  threshold?: number;
  /** Listener host, `window` by default. */
  target?: GestureTarget;
  /** Called once, on the first move past the threshold. */
  onActivate?: (event: PointerEvent) => void;
  /** Called on every move once activated. */
  onMove?: (event: PointerEvent) => void;
  /** Called when the pointer is released, whether or not the gesture activated. */
  onEnd?: (event: PointerEvent, activated: boolean) => void;
  onCancel?: () => void;
}

/** The gestures under way, and who waits for all of them. */
const underWay = new Set<object>();
let waiting: Array<() => void> = [];

/** Settles when no pointer gesture is under way; at once when there is none. */
export const gesturesEnded = async (): Promise<void> => {
  while (underWay.size > 0) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
};

const endGesture = (gesture: object): void => {
  underWay.delete(gesture);
  if (underWay.size > 0) return;
  const told = waiting;
  waiting = [];
  for (const resolve of told) resolve();
};

/**
 * Track the gesture of one pointer on `window`: threshold, move, release, cancel. Every
 * listener is removed when the gesture ends; the returned function ends it early
 * without calling any handler.
 */
export const trackPointerGesture = (
  options: PointerGestureOptions
): (() => void) => {
  const {
    origin,
    threshold = 0,
    target = window,
    onActivate,
    onMove,
    onEnd,
    onCancel,
  } = options;
  const reach =
    threshold > 0 && isFinger(origin)
      ? Math.max(threshold, FINGER_TREMBLE)
      : threshold;
  const isOther = (event: PointerEvent): boolean =>
    event.pointerId !== origin.pointerId;
  let activated = false;
  const gesture = {};
  underWay.add(gesture);
  const dispose = (): void => {
    endGesture(gesture);
    target.removeEventListener("pointermove", handleMove);
    target.removeEventListener("pointerup", handleUp);
    target.removeEventListener("pointercancel", handleCancel);
  };
  const handleMove = (event: PointerEvent): void => {
    if (isOther(event)) return;
    if (!activated) {
      if (isWithin(reach, origin, event)) return;
      activated = true;
      onActivate?.(event);
    }
    onMove?.(event);
  };
  const handleUp = (event: PointerEvent): void => {
    if (isOther(event)) return;
    dispose();
    onEnd?.(event, activated);
  };
  const handleCancel = (event: PointerEvent): void => {
    if (isOther(event)) return;
    dispose();
    onCancel?.();
  };
  target.addEventListener("pointermove", handleMove);
  target.addEventListener("pointerup", handleUp);
  target.addEventListener("pointercancel", handleCancel);
  return dispose;
};
