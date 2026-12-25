const withSortedKeys = (_key: string, value: unknown): unknown =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).sort(([first], [second]) =>
          first < second ? -1 : 1
        )
      )
    : value;

/** The JSON of a value, which is the same for the same content in whatever order its keys are. */
export const sortedJson = (value: unknown): string | undefined =>
  JSON.stringify(value, withSortedKeys);
