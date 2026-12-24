import { expect, it } from "vitest";
import { timeAgo } from "./time-ago";

it.each([
  [0, "1 minute ago"],
  [59, "1 minute ago"],
  [720, "12 minutes ago"],
  [3599, "59 minutes ago"],
  [3600, "1 hour ago"],
  [86400, "24 hours ago"],
])("says for %i seconds %s", (seconds, text) => {
  expect(timeAgo(seconds, "en")).toBe(text);
});
