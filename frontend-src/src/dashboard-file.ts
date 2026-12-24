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

/** The levels the backend takes in a dashboard, and one for the file around it. */
const MAX_NESTING = 201;

/** An escaped half of a character in JSON, but not a backslash the text itself has. */
const HALF_CHARACTER = /(?<!\\)(?:\\\\)*\\ud[89a-f]/;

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

/** Whether JSON has more levels than allowed; it does not recurse, so any depth is safe. */
const isNestedTooDeeply = (content: unknown): boolean => {
  let level = [content];
  for (let depth = 0; depth < MAX_NESTING; depth += 1) {
    level = level.flatMap((value) =>
      typeof value === "object" && value !== null ? Object.values(value) : []
    );
    if (level.length === 0) return false;
  }
  return true;
};

const refuseLargerThanLimit = (bytes: number): void => {
  if (bytes <= MAX_DASHBOARD_BYTES) return;
  throw new Error(strings.app.fileTooLarge(fileSizeLabel(MAX_DASHBOARD_BYTES)));
};

/**
 * The content of a dashboard file the user chose; a file that is no use raises a message.
 * Home Assistant closes the connection on a message it cannot read, so what would make one is
 * refused here: the content as it is sent, which can be larger than the file.
 */
export const readDashboardFile = async (file: Blob): Promise<unknown> => {
  refuseLargerThanLimit(file.size);
  const content = parseJson(await file.text());
  if (content === undefined) throw new Error(strings.app.notAJsonFile);
  if (isNestedTooDeeply(content)) throw new Error(strings.app.fileTooDeep);
  const sent = JSON.stringify(content);
  refuseLargerThanLimit(new TextEncoder().encode(sent).length);
  if (HALF_CHARACTER.test(sent)) throw new Error(strings.app.notAJsonFile);
  return content;
};
