import { codeFrom } from "./error-message";
import * as api from "./studio-api";
import type { BrokenDashboard, Dashboard, HomeAssistant } from "./types";

/** What became of the stored dashboard after the editor opened it. */
export type SaveConflict =
  | { kind: "newer"; dashboard: Dashboard }
  /** A newer version that cannot be opened. */
  | { kind: "broken"; dashboard: BrokenDashboard }
  | { kind: "deleted" };

const CONFLICT_CODES = new Set(["dashboard_changed", "not_found"]);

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

/**
 * Saves the open dashboard. When the connection is lost before the answer arrives, the save
 * may be stored or not. It is remembered, so that the user's own version is not mistaken for
 * that of somebody else later.
 */
export class DashboardSaver {
  private unanswered: Dashboard[] = [];

  public async save(
    hass: HomeAssistant,
    dashboard: Dashboard
  ): Promise<Dashboard> {
    try {
      const saved = await api.updateDashboard(hass, dashboard);
      this.forget();
      return saved;
    } catch (error) {
      const code = codeFrom(error);
      // Every refusal of the backend has a code, a lost connection has none.
      if (code === undefined) this.unanswered.push(dashboard);
      if (code !== "dashboard_changed") throw error;
      const own = await this.storedOwn(hass);
      if (!own) throw error;
      return this.save(hass, asVersion(dashboard, own));
    }
  }

  /** The open dashboard is no longer made from what was sent before. */
  public forget(): void {
    this.unanswered = [];
  }

  /**
   * What is stored now, if it is exactly a version without an answer. Only the backend can
   * compare them: it accepts what it already has, and refuses anything else.
   */
  private async storedOwn(hass: HomeAssistant): Promise<Dashboard | undefined> {
    const { unanswered } = this;
    this.forget();
    for (const dashboard of unanswered) {
      try {
        return await api.updateDashboard(hass, dashboard);
      } catch (error) {
        if (codeFrom(error) !== "dashboard_changed") throw error;
      }
    }
    return undefined;
  }
}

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

/**
 * The open dashboard, with unsaved changes, after its name or display was saved from the
 * gallery: what was changed there is taken over and everything else stays as it is.
 */
export const withSettingsSaved = (
  open: Dashboard,
  before: Dashboard,
  saved: Dashboard
): Dashboard => {
  const displayBefore = new Map<string, unknown>(
    Object.entries(before.display)
  );
  const changed = Object.entries(saved.display).filter(
    ([key, value]) => displayBefore.get(key) !== value
  );
  return {
    ...asVersion(open, saved),
    name: saved.name === before.name ? open.name : saved.name,
    display: { ...open.display, ...Object.fromEntries(changed) },
  };
};

/** What was typed in a dialog over the list, on top of the version that was saved meanwhile. */
export const renewedDraft = (
  draft: Dashboard,
  before: Dashboard,
  saved: Dashboard
): Dashboard => asVersion(withSettingsSaved(saved, before, draft), saved);
