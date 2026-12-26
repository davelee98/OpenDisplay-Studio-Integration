import { describe, expect, it } from "vitest";
import { belongsToUser } from "./installed-packages";

const failed = (origin: string) => ({ folder: "washing", message: "", origin });

describe("belongsToUser", () => {
  it("is true for a package of the user", () => {
    expect(belongsToUser(failed("user"))).toBe(true);
  });

  it.each(["builtin", "acme_solar"])("is false for one of %s", (origin) => {
    expect(belongsToUser(failed(origin))).toBe(false);
  });
});
