/** What an import asks about the entities of a dashboard file. */

import type { EntityQuestions, ImportReport } from "./types";

/** Whether there is anything to choose or to look at; without it the import just goes on. */
export const hasEntityQuestions = (questions: EntityQuestions): boolean =>
  questions.entities.length > 0 ||
  questions.slots.length > 0 ||
  questions.templates.length > 0;

/** The entities that fit every use of a question; `undefined` when all of them do. */
export const offeredEntities = (
  { offers }: EntityQuestions,
  fits: number[]
): string[] | undefined => {
  if (fits.length === 0) return undefined;
  const [first, ...others] = fits.map((place) => new Set(offers[place]));
  return [...first].filter((id) => others.every((other) => other.has(id)));
};

/** The names of the images that are gone when some web addresses are left out. */
export const imagesLeftOut = (
  { webAddresses }: ImportReport,
  leftOut: ReadonlySet<string>
): ReadonlySet<string> =>
  new Set(
    webAddresses
      .filter(({ id }) => leftOut.has(id))
      .flatMap(({ images }) => images)
  );

/** The questions without those that only elements ask that are not imported. */
export const questionsWithout = (
  questions: EntityQuestions,
  names: ReadonlySet<string>
): EntityQuestions => {
  if (names.size === 0) return questions;
  const remaining = <T extends { usedBy: string[] }>(asked: T[]): T[] =>
    asked
      .map((question) => ({
        ...question,
        usedBy: question.usedBy.filter((name) => !names.has(name)),
      }))
      .filter(({ usedBy }) => usedBy.length > 0);
  return {
    ...questions,
    entities: remaining(questions.entities),
    templates: remaining(questions.templates),
  };
};
