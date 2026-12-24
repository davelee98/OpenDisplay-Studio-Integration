import { describe, expect, it } from "vitest";
import {
  afterConflict,
  asVersion,
  conflictFrom,
  DashboardSaver,
  renewedDraft,
  withSettingsSaved,
  withStored,
} from "./save-conflict";
import { dashboardWith } from "./test-support";
import type { BrokenDashboard, Dashboard, HomeAssistant } from "./types";

const named = (id: string, changes: Partial<Dashboard> = {}): Dashboard => ({
  ...dashboardWith(),
  id,
  name: id,
  createdAt: "sunday",
  updatedAt: "monday",
  ...changes,
});

const broken = (id: string): BrokenDashboard => ({
  id,
  name: id,
  updatedAt: "tuesday",
  error: "an option is gone",
});

/** A backend that answers `get_dashboard` with the given promise. */
const answering = (answer: () => Promise<unknown>): HomeAssistant => ({
  language: "en",
  callWS: <T>(): Promise<T> => answer() as Promise<T>,
});

const CHANGED = { code: "dashboard_changed", message: "saved since" };
const NOT_FOUND = { code: "not_found", message: "'hall'" };

describe("conflictFrom", () => {
  it("does not ask the backend about a failure that is no conflict", async () => {
    const hass = answering(() =>
      Promise.reject(new Error("must not be asked"))
    );
    const failure = { code: "invalid_dashboard", message: "name is missing" };

    expect(await conflictFrom(hass, "hall", failure)).toBeUndefined();
    expect(await conflictFrom(hass, "hall", new Error("lost"))).toBeUndefined();
  });

  it("brings the newer version", async () => {
    const dashboard = named("hall");
    const hass = answering(() => Promise.resolve({ dashboard }));

    expect(await conflictFrom(hass, "hall", CHANGED)).toEqual({
      kind: "newer",
      dashboard,
    });
  });

  it("says what is wrong with a newer version that is broken", async () => {
    const brokenDashboard = broken("hall");
    const hass = answering(() => Promise.resolve({ brokenDashboard }));

    expect(await conflictFrom(hass, "hall", CHANGED)).toEqual({
      kind: "broken",
      dashboard: brokenDashboard,
    });
  });

  it.each([NOT_FOUND, CHANGED])(
    "knows that the dashboard is gone after $code",
    async (error) => {
      const hass = answering(() => Promise.reject(NOT_FOUND));

      expect(await conflictFrom(hass, "hall", error)).toEqual({
        kind: "deleted",
      });
    }
  );

  it("passes on why the newer version cannot be read", async () => {
    const lost = new Error("Connection lost");
    const hass = answering(() => Promise.reject(lost));

    await expect(conflictFrom(hass, "hall", CHANGED)).rejects.toBe(lost);
  });
});

describe("DashboardSaver", () => {
  const LOST = { code: 3, message: "Connection lost" };

  /** A backend with one dashboard; a save can lose its answer on the way back. */
  const backend = (stored: Dashboard) => {
    const state = { stored, saves: 0, loseNext: false };
    const contentOf = (dashboard: Dashboard): string =>
      JSON.stringify({ ...dashboard, updatedAt: "" });
    const update = (sent: Dashboard): Promise<{ dashboard: Dashboard }> => {
      const isSame = contentOf(sent) === contentOf(state.stored);
      if (sent.updatedAt !== state.stored.updatedAt && !isSame) {
        return Promise.reject(CHANGED);
      }
      if (sent.updatedAt === state.stored.updatedAt) {
        state.saves += 1;
        state.stored = { ...sent, updatedAt: `save ${state.saves}` };
      }
      const { loseNext } = state;
      state.loseNext = false;
      return loseNext
        ? Promise.reject(LOST)
        : Promise.resolve({ dashboard: state.stored });
    };
    const hass: HomeAssistant = {
      language: "en",
      callWS: <T>(message: Record<string, unknown>): Promise<T> =>
        update(message.dashboard as Dashboard) as Promise<T>,
    };
    return { hass, state };
  };

  const opened = named("hall");
  const first = { ...opened, name: "First" };
  const second = { ...opened, name: "Second" };

  it("goes on from its own version when the answer to it was lost", async () => {
    const { hass, state } = backend(opened);
    const saver = new DashboardSaver();
    state.loseNext = true;
    await expect(saver.save(hass, first)).rejects.toBe(LOST);

    expect(await saver.save(hass, second)).toMatchObject({ name: "Second" });
    expect(state.saves).toBe(2);
  });

  it("knows its own version among several without an answer", async () => {
    const { hass, state } = backend(opened);
    const saver = new DashboardSaver();
    state.loseNext = true;
    await expect(saver.save(hass, first)).rejects.toBe(LOST);
    const offline: HomeAssistant = {
      language: "en",
      callWS: () => Promise.reject(LOST),
    };
    await expect(saver.save(offline, second)).rejects.toBe(LOST);

    const third = { ...opened, name: "Third" };
    expect(await saver.save(hass, third)).toMatchObject({ name: "Third" });
  });

  it("does not replace a version that somebody else saved after it", async () => {
    const { hass, state } = backend(opened);
    const saver = new DashboardSaver();
    state.loseNext = true;
    await expect(saver.save(hass, first)).rejects.toBe(LOST);
    state.stored = { ...first, status: "ready", updatedAt: "theirs" };

    await expect(saver.save(hass, second)).rejects.toBe(CHANGED);
    expect(state.stored.updatedAt).toBe("theirs");
  });

  it("does not know a version of before the dashboard was opened again", async () => {
    const { hass, state } = backend(opened);
    const saver = new DashboardSaver();
    state.loseNext = true;
    await expect(saver.save(hass, first)).rejects.toBe(LOST);
    saver.forget();

    await expect(saver.save(hass, second)).rejects.toBe(CHANGED);
  });
});

describe("renewedDraft", () => {
  it("keeps what was typed and takes the rest from what was saved", () => {
    const before = named("hall");
    const { display } = before;
    const saved = named("hall", {
      status: "ready",
      updatedAt: "friday",
      display: { ...display, background: "black" },
    });
    const draft = { ...before, display: { ...display, padding: 12 } };

    expect(renewedDraft(draft, before, saved)).toEqual({
      ...saved,
      display: { ...display, background: "black", padding: 12 },
    });
  });
});

describe("the lists of the gallery", () => {
  const lists = {
    dashboards: [named("hall"), named("kitchen")],
    brokenDashboards: [broken("cellar")],
  };

  it("replace a stored dashboard where it is", () => {
    const saved = named("hall", { name: "Hall 2" });

    expect(withStored(lists, saved)).toEqual({
      ...lists,
      dashboards: [saved, lists.dashboards[1]],
    });
  });

  it("count a repaired dashboard with the others again", () => {
    const repaired = named("cellar");

    expect(withStored(lists, repaired)).toEqual({
      dashboards: [...lists.dashboards, repaired],
      brokenDashboards: [],
    });
  });

  it("show a dashboard as broken when its newer version is", () => {
    const conflict = { kind: "broken", dashboard: broken("hall") } as const;

    expect(afterConflict(lists, "hall", conflict)).toEqual({
      dashboards: [lists.dashboards[1]],
      brokenDashboards: [broken("cellar"), broken("hall")],
    });
  });

  it("lose a deleted dashboard, broken or not", () => {
    const deleted = { kind: "deleted" } as const;

    expect(afterConflict(lists, "hall", deleted).dashboards).toEqual([
      lists.dashboards[1],
    ]);
    expect(afterConflict(lists, "cellar", deleted).brokenDashboards).toEqual(
      []
    );
  });
});

describe("a version", () => {
  it("is kept when undo brings back older content", () => {
    const snapshot = named("hall", { name: "Before" });
    const open = named("hall", { name: "After", updatedAt: "friday" });

    expect(asVersion(snapshot, open)).toEqual({ ...open, name: "Before" });
  });
});

describe("withSettingsSaved", () => {
  const before = named("hall");
  const { display } = before;

  it("takes a new name and keeps every unsaved change", () => {
    const open = named("hall", { display: { ...display, padding: 12 } });
    const saved = named("hall", { name: "Entrance", updatedAt: "friday" });

    expect(withSettingsSaved(open, before, saved)).toEqual({
      ...open,
      name: "Entrance",
      updatedAt: "friday",
    });
  });

  it("takes only the display settings that were changed", () => {
    const open = named("hall", {
      name: "Unsaved name",
      display: { ...display, padding: 12 },
    });
    const saved = named("hall", {
      display: { ...display, background: "black" },
      updatedAt: "friday",
    });

    expect(withSettingsSaved(open, before, saved)).toEqual({
      ...open,
      display: { ...display, padding: 12, background: "black" },
      updatedAt: "friday",
    });
  });
});
