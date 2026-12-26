import { html, type TemplateResult } from "lit";

/** A sentence with a place for a name, or one that needs none. */
export type NamedSentence = (name: string) => string;

/** Stands in the sentence until the name takes its place. No text has it. */
const PLACE = "\u0000";

/**
 * Puts the name of a stranger into a sentence. A name written from right to left keeps its
 * own direction and does not turn the words around it.
 */
export const namedSentence = (
  sentence: NamedSentence,
  name: string
): TemplateResult => {
  const [before, after] = sentence(PLACE).split(PLACE);
  if (after === undefined) {
    return html`
      ${before}
    `;
  }
  // Each space that the formatter adds would be seen beside the quotation marks.
  // prettier-ignore
  return html`${before}<bdi>${name}</bdi>${after}`;
};
