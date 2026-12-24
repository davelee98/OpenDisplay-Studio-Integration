const MINUTE = 60;
const HOUR = 60 * MINUTE;

/** Says how long ago something was: "12 minutes ago". Less than a minute counts as one. */
export const timeAgo = (seconds: number, language: string): string => {
  const format = new Intl.RelativeTimeFormat(language);
  return seconds < HOUR
    ? format.format(-Math.max(1, Math.floor(seconds / MINUTE)), "minute")
    : format.format(-Math.floor(seconds / HOUR), "hour");
};
