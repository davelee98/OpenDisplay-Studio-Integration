export const clamp = (
  value: number,
  minimum: number,
  maximum: number
): number => Math.max(minimum, Math.min(maximum, value));

/** Round `value` to the nearest multiple of `size`, counted from `origin`. */
export const snap = (value: number, size: number, origin = 0): number =>
  origin + Math.round((value - origin) / size) * size;

export const sumOf = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0);

/** The largest whole number that divides both. */
export const greatestCommonDivisor = (first: number, second: number): number =>
  second === 0 ? first : greatestCommonDivisor(second, first % second);

/** Python rounds halves to the even number, and so does the backend when it lays out. */
export const roundHalfEven = (value: number): number => {
  const floor = Math.floor(value);
  if (value - floor !== 0.5) return Math.round(value);
  return floor % 2 === 0 ? floor : floor + 1;
};
