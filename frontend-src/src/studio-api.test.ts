import { describe, expect, it } from "vitest";
import * as api from "./studio-api";
import { dashboardWith, widgetItem } from "./test-support";
import type { HomeAssistant } from "./types";

/** A Home Assistant stand-in that records every message and answers with `reply`. */
const fakeHass = (reply: unknown = {}) => {
  const messages: Array<Record<string, unknown>> = [];
  const hass: HomeAssistant = {
    language: "en",
    callWS: <T>(message: Record<string, unknown>): Promise<T> => {
      messages.push(message);
      return Promise.resolve(reply as T);
    },
    connection: {
      subscribeMessage: async () => async () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    },
  };
  return { hass, messages };
};

describe("studio API", () => {
  it("asks the backend for everything the panel needs to start", async () => {
    const { hass, messages } = fakeHass({
      dashboards: [],
      widgets: [],
      primitives: [],
    });
    await api.bootstrap(hass);
    expect(messages).toEqual([
      { type: "opendisplay_studio/bootstrap", language: "en" },
    ]);
  });

  it("asks for an advanced copy of a basic dashboard", async () => {
    const stored = dashboardWith([]);
    const { hass, messages } = fakeHass({ dashboard: stored });
    const draft = { ...stored, id: "" };

    expect(await api.createAsAdvanced(hass, draft)).toBe(stored);
    expect(messages).toEqual([
      {
        type: "opendisplay_studio/create_dashboard",
        dashboard: draft,
        as_advanced: true,
      },
    ]);
  });

  it("sends a dashboard and tells what became of its picture", async () => {
    const reply = {
      sourcePrompts: ["Agenda"],
      isReplaced: false,
      delivery: {
        uploadId: 1,
        dashboardId: "hall",
        dashboardName: "Hall",
        status: "delivered",
      },
    };
    const { hass, messages } = fakeHass(reply);
    const dashboard = dashboardWith([]);

    expect(await api.sendToDevice(hass, dashboard)).toBe(reply);
    expect(messages).toEqual([
      { type: "opendisplay_studio/send_to_device", dashboard },
    ]);
  });

  it("reloads the widgets in the language of the panel", async () => {
    const reply = { widgets: [], widgetErrors: [] };
    const { hass, messages } = fakeHass(reply);

    expect(await api.reloadWidgets(hass)).toBe(reply);
    expect(messages).toEqual([
      { type: "opendisplay_studio/reload_widgets", language: "en" },
    ]);
  });

  it("lists the widgets without loading them, in the same language", async () => {
    const reply = { widgets: [], widgetErrors: [] };
    const { hass, messages } = fakeHass(reply);

    expect(await api.listWidgets(hass)).toBe(reply);
    expect(messages).toEqual([
      { type: "opendisplay_studio/list_widgets", language: "en" },
    ]);
  });

  it("converts widgets and returns the answers in the same order", async () => {
    const { widget } = widgetItem();
    const answers = [{ widget: { ...widget, version: "2.0.0" } }];
    const { hass, messages } = fakeHass({ widgets: answers });

    expect(await api.migrateWidgets(hass, [widget])).toBe(answers);
    expect(messages).toEqual([
      { type: "opendisplay_studio/migrate_widgets", widgets: [widget] },
    ]);
  });

  it("creates a dashboard and returns the stored copy", async () => {
    const stored = { ...dashboardWith(), id: "new-id" };
    const { hass, messages } = fakeHass({ dashboard: stored });
    const draft = dashboardWith();
    expect(await api.createDashboard(hass, draft)).toBe(stored);
    expect(messages).toEqual([
      { type: "opendisplay_studio/create_dashboard", dashboard: draft },
    ]);
  });

  it("updates a dashboard by its own id", async () => {
    const dashboard = { ...dashboardWith(), id: "abc" };
    const saved = { dashboard, versionLost: false };
    const { hass, messages } = fakeHass(saved);
    expect(await api.updateDashboard(hass, dashboard)).toBe(saved);
    expect(messages).toEqual([
      {
        type: "opendisplay_studio/update_dashboard",
        dashboard_id: "abc",
        dashboard,
        overwrite: false,
      },
    ]);
  });

  it("says when a save replaces a version of somebody else", async () => {
    const dashboard = { ...dashboardWith(), id: "abc" };
    const { hass, messages } = fakeHass({ dashboard, versionLost: false });
    await api.updateDashboard(hass, dashboard, true);
    expect(messages[0]).toMatchObject({ overwrite: true });
  });

  it("sends the version the dashboard was opened with", async () => {
    const dashboard = { ...dashboardWith(), id: "abc", updatedAt: "monday" };
    const { hass, messages } = fakeHass({ dashboard });
    await api.updateDashboard(hass, dashboard);
    expect(messages[0]).toMatchObject({ dashboard: { updatedAt: "monday" } });
  });

  it("asks for the stored version of a dashboard", async () => {
    const reply = { dashboard: dashboardWith() };
    const { hass, messages } = fakeHass(reply);
    expect(await api.getDashboard(hass, "abc")).toBe(reply);
    expect(messages).toEqual([
      { type: "opendisplay_studio/get_dashboard", dashboard_id: "abc" },
    ]);
  });

  it("deletes a dashboard by id", async () => {
    const { hass, messages } = fakeHass();
    await api.deleteDashboard(hass, "abc");
    expect(messages).toEqual([
      { type: "opendisplay_studio/delete_dashboard", dashboard_id: "abc" },
    ]);
  });

  it("asks for the stored record of a broken dashboard and returns it untouched", async () => {
    const record = { anything: ["the", "storage", "holds"] };
    const { hass, messages } = fakeHass({ record });
    expect(await api.exportBrokenDashboard(hass, "abc")).toBe(record);
    expect(messages).toEqual([
      {
        type: "opendisplay_studio/export_broken_dashboard",
        dashboard_id: "abc",
      },
    ]);
  });

  it("checks a file against the editor and the display of the open dashboard", async () => {
    const plan = { content: { items: [] } };
    const choices = { colorMap: { red: "black" }, leaveOut: ["1a2b"] };
    const { hass, messages } = fakeHass(plan);
    const dashboard = dashboardWith();
    expect(await api.prepareImport(hass, "file", dashboard, choices)).toBe(
      plan
    );
    expect(messages).toEqual([
      {
        type: "opendisplay_studio/prepare_import",
        file: "file",
        mode: dashboard.mode,
        display: dashboard.display,
        choices,
      },
    ]);
  });

  it("reads a file for a new dashboard without the addresses left out", async () => {
    const { hass, messages } = fakeHass();
    await api.readDashboardFile(hass, "file");
    await api.readDashboardFile(hass, "file", {
      colorMap: {},
      leaveOut: ["1a2b"],
    });
    const type = "opendisplay_studio/read_dashboard_file";
    expect(messages).toEqual([
      { type, file: "file" },
      { type, file: "file", choices: { leaveOut: ["1a2b"] } },
    ]);
  });

  it("previews a copy, so later edits cannot change what was sent", async () => {
    const { hass, messages } = fakeHass({ imageUrl: "x" });
    const dashboard = dashboardWith();
    await api.composePreview(hass, dashboard);
    dashboard.name = "Changed afterwards";
    expect(messages[0]).toMatchObject({
      type: "opendisplay_studio/compose_preview",
      dashboard: { name: "Test" },
    });
  });

  it("passes a backend failure on to the caller", async () => {
    const hass: HomeAssistant = {
      language: "en",
      callWS: () => Promise.reject(new Error("invalid_dashboard")),
    };
    await expect(api.deleteDashboard(hass, "abc")).rejects.toThrow(
      "invalid_dashboard"
    );
  });

  it("asks for the earlier versions of a dashboard and for their pictures", async () => {
    const versions = [
      { updatedAt: "monday", name: "Hall", status: "ready", error: "" },
    ];
    const { hass, messages } = fakeHass({ versions, imageUrl: "/picture" });

    expect(await api.listVersions(hass, "hall")).toBe(versions);
    expect(await api.previewVersion(hass, "hall", "monday")).toBe("/picture");
    expect(messages).toEqual([
      { type: "opendisplay_studio/list_versions", dashboard_id: "hall" },
      {
        type: "opendisplay_studio/preview_version",
        dashboard_id: "hall",
        version: "monday",
      },
    ]);
  });

  it("goes back to an earlier version in place of the one the user knows", async () => {
    const saved = dashboardWith([]);
    const { hass, messages } = fakeHass({ dashboard: saved });
    const known = { id: "hall", updatedAt: "tuesday" };

    expect(await api.restoreVersion(hass, known, "monday")).toBe(saved);
    expect(messages).toEqual([
      {
        type: "opendisplay_studio/restore_version",
        dashboard_id: "hall",
        version: "monday",
        updated_at: "tuesday",
      },
    ]);
  });
});
