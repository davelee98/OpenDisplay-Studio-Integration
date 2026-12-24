/** The file a dashboard is exported to and imported from: the parts the panel handles. */

import { fileSizeLabel } from "./font-file";
import { strings } from "./strings";

const FALLBACK_FILE_NAME = "dashboard";

export const DASHBOARD_FILE_ACCEPT = ".json,application/json";

/**
 * The most a dashboard file may hold. Home Assistant closes the connection on a message over
 * 4 MiB, and the message for a file holds more than the file itself.
 */
export const MAX_DASHBOARD_BYTES = 3.5 * 1024 * 1024;

/** The name of the file for a dashboard: its name as a slug, so it is safe on any system. */
export const exportFileName = (dashboardName: string): string => {
  const slug = dashboardName
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    // "ł" has no accent to take off: it is a letter of its own.
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || FALLBACK_FILE_NAME}.json`;
};

/** What the backend finds for a color of the file that the dashboard's palette lacks. */
export interface ColorToMap {
  source: string;
  /** The color of the palette that looks most like it. */
  suggestion: string;
}

/** The mapping the dialog starts with: every color on the one that looks most like it. */
export const suggestedMapping = (rows: ColorToMap[]): Record<string, string> =>
  Object.fromEntries(rows.map((row) => [row.source, row.suggestion]));

/** The text of a file as JSON, or `undefined` when it is not. */
export const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** The content of a dashboard file the user chose; a file that is no use raises a message. */
export const readDashboardFile = async (file: Blob): Promise<unknown> => {
  if (file.size > MAX_DASHBOARD_BYTES) {
    throw new Error(
      strings.app.fileTooLarge(fileSizeLabel(MAX_DASHBOARD_BYTES))
    );
  }
  const content = parseJson(await file.text());
  if (content === undefined) throw new Error(strings.app.notAJsonFile);
  return content;
};
