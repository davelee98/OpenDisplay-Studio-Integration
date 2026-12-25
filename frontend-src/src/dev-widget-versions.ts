/**
 * The harness's stand-in for the packages that come in a new version. The real migrations are
 * in the backend; here one widget calls its option `headline` instead of `message`.
 */

import { allItems } from "./tree";
import type {
  Dashboard,
  MigratedWidget,
  WidgetConfig,
  WidgetDefinition,
} from "./types";

const NOTICE = "notice";
/** The migration of the widget fails for this message. */
const UNCONVERTIBLE = "cannot be converted";

/** The widget as its version 1.0.0 or 2.0.0 defines it. */
export const noticeWidget = (
  base: WidgetDefinition,
  version: string
): WidgetDefinition => {
  const isOld = version === "1.0.0";
  const field = {
    key: isOld ? "message" : "headline",
    label: isOld ? "Message" : "Headline",
    selector: { text: {} },
    default: "",
  };
  return {
    ...base,
    id: NOTICE,
    version,
    name: "Notice",
    options: [{ section: "Content", fields: [field] }],
  };
};

/** Overwrites the new option when the old one is still there, as a careless package does. */
const withNewOptions = ({ options }: WidgetConfig): WidgetConfig["options"] => {
  const { message, ...others } = options;
  return message === undefined ? options : { ...others, headline: message };
};

export const migratedWidget = (
  widget: WidgetConfig,
  installed: WidgetDefinition[]
): MigratedWidget => {
  const definition = installed.find(({ id }) => id === widget.type);
  if (!definition) return { widget };
  const { version } = definition;
  if (widget.type !== NOTICE || version === "1.0.0") {
    return { widget: { ...widget, version } };
  }
  if (widget.options.message === UNCONVERTIBLE) {
    const error = `widget: notice was not converted from ${widget.version} to ${version}`;
    return { widget, error };
  }
  return { widget: { ...widget, version, options: withNewOptions(widget) } };
};

/** A dashboard as the backend checks it: in the form of the installed versions. */
export const withInstalledVersions = (
  dashboard: Dashboard,
  installed: WidgetDefinition[]
): Dashboard => {
  const checked = structuredClone(dashboard);
  for (const item of allItems(checked.items)) {
    if (item.kind === "widget") {
      item.widget = migratedWidget(item.widget, installed).widget;
    }
  }
  return checked;
};
