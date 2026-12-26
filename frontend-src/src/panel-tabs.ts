import type { BasicStep, PanelTabId } from "./events";
import { strings } from "./strings";
import type { Dashboard } from "./types";

/** A tab of a narrow Studio, which opens one of the side panels of the wide editor. */
export interface PanelTab {
  id: PanelTabId;
  label: string;
  icon: string;
  /** The side at which the wide editor has the panel. */
  slot: "start" | "end";
  /** Whether the canvas is in the step of Basic that the tab stands for. */
  isStep?: boolean;
  /** What there is to read in the panel, such as "2 hints". */
  hint?: string;
}

const addTab = (): PanelTab => ({
  id: "add",
  label: strings.panels.add,
  icon: "mdi:plus",
  slot: "start",
});

const elementsTab = (): PanelTab => ({
  id: "elements",
  label: strings.structure.heading,
  icon: "mdi:layers-outline",
  slot: "end",
});

const layoutTab = (): PanelTab => ({
  id: "layout",
  label: strings.basic.stepLayout,
  icon: "mdi:view-dashboard-outline",
  slot: "start",
});

const widgetsTab = (): PanelTab => ({
  id: "widgets",
  label: strings.basic.stepWidgets,
  icon: "mdi:widgets-outline",
  slot: "start",
});

const propertiesTab = (): PanelTab => ({
  id: "properties",
  label: strings.panels.properties,
  icon: "mdi:tune",
  slot: "end",
});

/** The tabs of an editor, in the order of the bar. */
export const panelTabs = (mode: Dashboard["mode"]): PanelTab[] =>
  mode === "basic"
    ? [layoutTab(), widgetsTab(), propertiesTab()]
    : [addTab(), elementsTab(), propertiesTab()];

/**
 * The step that the canvas of the basic editor is in with a tab open. With the properties a tap
 * selects a widget, as in Widgets; in Layout it would join regions.
 */
export const basicStepOf = (tab: PanelTabId): BasicStep =>
  tab === "layout" ? "layout" : "widgets";
