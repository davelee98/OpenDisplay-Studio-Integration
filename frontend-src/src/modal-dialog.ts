import { css, type LitElement, type ReactiveController } from "lit";
import { focusWhenDrawn } from "./dom";
import { rememberFocus } from "./focus-source";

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

/** The look of a dialog with a header and a footer; each sets the width of its `.dialog`. */
export const dialogStyles = css`
  :host {
    display: contents;
  }
  .dialog {
    max-height: calc(100vh - 40px);
    overflow: auto;
    border-radius: 14px;
    background: var(--studio-surface);
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
  }
  .dialog > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 20px 8px;
  }
  .dialog h2 {
    margin: 3px 0 0;
    font-size: 21px;
  }
  .dialog footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding: 14px 20px;
    border-top: 1px solid var(--studio-border);
  }
`;

/** The dialogs on the page. */
const openDialogs = new Set<ModalDialog>();

export const isDialogOpen = (): boolean => openDialogs.size > 0;

/**
 * Shows the `<dialog>` of an element as a modal for as long as the element is on the page.
 * The browser keeps the focus out of the page behind it. Escape and a click beside the
 * dialog call `onCancel`, unless it stays on such a click. Whoever renders the element
 * decides whether it goes away. Then the focus returns to where it was. It begins at the top
 * of the dialog, or at what `start` gives.
 */
export class ModalDialog implements ReactiveController {
  private dialog?: HTMLDialogElement;
  private giveFocusBack?: () => void;
  private readonly host: LitElement;
  private readonly onCancel: () => void;
  private readonly staysOnClickBeside: boolean;
  private readonly start?: () => HTMLElement | undefined;

  public constructor(
    host: LitElement,
    onCancel: () => void,
    {
      staysOnClickBeside = false,
      start,
    }: {
      staysOnClickBeside?: boolean;
      start?: () => HTMLElement | undefined;
    } = {}
  ) {
    this.host = host;
    this.onCancel = onCancel;
    this.staysOnClickBeside = staysOnClickBeside;
    this.start = start;
    host.addController(this);
  }

  public hostConnected(): void {
    openDialogs.add(this);
    this.giveFocusBack = rememberFocus();
    window.addEventListener("keydown", this.onWindowKeyDown, true);
    // Home Assistant puts the panel back after a while, and the dialog has to open again.
    if (this.dialog) this.host.requestUpdate();
  }

  public hostUpdated(): void {
    // An element that was removed can still be drawn once more. It opens nothing.
    if (!this.host.isConnected) return;
    if (!this.dialog) {
      this.dialog = this.host.renderRoot.querySelector("dialog") ?? undefined;
      this.dialog?.addEventListener("cancel", this.onNativeCancel);
      this.dialog?.addEventListener("click", this.onClick);
      this.dialog?.addEventListener("keydown", this.onKeyDown);
    }
    if (!this.dialog || this.dialog.open) return;
    this.dialog.showModal();
    // The browser would choose the button that closes the dialog.
    this.focus();
  }

  /** Starts again where the dialog began, for when the element with the focus went away. */
  public focus(): void {
    this.dialog?.focus();
    const start = this.start?.();
    if (start) void focusWhenDrawn(start);
  }

  public hostDisconnected(): void {
    openDialogs.delete(this);
    window.removeEventListener("keydown", this.onWindowKeyDown, true);
    // It would come back as one that lets the focus go to the page behind it.
    this.dialog?.close();
    this.giveFocusBack?.();
  }

  /** The browser would close the dialog by itself on Escape. */
  private readonly onNativeCancel = (event: Event): void => {
    if (event.target !== this.dialog) return;
    event.preventDefault();
    this.onCancel();
  };

  private readonly onClick = (event: MouseEvent): void => {
    // The second click of two was meant for what opened the dialog.
    if (this.staysOnClickBeside || event.detail > 1) return;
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
