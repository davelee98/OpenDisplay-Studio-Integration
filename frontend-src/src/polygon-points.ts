import type { Primitive } from "./types";

/** The corner points of a polygon, as `[x, y]` pairs, and the edits the points editor makes. */
export type Point = [number, number];

/** The fewest points a polygon has; the backend rejects fewer. */
export const MINIMUM_POINTS = 3;
/** The most points the backend accepts. */
export const MAXIMUM_POINTS = 256;

const isPoint = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((coordinate) => typeof coordinate === "number");

/** The points of a stored value; anything that is not a pair of numbers is left out. */
export const pointsOf = (value: unknown): Point[] =>
  Array.isArray(value) ? value.filter(isPoint).map(([x, y]) => [x, y]) : [];

export const canAddPoint = (points: Point[]): boolean =>
  points.length < MAXIMUM_POINTS;

export const canRemovePoint = (points: Point[]): boolean =>
  points.length > MINIMUM_POINTS;

/**
 * A new point on the edge that closes the polygon, halfway between the last point and the
 * first, so the shape grows without jumping.
 */
export const addPoint = (points: Point[]): Point[] => {
  if (!canAddPoint(points) || points.length === 0) return points;
  const [lastX, lastY] = points[points.length - 1];
  const [firstX, firstY] = points[0];
  return [
    ...points,
    [Math.round((lastX + firstX) / 2), Math.round((lastY + firstY) / 2)],
  ];
};

export const removePoint = (points: Point[], index: number): Point[] =>
  canRemovePoint(points) ? points.filter((_, at) => at !== index) : points;

/** Move one coordinate of one point to a whole number. */
export const setPointCoordinate = (
  points: Point[],
  index: number,
  axis: 0 | 1,
  value: number
): Point[] =>
  points.map((point, at) => {
    if (at !== index) return point;
    return axis === 0 ? [value, point[1]] : [point[0], value];
  });

/** Move one whole point. */
export const movePoint = (points: Point[], index: number, to: Point): Point[] =>
  points.map((point, at) => (at === index ? to : point));

/** The points that are joined to one: those before and after it, or the other end of a line. */
export const pointsBeside = (points: Point[], index: number): Point[] => {
  const neighbours = [index - 1, index + 1].map(
    (at) => (at + points.length) % points.length
  );
  return [...new Set(neighbours)].map((at) => points[at]);
};

/** A new point after `index`, at `point`. */
export const insertPoint = (
  points: Point[],
  index: number,
  point: Point
): Point[] =>
  canAddPoint(points)
    ? [...points.slice(0, index + 1), point, ...points.slice(index + 1)]
    : points;

/** The point halfway between two others, on whole pixels. */
export const midpoint = (first: Point, second: Point): Point => [
  Math.round((first[0] + second[0]) / 2),
  Math.round((first[1] + second[1]) / 2),
];

/**
 * The points a primitive is drawn between and the editor lets the user move one by one: the
 * corners of a polygon, the two ends of a line. Other shapes have none.
 */
export const editablePoints = (primitive: Primitive): Point[] | undefined => {
  if (primitive.type === "polygon") return pointsOf(primitive.points);
  if (primitive.type === "line") {
    return [
      [primitive.x_start, primitive.y_start],
      [primitive.x_end, primitive.y_end],
    ];
  }
  return undefined;
};

/** The primitive with its editable points replaced; a primitive without any is unchanged. */
export const withEditablePoints = (
  primitive: Primitive,
  points: Point[]
): Primitive => {
  if (primitive.type === "polygon") return { ...primitive, points };
  if (primitive.type === "line" && points.length === 2) {
    const [[x_start, y_start], [x_end, y_end]] = points;
    return { ...primitive, x_start, y_start, x_end, y_end };
  }
  return primitive;
};
