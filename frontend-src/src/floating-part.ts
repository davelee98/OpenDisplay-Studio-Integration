import type { LitElement, ReactiveController } from "lit";
import { commandForKey } from "./commands";
import { focusedElement, isTypingTarget } from "./dom";
import { rememberFocus } from "./focus-source";

/** The parts on the page, in the order in which they were opened. */
const openParts: FloatingPart[] = [];

/** Whether a popover or menu floats over the page. */
export const isAnyPartOpen = (): boolean => openParts.length > 0;

/** Whether what had the focus is gone, so that keys do nothing. */
export const hasNoFocus = (): boolean => {
  const focused = focusedElement();
  return focused === undefined || focused === document.body;
};

/**
 * A part that floats over the page, such as a popover or a menu, owns the keyboard for as
 * long as it is on the page: no shortcut acts on the dashboard behind it, wherever the focus
 * is. Escape calls `onEscape` of the part that was opened last. Every other key does what it
 * does in the element that has the focus. When the part goes away, the focus returns to where
 * it was.
 */
export class FloatingPart implements ReactiveController {
  private giveFocusBack?: () => void;
  private readonly onEscape: () => void;

  public constructor(host: LitElement, onEscape: () => void) {
    this.onEscape = onEscape;
    host.addController(this);
  }

  public hostConnected(): void {
    this.giveFocusBack = rememberFocus();
    openParts.push(this);
    window.addEventListener("keydown", this.onWindowKeyDown, true);
    document.addEventListener("keydown", this.onDocumentKeyDown);
  }

  public hostDisconnected(): void {
    window.removeEventListener("keydown", this.onWindowKeyDown, true);
    document.removeEventListener("keydown", this.onDocumentKeyDown);
    openParts.splice(openParts.indexOf(this), 1);
    // The focus is gone with the part, unless the user already moved it to something else.
    if (hasNoFocus()) this.returnFocus();
  }

  /** Gives the focus back now, for an action that moves it itself. */
  public returnFocus(): void {
    this.giveFocusBack?.();
    this.keepFocus();
  }

  /** The focus stays where it is or goes, as after a click outside the part. */
  public keepFocus(): void {
    this.giveFocusBack = undefined;
  }

  private readonly onWindowKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || openParts.at(-1) !== this) return;
    event.stopPropagation();
    // A dialog around the part would close as well.
    event.preventDefault();
    this.onEscape();
  };

  /**
   * The shortcuts listen on the window, which comes after the document. Everything before it
   * still gets the key, also the lists that Home Assistant opens outside of Studio.
   */
  private readonly onDocumentKeyDown = (event: KeyboardEvent): void => {
    event.stopPropagation();
    const isChord = event.ctrlKey || event.metaKey;
    // Ctrl+S or Ctrl+D would otherwise save or bookmark the page of the browser.
    if (isChord && !isTypingTarget(event) && commandForKey(event)) {
      event.preventDefault();
    }
  };
}
