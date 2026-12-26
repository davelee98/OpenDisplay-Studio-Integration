import { describe, expect, it } from "vitest";
import { hasEntityQuestions } from "./entity-questions";
import {
  findTemplates,
  MAX_TEMPLATES,
  templateFailure,
  templateIdOf,
  templateName,
  templateReview,
  templateStandIn,
  templateValue,
} from "./group-templates";
import { hasGroupReport } from "./import-notes";
import { strings } from "./strings";
import { containerItem, dashboardWith } from "./test-support";
import type { GroupPlan } from "./types";

const saved = { id: "one", name: "Header", width: 80, height: 41 };

const plan = (missing: string[] = []): GroupPlan => ({
  group: containerItem("block", []),
  sourcePalette: "bw",
  colorsToMap: [],
  adjusted: false,
  templated: [],
  minimum: [],
  report: {
    missingWidgets: missing,
    missingFonts: [],
    webAddresses: [
      {
        id: "0",
        address: "https://photos.example/a.png",
        servers: ["photos.example"],
        serverUnknown: false,
        template: false,
        element: "Photo",
        canLeaveOut: true,
      },
    ],
    gridLost: false,
  },
  entities: {
    entities: [],
    slots: [],
    templates: [
      { template: "{{ 1 }}", usedBy: [], entities: [], unclear: true },
    ],
    offers: [],
    unclearWidgets: ["Clock"],
    tooMany: true,
  },
});

describe("the entries of the library", () => {
  it("names a template so that no other entry is taken for one", () => {
    expect(templateIdOf(templateValue("a:b"))).toBe("a:b");
    expect(templateIdOf("widget:clock")).toBeUndefined();
  });

  it("finds templates by a part of their name", () => {
    const nameless = { id: "two", name: "", error: "broken" };

    expect(findTemplates([saved, nameless], " HEAD ")).toEqual([saved]);
    expect(findTemplates([saved, nameless], "")).toHaveLength(2);
    expect(templateName(nameless)).toBe(strings.templates.unnamed);
  });

  it("looks for a place with a container of the same size", () => {
    const { x, y, width, height } = templateStandIn(dashboardWith([]), saved, {
      x: 100,
      y: 100,
    });

    expect({ x, y, width, height }).toEqual({
      x: 60,
      y: 80,
      width: 80,
      height: 41,
    });
  });
});

describe("the review of a template", () => {
  it("asks neither for entities nor for web addresses", () => {
    const review = templateReview(plan());

    expect(hasEntityQuestions(review.entities)).toBe(false);
    expect(hasGroupReport(review)).toBe(false);
  });

  it("still tells what is missing by now", () => {
    expect(hasGroupReport(templateReview(plan(["gone"])))).toBe(true);
  });
});

describe("a template that fails", () => {
  const { failures, unreadable } = strings.templates;

  it.each([
    ["not_found", failures.gone],
    ["name_exists", failures.nameExists],
    ["invalid_name", failures.nameMissing],
    ["too_many_templates", failures.tooMany(MAX_TEMPLATES)],
    ["template_too_large", failures.tooLarge],
    ["templates_unreadable", unreadable],
    ["too_many_elements", strings.groupFile.tooManyElements(256)],
  ])("is told for %s", (code, text) => {
    expect(templateFailure({ code, message: "from the backend" })).toBe(text);
  });
});
