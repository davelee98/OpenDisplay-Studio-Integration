import type { LitElement, ReactiveController } from "lit";
import { beginGesture, isFinger, isTapOfFinger } from "./pointer-gesture";
import {
  pinchViewport,
  type FingerPair,
  type StagePoint,
  type Viewport,
} from "./viewport";

type Place = Pick<PointerEvent, "clientX" | "clientY">;

interface TouchViewOptions {
  /** Whether something happened where fingers move the view, so not on the buttons over it. */
  isOnView: (event: Event) => boolean;
  /** A place on the screen as a point of the stage. */
  pointAt: (place: Place) => StagePoint;
  viewport: () => Viewport;
  setViewport: (viewport: Viewport) => void;
  /** The last finger was lifted. */
  onLifted: () => void;
}

interface Finger {
  pressed: Place;
  now: Place;
}

interface Pinch {
  viewport: Viewport;
  before: FingerPair;
}

/**
 * Counts the fingers on the canvas. The first one is left to whatever it was put on. The press
 * of the second one ends that (`trackPointerGesture`), and the two zoom and move the view. A
 * finger that is left over afterwards does nothing until it is lifted.
 */
export class TouchView implements ReactiveController {
  private readonly host: LitElement;
  private readonly options: TouchViewOptions;
  private readonly fingers = new Map<number, Finger>();
  private pinch?: Pinch;
  /** Tells those who wait for the end of all gestures that no finger is left. */
  private endTouch?: () => void;
  /** Whether the last press on the canvas can still become a click. */
  private canClick = true;

  constructor(host: LitElement, options: TouchViewOptions) {
    this.host = host;
    this.options = options;
    host.addController(this);
  }

  hostConnected(): void {
    // The elements stop the press, so it is caught on its way to them.
    this.host.addEventListener("pointerdown", this.onPress, true);
    this.host.addEventListener("click", this.onClick, true);
    this.host.addEventListener("dblclick", this.onClick, true);
    window.addEventListener("pointermove", this.onMove, true);
    window.addEventListener("pointerup", this.onLift, true);
    window.addEventListener("pointercancel", this.onLift, true);
  }

  hostDisconnected(): void {
    this.host.removeEventListener("pointerdown", this.onPress, true);
    this.host.removeEventListener("click", this.onClick, true);
    this.host.removeEventListener("dblclick", this.onClick, true);
    window.removeEventListener("pointermove", this.onMove, true);
    window.removeEventListener("pointerup", this.onLift, true);
    window.removeEventListener("pointercancel", this.onLift, true);
    this.forget();
  }

  /** Whether a finger is on the canvas. */
  get isTouched(): boolean {
    return this.fingers.size > 0;
  }

  private forget(): void {
    this.fingers.clear();
    this.pinch = undefined;
    this.endTouch?.();
    this.endTouch = undefined;
  }

  private onPress = (event: PointerEvent): void => {
    this.canClick = true;
    if (!isFinger(event)) return;
    // No other finger is on the screen, whatever became of the ones before.
    if (event.isPrimary) this.forget();
    if (!this.options.isOnView(event)) return;
    this.fingers.set(event.pointerId, { pressed: event, now: event });
    this.endTouch ??= beginGesture();
    if (this.fingers.size < 2) return;
    event.stopPropagation();
    this.canClick = false;
    this.beginPinch();
  };

  private onMove = (event: PointerEvent): void => {
    const finger = this.fingers.get(event.pointerId);
    if (!finger) return;
    finger.now = event;
    if (!isTapOfFinger(finger.pressed, event)) this.canClick = false;
    const now = this.firstTwo();
    if (!this.pinch || !now) return;
    const { viewport, before } = this.pinch;
    this.options.setViewport(pinchViewport(viewport, before, now));
  };

  private onLift = (event: PointerEvent): void => {
    if (!this.fingers.delete(event.pointerId)) return;
    this.beginPinch();
    if (this.isTouched) return;
    this.forget();
    this.options.onLifted();
  };

  /** Starts from where the fingers are now, or ends with fewer than two of them. */
  private beginPinch(): void {
    const before = this.firstTwo();
    this.pinch = before && { viewport: this.options.viewport(), before };
  }

  private firstTwo(): FingerPair | undefined {
    const [first, second] = [...this.fingers.values()];
    if (!second) return undefined;
    const { pointAt } = this.options;
    return [pointAt(first.now), pointAt(second.now)];
  }

  /**
   * A browser can still make a click of a short drag, which would then select or join what was
   * under the finger. A key that presses a button has no `detail`.
   */
  private onClick = (event: MouseEvent): void => {
    const isFromPointer = event.detail > 0;
    if (this.canClick || !isFromPointer || !this.options.isOnView(event)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
}
