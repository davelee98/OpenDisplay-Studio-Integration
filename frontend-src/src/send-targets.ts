import { hasSizeOf } from "./display-choice";
import { PALETTE_LABELS } from "./palettes";
import type { Display, DisplayDevice, PaletteId } from "./types";

/** Which displays the open dashboard can be sent to, and what to say of them. */

export interface SendTarget {
  id: string;
  name: string;
  palette: PaletteId;
}

/** Those that fit: its own display first, whatever its size is now, then by name. */
export const sendTargets = (
  display: Display,
  devices: DisplayDevice[],
  language = "en"
): SendTarget[] => {
  const own = devices.filter(({ id }) => id === display.deviceId);
  const others = devices
    .filter((device) => !own.includes(device) && hasSizeOf(display, device))
    .toSorted((one, other) =>
      one.name.localeCompare(other.name, language, { numeric: true })
    );
  return [...own, ...others].map(({ id, name, palette }) => ({
    id,
    name,
    palette,
  }));
};

/** What the header offers: a button for its own display, a menu for others, both or none. */
export type SendControl = "none" | "own" | "own_and_others" | "others";

export const sendControl = (
  { deviceId }: Display,
  targets: SendTarget[]
): SendControl => {
  const hasOthers = targets.some(({ id }) => id !== deviceId);
  if (deviceId) return hasOthers ? "own_and_others" : "own";
  return hasOthers ? "others" : "none";
};

/** Its own display is ticked; without one, a display that is the only one. */
export const targetsAtFirst = (
  { deviceId }: Display,
  targets: SendTarget[]
): string[] => {
  if (!deviceId && targets.length === 1) return [targets[0].id];
  return targets.filter(({ id }) => id === deviceId).map(({ id }) => id);
};

/** The displays with other colors than the dashboard, which OpenDisplay fits to them. */
export const colorsToName = (
  { palette }: Display,
  targets: SendTarget[]
): string[] =>
  targets
    .filter((target) => target.palette !== palette)
    .map((target) => `${target.name} · ${PALETTE_LABELS[target.palette]}`);
