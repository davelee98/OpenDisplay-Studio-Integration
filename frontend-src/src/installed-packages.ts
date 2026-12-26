import type { WidgetDefinition, WidgetLoadError } from "./types";

/** The one place that says whether the user added a package, and may remove it. */
export const belongsToUser = (
  found: WidgetDefinition | WidgetLoadError
): boolean => found.origin === "user";

/** The folder of a package, which its ID decides. */
export const folderOf = (widgetId: string): string =>
  widgetId.replaceAll("-", "_");

/** Where a package is, for those who have to go there by hand. */
export const pathOf = (folder: string): string =>
  `/config/opendisplay_studio/widgets/${folder}`;
