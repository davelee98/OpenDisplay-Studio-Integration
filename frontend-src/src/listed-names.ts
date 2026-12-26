const MAX_NAMES_LISTED = 6;

/** The names of what uses something, for one sentence: the first few and how many more. */
export const listedNames = (entries: Array<{ name: string }>): string => {
  const names = entries
    .slice(0, MAX_NAMES_LISTED)
    .map(({ name }) => name)
    .join(", ");
  const more = entries.length - MAX_NAMES_LISTED;
  return more > 0 ? `${names}, +${more}` : names;
};
