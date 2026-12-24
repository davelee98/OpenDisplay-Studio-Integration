/** What an import asks about the entities of a dashboard file. */

import type { ElementUse, EntityQuestions } from "./types";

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
