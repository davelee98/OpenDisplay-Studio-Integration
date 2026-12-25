import { strings } from "./strings";
import type {
  Display,
  DitherMode,
  HaFormSchema,
  OfferedSettings,
  RefreshMode,
  StudioFormSchema,
} from "./types";

/** How OpenDisplay dithers the picture that Studio sends, and how the display refreshes. */

/** Stands for "not set", which a list cannot show. It is only in the form, never stored. */
const DEFAULT = "default";

const SECTION = "sending";

/** The fields of the form; what is not a value of the setting means the default. */
export interface SendingFormData {
  ditherMode?: string;
  refreshMode?: string;
}

export const sendingFormData = (display: Display): SendingFormData => ({
  ditherMode: display.ditherMode ?? DEFAULT,
  refreshMode: display.refreshMode ?? DEFAULT,
});

const isDitherMode = (value = ""): value is DitherMode =>
  Object.hasOwn(strings.sending.ditherModes, value);

const isRefreshMode = (value = ""): value is RefreshMode =>
  Object.hasOwn(strings.sending.refreshModes, value);

/** The display with the settings of the form; one left to OpenDisplay is not there at all. */
export const withSendingSettings = (
  display: Display,
  { ditherMode, refreshMode }: SendingFormData
): Display => {
  const next = { ...display };
  delete next.ditherMode;
  delete next.refreshMode;
  // Always in this order, as the backend has them: put back, they are no change.
  if (isDitherMode(ditherMode)) next.ditherMode = ditherMode;
  if (isRefreshMode(refreshMode)) next.refreshMode = refreshMode;
  return next;
};

/** The default, what is offered, and the value that is set even if it is not offered. */
const choiceField = (
  name: keyof OfferedSettings,
  label: string,
  names: Record<string, string>,
  chosen?: string,
  offered = Object.keys(names)
): HaFormSchema => {
  const { byDefault, notSupported } = strings.sending;
  const modes = Object.entries(names)
    .filter(([value]) => offered.includes(value) || value === chosen)
    .map(([value, text]) => ({
      value,
      label: offered.includes(value) ? text : notSupported(text),
    }));
  return {
    name,
    label,
    required: true,
    selector: {
      select: {
        mode: "dropdown",
        options: [{ value: DEFAULT, label: byDefault }, ...modes],
      },
    },
  };
};

/** Without `offered` it is not known what OpenDisplay takes, so everything can be chosen. */
export const sendingFields = (
  display: Display,
  offered?: OfferedSettings
): StudioFormSchema[] => {
  const text = strings.sending;
  return [
    {
      name: SECTION,
      type: "expandable",
      flatten: true,
      title: text.title,
      expanded: false,
      schema: [
        choiceField(
          "ditherMode",
          text.ditherMode,
          text.ditherModes,
          display.ditherMode,
          offered?.ditherMode
        ),
        choiceField(
          "refreshMode",
          text.refreshMode,
          text.refreshModes,
          display.refreshMode,
          offered?.refreshMode
        ),
      ],
    },
  ];
};

/** The help of the section and its fields; empty for any other field. */
export const sendingHelp = (name: string): string => {
  const { help, ditherModeHelp, refreshModeHelp } = strings.sending;
  const texts: Record<string, string> = {
    [SECTION]: help,
    ditherMode: ditherModeHelp,
    refreshMode: refreshModeHelp,
  };
  return texts[name] ?? "";
};
