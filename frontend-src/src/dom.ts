import { typedName } from "./stored-limits";

/**
 * The text of the input or select an event came from. This is the one place that
 * reads it from `event.target`, which the DOM types as a plain `EventTarget`.
 */
export const inputValue = (event: Event): string =>
  (event.target as HTMLInputElement | HTMLSelectElement).value;

/**
 * The name in the field an event came from. More characters than a name can have are taken out
 * of the field, but not while an input method is still composing: then there is no name yet.
 * That is why the field needs `compositionend` beside `input`.
 */
export const nameFrom = (event: Event): string | undefined => {
  if (event instanceof InputEvent && event.isComposing) return undefined;
  const input = event.target as HTMLInputElement;
  const { value, selectionStart } = input;
  const { name, caret } = typedName(value, selectionStart ?? value.length);
  if (name !== value) {
    input.value = name;
    input.setSelectionRange(caret, caret);
  }
  return name;
};

/** True while the user is typing in a field, where shortcuts must stay out of the way. */
export const isTypingTarget = (event: Event): boolean =>
  event
    .composedPath()
    .some(
      (target) =>
        target instanceof HTMLElement &&
        (target.matches("input, textarea, select") || target.isContentEditable)
    );

/**
 * True for a search field with a text. The browser empties it on Escape, so the key means
 * nothing else there.
 */
export const isFilledSearch = (event: Event): boolean => {
  const [target] = event.composedPath();
  return (
    target instanceof HTMLInputElement &&
    target.type === "search" &&
    target.value !== ""
  );
};

const TEXT_FIELD =
  "textarea, input:not([type='checkbox'], [type='radio'], [type='range'], [type='color'], [type='search'])";

/** Whether somebody types a text there that is to be kept, and not only looks for something. */
export const isTextField = (
  target: EventTarget | undefined
): target is HTMLElement =>
  target instanceof HTMLElement &&
  (target.matches(TEXT_FIELD) || target.isContentEditable);

const POPUPS = [
  "dialog",
  "[role='dialog']",
  "[role='alertdialog']",
  "[role='listbox']",
  "[role='menu']",
].join();

/**
 * True for a key that is pressed in a list, menu or dialog that floats over the page. Home
 * Assistant's own fields open such parts, some of them outside of Studio.
 */
export const isInPopup = (event: Event): boolean =>
  event
    .composedPath()
    .some((target) => target instanceof HTMLElement && target.matches(POPUPS));

/** Whether an element is in such a part, also as the content of a web component. */
export const isInDialog = (element: Element): boolean => {
  let shown: Element | null = element;
  while (shown && !shown.matches(POPUPS)) shown = shownIn(shown);
  return shown !== null;
};

const PRESSED_WITH_ENTER = ["button", "summary", "[role='button']"];
const PRESSED_WITH_SPACE = [
  ...PRESSED_WITH_ENTER,
  "[role='checkbox']",
  "[role='menuitem']",
  "[role='menuitemcheckbox']",
  "[role='menuitemradio']",
  "[role='option']",
  "[role='radio']",
  "[role='switch']",
  "[role='tab']",
  "[role='treeitem']",
];

const comesFrom = (event: Event, controls: string[]): boolean => {
  const [target] = event.composedPath();
  return target instanceof HTMLElement && target.matches(controls.join());
};

/**
 * True when Enter presses the button that has the focus, if that was reached with the
 * keyboard. After a click on a button, Enter belongs to the page, as Space does.
 */
export const usesEnter = (
  event: KeyboardEvent,
  focusFromPointer: boolean
): boolean =>
  event.key === "Enter" &&
  !focusFromPointer &&
  comesFrom(event, PRESSED_WITH_ENTER);

/**
 * True when Space belongs to the control that has the focus: a field, or a button that was
 * reached with the keyboard. After a click on a button, Space belongs to the page.
 */
export const usesSpace = (event: Event, focusFromPointer: boolean): boolean => {
  if (event.defaultPrevented || isTypingTarget(event) || isInPopup(event)) {
    return true;
  }
  return !focusFromPointer && comesFrom(event, PRESSED_WITH_SPACE);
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
  type: string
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

/**
 * Puts the focus on a part of the page that does not take it by itself, for when the control
 * that had it is gone. Tab goes on from there, and a later click does not focus it.
 */
export const focusOnce = (element: HTMLElement): void => {
  element.tabIndex = -1;
  element.addEventListener("blur", () => element.removeAttribute("tabindex"), {
    once: true,
  });
  element.focus({ preventScroll: true });
};

/** A button of Home Assistant cannot take the focus before it was drawn. */
export const focusWhenDrawn = async (
  element: HTMLElement & { updateComplete?: Promise<unknown> }
): Promise<void> => {
  await element.updateComplete;
  if (element.isConnected) element.focus();
};

/** Puts the focus on a panel. A host without a box of its own cannot have it. */
export const focusPanelOf = (host: HTMLElement): void => {
  const parts = [...(host.shadowRoot?.children ?? [])];
  const shown = parts.find(
    (part): part is HTMLElement =>
      part instanceof HTMLElement && part.getClientRects().length > 0
  );
  focusOnce(shown ?? host);
};

/** The topmost element at a point of the window, also inside of web components. */
export const elementAt = (x: number, y: number): Element | undefined => {
  let element = document.elementFromPoint(x, y);
  let inner = element?.shadowRoot?.elementFromPoint(x, y);
  while (inner && inner !== element) {
    element = inner;
    inner = element.shadowRoot?.elementFromPoint(x, y);
  }
  return element ?? undefined;
};

/** The element that has the focus, also inside of web components. */
export const focusedElement = (): HTMLElement | undefined => {
  let focused = document.activeElement;
  while (focused?.shadowRoot?.activeElement) {
    focused = focused.shadowRoot.activeElement;
  }
  return focused instanceof HTMLElement ? focused : undefined;
};

/** What an element is shown in, also as the content of a web component. */
const shownIn = (element: Element): Element | null => {
  const root: Node = element.getRootNode();
  return (
    element.assignedSlot ??
    element.parentElement ??
    (root instanceof ShadowRoot ? root.host : null)
  );
};

/** Whether an element is shown in another one, also as the content of a web component. */
export const isInside = (container: Element, element: Element): boolean => {
  let shown: Element | null = element;
  while (shown && shown !== container) shown = shownIn(shown);
  return shown !== null;
};

/** The field that has the focus, and what is in it. */
interface FieldInUse {
  field: HTMLElement;
  text: string;
}

export const fieldInUse = (): FieldInUse | undefined => {
  const field = focusedElement();
  if (!field) return undefined;
  if (field.matches("input, textarea, select")) {
    const { value } = field as HTMLInputElement | HTMLSelectElement;
    return { field, text: value };
  }
  return field.isContentEditable
    ? { field, text: field.textContent }
    : undefined;
};

/** Whether the user went to a field, or typed in one, since `before` was looked up. */
export const hasTypedSince = (before: FieldInUse | undefined): boolean => {
  const now = fieldInUse();
  if (!now) return false;
  return now.field !== before?.field || now.text !== before.text;
};

/**
 * Takes the focus from a row of a tree. A press on the canvas leaves the focus where it was, but
 * the arrow keys that follow are meant for what was pressed and not for the tree.
 */
export const leaveTree = (): void => {
  const focused = focusedElement();
  const row = "[role='treeitem']";
  // A press on the eye or the lock of a row leaves the focus there.
  if (focused?.matches(`${row}, ${row} button`)) focused.blur();
};
