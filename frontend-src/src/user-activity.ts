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
  /** The field that was typed in last. The text is safe once the focus has left it. */
  private typedIn?: EventTarget;

  public constructor(host: ReactiveControllerHost) {
    host.addController(this);
  }

  public hostConnected(): void {
    window.addEventListener("input", this.onInput, true);
  }

  public hostDisconnected(): void {
    window.removeEventListener("input", this.onInput, true);
    this.typedIn = undefined;
  }

  public get isUnderWay(): boolean {
    const focused = focusedElement();
    return (
      isGestureUnderWay() ||
      isDialogOpen() ||
      isPartOpen() ||
      (focused !== undefined &&
        (focused === this.typedIn || isInDialog(focused)))
    );
  }

  private readonly onInput = (event: Event): void => {
    const [target] = event.composedPath();
    this.typedIn = isTextField(target) ? target : undefined;
  };
}
