import { strings } from "./strings";
import type { RenderWarning } from "./types";

/** What the editor shows for a warning, in the language of the panel. */
export const warningText = (warning: RenderWarning): string => {
  const texts = strings.warnings;
  switch (warning.code) {
    case "content_overflow":
      return texts.contentOverflow[warning.axis](
        warning.itemName,
        warning.excess
      );
    case "below_minimum_size":
      return texts.belowMinimumSize[warning.axis](
        warning.itemName,
        warning.required,
        warning.available
      );
    case "text_overflow":
      return texts.textOverflow[warning.axis](warning.itemName, warning.excess);
    case "text_anchor_unsupported":
      return texts.textAnchorUnsupported(warning.itemName, warning.anchor);
    case "elements_dropped":
      return texts.elementsDropped(warning.itemName);
    case "widget_not_installed":
      return texts.widgetNotInstalled(warning.itemName, warning.widget);
    case "widget_slow":
      return texts.widgetSlow(warning.itemName, warning.budget);
    case "font_not_installed":
      return texts.fontNotInstalled(
        warning.itemName,
        warning.font,
        warning.replacement
      );
    case "expression_failed":
      return `${warning.itemName}.${warning.field}: ${warning.message}`;
    case "source_failed":
      return `${warning.source}: ${warning.message}`;
    case "image_failed":
      return texts.imageFailed(warning.url, warning.message);
    case "recorder_not_running":
      return texts.recorderNotRunning;
    case "history_empty":
      return texts.historyEmpty(warning.entities);
  }
};
