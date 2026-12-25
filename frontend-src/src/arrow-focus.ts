/** How far a key moves the focus; left and right change places in a right-to-left page. */
const stepOf = (key: string, list: Element): number => {
  const forward = getComputedStyle(list).direction === "rtl" ? -1 : 1;
  const steps: Record<string, number> = {
    ArrowRight: forward,
    ArrowLeft: -forward,
    ArrowDown: 1,
    ArrowUp: -1,
  };
  return steps[key] ?? 0;
};

/**
 * Moves the focus among the buttons of a list that is one tab stop, with the arrow keys, Home
 * and End. The ends are joined. Gives the button that has the focus now, or `undefined` for a
 * key that is not for the list.
 */
export const moveFocus = (
  event: KeyboardEvent,
  list: Element
): HTMLButtonElement | undefined => {
  // With one of these the key is a shortcut of the browser or the panel.
  if (event.altKey || event.ctrlKey || event.metaKey) return undefined;
  const buttons = [...list.querySelectorAll("button")];
  const index = buttons.findIndex((button) => button.matches(":focus"));
  const step = stepOf(event.key, list);
  let target: HTMLButtonElement | undefined;
  if (event.key === "Home") {
    target = buttons[0];
  } else if (event.key === "End") {
    target = buttons.at(-1);
  } else if (step !== 0) {
    target = buttons[(index + step + buttons.length) % buttons.length];
  }
  if (!target) return undefined;
  event.preventDefault();
  target.focus();
  return target;
};
