import {
  codeFrom,
  detailsOf,
  isUnanswered,
  messageFrom,
} from "./error-message";
import type { GuideNews } from "./guide-session";
import { folderOf, pathOf } from "./installed-packages";
import type { NamedSentence } from "./named-sentence";
import { strings } from "./strings";
import type { InstalledCatalog, PackageReview, WidgetCatalog } from "./types";

/** What became of a package, until the user closes it. */
export interface PackageResult {
  type: GuideNews["type"];
  text: NamedSentence;
  /** Of the package, or of the file if nobody could read it. */
  name: string;
  details: string[];
  /** In the words of the backend, which may quote the package. */
  reason?: string;
  /** What the change took away, by what it is. */
  losses?: Array<{ label: string; names: string[] }>;
}

export type PackageAction = "install" | "remove";
/** The lists that a change of the packages is compared with. */
export type PackageLists = Pick<
  WidgetCatalog,
  "brokenDashboards" | "widgetErrors"
>;

const texts = () => strings.settings.widgets.packages;

/** Their reason tells the user more than the sentence of the panel. */
const HAS_REASON = new Set([
  "invalid_package",
  "package_too_large",
  "several_packages",
  "needs_newer_studio",
  "load_failed",
  "write_failed",
]);

const reasonOf = (error: unknown): string =>
  messageFrom(error, texts().noAnswer);

/** What a code means. Without a sentence here, the panel does not know the code. */
const meaningOf = (error: unknown): string | undefined => {
  const { errors, comesWith } = texts();
  const code = codeFrom(error) ?? "";
  if (code !== "provided_id") return errors[code];
  return comesWith(detailsOf(error).get("integration") ?? "");
};

/** The refusal of a file or a change. Nothing happened. */
const refused = (
  text: NamedSentence,
  name: string,
  error: unknown,
  known = meaningOf(error)
): PackageResult => {
  const code = codeFrom(error) ?? "";
  if (known === undefined) {
    return { type: "error", text, name, details: [], reason: reasonOf(error) };
  }
  const result: PackageResult = { type: "error", text, name, details: [known] };
  return HAS_REASON.has(code) ? { ...result, reason: reasonOf(error) } : result;
};

/** A file that is refused before anybody asks the backend. */
export const wrongFile = (
  text: NamedSentence,
  name: string,
  details: string[] = []
): PackageResult => ({ type: "error", text, name, details });

export const notReviewed = (fileName: string, error: unknown): PackageResult =>
  isUnanswered(error)
    ? wrongFile(texts().notAdded, fileName, [texts().noAnswer])
    : refused(texts().notAdded, fileName, error);

/** It is done, but the widgets from before are still there. */
const notReloaded = (
  text: NamedSentence,
  name: string,
  error: unknown
): PackageResult => {
  const values = detailsOf(error);
  const folder = values.get("folder");
  const seconds = values.get("seconds");
  const result: PackageResult = { type: "warning", text, name, details: [] };
  if (seconds !== undefined) {
    const { hangs, tooBusy } = texts();
    const detail =
      folder === undefined
        ? tooBusy(seconds)
        : hangs(folder, seconds, pathOf(folder));
    return { ...result, details: [detail] };
  }
  const reason = values.get("reason");
  return reason === undefined
    ? { ...result, details: [texts().oldStillUsed], reason: reasonOf(error) }
    : { ...result, details: [texts().failsInPlace], reason };
};

/**
 * Whether the backend said that it changed nothing. Any other failure can have come after the
 * folder was exchanged, and a disk that fails can have lost a package that was to be removed.
 */
const isRefusal = (action: PackageAction, error: unknown): boolean =>
  meaningOf(error) !== undefined &&
  !(action === "remove" && codeFrom(error) === "write_failed");

/**
 * What a refusal means for a removal. What does not load there is not the package of the user
 * but the one of an integration that would take its place.
 */
const meaningForRemoval = (error: unknown): string | undefined => {
  if (codeFrom(error) !== "load_failed") return meaningOf(error);
  const { successorHangs, removalNotChecked } = texts();
  const integration = detailsOf(error).get("integration");
  return integration === undefined
    ? removalNotChecked
    : successorHangs(integration);
};

/** Nobody knows whether it was done. */
const unsure = (
  action: PackageAction,
  name: string,
  more: Pick<PackageResult, "details" | "reason">
): PackageResult => {
  const { maybeInstalled, maybeRemoved } = texts();
  const text = action === "remove" ? maybeRemoved : maybeInstalled;
  return { type: "warning", text, name, ...more };
};

export const notDone = (
  action: PackageAction,
  name: string,
  error: unknown
): PackageResult => {
  const isRemoval = action === "remove";
  const text = texts();
  if (isUnanswered(error)) {
    return unsure(action, name, { details: [text.connectionLost] });
  }
  if (codeFrom(error) === "not_reloaded") {
    const sentence = isRemoval
      ? text.removedNotLoaded
      : text.installedNotLoaded;
    return notReloaded(sentence, name, error);
  }
  if (!isRefusal(action, error)) {
    const known = meaningOf(error);
    return unsure(action, name, {
      details: known ? [known, text.lookAgain] : [text.lookAgain],
      reason: reasonOf(error),
    });
  }
  return isRemoval
    ? refused(text.notRemoved, name, error, meaningForRemoval(error))
    : refused(text.notInstalled, name, error);
};

/** What does not work any more and did before. */
const lossesBetween = (
  before: PackageLists,
  after: PackageLists
): NonNullable<PackageResult["losses"]> => {
  const { brokenNow, failedNow } = texts();
  const brokenBefore = new Set(before.brokenDashboards.map(({ id }) => id));
  const failedBefore = new Set(before.widgetErrors.map(({ folder }) => folder));
  const dashboards = after.brokenDashboards.filter(
    ({ id }) => !brokenBefore.has(id)
  );
  const packages = after.widgetErrors.filter(
    ({ folder }) => !failedBefore.has(folder)
  );
  return [
    {
      label: brokenNow,
      names: dashboards.map(({ id, name }) => name || id),
    },
    { label: failedNow, names: packages.map(({ folder }) => folder) },
  ].filter(({ names }) => names.length > 0);
};

const done = (
  text: NamedSentence,
  name: string,
  details: string[],
  losses: NonNullable<PackageResult["losses"]>
): PackageResult => ({
  type: losses.length > 0 ? "warning" : "success",
  text,
  name,
  details,
  losses,
});

/** Names the package as the Library does, which may have a translation of its name. */
export const installedResult = (
  { name: nameInFile, version, replaces }: PackageReview,
  before: PackageLists,
  after: InstalledCatalog
): PackageResult => {
  const text = texts();
  const widget = after.widgets.find(({ id }) => id === after.id);
  const name = widget?.name ?? nameInFile;
  const losses = lossesBetween(before, after);
  if (!replaces) return done(text.isInstalled, name, [text.inLibrary], losses);
  const sentence =
    replaces.change === "newer" ? text.isUpdated : text.isOtherVersion;
  return done((shown) => sentence(shown, version), name, [], losses);
};

export const removedResult = (
  { folder, name }: { folder: string; name: string },
  before: PackageLists,
  after: WidgetCatalog
): PackageResult => {
  const { isRemoved, takenOver } = texts();
  const successor = after.widgets.find(({ id }) => folderOf(id) === folder);
  const integration = successor?.originName;
  const details = integration === undefined ? [] : [takenOver(integration)];
  return done(isRemoved, name, details, lossesBetween(before, after));
};

/** The same in one text, for a place that has no room for more. */
export const plainText = ({
  text,
  name,
  details,
  reason,
  losses = [],
}: PackageResult): string =>
  [
    text(name),
    ...details,
    ...losses.map(({ label, names }) => `${label}: ${names.join(", ")}.`),
    ...(reason === undefined ? [] : [`${texts().reason} ${reason}`]),
  ].join(" ");
