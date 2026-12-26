/** How high the sheet of a narrow Studio can be; dragged down it closes. */
export type SheetHeight = "half" | "high";

export interface SheetSizes {
  half: number;
  high: number;
}

/** A pointer that is let go at this speed was flung, in px per ms. */
const FLING_SPEED = 0.5;

/** The speed counts over so many ms, and is nothing after a rest as long as that. */
const SPEED_TIME = 80;

/** Both in px: `half` as it should be, and the `room` that the toolbars leave for the sheet. */
export const sheetSizes = (half: number, room: number): SheetSizes => ({
  half: Math.min(half, room),
  high: room,
});

/** Where a sheet stays that was let go at a size, with a speed downwards. */
export const heightAfterDrag = (
  size: number,
  speed: number,
  { half, high }: SheetSizes
): SheetHeight | "closed" => {
  if (speed >= FLING_SPEED) return "closed";
  if (speed <= -FLING_SPEED) return "high";
  if (size < half / 2) return "closed";
  return size > (half + high) / 2 ? "high" : "half";
};

type Moment = Pick<PointerEvent, "clientY" | "timeStamp">;

/** How fast a pointer goes down, in px per ms. */
export class Speed {
  private moments: Moment[];

  public constructor(start: Moment) {
    this.moments = [start];
  }

  public add({ clientY, timeStamp }: Moment): void {
    this.moments = [...this.recent(timeStamp), { clientY, timeStamp }];
  }

  public at(time: number): number {
    const moments = this.recent(time);
    const [first] = moments;
    const last = moments.at(-1);
    if (!first || !last || last.timeStamp === first.timeStamp) return 0;
    return (last.clientY - first.clientY) / (last.timeStamp - first.timeStamp);
  }

  private recent(time: number): Moment[] {
    return this.moments.filter(
      ({ timeStamp }) => time - timeStamp <= SPEED_TIME
    );
  }
}
