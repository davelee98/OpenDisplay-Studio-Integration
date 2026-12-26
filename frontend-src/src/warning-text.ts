import { strings } from "./strings";
import type { RenderWarning, SizeWarning } from "./types";

/** The backend can be newer or older than a panel that a browser has kept. */
const unknownText = (warning: { code: string; itemName?: string }): string =>
  strings.warnings.unknown(warning.itemName, warning.code);

const sizeText = (warning: SizeWarning): string => {
  const texts = strings.warnings;
  const { itemName, axis, excess, required, available } = warning;
  if (axis !== "width" && axis !== "height") return unknownText(warning);
  switch (warning.code) {
    case "content_overflow":
      return texts.contentOverflow[axis](itemName, excess);
    case "below_minimum_size":
      return texts.belowMinimumSize[axis](itemName, required, available);
    case "text_overflow":
      return texts.textOverflow[axis](itemName, excess);
  }
};

/** What the editor shows for a warning, in the language of the panel. */
export const warningText = (warning: RenderWarning): string => {
  const texts = strings.warnings;
  switch (warning.code) {
    case "content_overflow":
    case "below_minimum_size":
    case "text_overflow":
      return warning.partsDropped
        ? texts.withDroppedParts(sizeText(warning))
        : sizeText(warning);
    case "elements_dropped":
      return texts.elementsDropped(warning.itemName);
    case "frame_empty":
      return (
        texts.frameEmpty[warning.axis]?.(warning.itemName) ??
        unknownText(warning)
      );
    case "widget_not_installed":
      return texts.widgetNotInstalled(warning.itemName, warning.widget);
    case "widget_slow":
      return texts.widgetSlow(warning.itemName, warning.budget);
    case "widget_failed":
      return texts.widgetFailed(warning.itemName, warning.message);
    case "element_failed":
      return texts.elementFailed(warning.itemName, warning.message);
    case "font_not_installed":
      return texts.fontNotInstalled(
        warning.itemName,
        warning.font,
        warning.replacement
      );
    case "expression_failed":
      return `${warning.itemName}.${warning.field}: ${warning.message}`;
    case "entity_missing":
      return texts.entityMissing(warning.itemName, warning.entity);
    case "source_failed":
      return warning.age === undefined
        ? `${warning.source}: ${warning.message}`
        : texts.sourceFailedWithOldData(
            warning.source,
            warning.message,
            warning.age
          );
    case "image_failed":
      return texts.imageFailed(warning.url, warning.message);
    case "recorder_not_running":
      return texts.recorderNotRunning;
    case "history_empty":
      return texts.historyEmpty(warning.entities);
    case "history_failed":
      return texts.historyFailed(warning.message);
    default:
      return unknownText(warning);
  }
};

/** What a warning is about, without its pixels: it stays the same while an element is resized. */
export const warningKey = (warning: RenderWarning): string =>
  JSON.stringify(warning, [
    "code",
    "itemId",
    "axis",
    "field",
    "entity",
    "source",
    "url",
    "font",
  ]);
