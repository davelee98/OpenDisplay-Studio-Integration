import { profileTimeFormat, profileTimeZone } from "./dashboards";
import type { HomeAssistant } from "./types";

/** Says when something was or will be, in the language and with the clock of the user. */

export interface Clock {
  language: string;
  locale: HomeAssistant["locale"];
  /** That of the browser, if there is none. */
  timeZone?: string;
  now: Date;
}

export const clockOf = (hass: HomeAssistant): Clock => ({
  language: hass.language,
  locale: hass.locale,
  timeZone: profileTimeZone(hass),
  now: new Date(),
});

/** For times of the day that Home Assistant acts on, whatever zone the profile has. */
export const serverClockOf = (hass: HomeAssistant): Clock => {
  const clock = clockOf(hass);
  return { ...clock, timeZone: hass.config?.time_zone ?? clock.timeZone };
};

/** Making one takes much longer than using it, and lists need the same few again and again. */
const formats = new Map<string, Intl.DateTimeFormat>();

const formatFor = (
  language: string,
  options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat => {
  const key = JSON.stringify([language, options]);
  const format = formats.get(key) ?? new Intl.DateTimeFormat(language, options);
  formats.set(key, format);
  return format;
};

/** Counts the days, as they are in a time zone. */
const dayNumber = (moment: Date, timeZone?: string): number => {
  const parts = formatFor("en", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(moment);
  const part = (name: string): number =>
    Number(parts.find(({ type }) => type === name)?.value);
  const day = Date.UTC(part("year"), part("month") - 1, part("day"));
  return day / (24 * 60 * 60 * 1000);
};

const clockOptions = (
  locale: HomeAssistant["locale"]
): Intl.DateTimeFormatOptions => ({
  hour: "numeric",
  minute: "2-digit",
  hourCycle: profileTimeFormat(locale) === "12" ? "h12" : "h23",
});

/** The time alone for today, else with the day of the week, or the date if that is far. */
export const momentText = (
  moment: string | undefined,
  { language, locale, timeZone, now }: Clock
): string => {
  const date = new Date(moment ?? "");
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.abs(dayNumber(date, timeZone) - dayNumber(now, timeZone));
  const isFar = days > 6;
  return formatFor(language, {
    timeZone,
    ...(days > 0 && { weekday: "short" }),
    ...(isFar && { day: "numeric", month: "short" }),
    ...clockOptions(locale),
  }).format(date);
};

/** A time of the day in Home Assistant, such as `09:00`. It belongs to no day. */
export const timeOfDayText = (
  time: string,
  { language, locale }: Clock
): string =>
  formatFor(language, { timeZone: "UTC", ...clockOptions(locale) }).format(
    new Date(`1970-01-01T${time}:00Z`)
  );
