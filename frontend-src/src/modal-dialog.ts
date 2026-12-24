import { css, type LitElement, type ReactiveController } from "lit";
import { focusedElement } from "./dom";

/** The look of the `<dialog class="scrim">` around a dialog, which covers the whole page. */
export const modalStyles = css`
  .scrim {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    width: 100%;
    max-width: none;
    height: 100%;
    max-height: none;
    margin: 0;
    padding: 20px;
    border: 0;
    outline: none;
    background: rgba(8, 15, 24, 0.62);
    color: inherit;
    backdrop-filter: blur(3px);
  }
  .scrim::backdrop {
    display: none;
  }
`;

/**
 * Shows the `<dialog>` of an element as a modal for as long as the element is on the page.
 * The browser keeps the focus out of the page behind it. Escape and a click beside the
 * dialog call `onCancel`; whoever renders the element decides whether it goes away. Then the
 * focus returns to where it was.
 */
export class ModalDialog implements ReactiveController {
  private dialog?: HTMLDialogElement;
  private focusedBefore?: HTMLElement;
  private readonly host: LitElement;
  private readonly onCancel: () => void;

  public constructor(host: LitElement, onCancel: () => void) {
    this.host = host;
    this.onCancel = onCancel;
    host.addController(this);
  }

  public hostConnected(): void {
    this.focusedBefore = focusedElement();
    window.addEventListener("keydown", this.onWindowKeyDown, true);
  }

  public hostUpdated(): void {
    if (!this.dialog) {
      this.dialog = this.host.renderRoot.querySelector("dialog") ?? undefined;
      this.dialog?.addEventListener("cancel", this.onNativeCancel);
      this.dialog?.addEventListener("click", this.onClick);
      this.dialog?.addEventListener("keydown", this.onKeyDown);
    }
    if (!this.dialog || this.dialog.open) return;
    this.dialog.showModal();
    // The browser would choose the button that closes the dialog.
    this.dialog.focus();
  }

  public hostDisconnected(): void {
    window.removeEventListener("keydown", this.onWindowKeyDown, true);
    this.focusedBefore?.focus({ preventScroll: true });
  }

  /** The browser would close the dialog by itself on Escape. */
  private readonly onNativeCancel = (event: Event): void => {
    if (event.target !== this.dialog) return;
    event.preventDefault();
    this.onCancel();
  };

  private readonly onClick = (event: Event): void => {
    if (event.target === this.dialog) this.onCancel();
  };

  /**
   * The shortcuts of the page behind the dialog must not run, whatever has the focus. It
   * falls out of the dialog when the element that has it is disabled or removed. Such a key
   * is stopped here, and one pressed in the dialog once the dialog has seen it.
   */
  private readonly onWindowKeyDown = (event: Event): void => {
    const inDialog =
      this.dialog !== undefined && event.composedPath().includes(this.dialog);
    if (!inDialog) event.stopPropagation();
  };

  private readonly onKeyDown = (event: Event): void => {
    event.stopPropagation();
  };
}
