/** The files of dashboards and groups: the parts of them that the panel handles. */

import { readYaml, writeYaml } from "./dashboard-yaml";
import { isNameTooLong, MAX_DEPTH, MAX_ITEMS } from "./stored-limits";
import { codeFrom, messageFrom } from "./error-message";
import { fileSizeLabel } from "./upload-file";
import { strings } from "./strings";
import { isRecord } from "./widget-fields";

const FALLBACK_FILE_NAME = "dashboard";

/** The ways to write a file; both hold the same document. */
export type DashboardFileFormat = "json" | "yaml";

const YAML_EXTENSION = /\.ya?ml$/i;
const YAML_TYPES = [
  "application/yaml",
  "application/x-yaml",
  "text/yaml",
  "text/x-yaml",
];

export const DASHBOARD_FILE_ACCEPT = [
  ".json",
  "application/json",
  ".yaml",
  ".yml",
  ...YAML_TYPES,
].join(",");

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

/** An escaped half of a character in JSON, but not a backslash the text itself has. */
const HALF_CHARACTER = /(?<!\\)(?:\\\\)*\\ud[89a-f]/;

/** The name of an exported file: what it is called as a slug, so it is safe on any system. */
export const exportFileName = (
  name: string,
  format: DashboardFileFormat,
  fallback = FALLBACK_FILE_NAME
): string => {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    // "ł" has no accent to take off: it is a letter of its own.
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || fallback}.${format}`;
};

/** What a dashboard file has in it, and the type of file it is, for the browser. */
export const dashboardFile = (
  content: unknown,
  format: DashboardFileFormat
): { text: string; type: string } =>
  format === "yaml"
    ? { text: writeYaml(content), type: "application/yaml" }
    : { text: JSON.stringify(content, null, 2), type: "application/json" };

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

/** Whether a value has more levels than allowed; it does not recurse, so any depth is safe. */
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

/** JSON and YAML can both spell a number that JSON cannot send, such as `1e400`. */
const hasInfiniteNumber = (value: unknown): boolean => {
  if (typeof value === "number") return !Number.isFinite(value);
  return (
    typeof value === "object" &&
    value !== null &&
    Object.values(value).some(hasInfiniteNumber)
  );
};

const isDimension = (value: unknown): boolean =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 1 &&
  value <= 4096;

const isSize = (value: unknown): boolean =>
  isRecord(value) &&
  Object.keys(value).length === 2 &&
  isDimension(value.width) &&
  isDimension(value.height);

/** What an error calls an element: its name, else its id, else its place, as the backend does. */
const elementLabel = (item: Record<string, unknown>, place: string): string => {
  const names = [item.name, item.id]
    .filter((name) => typeof name === "string")
    .map((name) => name.trim());
  const isUsable = (name: string): boolean =>
    name !== "" && !isNameTooLong(name);
  return names.find(isUsable) ?? place;
};

/** Check only widget bodies. A package can use the same key in its own options. */
const checkFallbackSizes = (items: unknown, place: string): void => {
  if (!Array.isArray(items)) return;
  for (const [index, item] of items.entries()) {
    if (!isRecord(item)) continue;
    const label = elementLabel(item, `${place}[${index}]`);
    if (item.kind === "container") {
      checkFallbackSizes(item.children, `${label}.children`);
    }
    if (item.kind !== "widget") continue;
    const { widget } = item;
    if (
      isRecord(widget) &&
      "fallbackSize" in widget &&
      !isSize(widget.fallbackSize)
    ) {
      throw new Error(strings.app.invalidFallbackSize(label));
    }
  }
};

const isYamlFile = ({ name = "", type }: ChosenFile): boolean =>
  YAML_EXTENSION.test(name) || YAML_TYPES.includes(type);

const readJson = (text: string): unknown => {
  const content = parseJson(text);
  if (content === undefined) throw new Error(strings.app.notAJsonFile);
  return content;
};

/** What the file chooser gives; the name tells the format. */
type ChosenFile = Blob & { name?: string };

/**
 * The content of the file of a dashboard or a group that the user chose; a file that is no use
 * raises a message.
 * Home Assistant closes the connection on a message it cannot read, so what would make one is
 * refused here. The content is measured as it is sent, not as the file spells it, so the
 * format of the file makes no difference after it is parsed.
 */
export const readDashboardFile = async (file: ChosenFile): Promise<unknown> => {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(strings.app.fileTooLarge(fileSizeLabel(MAX_FILE_BYTES)));
  }
  const isYaml = isYamlFile(file);
  const text = await file.text();
  const content = isYaml ? readYaml(text) : readJson(text);
  if (isNestedTooDeeply(content)) throw new Error(strings.app.fileTooDeep);
  if (hasInfiniteNumber(content)) {
    throw new Error(strings.app.numberNotFinite);
  }
  if (isRecord(content)) {
    const { dashboard, group } = content;
    if (isRecord(dashboard)) checkFallbackSizes(dashboard.items, "items");
    if (isRecord(group)) checkFallbackSizes([group], "items");
  }
  const sent = JSON.stringify(content);
  if (new TextEncoder().encode(sent).length > MAX_DASHBOARD_BYTES) {
    throw new Error(
      strings.app.contentTooLarge(fileSizeLabel(MAX_DASHBOARD_BYTES))
    );
  }
  if (HALF_CHARACTER.test(sent)) {
    throw new Error(
      isYaml ? strings.app.notAYamlFile : strings.app.notAJsonFile
    );
  }
  return content;
};

/** What to tell the user when the backend refuses a file, or it cannot be read at all. */
export const importFailure = (error: unknown): string => {
  const group = strings.groupFile;
  switch (codeFrom(error)) {
    // What a file of the right format lacks is told in the words of the backend, below.
    case "not_a_dashboard_file":
      return strings.app.notADashboardFile;
    case "file_too_new":
      return strings.app.fileTooNew;
    case "file_is_group":
      return group.isGroup;
    case "file_is_dashboard":
      return group.isDashboard;
    case "not_a_group_file":
      return group.notAGroupFile;
    case "too_many_elements":
      return group.tooManyElements(MAX_ITEMS);
    case "nested_too_deep":
      return group.tooDeep(MAX_DEPTH);
    case "invalid_group":
      return group.invalid(messageFrom(error, ""));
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
