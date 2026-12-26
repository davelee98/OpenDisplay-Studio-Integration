import { describe, expect, it } from "vitest";
import { codeFrom, messageFrom } from "./error-message";
import { strings } from "./strings";

describe("messageFrom", () => {
  it("reads the message of an error", () => {
    expect(messageFrom(new Error("It broke"), "Fallback")).toBe("It broke");
  });

  it("reads the message of a rejection from Home Assistant, which is a plain object", () => {
    expect(
      messageFrom(
        { code: "invalid_dashboard", message: "dlimg_1.ysize is too large" },
        "Fallback"
      )
    ).toBe("dlimg_1.ysize is too large");
  });

  it("reads a text", () => {
    expect(messageFrom("Gone", "Fallback")).toBe("Gone");
  });

  it("tells a failure that every action can have in the user's language", () => {
    const failure = {
      code: "layout_does_not_fit",
      message: "layout does not fit the display: 12 columns",
    };
    expect(messageFrom(failure, "Fallback")).toBe(strings.app.layoutDoesNotFit);
    expect(messageFrom({ code: "mode_is_fixed" }, "Fallback")).toBe(
      strings.app.modeIsFixed
    );
  });

  it("sends nobody to a folder when a reload ended before it read one", () => {
    const failure = {
      code: "reload_failed",
      message: "In English",
      translation_placeholders: { seconds: "60" },
    };
    const { reloadBusy } = strings.library;
    expect(messageFrom(failure, "Fallback")).toBe(reloadBusy("60"));
    expect(reloadBusy("60")).not.toMatch(/folder|delete/i);
  });

  it("falls back when there is nothing to say", () => {
    expect(messageFrom(undefined, "Fallback")).toBe("Fallback");
    expect(messageFrom({ code: "x" }, "Fallback")).toBe("Fallback");
    expect(messageFrom({ message: "" }, "Fallback")).toBe("Fallback");
    expect(messageFrom(new Error(""), "Fallback")).toBe("Fallback");
  });
});

describe("codeFrom", () => {
  it("reads the code of a rejection from Home Assistant", () => {
    expect(codeFrom({ code: "font_in_use", message: "In use" })).toBe(
      "font_in_use"
    );
  });

  it("has no code for anything else", () => {
    expect(codeFrom(new Error("It broke"))).toBeUndefined();
    expect(codeFrom({ code: "" })).toBeUndefined();
    expect(codeFrom(undefined)).toBeUndefined();
  });
});
