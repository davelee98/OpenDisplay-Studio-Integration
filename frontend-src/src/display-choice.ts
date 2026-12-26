import {
  ALL_PALETTES,
  backgroundIn,
  canvasSize,
  hasSameCanvas,
  PRESET_PROFILES,
  turnedCanvas,
  withTurnedColumns,
  type DashboardSource,
} from "./dashboards";
import { profileById } from "./display-profiles";
import type {
  Display,
  DisplayDevice,
  DisplayProfile,
  PaletteId,
} from "./types";

/**
 * Choosing the display of a dashboard: from a device, from the list of predefined displays,
 * or with a size of one's own. Everything here returns a new display and changes none.
 */

const CUSTOM_LINK = { profileId: "custom", deviceId: null } as const;

/** What tells one display from another; the rest are settings that every display has. */
type Identity = Pick<
  Display,
  "profileId" | "deviceId" | "width" | "height" | "palette"
>;

const withIdentity = (display: Display, identity: Identity): Display =>
  withTurnedColumns(display, {
    ...display,
    ...identity,
    background: backgroundIn(identity.palette, display.background),
  });

/** The display of an OpenDisplay device: its resolution and its colors. */
export const displayFromDevice = (
  display: Display,
  device: DisplayDevice
): Display =>
  withIdentity(display, {
    ...CUSTOM_LINK,
    deviceId: device.id,
    ...canvasSize(device, display.rotation),
    palette: device.palette,
  });

/** The size the device has now; the colors stay those of the dashboard. */
export const withDeviceSize = (
  display: Display,
  device: DisplayDevice
): Display =>
  withTurnedColumns(display, {
    ...display,
    ...CUSTOM_LINK,
    deviceId: device.id,
    ...canvasSize(device, display.rotation),
  });

/** A predefined display, in one of the colors it offers. */
export const displayFromProfile = (
  display: Display,
  profile: DisplayProfile,
  palette: PaletteId = profile.defaultPalette
): Display =>
  withIdentity(display, {
    profileId: profile.id,
    deviceId: null,
    ...canvasSize(profile, display.rotation),
    palette: profile.palettes.includes(palette)
      ? palette
      : profile.defaultPalette,
  });

/** The display to begin with: the first device there is, else a predefined display. */
export const firstDisplay = (
  display: Display,
  devices: DisplayDevice[]
): Display => {
  const [device] = devices;
  return device
    ? displayFromDevice(display, device)
    : displayFromProfile(display, PRESET_PROFILES[0]);
};

/** The same size and colors without a device or a predefined display. */
export const asCustom = (display: Display): Display => ({
  ...display,
  ...CUSTOM_LINK,
});

/** The display the dashboard has now, chosen again and turned the way `display` is. */
export const keptDisplay = (now: Display, display: Display): Display =>
  withIdentity(display, {
    profileId: now.profileId,
    deviceId: now.deviceId,
    ...turnedCanvas(
      { width: now.width, height: now.height },
      now.rotation,
      display.rotation
    ),
    palette: now.palette,
  });

export const presetProfile = (
  profileId: string | null
): DisplayProfile | undefined =>
  PRESET_PROFILES.find(({ id }) => id === profileId);

/** What a predefined display is called, with who makes it. */
export const profileName = ({ manufacturer, name }: DisplayProfile): string =>
  `${manufacturer} · ${name}`;

export const sourceOf = (display: Display): DashboardSource => {
  if (display.deviceId) return "device";
  return presetProfile(display.profileId) ? "preset" : "custom";
};

/**
 * The palettes to choose from; none when the display decides. `now` is the display that the
 * dashboard has already: its colors can stay, and those of a device can be changed.
 */
export const offeredPalettes = (
  display: Display,
  source: DashboardSource,
  now?: Display
): PaletteId[] => {
  if (source === "custom") return ALL_PALETTES;
  if (source === "device") return now ? ALL_PALETTES : [];
  const { palettes } = profileById(display.profileId);
  if (!now || palettes.includes(now.palette)) return palettes;
  return [...palettes, now.palette];
};

/** Whether a picture for this display, turned as it is, fills one of that size. */
export const hasSizeOf = (
  display: Display,
  size: { width: number; height: number }
): boolean => hasSameCanvas(canvasSize(size, display.rotation), display);

/**
 * The device of a dashboard, when it is known and its size is another one. Somebody turned
 * it or gave it another configuration since.
 */
export const misfitDevice = (
  display: Display,
  devices: DisplayDevice[]
): DisplayDevice | undefined => {
  const device = devices.find(({ id }) => id === display.deviceId);
  return device && !hasSizeOf(display, device) ? device : undefined;
};

/** Whether the backend has to fit the elements, and to say whether they fit at all. */
export const needsNewItems = (before: Display, after: Display): boolean =>
  !hasSameCanvas(before, after) ||
  before.palette !== after.palette ||
  before.padding !== after.padding;
