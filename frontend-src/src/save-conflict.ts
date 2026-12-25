import { leavesWorkingArea } from "./dashboards";
import { codeFrom, messageFrom } from "./error-message";
import { strings } from "./strings";
import * as api from "./studio-api";
import type { BrokenDashboard, Dashboard, HomeAssistant } from "./types";

/** What became of the stored dashboard after the editor opened it. */
export type SaveConflict =
  | { kind: "newer"; dashboard: Dashboard }
  /** A newer version that cannot be opened. */
  | { kind: "broken"; dashboard: BrokenDashboard }
  | { kind: "deleted" };

/** An earlier version is only dropped when somebody saves, so that is a conflict too. */
const CONFLICT_CODES = new Set([
  "dashboard_changed",
  "not_found",
  "version_not_found",
]);

/**
 * The conflict that made a save fail, or `undefined` when it failed for another reason.
 * Rejects when the backend does not tell what is stored now.
 */
export const conflictFrom = async (
  hass: HomeAssistant,
  dashboardId: string,
  error: unknown
): Promise<SaveConflict | undefined> => {
  if (!CONFLICT_CODES.has(codeFrom(error) ?? "")) return undefined;
  try {
    const stored = await api.getDashboard(hass, dashboardId);
    return "dashboard" in stored
      ? { kind: "newer", dashboard: stored.dashboard }
      : { kind: "broken", dashboard: stored.brokenDashboard };
  } catch (failure) {
    if (codeFrom(failure) === "not_found") return { kind: "deleted" };
    throw failure;
  }
};

/** What to tell the user when a save, or going back to an earlier version, failed. */
export const saveFailure = (error: unknown, fallback: string): string =>
  codeFrom(error) === "version_not_kept"
    ? strings.versions.notKept
    : messageFrom(error, fallback);

/** The dashboards of the gallery, those that can be used and the broken ones. */
export interface DashboardLists {
  dashboards: Dashboard[];
  brokenDashboards: BrokenDashboard[];
}

/** Puts an entry where the one with its id is, or at the end. */
const withEntry = <Entry extends { id: string }>(
  entries: Entry[],
  entry: Entry
): Entry[] =>
  entries.some(({ id }) => id === entry.id)
    ? entries.map((known) => (known.id === entry.id ? entry : known))
    : [...entries, entry];

const withoutId = <Entry extends { id: string }>(
  entries: Entry[],
  dashboardId: string
): Entry[] => entries.filter(({ id }) => id !== dashboardId);

/** The lists with a stored dashboard in them; one that was broken is so no longer. */
export const withStored = (
  { dashboards, brokenDashboards }: DashboardLists,
  stored: Dashboard
): DashboardLists => ({
  dashboards: withEntry(dashboards, stored),
  brokenDashboards: withoutId(brokenDashboards, stored.id),
});

/** The lists as they are after what the conflict told about one dashboard. */
export const afterConflict = (
  lists: DashboardLists,
  dashboardId: string,
  conflict: SaveConflict
): DashboardLists => {
  if (conflict.kind === "newer") return withStored(lists, conflict.dashboard);
  const { dashboards, brokenDashboards } = lists;
  return {
    dashboards: withoutId(dashboards, dashboardId),
    brokenDashboards:
      conflict.kind === "broken"
        ? withEntry(brokenDashboards, conflict.dashboard)
        : withoutId(brokenDashboards, dashboardId),
  };
};

/** Other content for a stored dashboard; the next save still replaces the version `stored`. */
export const asVersion = (
  content: Dashboard,
  { id, createdAt, updatedAt }: Dashboard
): Dashboard => ({ ...content, id, createdAt, updatedAt });

/** What describes one display together; a size of one with the rotation of another is none. */
const SHAPE_KEYS = [
  "width",
  "height",
  "rotation",
  "deviceId",
  "profileId",
] as const;

/** The display settings that are different, with the whole shape when a part of it is. */
const changedDisplay = (
  before: Dashboard["display"],
  after: Dashboard["display"]
): Partial<Dashboard["display"]> => {
  const known = new Map<string, unknown>(Object.entries(before));
  const isOther = ([key, value]: [string, unknown]): boolean =>
    known.get(key) !== value;
  const shape = SHAPE_KEYS.map((key) => [key, after[key]] as [string, unknown]);
  return Object.fromEntries([
    ...Object.entries(after).filter(isOther),
    ...(shape.some(isOther) ? shape : []),
  ]);
};

/** The open display with what was changed, and with a padding that the new size has room for. */
const withDisplayChanged = (
  open: Dashboard["display"],
  before: Dashboard["display"],
  saved: Dashboard["display"]
): Dashboard["display"] => {
  const merged = { ...open, ...changedDisplay(before, saved) };
  // The size is that of the open or of the saved display, so the padding of one of them fits.
  const padding = [merged, open, saved]
    .map((display) => display.padding)
    .find((value) => leavesWorkingArea(merged, value));
  return { ...merged, padding: padding ?? 0 };
};

/**
 * The open dashboard, with unsaved changes, after its name or display was saved from the
 * gallery: what was changed there is taken over and everything else stays as it is.
 */
export const withSettingsSaved = (
  open: Dashboard,
  before: Dashboard,
  saved: Dashboard
): Dashboard => ({
  ...asVersion(open, saved),
  name: saved.name === before.name ? open.name : saved.name,
  language: saved.language === before.language ? open.language : saved.language,
  ...(saved.timeFormat === before.timeFormat
    ? {}
    : { timeFormat: saved.timeFormat }),
  display: withDisplayChanged(open.display, before.display, saved.display),
});

/**
 * What was typed in a dialog over the list, on top of the version that was saved meanwhile.
 * Only a draft made from `before` tells what was typed; any other stays as it is.
 */
export const renewedDraft = (
  draft: Dashboard,
  before: Dashboard,
  saved: Dashboard
): Dashboard =>
  draft.updatedAt === before.updatedAt
    ? asVersion(withSettingsSaved(saved, before, draft), saved)
    : draft;
