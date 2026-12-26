import { describe, expect, it } from "vitest";
import {
  asCustom,
  displayFromDevice,
  displayFromProfile,
  keptDisplay,
  misfitDevice,
  needsNewItems,
  offeredPalettes,
  sourceOf,
  withDeviceSize,
} from "./display-choice";
import { displayFromForm, PRESET_PROFILES } from "./dashboards";
import { DISPLAY_PROFILES } from "./display-profiles";
import { dashboardWith } from "./test-support";
import type { Display, DisplayDevice, DisplayProfile } from "./types";

const displayWith = (values: Partial<Display> = {}): Display =>
  dashboardWith([], values).display;

const deviceWith = (values: Partial<DisplayDevice> = {}): DisplayDevice => ({
  id: "hall",
  name: "Hall",
  manufacturer: "Seeed",
  model: '7.5" BWR',
  width: 296,
  height: 128,
  palette: "bwr",
  colors: ["black", "white", "red"],
  ...values,
});

const profileOf = (id: string): DisplayProfile => {
  const profile = PRESET_PROFILES.find((entry) => entry.id === id);
  if (!profile) throw new Error(`There is no profile ${id}`);
  return profile;
};

describe("a display from a device", () => {
  it("has the size and the colors of the device, and is linked to it", () => {
    const before = displayWith({ profileId: "solum-2-6" });

    expect(displayFromDevice(before, deviceWith())).toMatchObject({
      profileId: "custom",
      deviceId: "hall",
      width: 296,
      height: 128,
      palette: "bwr",
    });
    expect(before.profileId).toBe("solum-2-6");
  });

  it("is turned the way it was", () => {
    const turned = displayWith({ rotation: 90 });

    expect(displayFromDevice(turned, deviceWith())).toMatchObject({
      width: 128,
      height: 296,
      rotation: 90,
    });
  });

  it("falls back to a white background the new colors do not have", () => {
    const yellow = displayWith({ palette: "bwry", background: "yellow" });
    const black = displayWith({ background: "black" });

    expect(displayFromDevice(yellow, deviceWith()).background).toBe("white");
    expect(displayFromDevice(black, deviceWith()).background).toBe("black");
  });
});

describe("a predefined display", () => {
  it("has its size and default colors, and no device", () => {
    const profile = profileOf("solum-2-6");
    const linked = displayWith({ deviceId: "hall" });

    expect(displayFromProfile(linked, profile)).toMatchObject({
      profileId: "solum-2-6",
      deviceId: null,
      width: 360,
      height: 184,
      palette: "bwry",
    });
  });

  it("keeps colors it can show, and no others", () => {
    const profile = profileOf("solum-2-6");
    const display = displayWith();

    expect(displayFromProfile(display, profile, "bw").palette).toBe("bw");
    expect(displayFromProfile(display, profile, "spectra6").palette).toBe(
      "bwry"
    );
  });

  it("is listed without the custom one", () => {
    expect(PRESET_PROFILES.map((profile) => profile.id)).not.toContain(
      "custom"
    );
    expect(PRESET_PROFILES).toHaveLength(DISPLAY_PROFILES.length - 1);
  });
});

describe("the form of a display", () => {
  it("keeps the predefined display while only its colors change", () => {
    const display = displayWith({ profileId: "solum-2-6", palette: "bwry" });

    expect(displayFromForm(display, { palette: "bw" })).toMatchObject({
      profileId: "solum-2-6",
      palette: "bw",
    });
  });

  it("turns the canvas with the rotation, unless a size is typed too", () => {
    const display = displayWith({ width: 800, height: 480 });

    expect(displayFromForm(display, { rotation: "90" })).toMatchObject({
      rotation: 90,
      width: 480,
      height: 800,
    });
    expect(
      displayFromForm(display, { rotation: "90", width: 500, height: 300 })
    ).toMatchObject({ rotation: 90, width: 500, height: 300 });
  });

  it("keeps the device when it is turned and drops it when a size is typed", () => {
    const display = displayWith({ deviceId: "hall" });

    expect(displayFromForm(display, { rotation: "180" }).deviceId).toBe("hall");
    expect(displayFromForm(display, { width: 500 }).deviceId).toBeNull();
  });

  it("ignores a rotation that is not a quarter turn", () => {
    const display = displayWith({ rotation: 90 });

    expect(displayFromForm(display, { rotation: "45" }).rotation).toBe(90);
  });
});

describe("where a display comes from", () => {
  it("is known from the display alone", () => {
    expect(sourceOf(displayWith({ deviceId: "hall" }))).toBe("device");
    expect(sourceOf(displayWith({ profileId: "solum-2-6" }))).toBe("preset");
    expect(sourceOf(displayWith({ profileId: "custom" }))).toBe("custom");
    expect(sourceOf(displayWith({ profileId: null }))).toBe("custom");
    expect(sourceOf(displayWith({ profileId: "gone" }))).toBe("custom");
  });

  it("is nowhere for a size of one's own, which keeps everything else", () => {
    const display = displayWith({ profileId: "solum-2-6", deviceId: "hall" });

    expect(asCustom(display)).toEqual({
      ...display,
      profileId: "custom",
      deviceId: null,
    });
  });
});

describe("the display a dashboard has now", () => {
  const now = displayWith({
    deviceId: "gone",
    width: 800,
    height: 480,
    palette: "bwr",
  });

  it("can be chosen again after another one, without its device being there", () => {
    const other = displayFromDevice(now, deviceWith({ palette: "bw" }));

    expect(keptDisplay(now, other)).toEqual(now);
  });

  it("keeps what is not about the display itself, and the way it is turned", () => {
    const other = {
      ...displayFromDevice(now, deviceWith()),
      padding: 9,
      rotation: 90 as const,
    };

    expect(keptDisplay(now, other)).toEqual({
      ...now,
      padding: 9,
      rotation: 90,
      width: 480,
      height: 800,
    });
  });
});

describe("how the picture is sent", () => {
  const settings = { ditherMode: "atkinson", refreshMode: "fast" } as const;
  const before = displayWith(settings);

  it.each<[string, (display: Display) => Display]>([
    ["another device", (display) => displayFromDevice(display, deviceWith())],
    [
      "another size of its device",
      (display) => withDeviceSize(display, deviceWith()),
    ],
    [
      "a predefined display",
      (display) => displayFromProfile(display, profileOf("solum-2-6")),
    ],
    ["a size of one's own", asCustom],
    ["the display it had", (display) => keptDisplay(displayWith(), display)],
    ["a typed size", (display) => displayFromForm(display, { width: 640 })],
    ["a turn", (display) => displayFromForm(display, { rotation: "90" })],
  ])("stays with %s, and is not made up", (_name, change) => {
    expect(change(before)).toMatchObject(settings);
    const plain = change(displayWith());
    expect(plain).not.toHaveProperty("ditherMode");
    expect(plain).not.toHaveProperty("refreshMode");
  });
});

describe("the colors to choose from", () => {
  it("are those of a predefined display, and those the dashboard has now", () => {
    const profile = displayWith({ profileId: "solum-2-6", palette: "bwry" });

    expect(offeredPalettes(profile, "preset")).toEqual(["bw", "bwry"]);
    const now = displayWith({ palette: "spectra6" });
    expect(offeredPalettes(profile, "preset", now)).toEqual([
      "bw",
      "bwry",
      "spectra6",
    ]);
  });

  it("are fixed by a device only while a dashboard is made", () => {
    const linked = displayWith({ deviceId: "hall" });

    expect(offeredPalettes(linked, "device")).toEqual([]);
    expect(offeredPalettes(linked, "device", linked)).toEqual(
      offeredPalettes(linked, "custom")
    );
  });
});

describe("misfitDevice", () => {
  const device = deviceWith({ width: 800, height: 480 });
  const linked = { deviceId: "hall", width: 800, height: 480 };

  it("is the linked device when its size is another one", () => {
    const turned = { ...device, width: 480, height: 800 };

    expect(misfitDevice(displayWith(linked), [turned])).toBe(turned);
    expect(misfitDevice(displayWith(linked), [device])).toBeUndefined();
  });

  it("knows a dashboard that is turned for its device", () => {
    const upright = { ...linked, rotation: 90 as const };
    const fitting = { ...upright, width: 480, height: 800 };

    expect(misfitDevice(displayWith(upright), [device])).toBe(device);
    expect(misfitDevice(displayWith(fitting), [device])).toBeUndefined();
  });

  it("cannot see a turn of a square device", () => {
    const square = { ...device, width: 200, height: 200 };
    const display = { ...linked, width: 200, height: 200 };

    expect(misfitDevice(displayWith(display), [square])).toBeUndefined();
  });

  it("says nothing about a device that is not listed, or none", () => {
    const other = { ...device, id: "other", width: 100, height: 100 };

    expect(misfitDevice(displayWith(linked), [other])).toBeUndefined();
    expect(misfitDevice(displayWith(), [device])).toBeUndefined();
  });
});

describe("needsNewItems", () => {
  const display = displayWith();

  it("is about what decides where the elements are and their colors", () => {
    expect(needsNewItems(display, { ...display, width: 640 })).toBe(true);
    expect(needsNewItems(display, { ...display, height: 100 })).toBe(true);
    expect(needsNewItems(display, { ...display, palette: "bwr" })).toBe(true);
    expect(needsNewItems(display, { ...display, padding: 12 })).toBe(true);
  });

  it("leaves everything else to the panel", () => {
    const other = {
      ...display,
      background: "black",
      snapSize: 9,
      deviceId: "hall",
      mediaAsDesigned: true,
      rotation: 180 as const,
    };

    expect(needsNewItems(display, other)).toBe(false);
  });
});

describe("the columns that elements snap to", () => {
  const columnGrid = { columns: 12, rows: 8, margin: 6, gap: 4 };
  const turned = { columns: 8, rows: 12, margin: 6, gap: 4 };
  const display = displayWith({ width: 800, height: 480, columnGrid });

  it("turn with the display", () => {
    const upright = displayFromForm(display, { rotation: "90" });
    expect(upright).toMatchObject({ width: 480, height: 800 });
    expect(upright.columnGrid).toEqual(turned);
    expect(displayFromForm(upright, { rotation: "0" })).toEqual(display);
    expect(displayFromForm(display, { rotation: "180" }).columnGrid).toEqual(
      columnGrid
    );
  });

  it("turn with a device that was turned in OpenDisplay", () => {
    const device = deviceWith({ width: 480, height: 800 });
    expect(withDeviceSize(display, device).columnGrid).toEqual(turned);
  });

  it("stay as they are for another display and any other setting", () => {
    expect(displayFromDevice(display, deviceWith()).columnGrid).toEqual(
      columnGrid
    );
    expect(displayFromForm(display, { snapSize: 9 }).columnGrid).toEqual(
      columnGrid
    );
    expect(needsNewItems(display, { ...display, columnGrid: turned })).toBe(
      false
    );
  });

  it("are the same again when the display of the dashboard is chosen again", () => {
    const upright = displayFromForm(display, { rotation: "90" });
    const other = displayFromDevice(upright, deviceWith());
    expect(keptDisplay(display, other).columnGrid).toEqual(turned);
  });
});
