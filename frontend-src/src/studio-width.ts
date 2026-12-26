import type { LitElement, ReactiveController } from "lit";

/** With less room than this for Studio itself, the canvas needs all of the width. */
const NARROW_BELOW = 900;

export const isNarrowWidth = (width: number): boolean => width < NARROW_BELOW;

/**
 * Tells whether Studio itself is narrow. A media query would not do: it asks for the width of
 * the window, of which the sidebar of Home Assistant takes a part.
 */
export class StudioWidth implements ReactiveController {
  public isNarrow = false;
  private readonly host: LitElement;
  /** Called before the host is drawn for the other side of the limit. */
  private readonly onChange: (isNarrow: boolean) => void;
  private readonly observer = new ResizeObserver(([entry]) => {
    if (entry) this.measure(entry.contentRect.width);
  });

  public constructor(host: LitElement, onChange: (isNarrow: boolean) => void) {
    this.host = host;
    this.onChange = onChange;
    host.addController(this);
  }

  public hostConnected(): void {
    // The observer answers only after the first drawing, which would show the wide editor.
    const { width } = this.host.getBoundingClientRect();
    if (width > 0) this.isNarrow = isNarrowWidth(width);
    this.observer.observe(this.host);
  }

  public hostDisconnected(): void {
    this.observer.disconnect();
  }

  private measure(width: number): void {
    // Without a width Studio is hidden, and it comes back as it was.
    if (width === 0 || isNarrowWidth(width) === this.isNarrow) return;
    this.isNarrow = !this.isNarrow;
    this.onChange(this.isNarrow);
    this.host.requestUpdate();
  }
}
