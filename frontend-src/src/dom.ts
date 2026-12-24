/**
 * The text of the input or select an event came from. This is the one place that
 * reads it from `event.target`, which the DOM types as a plain `EventTarget`.
 */
export const inputValue = (event: Event): string =>
  (event.target as HTMLInputElement | HTMLSelectElement).value;

/** True while the user is typing in a field, where shortcuts must stay out of the way. */
export const isTypingTarget = (event: Event): boolean =>
  event
    .composedPath()
    .some(
      (target) =>
        target instanceof HTMLElement &&
        (target.matches("input, textarea, select") || target.isContentEditable)
    );

const PRESSED_WITH_SPACE = [
  "button",
  "summary",
  "[role='button']",
  "[role='checkbox']",
  "[role='menuitem']",
  "[role='option']",
  "[role='radio']",
  "[role='switch']",
  "[role='tab']",
].join();

/**
 * True when Space belongs to the control that has the focus: a field, or a button that was
 * reached with the keyboard. A button in `clicked` was pressed with the pointer, or had the
 * focus when something else was; there Space belongs to the page.
 */
export const usesSpace = (
  event: Event,
  clicked: readonly EventTarget[]
): boolean => {
  if (event.defaultPrevented || isTypingTarget(event)) return true;
  const [target] = event.composedPath();
  return (
    target instanceof HTMLElement &&
    target.matches(PRESSED_WITH_SPACE) &&
    !clicked.includes(target)
  );
};

/** True on macOS and iOS, where shortcuts use ⌘ instead of Ctrl. */
export const isMacPlatform = (): boolean =>
  /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Whether a click adds to the selection, or takes away what it already holds: Shift, or
 * Ctrl (⌘ on a Mac). The first click selects an item, the second one deselects it.
 */
export const isAdditiveClick = (
  event: Pick<MouseEvent, "shiftKey" | "ctrlKey" | "metaKey">
): boolean => event.shiftKey || event.ctrlKey || event.metaKey;

/** Saves `text` as a file the browser downloads. */
export const downloadFile = (
  fileName: string,
  text: string,
  type = "application/json"
): void => {
  const address = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = address;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(address);
};

/** Opens the browser's file chooser; resolves with the file, or `undefined` if none is chosen. */
export const chooseFile = (accept: string): Promise<File | undefined> =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("change", () => resolve(input.files?.[0]));
    input.addEventListener("cancel", () => resolve(undefined));
    input.click();
  });

/** The element that has the focus, also inside of web components. */
export const focusedElement = (): HTMLElement | undefined => {
  let focused = document.activeElement;
  while (focused?.shadowRoot?.activeElement) {
    focused = focused.shadowRoot.activeElement;
  }
  return focused instanceof HTMLElement ? focused : undefined;
};
