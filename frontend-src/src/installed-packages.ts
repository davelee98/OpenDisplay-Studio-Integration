import type { WidgetDefinition, WidgetLoadError } from "./types";

/** The one place that says whether the user added a package, and may remove it. */
export const belongsToUser = (
  found: WidgetDefinition | WidgetLoadError
): boolean => !found.builtin;

/** The folder of a package, which its ID decides. */
export const folderOf = (widgetId: string): string =>
  widgetId.replaceAll("-", "_");
