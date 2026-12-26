import { parse } from "yaml";
import type {
  WidgetDefinition,
  WidgetFieldDefinition,
  WidgetOptionSection,
  WidgetSourceDefinition,
  WidgetValue,
} from "./types";

/**
 * The backend's built-in widget packages, read straight from the repository and
 * localized the way `WidgetRegistry.definitions` does. The dev harness and the unit
 * tests use these instead of a copy, so the panel is always tested against the
 * manifests the backend really ships.
 */
const manifests = import.meta.glob(
  "../../custom_components/opendisplay_studio/widgets/*/widget.yml",
  { query: "?raw", import: "default", eager: true }
);
/** The `preview.png` in the folder of each widget, as the settings list shows it. */
const previews = import.meta.glob(
  "../../custom_components/opendisplay_studio/widgets/*/preview.png",
  { query: "?url", import: "default", eager: true }
);
const translationFiles = import.meta.glob(
  [
    "../../custom_components/opendisplay_studio/widgets/*/translations/*.json",
    // The words every widget shares; a package says its own over them.
    "../../custom_components/opendisplay_studio/widgets/translations/*.json",
  ],
  { query: "?raw", import: "default", eager: true }
);

type Translations = Record<string, string>;

const previewOf = (folder: string): string | null => {
  const found = Object.entries(previews).find(
    ([path]) => folderOf(path) === folder
  );
  return found ? String(found[1]) : null;
};
type RawField = Omit<WidgetFieldDefinition, "label" | "showWhen"> & {
  label: string;
};
type Choice = string | number | boolean;
type RawOption = RawField & {
  showWhen?: Record<string, Choice | Choice[]>;
};
interface RawManifest {
  id: string;
  version: string;
  name: string;
  description: string;
  icon: string;
  category?: string;
  author?: string;
  layout: WidgetDefinition["layout"];
  sources?: Array<
    RawField & {
      required?: boolean;
      max?: number;
      data?: string;
      perSource?: RawField[];
    }
  >;
  options?: Array<{ section: string; fields: RawOption[] }>;
}

const folderOf = (path: string): string =>
  path.split("/widgets/")[1]?.split("/")[0] ?? "";

const readTranslations = (location: string, code: string): Translations => {
  const entry = Object.entries(translationFiles).find(([path]) =>
    path.endsWith(`/${location}/${code}.json`)
  );
  return entry ? JSON.parse(String(entry[1])) : {};
};

const translationsFor = (folder: string, language: string): Translations => {
  const read = (code: string): Translations => ({
    ...readTranslations("widgets/translations", code),
    ...readTranslations(`${folder}/translations`, code),
  });
  return { ...read("en"), ...read(language) };
};

const selectOptions = (selector: Record<string, unknown>): string[] => {
  const config = selector.select;
  if (typeof config !== "object" || config === null) return [];
  const options: unknown = Reflect.get(config, "options");
  return Array.isArray(options) ? options.map(String) : [];
};

/** The same default the backend's `default_for` gives an option that declares none. */
const defaultFor = (field: RawField): WidgetValue | null => {
  if (field.default !== undefined) return field.default;
  if (field.optional) return null;
  if ("boolean" in field.selector) return false;
  if ("number" in field.selector) {
    const config = field.selector.number;
    const minimum =
      typeof config === "object" && config !== null
        ? Reflect.get(config, "min")
        : undefined;
    return typeof minimum === "number" ? minimum : 0;
  }
  if ("select" in field.selector) return selectOptions(field.selector)[0] ?? "";
  if ("opendisplay_color" in field.selector) return "black";
  if ("opendisplay_ranges" in field.selector) return [];
  if ("opendisplay_font" in field.selector) return "ppb.ttf";
  return "";
};

/** A select's choices with their translated labels, as `WidgetRegistry` sends them. */
const labelledSelector = (
  field: RawField,
  texts: Translations
): Record<string, unknown> => {
  if (!("select" in field.selector)) return field.selector;
  return {
    select: {
      options: selectOptions(field.selector).map((value) => ({
        value,
        label: texts[`options.${field.key}.${value}`] ?? value,
      })),
    },
  };
};

const localizedSource = (
  source: NonNullable<RawManifest["sources"]>[number],
  texts: Translations
): WidgetSourceDefinition => ({
  key: source.key,
  selector: source.selector,
  required: source.required ?? false,
  max: source.max ?? 10,
  data: source.data,
  label: texts[`sources.${source.key}`] ?? source.label,
  perSource: (source.perSource ?? []).map((field) => ({
    key: field.key,
    selector: field.selector,
    data: field.data,
    label: texts[`sources.${source.key}.${field.key}`] ?? field.label,
  })),
});

/** The values as a list, also when the manifest names only one. */
const conditionOf = ({
  showWhen,
}: RawOption): WidgetFieldDefinition["showWhen"] =>
  showWhen &&
  Object.fromEntries(
    Object.entries(showWhen).map(([key, wanted]) => [key, [wanted].flat()])
  );

const localizedSection = (
  section: NonNullable<RawManifest["options"]>[number],
  texts: Translations
): WidgetOptionSection => ({
  section: texts[`sections.${section.section}`] ?? section.section,
  fields: section.fields.map((field) => ({
    key: field.key,
    selector: labelledSelector(field, texts),
    label: texts[`options.${field.key}`] ?? field.label,
    default: defaultFor(field),
    optional: field.optional ? true : undefined,
    showWhen: conditionOf(field),
  })),
});

export const loadWidgetDefinitions = (language = "en"): WidgetDefinition[] =>
  Object.entries(manifests)
    .map(([path, text]): WidgetDefinition => {
      const raw: RawManifest = parse(String(text));
      const texts = translationsFor(folderOf(path), language);
      const category = raw.category ?? "General";
      return {
        id: raw.id,
        version: raw.version,
        name: texts.name ?? raw.name,
        description: texts.description ?? raw.description,
        icon: raw.icon,
        category: texts[`categories.${category}`] ?? category,
        author: raw.author ?? "",
        builtin: true,
        origin: "builtin",
        preview: previewOf(folderOf(path)),
        layout: raw.layout,
        sources: (raw.sources ?? []).map((source) =>
          localizedSource(source, texts)
        ),
        options: (raw.options ?? []).map((section) =>
          localizedSection(section, texts)
        ),
      };
    })
    .sort((left, right) => left.id.localeCompare(right.id));
