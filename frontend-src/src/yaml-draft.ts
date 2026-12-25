/** The YAML tab: the open dashboard as text, and what an edited text changes in it. */

import { importFailure } from "./dashboard-file";
import { writeYaml, YamlLineError } from "./dashboard-yaml";
import { canvasSize, hasSameCanvas } from "./dashboards";
import { codeFrom } from "./error-message";
import { sortedJson } from "./sorted-json";
import { strings } from "./strings";
import type {
  Dashboard,
  DashboardDesign,
  ImportReport,
  WebAddress,
} from "./types";
import { isRecord } from "./widget-fields";

const FILE_FORMAT = "opendisplay-studio-dashboard";
const FILE_VERSION = 2;

/** An edited text that is not applied yet. */
export interface YamlDraft {
  text: string;
  /** The name of the dashboard when the edit began; the header can change it meanwhile. */
  name: string;
}

/** Why a text cannot be applied, and the line when it is known. */
export interface YamlProblem {
  message: string;
  line?: number;
}

/**
 * A dashboard as a file, but for the time of an export. `dashboard_files.py` decides what a
 * file has; made here, it is also there for a dashboard the backend would refuse.
 */
export const dashboardContent = (dashboard: Dashboard) => {
  const { name, mode, language, timeFormat, layout, items } = dashboard;
  // The device belongs to an installation; an undefined value is not written.
  const display = { ...dashboard.display, deviceId: undefined };
  return {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    dashboard: { name, mode, language, timeFormat, display, layout, items },
  };
};

export const dashboardYaml = (dashboard: Dashboard): string =>
  writeYaml(dashboardContent(dashboard));

/** The text as the file it is checked as, so a file and an edit have the same limits. */
export const yamlFile = (text: string): File =>
  new File([text], "dashboard.yaml", { type: "application/yaml" });

/**
 * Whether a file says what the open dashboard has, so only comments or the order changed.
 * A name the header changed since the edit began is no change of the text.
 */
export const changesNothing = (
  file: unknown,
  open: Dashboard,
  draftedName: string
): boolean => {
  const { dashboard } = dashboardContent({ ...open, name: draftedName });
  return isRecord(file) && sortedJson(file.dashboard) === sortedJson(dashboard);
};

/** The size of the display itself, whichever way the picture is turned on it. */
const hasSameSize = (
  before: Dashboard["display"],
  after: Dashboard["display"]
): boolean => {
  const first = canvasSize(before, before.rotation);
  return hasSameCanvas(first, canvasSize(after, after.rotation));
};

/**
 * Puts a design the backend accepted into the open dashboard. Its identity, status and
 * version stay, and so does its device, unless the display gets a size the device lacks.
 */
export const applyDesign = (
  dashboard: Dashboard,
  design: DashboardDesign,
  draftedName: string
): Dashboard => {
  const { deviceId, profileId } = dashboard.display;
  const keepsSize = hasSameSize(dashboard.display, design.display);
  dashboard.display = { ...design.display, deviceId };
  if (!keepsSize) {
    dashboard.display.deviceId = null;
    if (design.display.profileId === profileId) {
      dashboard.display.profileId = "custom";
    }
  }
  if (design.name !== draftedName.trim()) dashboard.name = design.name;
  // A dashboard always has a language, so a text without one says nothing about it.
  dashboard.language = design.language ?? dashboard.language;
  dashboard.items = design.items;
  // These two can be missing on purpose.
  if (design.timeFormat) dashboard.timeFormat = design.timeFormat;
  else delete dashboard.timeFormat;
  if (design.layout) dashboard.layout = design.layout;
  else delete dashboard.layout;
  return dashboard;
};

/**
 * The addresses of a text that the open dashboard does not use in the same way, so nobody
 * agreed to that yet.
 */
export const unknownAddresses = (
  addresses: WebAddress[],
  known: WebAddress[]
): WebAddress[] => {
  const knownUses = new Map(known.map(({ id, uses }) => [id, uses]));
  return addresses.filter(
    ({ id, uses }) => !uses.every((use) => knownUses.get(id)?.includes(use))
  );
};

/** What to ask before a text is applied; the preview tells what is not installed. */
export const onlyAddresses = (webAddresses: WebAddress[]): ImportReport => ({
  missingWidgets: [],
  missingFonts: [],
  webAddresses,
  gridLost: false,
});

const failureMessage = (error: unknown): string => {
  switch (codeFrom(error)) {
    case "file_is_basic":
    case "file_is_advanced":
      return strings.app.modeIsFixed;
    case "address_stays":
      return strings.yaml.addressStays;
    default:
      return importFailure(error);
  }
};

export const yamlProblem = (error: unknown): YamlProblem => ({
  message: failureMessage(error),
  line: error instanceof YamlLineError ? error.line : undefined,
});
