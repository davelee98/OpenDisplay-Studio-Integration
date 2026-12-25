import { describe, expect, it } from "vitest";
import { displayFromDevice } from "./display-choice";
import {
  colorsToName,
  sendControl,
  sendTargets,
  targetsAtFirst,
} from "./send-targets";
import { dashboardWith } from "./test-support";
import type { Display, DisplayDevice, Rotation } from "./types";

const device = (
  id: string,
  values: Partial<DisplayDevice> = {}
): DisplayDevice => ({
  id,
  name: id,
  manufacturer: "Seeed",
  model: '2.9" BWR',
  width: 296,
  height: 128,
  palette: "bwr",
  colors: ["black", "white", "red"],
  ...values,
});

const OWN = device("own");
const OTHER = device("other");
const TURNED = device("turned", { width: 128, height: 296 });
const LARGE = device("large", { width: 800, height: 480 });

const madeFor = (own: DisplayDevice | null, rotation: Rotation = 0): Display =>
  displayFromDevice(dashboardWith([], { rotation }).display, own ?? OWN);
const unlinked = (rotation: Rotation = 0): Display => ({
  ...madeFor(null, rotation),
  deviceId: null,
});
const idsOf = (display: Display, devices: DisplayDevice[]): string[] =>
  sendTargets(display, devices).map(({ id }) => id);

describe("the displays that a dashboard can be sent to", () => {
  it.each([0, 90, 180, 270] as const)(
    "are those of its size, turned back from %i degrees",
    (rotation) => {
      const devices = [LARGE, TURNED, OTHER, OWN];

      expect(idsOf(madeFor(OWN, rotation), devices)).toEqual(["own", "other"]);
      expect(idsOf(unlinked(rotation), devices)).toEqual(["other", "own"]);
    }
  );

  it("begin with its own, and go on by name in the language of the user", () => {
    const named = ["Östlich", "Zimmer", "10", "9", "Anna"].map((name) =>
      device(name, { name })
    );
    const names = sendTargets(madeFor(OWN), [...named, OWN], "de").map(
      ({ name }) => name
    );

    expect(names).toEqual(["own", "9", "10", "Anna", "Östlich", "Zimmer"]);
  });

  it("have its own among them when that has another size now", () => {
    const display = madeFor(OWN);

    const resized = { ...LARGE, id: "own" };

    expect(idsOf(display, [OTHER, resized])).toEqual(["own", "other"]);
  });

  it("are without its own when that is out of reach", () => {
    expect(idsOf(madeFor(OWN), [OTHER])).toEqual(["other"]);
  });
});

describe("the button in the header", () => {
  it.each([
    ["own", madeFor(OWN), [OWN, LARGE]],
    ["own", madeFor(OWN), []],
    ["own_and_others", madeFor(OWN), [OWN, OTHER]],
    ["own_and_others", madeFor(OWN), [OTHER]],
    ["others", unlinked(), [OTHER, LARGE]],
    ["none", unlinked(), [LARGE]],
  ] as const)("is %s", (control, display, devices) => {
    expect(sendControl(display, sendTargets(display, [...devices]))).toBe(
      control
    );
  });
});

describe("what is ticked at first", () => {
  it.each([
    ["its own display", madeFor(OWN), [OTHER, OWN], ["own"]],
    ["the only one", unlinked(), [OTHER, LARGE], ["other"]],
    ["none of several", unlinked(), [OTHER, OWN], []],
    ["not another one for its own", madeFor(OWN), [OTHER], []],
  ])("is %s", (_name, display, devices, ids) => {
    expect(targetsAtFirst(display, sendTargets(display, devices))).toEqual(ids);
  });
});

it("names the colors of those that differ from the dashboard", () => {
  const display = madeFor(OWN);
  const gray = device("gray", { name: "Gray", palette: "bw" });

  expect(colorsToName(display, sendTargets(display, [OWN, OTHER]))).toEqual([]);
  expect(
    colorsToName(display, sendTargets(display, [OWN, OTHER, gray]))
  ).toEqual(["Gray · Black / white"]);
});
