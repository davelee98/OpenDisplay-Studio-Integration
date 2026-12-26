import { pathOf } from "./installed-packages";
import { strings } from "./strings";

const textOf = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/** The stable code the backend gave a failure, such as `font_in_use`, if it gave one. */
export const codeFrom = (error: unknown): string | undefined => {
  if (typeof error === "object" && error !== null && "code" in error) {
    return textOf(error.code);
  }
  return undefined;
};

/** The values the backend sends for the sentence, which the panel writes in its language. */
export const detailsOf = (error: unknown): Map<string, string> => {
  if (typeof error !== "object" || error === null) return new Map();
  const details: unknown = Reflect.get(error, "translation_placeholders");
  if (typeof details !== "object" || details === null) return new Map();
  return new Map(
    Object.entries(details).map(([key, value]) => [key, String(value)])
  );
};

/**
 * Names the package that did not finish loading, if that is why nothing was reloaded. If none
 * was read in time, no folder is to blame.
 */
const reloadFailure = (error: unknown): string => {
  const details = detailsOf(error);
  const folder = details.get("folder");
  const seconds = details.get("seconds");
  const { reloadBusy, reloadFailed, reloadHangs } = strings.library;
  if (folder !== undefined) {
    return reloadHangs(folder, seconds ?? "60", pathOf(folder));
  }
  return seconds === undefined ? reloadFailed : reloadBusy(seconds);
};

/** The failures that every action on a dashboard can have, in the user's language. */
const KNOWN_FAILURES = new Map<string, (error: unknown) => string>([
  ["layout_does_not_fit", () => strings.app.layoutDoesNotFit],
  ["mode_is_fixed", () => strings.app.modeIsFixed],
  ["reload_failed", reloadFailure],
  ["save_unconfirmed", () => strings.app.saveUnconfirmed],
]);

/**
 * What to tell the user about a failure. Home Assistant rejects a WebSocket command with a
 * plain object `{ code, message }`, not an `Error`, so both shapes are read; the message the
 * backend wrote names the item and field, which is worth more than a general sentence.
 */
export const messageFrom = (error: unknown, fallback: string): string => {
  const known = KNOWN_FAILURES.get(codeFrom(error) ?? "");
  if (known) return known(error);
  if (error instanceof Error) return textOf(error.message) ?? fallback;
  if (typeof error === "object" && error !== null && "message" in error) {
    return textOf(error.message) ?? fallback;
  }
  return textOf(error) ?? fallback;
};

/** Whether no answer came: the backend gives each of its own a code in words. */
export const isUnanswered = (error: unknown): boolean =>
  codeFrom(error) === undefined;

/** Nobody knows whether a new dashboard was stored. The list was loaded again, if it could be. */
export class MaybeStoredError extends Error {
  public readonly isListOld: boolean;

  public constructor(isListOld: boolean) {
    const { mayBeCreated, mayBeCreatedListOld } = strings.app;
    super(isListOld ? mayBeCreatedListOld : mayBeCreated);
    this.isListOld = isListOld;
  }
}

export const isSaveUnconfirmed = (error: unknown): boolean =>
  codeFrom(error) === "save_unconfirmed";
