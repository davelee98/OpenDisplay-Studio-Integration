/** The groups that the user saved as templates: what the panel makes of them. */

import { createContainerItem } from "./container-ops";
import { codeFrom, messageFrom } from "./error-message";
import { importFailure } from "./dashboard-file";
import { strings } from "./strings";
import type { Offset } from "./tree";
import type {
  ContainerItem,
  Dashboard,
  EntityQuestions,
  GroupPlan,
  GroupTemplate,
} from "./types";

/** The most templates that the backend keeps. */
export const MAX_TEMPLATES = 100;

const VALUE_PREFIX = "template:";

/** What the library calls a template when it is added or dragged. */
export const templateValue = (id: string): string => `${VALUE_PREFIX}${id}`;

/** The template that an entry of the library is; `undefined` for every other entry. */
export const templateIdOf = (value: string): string | undefined =>
  value.startsWith(VALUE_PREFIX) ? value.slice(VALUE_PREFIX.length) : undefined;

export const templateName = ({ name }: GroupTemplate): string =>
  name || strings.templates.unnamed;

/** The templates whose name has the text that was searched for. */
export const findTemplates = (
  templates: GroupTemplate[],
  search: string
): GroupTemplate[] => {
  const needle = search.trim().toLocaleLowerCase();
  return templates.filter((template) =>
    templateName(template).toLocaleLowerCase().includes(needle)
  );
};

const NO_QUESTIONS: EntityQuestions = {
  entities: [],
  slots: [],
  templates: [],
  offers: [],
  unclearWidgets: [],
  tooMany: false,
};

/**
 * The review of a template. Its entities and web addresses were chosen in this home before it
 * was saved, so nobody asks for them again.
 */
export const templateReview = (plan: GroupPlan): GroupPlan => ({
  ...plan,
  report: { ...plan.report, webAddresses: [] },
  entities: NO_QUESTIONS,
});

/** An empty container of the size of a template: enough to find where it could go. */
export const templateStandIn = (
  dashboard: Dashboard,
  { width = 0, height = 0 }: GroupTemplate,
  { x, y }: Offset
): ContainerItem => ({
  ...createContainerItem(dashboard, x, y),
  x: Math.round(x - width / 2),
  y: Math.round(y - height / 2),
  width,
  height,
});

/** What to tell the user when a template cannot be saved, changed or read. */
export const templateFailure = (error: unknown): string => {
  const text = strings.templates.failures;
  switch (codeFrom(error)) {
    case "not_found":
      return text.gone;
    case "name_exists":
      return text.nameExists;
    case "invalid_name":
      return text.nameMissing;
    case "too_many_templates":
      return text.tooMany(MAX_TEMPLATES);
    case "template_too_large":
      return text.tooLarge;
    case "templates_unreadable":
      return strings.templates.unreadable;
    case "save_unconfirmed":
      return messageFrom(error, "");
    default:
      return importFailure(error);
  }
};
