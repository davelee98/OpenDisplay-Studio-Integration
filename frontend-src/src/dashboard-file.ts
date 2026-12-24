/** The file a dashboard is exported to and imported from: the parts the panel handles. */

import { codeFrom, messageFrom } from "./error-message";
import { fileSizeLabel } from "./font-file";
import { strings } from "./strings";

const FALLBACK_FILE_NAME = "dashboard";

export const DASHBOARD_FILE_ACCEPT = ".json,application/json";

/** The largest file that is read; Export indents it, so it is far larger than what is sent. */
export const MAX_FILE_BYTES = 16 * 1024 * 1024;

/**
 * The most a file may hold as it is sent. Home Assistant closes the connection on a message
 * over 4 MiB, and the message holds more than the content of the file.
 */
export const MAX_DASHBOARD_BYTES = 3.5 * 1024 * 1024;

/** The levels the backend takes in a dashboard, and one for the file around it. */
const MAX_NESTING = 201;

/** The most different web addresses the backend takes in a file; `web_addresses.py` has it. */
export const MAX_WEB_ADDRESSES = 100;

/** The most different entities the backend takes in a file; `entity_choices.py` has it. */
export const MAX_ENTITIES = 200;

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

/**
 * The content of a dashboard file the user chose; a file that is no use raises a message.
 * Home Assistant closes the connection on a message it cannot read, so what would make one is
 * refused here. The content is measured as it is sent, not as the file spells it.
 */
export const readDashboardFile = async (file: Blob): Promise<unknown> => {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(strings.app.fileTooLarge(fileSizeLabel(MAX_FILE_BYTES)));
  }
  const content = parseJson(await file.text());
  if (content === undefined) throw new Error(strings.app.notAJsonFile);
  if (isNestedTooDeeply(content)) throw new Error(strings.app.fileTooDeep);
  const sent = JSON.stringify(content);
  if (new TextEncoder().encode(sent).length > MAX_DASHBOARD_BYTES) {
    throw new Error(
      strings.app.contentTooLarge(fileSizeLabel(MAX_DASHBOARD_BYTES))
    );
  }
  if (HALF_CHARACTER.test(sent)) throw new Error(strings.app.notAJsonFile);
  return content;
};

/** What to tell the user when the backend refuses a file, or it cannot be read at all. */
export const importFailure = (error: unknown): string => {
  switch (codeFrom(error)) {
    case "file_is_basic":
      return strings.app.fileIsBasic;
    case "file_is_advanced":
      return strings.app.fileIsAdvanced;
    case "mode_unknown":
      return strings.app.fileHasNoMode;
    case "grid_lost":
      return strings.app.fileLostGrid;
    case "address_stays":
      return strings.app.addressStays;
    case "too_many_addresses":
      return strings.app.tooManyAddresses(MAX_WEB_ADDRESSES);
    case "too_many_entities":
      return strings.app.tooManyEntities(MAX_ENTITIES);
    case "entity_does_not_fit":
    case "too_many_choices":
      return strings.app.entityDoesNotFit;
    case "entity_not_here":
      return strings.app.entityNotHere;
    case "choice_not_in_file":
      return strings.app.choiceNotInFile;
    default:
      return messageFrom(error, strings.app.importFailed);
  }
};
