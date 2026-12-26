import { describe, expect, it } from "vitest";
import { isFontFile } from "./font-file";

describe("isFontFile", () => {
  it.each(["Roboto.ttf", "Mono.OTF", "a b.Ttf"])("takes %s", (name) => {
    expect(isFontFile(name)).toBe(true);
  });

  it.each(["notes.txt", "font.woff", "ttf", "Roboto.ttf.zip"])(
    "refuses %s",
    (name) => {
      expect(isFontFile(name)).toBe(false);
    }
  );
});
