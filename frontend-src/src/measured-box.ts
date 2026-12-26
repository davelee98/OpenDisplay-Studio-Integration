import { canvasFrames } from "./canvas-frames";
import { drivesGeometry } from "./locks";
import { remeasured } from "./primitive-shape";
import { findItem, type MeasuredBox } from "./tree";
import type {
  Dashboard,
  ItemBounds,
  PreviewState,
  PrimitiveDefinition,
  StudioItem,
} from "./types";

/** A dashboard with the last picture of it, which can be a little older. */
export interface PicturedDashboard {
  dashboard: Dashboard;
  preview?: Pick<PreviewState, "composedFrom" | "itemBounds">;
  primitives: PrimitiveDefinition[];
}

/** What the backend measured, and the element as it was then. */
export interface Measurement {
  original?: StudioItem;
  measured?: ItemBounds;
}

/** What was measured, brought up to date for an edit that was made since then. */
const upToDate = (
  { original, measured }: Measurement,
  item: StudioItem
): ItemBounds | undefined => {
  if (!measured || original?.kind !== "primitive") return measured;
  if (item.kind !== "primitive") return measured;
  return remeasured(original.primitive, item.primitive, measured);
};

/**
 * What the backend measured for an element, brought up to date for edits it has not drawn. For
 * an `arranged` one it is where the picture has it. `since` is what an edit that is still going
 * on began with.
 */
export const measuredBox = (
  { dashboard, preview, primitives }: PicturedDashboard,
  item: StudioItem,
  arranged = false,
  since?: Measurement
): MeasuredBox | undefined => {
  if (arranged) {
    return (
      preview && canvasFrames(dashboard.items, preview.itemBounds)[item.id]
    );
  }
  const last: Measurement = since ?? {
    original: findItem(preview?.composedFrom.items ?? [], item.id),
    measured: preview?.itemBounds[item.id],
  };
  const measured = upToDate(last, item);
  // One that a template places or sizes is drawn where the backend put it.
  return measured && drivesGeometry(item, primitives)
    ? { ...measured, absolute: true }
    : measured;
};
