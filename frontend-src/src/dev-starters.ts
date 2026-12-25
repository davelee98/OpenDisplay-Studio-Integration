import { mockLayoutFrames } from "./dev-layout";
import type {
  Dashboard,
  DashboardDesign,
  Starter,
  StarterRequest,
} from "./types";
import { loadWidgetDefinitions } from "./widget-definitions";

/**
 * The harness's stand-in for `starters.py`: the files of the backend, offered by the same
 * rule. The tests of the backend cover what it does with a file that is broken.
 */

const FOLDER = "../../custom_components/opendisplay_studio/starters";

const texts = import.meta.glob(
  [
    "../../custom_components/opendisplay_studio/starters/*.json",
    "../../custom_components/opendisplay_studio/starters/translations/*.json",
  ],
  { query: "?raw", import: "default", eager: true }
);
const pictures = import.meta.glob(
  "../../custom_components/opendisplay_studio/starters/pictures/*.png",
  { query: "?url", import: "default", eager: true }
);

interface Entry {
  id: string;
  icon: string;
  description: string;
  minSize?: { width?: number; height?: number };
}

interface StarterFile {
  dashboard: DashboardDesign & Pick<Dashboard, "language">;
  slots: Array<{ id: string; label: string }>;
}

interface Translation {
  name: string;
  description: string;
  items: Record<string, string>;
  slots: Record<string, string>;
  texts?: Record<string, string>;
}

const read = <T>(path: string): T => {
  const text = texts[`${FOLDER}/${path}.json`];
  return JSON.parse(String(text)) as T;
};

const minSizes = new Map(
  loadWidgetDefinitions().map(({ id, layout }) => [id, layout.minSize])
);

const reaches = (
  size: { width: number; height: number },
  { width = 0, height = 0 }: { width?: number; height?: number } = {}
): boolean => size.width >= width && size.height >= height;

const fits = (
  { dashboard }: StarterFile,
  { minSize }: Entry,
  request: StarterRequest
): boolean => {
  if (!reaches(request, minSize)) return false;
  const { display, items, layout, mode } = dashboard;
  if (mode === "advanced") {
    return display.width === request.width && display.height === request.height;
  }
  const { regions } = mockLayoutFrames({
    layout,
    display: { ...display, ...request },
  });
  return items.every((item) => {
    if (item.kind !== "widget") return false;
    const region = regions.find(({ id }) => id === item.region);
    return region && reaches(region, minSizes.get(item.widget.type));
  });
};

const translate = (file: StarterFile, own: Translation): void => {
  file.dashboard.name = own.name;
  for (const item of file.dashboard.items) {
    item.name = own.items[item.id];
    const title = own.texts?.[item.id];
    if (item.kind === "widget" && title) item.widget.options.text = title;
  }
  for (const slot of file.slots) slot.label = own.slots[slot.id];
};

/** What the backend offers for a display, in the language of the dashboard. */
export const offeredStarters = (request: StarterRequest): Starter[] => {
  const { language, ...display } = request;
  const [code] = language.split("-");
  return read<Entry[]>("index").flatMap((entry) => {
    const file = read<StarterFile>(entry.id);
    if (!fits(file, entry, request)) return [];
    const own = ["de", "pl"].includes(code)
      ? read<Record<string, Translation>>(`translations/${code}`)[entry.id]
      : undefined;
    if (own) translate(file, own);
    Object.assign(file.dashboard.display, display);
    file.dashboard.language = language;
    const picture = pictures[`${FOLDER}/pictures/${entry.id}.png`];
    return {
      id: entry.id,
      icon: entry.icon,
      name: file.dashboard.name,
      description: own?.description ?? entry.description,
      mode: file.dashboard.mode,
      picture: picture ? String(picture) : null,
      file,
    };
  });
};
