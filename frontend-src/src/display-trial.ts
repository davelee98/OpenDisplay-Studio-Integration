/** The open dashboard on another display, to look at. Nothing of it is kept. */

import {
  advancedIsWrong,
  displayIsValid,
  paddingProblem,
  settingsOf,
} from "./dashboards";
import { presetProfile, profileName } from "./display-choice";
import {
  reviewNotes,
  settledChange,
  startMapping,
  type DisplayReview,
  type DrawnDashboard,
} from "./display-review";
import { strings } from "./strings";
import * as api from "./studio-api";
import type {
  Dashboard,
  Display,
  DisplayDevice,
  HomeAssistant,
  Note,
  SendingPreview,
} from "./types";

export interface TriedPicture extends SendingPreview {
  notes: Note[];
}

/** What a display is drawn with while it is tried. */
export interface TrialPicture {
  /** The address of the last picture; it can be that of the display before. */
  picture: string;
  /** Whether the picture of this display is still to come. */
  isDrawing: boolean;
  /** Why there is no picture of this display. */
  problem: string;
}

interface Trial {
  dashboard: Dashboard;
  display: Display;
}

interface Questions {
  /** A picture of the dashboard as it is, or `undefined` when it cannot be drawn. */
  draw: (dashboard: Dashboard) => Promise<DrawnDashboard | undefined>;
  /** Whether somebody still waits for this display. */
  isWanted: () => boolean;
}

/** What to tell about the picture; the texts do not speak of applying it. */
export const trialNotes = (review?: DisplayReview): Note[] => {
  if (!review) return [];
  const text = strings.displayTrial;
  const notes = reviewNotes(review, text);
  return review.colors.length > 0
    ? [{ ...text.colors, names: [] }, ...notes]
    : notes;
};

/** Why a display cannot be drawn at all, also while its size is still being typed. */
export const sizeProblem = (display: Display): string => {
  if (displayIsValid(display)) return "";
  return advancedIsWrong(display)
    ? paddingProblem(display)
    : strings.displayTrial.wrongSize;
};

/** What the device or the predefined display is called; a size of one's own has no name. */
export const displayName = (
  { deviceId, profileId }: Display,
  devices: DisplayDevice[]
): string => {
  if (deviceId) {
    const device = devices.find(({ id }) => id === deviceId);
    return device?.name ?? strings.displayPicker.missingDevice;
  }
  const profile = presetProfile(profileId);
  return profile ? profileName(profile) : "";
};

/**
 * The picture another display would get after the change that the settings of the dashboard
 * make, with the nearest color for each one it lacks. The dashboard itself stays as it is.
 * Gives `undefined` once nobody waits for it.
 */
export const tryOn = async (
  hass: HomeAssistant,
  { dashboard, display }: Trial,
  { draw, isWanted }: Questions
): Promise<TriedPicture | undefined> => {
  const settings = { ...settingsOf(dashboard), display };
  const questions = { now: () => (isWanted() ? dashboard : undefined), draw };
  const found = await settledChange(hass, settings, questions);
  const colors = found?.review?.colors ?? [];
  const agreed = {
    of: dashboard,
    colorMap: startMapping(colors, {}, display.palette),
  };
  const change =
    colors.length > 0
      ? await settledChange(hass, settings, { ...questions, agreed })
      : found;
  if (!change) return undefined;
  const picture = await api.previewSending(hass, {
    ...dashboard,
    ...settings,
    ...change.content,
  });
  return isWanted()
    ? { ...picture, notes: trialNotes(found?.review) }
    : undefined;
};

/** Waits until a picture can be shown at once, because its address alone does not say so. */
export const loadPicture = async (address: string): Promise<void> => {
  const image = new Image();
  image.src = address;
  try {
    await image.decode();
  } catch {
    // The browser has a text of its own, which is not for the user.
    throw new Error(strings.app.previewFailed);
  }
};
