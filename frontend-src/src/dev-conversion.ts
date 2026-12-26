import { createId } from "./ids";
import { createPrimitive } from "./primitives";
import type {
  ContainerItem,
  ItemBounds,
  Primitive,
  PrimitiveDefinition,
  PrimitiveItem,
  WidgetItem,
} from "./types";

/** How many lines the harness makes of a curve. */
const CURVE = 60;

const hasCurve = ({ widget }: WidgetItem): boolean =>
  widget.type.endsWith("-chart");

/**
 * The harness's stand-in for the group that an Inklet becomes: a frame, an icon and a text,
 * or the many lines of a curve. Only the backend knows what an Inklet really draws.
 */
export const mockConvertedWidget = (
  item: WidgetItem,
  { x, y, width, height }: ItemBounds,
  definitions: PrimitiveDefinition[]
): ContainerItem => {
  const element = (
    name: string,
    type: Primitive["type"],
    values: Record<string, unknown>
  ): PrimitiveItem => {
    const primitive = createPrimitive(
      definitions.find((definition) => definition.type === type),
      { x: 0, y: 0, displayWidth: width, displayHeight: height }
    );
    if (!primitive) throw new Error(`No definition for ${type}`);
    Object.assign(primitive, values);
    return {
      id: createId(),
      name,
      kind: "primitive",
      locked: false,
      hidden: false,
      primitive,
    };
  };
  const step = width / CURVE;
  const curve = Array.from({ length: CURVE }, (_, index) =>
    element(`Line ${index + 1}`, "line", {
      x_start: Math.round(index * step),
      y_start: Math.round(height / 2 + (index % 7)),
      x_end: Math.round((index + 1) * step),
      y_end: Math.round(height / 2 + ((index + 1) % 7)),
    })
  );
  const frame = { x_start: 0, y_start: 0, x_end: width - 1, y_end: height - 1 };
  const card = [
    element("Rectangle 1", "rectangle", { ...frame, fill: null }),
    element("Icon 1", "icon", { x: 8, y: 8, size: 24 }),
    element("21.4 °C", "text", { value: "21.4 °C", x: 40, y: 8, size: 24 }),
  ];
  const { id, name, locked, hidden, expressions, layoutRules } = item;
  return {
    id,
    name,
    locked,
    hidden,
    kind: "container",
    x,
    y,
    width,
    height,
    grouped: true,
    background: null,
    children: hasCurve(item) ? curve : card,
    ...(expressions && { expressions }),
    ...(layoutRules && { layoutRules }),
  };
};
