/** The part of a key press that decides where the focus of a menu goes. */
interface MenuKey {
  key: string;
  shiftKey: boolean;
}

/**
 * The entry of a menu that a key moves to, from the entry that has the focus (-1 for none). The
 * ends are joined. Gives `undefined` for a key that does not move the focus.
 */
export const menuStep = (
  { key, shiftKey }: MenuKey,
  current: number,
  count: number
): number | undefined => {
  if (count === 0) return undefined;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "ArrowDown" || (key === "Tab" && !shiftKey)) {
    return (current + 1) % count;
  }
  if (key === "ArrowUp" || (key === "Tab" && shiftKey)) {
    return current <= 0 ? count - 1 : current - 1;
  }
  return undefined;
};
