import { describe, expect, it } from "vitest";
import {
  fittedBox,
  hangingRotation,
  marginsFailure,
  pixelsFrom,
  roomProblem,
  turnedMargins,
} from "./display-margins";
import { strings } from "./strings";
import type { Dashboard, Rotation, ScheduledDisplay } from "./types";

const MARGINS = { top: 7, right: 13, bottom: 21, left: 2 };
const NONE = { top: 0, right: 0, bottom: 0, left: 0 };

describe("the edges of a turned display", () => {
  it.each([
    [0, MARGINS],
    [90, { top: 13, right: 21, bottom: 2, left: 7 }],
    [180, { top: 21, right: 2, bottom: 7, left: 13 }],
    [270, { top: 2, right: 7, bottom: 13, left: 21 }],
  ])("at %i degrees are those a dashboard sees", (rotation, seen) => {
    expect(turnedMargins(MARGINS, rotation)).toEqual(seen);
    expect(turnedMargins(seen, -rotation)).toEqual(MARGINS);
  });
});

describe("a typed number of pixels", () => {
  it.each([
    ["12", 12],
    ["", 0],
    ["-3", 0],
    ["4.8", 4],
    ["much", 0],
  ])("%j counts as %i", (text, pixels) => {
    expect(pixelsFrom(text)).toBe(pixels);
  });
});

describe("the room beside the frame", () => {
  const size = { width: 800, height: 480 };
  const { tooWide, tooHigh } = strings.displays.margins;

  it("is enough up to the share of each side", () => {
    const most = { top: 100, right: 399, bottom: 140, left: 1 };
    expect(roomProblem(most, size, 0.5)).toBe("");
  });

  it("is named with what is possible", () => {
    const wide = { ...NONE, right: 400, left: 1 };
    expect(roomProblem(wide, size, 0.5)).toBe(tooWide(400));
    const high = { ...NONE, top: 241 };
    expect(roomProblem(high, size, 0.5)).toBe(tooHigh(240));
  });

  it("holds the dashboard in the middle with its proportions", () => {
    const seen = { ...NONE, right: 400 };
    expect(fittedBox(size, seen)).toEqual({
      x: 0,
      y: 120,
      width: 400,
      height: 240,
    });
  });
});

describe("how a display hangs", () => {
  const dashboard = (id: string, rotation: Rotation, deviceId = "hall") =>
    ({ id, display: { deviceId, rotation } }) as Dashboard;
  const display = (dashboardId: string | null) =>
    ({ deviceId: "hall", schedule: { dashboardId } }) as ScheduledDisplay;

  it("is told by its usual dashboard", () => {
    const all = [dashboard("a", 0), dashboard("b", 270)];
    expect(hangingRotation(display("b"), all)).toBe(270);
  });

  it("is told by the dashboards for it if they agree", () => {
    const agreed = [dashboard("a", 90), dashboard("b", 90)];
    const other = dashboard("c", 0, "office");
    expect(hangingRotation(display(null), [...agreed, other])).toBe(90);
    const own = dashboard("d", 180);
    expect(hangingRotation(display(null), [...agreed, own])).toBe(0);
    expect(hangingRotation(display(null), [])).toBe(0);
  });
});

describe("margins that were not stored", () => {
  it("are explained in the words of the panel", () => {
    const { margins, failures, noAnswer } = strings.displays;
    const because = (code: string) => marginsFailure({ code, message: "x" });
    expect(because("invalid_margins")).toBe(margins.refused);
    expect(because("display_unavailable")).toBe(margins.unreachable);
    expect(because("save_unconfirmed")).toBe(failures.save_unconfirmed);
    expect(marginsFailure({ code: 3 })).toBe(noAnswer);
  });
});
