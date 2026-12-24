import type { LitElement, ReactiveController } from "lit";
import { focusedElement } from "./dom";

/**
 * Tells whether the element with the focus got it from the pointer or from the keyboard. A
 * press of the pointer counts for whatever has the focus then, because a press on the canvas
 * leaves the focus where it was. A key counts only when it moved the focus.
 *
 * It belongs to the shell, so that it also knows of the click that made the canvas appear.
 */
export class FocusSource implements ReactiveController {
  private fromPointer = false;
  private lastInput: "pointer" | "key" = "key";
  private focusBeforeKey?: HTMLElement;

  constructor(host: LitElement) {
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener("pointerdown", this.onPointerDown, true);
    window.addEventListener("keydown", this.onKeyDown, true);
  }

  hostDisconnected(): void {
    window.removeEventListener("pointerdown", this.onPointerDown, true);
    window.removeEventListener("keydown", this.onKeyDown, true);
  }

  get isPointer(): boolean {
    return this.fromPointer;
  }

  /** Moves the focus to what stands for the same thing, so it still counts as before. */
  moveTo(element: HTMLElement): void {
    element.focus({ preventScroll: true });
    this.focusBeforeKey = element;
  }

  private onPointerDown = (): void => {
    this.fromPointer = true;
    this.lastInput = "pointer";
  };

  /** The focus moves after a key was handled, so the next key sees what this one did. */
  private onKeyDown = (): void => {
    const focused = focusedElement();
    if (this.lastInput === "key" && focused !== this.focusBeforeKey) {
      this.fromPointer = false;
    }
    this.lastInput = "key";
    this.focusBeforeKey = focused;
  };
}
