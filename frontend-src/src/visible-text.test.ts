import { describe, expect, it } from "vitest";
import { visibleText } from "./visible-text";

describe("visibleText", () => {
  it("keeps an address and a template as they are", () => {
    const template = "https://a.example/ü?{{ states('sensor.a') }}";

    expect(visibleText(template)).toEqual({ text: template, hidden: 0 });
  });

  it("writes out what cannot be seen or turns the text around", () => {
    expect(visibleText("a\u202Eb\u200Bc\u0000d\u00A0e\u2028f\ng").text).toBe(
      "a\\u{202e}b\\u{200b}c\\u{0000}d\\u{00a0}e\\u{2028}f\\u{000a}g"
    );
    expect(visibleText("a\u2800b\u3164c\u034Fd\uFE0Fe\u{E0041}f").text).toBe(
      "a\\u{2800}b\\u{3164}c\\u{034f}d\\u{fe0f}e\\u{e0041}f"
    );
  });

  it("counts blank characters in a row, so nothing is pushed out of sight", () => {
    const blanks = `${"\u2800".repeat(900)}${" ".repeat(40)}\n\n`;

    expect(visibleText(`https://a.example${blanks}@evil.example/`).text).toBe(
      "https://a.example\\u{2800}×900\\u{0020}×40\\u{000a}×2@evil.example/"
    );
  });

  it("cuts a very long text and says how much is missing", () => {
    const { text, hidden } = visibleText("x".repeat(5000));

    expect(text).toHaveLength(2048);
    expect(hidden).toBe(2952);
  });
});
