/** What the user has to know before a dashboard file is imported, in words. */

import { strings } from "./strings";
import type { ImportReport } from "./types";

export interface ImportNote {
  title: string;
  help: string;
  /** The names it is about, such as the fonts that are missing. */
  names: string[];
}

/** The notes of a report, in the order the dialog shows them. */
export const importNotes = (report: ImportReport): ImportNote[] => {
  const text = strings.importDialog;
  const notes: ImportNote[] = [];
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
