/**
 * Characters that show nothing, look like a space or turn the text around them: controls,
 * formatting such as the right-to-left override, and separators other than a plain space.
 */
const HIDDEN = /(?![\n\t ])[\p{C}\p{Z}]/gu;

/** The most characters of a text that are shown; an address of an Image has fewer. */
const MAX_SHOWN = 2048;

export interface VisibleText {
  text: string;
  /** How many more characters there are than the text shows. */
  hidden: number;
}

/** A text from someone else's file as it really is: what cannot be seen is written out. */
export const visibleText = (text: string): VisibleText => {
  const characters = [...text];
  const shown = characters
    .slice(0, MAX_SHOWN)
    .join("")
    .replace(
      HIDDEN,
      (character) =>
        `\\u{${(character.codePointAt(0) ?? 0).toString(16).padStart(4, "0")}}`
    );
  return {
    text: shown,
    hidden: Math.max(0, characters.length - MAX_SHOWN),
  };
};
