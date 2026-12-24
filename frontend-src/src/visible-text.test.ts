import { describe, expect, it } from "vitest";
import { visibleText } from "./visible-text";

describe("visibleText", () => {
  it("keeps an address and a template as they are", () => {
    const template = "https://a.example/ü?{{ states('sensor.a') }}\n\tnext";

    expect(visibleText(template)).toEqual({ text: template, hidden: 0 });
  });

  it("writes out what cannot be seen or turns the text around", () => {
    expect(visibleText("a\u202Eb\u200Bc\u0000d\u00A0e\u2028f").text).toBe(
      "a\\u{202e}b\\u{200b}c\\u{0000}d\\u{00a0}e\\u{2028}f"
    );
  });

  it("cuts a very long text and says how much is missing", () => {
    const { text, hidden } = visibleText("x".repeat(5000));

    expect(text).toHaveLength(2048);
    expect(hidden).toBe(2952);
  });
});
