import type { ReactiveController, ReactiveControllerHost } from "lit";
import { focusedElement, isTextField, isInDialog } from "./dom";
import { isPartOpen } from "./floating-part";
import { isDialogOpen } from "./modal-dialog";
import { isGestureUnderWay } from "./pointer-gesture";

/**
 * Knows whether the user is in the middle of something that the page must not disturb by
 * itself: a gesture, an open dialog or menu, or a text that is being typed.
 */
export class UserActivity implements ReactiveController {
  /** The field to wait for while it has the focus, because its text is not stored yet. */
  private inUse?: HTMLElement;

  public constructor(host: ReactiveControllerHost) {
    host.addController(this);
  }

  public hostConnected(): void {
    window.addEventListener("input", this.onInput, true);
  }

  public hostDisconnected(): void {
    window.removeEventListener("input", this.onInput, true);
    this.inUse = undefined;
  }

  /** Waits until the focus has left the field where it is now. */
  public waitForField(): void {
    this.inUse = focusedElement();
  }

  public get isUnderWay(): boolean {
    const focused = focusedElement();
    return (
      isGestureUnderWay() ||
      isDialogOpen() ||
      isPartOpen() ||
      (focused !== undefined && (focused === this.inUse || isInDialog(focused)))
    );
  }

  private readonly onInput = (event: Event): void => {
    const [target] = event.composedPath();
    this.inUse = isTextField(target) ? target : undefined;
    // This one does not get out of a web component, so it is heard at the field itself.
    this.inUse?.addEventListener("change", this.onChange);
  };

  /** The text was taken over, as after Enter. The next letter begins another one. */
  private readonly onChange = (event: Event): void => {
    event.currentTarget?.removeEventListener("change", this.onChange);
    if (event.currentTarget === this.inUse) this.inUse = undefined;
  };
}
