/** What the user has to know before a file is imported, in words. */

import { strings } from "./strings";
import type { GroupPlan, ImportReport, Note } from "./types";

/** The notes of a report, in the order the dialog shows them. */
export const importNotes = (report: ImportReport): Note[] => {
  const text = strings.importDialog;
  const notes: Note[] = [];
  if (report.gridLost) notes.push({ ...text.gridLost, names: [] });
  if (report.missingWidgets.length > 0) {
    notes.push({ ...text.missingWidgets, names: report.missingWidgets });
  }
  if (report.missingFonts.length > 0) {
    notes.push({ ...text.missingFonts, names: report.missingFonts });
  }
  return notes;
};

/** Whether the user has to see the report; without anything in it the import just goes on. */
export const hasSomethingToTell = (report: ImportReport): boolean =>
  importNotes(report).length > 0 || report.webAddresses.length > 0;

type GroupReport = Pick<
  GroupPlan,
  "report" | "colorsToMap" | "adjusted" | "templated" | "minimum"
>;

type ScaleReview = Pick<GroupPlan, "templated" | "minimum">;

/** The notes about elements that did not get smaller with the rest of a group. */
export const scaleNotes = (review: ScaleReview): Note[] => {
  const text = strings.groupFile;
  return [
    { ...text.templated, names: review.templated },
    { ...text.minimum, names: review.minimum },
  ].filter(({ names }) => names.length > 0);
};

/** Whether there is something to know or to choose about a group, besides its entities. */
export const hasGroupReport = (review: GroupReport): boolean =>
  hasSomethingToTell(review.report) ||
  scaleNotes(review).length > 0 ||
  review.colorsToMap.length > 0 ||
  review.adjusted;
