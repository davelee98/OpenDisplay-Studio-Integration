import type { LitElement, ReactiveController } from "lit";

/**
 * Does something to a part of an element that needs its size, such as scrolling. While the part
 * is hidden, as in a closed sheet, it waits until the part is shown, and then does it once.
 */
export class WhenShown implements ReactiveController {
  private isWaiting = false;
  private readonly part: () => HTMLElement | undefined;
  private readonly action: () => void;
  private readonly observer = new ResizeObserver(() => this.tryNow());

  public constructor(
    host: LitElement,
    part: () => HTMLElement | undefined,
    action: () => void
  ) {
    this.part = part;
    this.action = action;
    host.addController(this);
  }

  /** Asks for the action: now, or as soon as the part can be seen. */
  public ask(): void {
    this.isWaiting = true;
    this.hostUpdated();
  }

  /** The part may be another element after a drawing. */
  public hostUpdated(): void {
    if (!this.isWaiting) return;
    this.observer.disconnect();
    this.tryNow();
    const part = this.part();
    if (this.isWaiting && part) this.observer.observe(part);
  }

  public hostDisconnected(): void {
    this.observer.disconnect();
  }

  private tryNow(): void {
    if (!this.isWaiting || !this.part()?.clientHeight) return;
    this.isWaiting = false;
    this.observer.disconnect();
    this.action();
  }
}
