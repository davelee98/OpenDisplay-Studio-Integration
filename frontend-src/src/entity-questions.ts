/** What an import asks about the entities of a dashboard file. */

import type { ElementUse, EntityQuestions, ImportChoices } from "./types";

/** What the user chose for the entities and the slots of a dashboard file. */
export type EntityChoices = Pick<ImportChoices, "entities" | "slots">;

/** Whether there is an entity to choose. */
export const hasEntityChoices = (questions: EntityQuestions): boolean =>
  questions.entities.length > 0 || questions.slots.length > 0;

/** Whether there is anything to choose or to look at; without it the import just goes on. */
export const hasEntityQuestions = (questions: EntityQuestions): boolean =>
  hasEntityChoices(questions) ||
  questions.templates.length > 0 ||
  questions.unclearWidgets.length > 0 ||
  questions.tooMany;

/** The entities that fit every use of a question; `undefined` when all of them do. */
export const offeredEntities = (
  { offers }: EntityQuestions,
  fits: number[]
): string[] | undefined => {
  if (fits.length === 0) return undefined;
  const [first, ...others] = fits.map((place) => new Set(offers[place]));
  return [...first].filter((id) => others.every((other) => other.has(id)));
};

/** The names of the elements that use something, each once. */
export const userNames = (usedBy: ElementUse[]): string[] => [
  ...new Set(usedBy.map(({ name }) => name)),
];

/** The questions without those that only elements ask that are left out with an address. */
export const questionsWithout = (
  questions: EntityQuestions,
  leftOut: ReadonlySet<string>
): EntityQuestions => {
  if (leftOut.size === 0) return questions;
  const remaining = <T extends { usedBy: ElementUse[] }>(asked: T[]): T[] =>
    asked
      .map((question) => ({
        ...question,
        usedBy: question.usedBy.filter(
          ({ leftOutWith }) => !leftOutWith.some((id) => leftOut.has(id))
        ),
      }))
      .filter(({ usedBy }) => usedBy.length > 0);
  return {
    ...questions,
    entities: remaining(questions.entities),
    templates: remaining(questions.templates),
  };
};

/** The choices with another one for an entity; the file keeps its own without one. */
export const withEntityChosen = (
  choices: EntityChoices,
  { id, chosen }: { id: string; chosen: string | undefined }
): EntityChoices => {
  const entities = { ...choices.entities };
  if (chosen === undefined || chosen === id) delete entities[id];
  else entities[id] = chosen;
  return { ...choices, entities };
};

/** The choices with other entities for a slot; none leaves it empty. */
export const withSlotChosen = (
  choices: EntityChoices,
  { id, chosen }: { id: string; chosen: string[] }
): EntityChoices => {
  const slots = { ...choices.slots };
  if (chosen.length === 0) delete slots[id];
  else slots[id] = chosen;
  return { ...choices, slots };
};
