/**
 * Characters that show nothing, look like a space or turn the text around them: controls and
 * formatting, every kind of space, and what Unicode says is not drawn, such as fillers and
 * joiners. Only the empty Braille pattern has no such property.
 */
const BLANKS =
  /[\p{C}\p{Z}\p{White_Space}\p{Default_Ignorable_Code_Point}\u2800]+/gu;
const REPEATED = /(.)\1*/gsu;

/** The most characters of a text that are shown; an address of an Image has fewer. */
const MAX_SHOWN = 2048;

export interface VisibleText {
  text: string;
  /** How many more characters there are than the text shows. */
  hidden: number;
}

const writtenOut = (blanks: string): string =>
  // One space between two words is what it looks like.
  blanks === " "
    ? blanks
    : blanks.replace(REPEATED, (run: string, character: string) => {
        const code = (character.codePointAt(0) ?? 0).toString(16);
        const count = run.length / character.length;
        const times = count > 1 ? `×${count}` : "";
        return `\\u{${code.padStart(4, "0")}}${times}`;
      });

/** A text from someone else's file as it really is: what cannot be seen is written out. */
export const visibleText = (text: string): VisibleText => {
  const characters = [...text.replace(BLANKS, writtenOut)];
  return {
    text: characters.slice(0, MAX_SHOWN).join(""),
    hidden: Math.max(0, characters.length - MAX_SHOWN),
  };
};

/** Several names from someone else's file, one after the other. */
export const visibleNames = (names: string[]): string =>
  names.map((name) => visibleText(name).text).join(", ");
