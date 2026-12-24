import type { LitElement, ReactiveController } from "lit";
import { focusedElement } from "./dom";

/** The one of the shell, while Studio is on the page. */
const shell: { source?: FocusSource } = {};

/**
 * Remembers which element has the focus. The result gives the focus back to it, and Space then
 * belongs to the page or to the element as before, whatever moved the focus in the meantime.
 */
export const rememberFocus = (): (() => void) => {
  const element = focusedElement();
  const fromPointer = shell.source?.isPointer;
  return () => {
    if (!element) return;
    if (shell.source) shell.source.moveTo(element, fromPointer);
    else element.focus({ preventScroll: true });
  };
};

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
    shell.source = this;
    window.addEventListener("pointerdown", this.onPointerDown, true);
    window.addEventListener("keydown", this.onKeyDown, true);
  }

  hostDisconnected(): void {
    if (shell.source === this) shell.source = undefined;
    window.removeEventListener("pointerdown", this.onPointerDown, true);
    window.removeEventListener("keydown", this.onKeyDown, true);
  }

  get isPointer(): boolean {
    return this.fromPointer;
  }

  /** Moves the focus to what stands for the same thing, so it still counts as before. */
  moveTo(element: HTMLElement, fromPointer = this.fromPointer): void {
    element.focus({ preventScroll: true });
    this.focusBeforeKey = element;
    this.fromPointer = fromPointer;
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
