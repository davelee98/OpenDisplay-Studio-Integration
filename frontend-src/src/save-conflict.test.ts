import { describe, expect, it } from "vitest";
import {
  afterConflict,
  asVersion,
  conflictFrom,
  renewedDraft,
  saveFailure,
  withSettingsSaved,
  withStored,
} from "./save-conflict";
import { strings } from "./strings";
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

  it("does not take what somebody else changed for typed", () => {
    const draft = named("hall");
    const theirs = named("hall", { name: "Theirs", updatedAt: "thursday" });
    const saved = named("hall", { name: "Theirs", updatedAt: "friday" });

    expect(renewedDraft(draft, theirs, saved)).toBe(draft);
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

  it("never mixes the shapes of two displays", () => {
    const wide = { ...display, width: 800, height: 480, deviceId: "hallway" };
    const stored = named("hall", { display: { ...wide, rotation: 0 } });
    const open = named("hall", {
      display: { ...wide, width: 480, height: 800, rotation: 90, padding: 12 },
    });
    const turned = named("hall", { display: { ...wide, rotation: 180 } });

    expect(withSettingsSaved(open, stored, turned).display).toEqual({
      ...wide,
      rotation: 180,
      padding: 12,
    });

    const square = { width: 480, deviceId: null, profileId: "custom" };
    const resized = named("hall", { display: { ...wide, ...square } });
    expect(withSettingsSaved(open, stored, resized).display).toEqual({
      ...resized.display,
      padding: 12,
    });
  });

  it("takes a padding only if it leaves a working area", () => {
    const sized = (width: number, height: number, padding: number) => ({
      ...before,
      display: { ...display, width, height, padding },
    });
    const paddingOf = (open: Dashboard, stored: Dashboard, saved: Dashboard) =>
      withSettingsSaved(open, stored, saved).display.padding;
    const stored = sized(800, 480, 0);

    expect(paddingOf(sized(100, 100, 7), stored, sized(800, 480, 60))).toBe(7);
    expect(paddingOf(sized(100, 100, 7), stored, sized(800, 480, 50))).toBe(7);
    expect(paddingOf(sized(100, 100, 7), stored, sized(800, 480, 49))).toBe(49);
    // The size comes from the gallery and the padding from the editor.
    expect(paddingOf(sized(800, 480, 60), stored, sized(100, 100, 0))).toBe(0);
  });
});

describe("saveFailure", () => {
  it("keeps an unconfirmed dashboard save distinct from lost history", () => {
    expect(saveFailure({ code: "save_unconfirmed" }, "Failed")).toBe(
      "Couldn’t confirm the save. Your edits are still here. Try again."
    );
  });

  it("explains in the panel's language that a version cannot be kept", () => {
    const lost = { code: "version_not_kept", message: "cannot be stored" };

    expect(saveFailure(lost, "Failed")).toBe(strings.versions.notKept);
    expect(saveFailure({ code: "x", message: "Why" }, "Failed")).toBe("Why");
    expect(saveFailure(undefined, "Failed")).toBe("Failed");
  });
});

it("keeps unsaved edits while the gallery changes language and clock", () => {
  const before = named("hall");
  const open = { ...before, name: "Draft" };
  const saved = named("hall", { language: "de", timeFormat: "12" });
  expect(withSettingsSaved(open, before, saved)).toEqual({
    ...open,
    language: "de",
    timeFormat: "12",
  });
  expect(withSettingsSaved(saved, before, open)).toEqual({
    ...saved,
    name: "Draft",
  });
});
