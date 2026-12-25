import type {
  FlexContainerRules,
  GridContainerRules,
  LayoutRuleValues,
} from "./layout-schema";
import { isChildRule, isMisplacedRule } from "./misplaced-rules";
import { strings } from "./strings";
import { isAutomatic } from "./tree";
import type { ContainerItem, PrimitiveField, StudioItem } from "./types";

/**
 * What the properties panel offers for a container that arranges its elements, and what it
 * does with settings that it has no control for. Those come from YAML and stay as they were
 * written until the user gives them up.
 */

type RuleKey = keyof LayoutRuleValues;
/** The rules of any item, whatever they apply to. */
export type LayoutRules = Partial<LayoutRuleValues>;

/** The layouts a container can have. A row and a column are one `display` in the rules. */
export const LAYOUT_CHOICES = ["row", "column", "grid", "masonry"] as const;
export type LayoutChoice = (typeof LAYOUT_CHOICES)[number];
/** What a container can be: one of the layouts, or absolute without any. */
export const CONTAINER_LAYOUTS = ["absolute", ...LAYOUT_CHOICES] as const;
export type ContainerLayout = (typeof CONTAINER_LAYOUTS)[number];

/** The largest number of pixels the backend accepts (`layout_schema.json`). */
export const MAX_PIXELS = 10000;
const MAX_COLUMNS = 100;
const DEFAULT_COLUMNS = 2;
/** What a new layout starts with, because elements without a gap would touch. */
const FIRST_SPACING: LayoutRules = { gap: 8, padding: 8 };

/** One layout rule with a control of its own; `default` is what applies without the rule. */
export interface RuleField extends PrimitiveField {
  key: RuleKey;
}

const DISPLAYS: Record<LayoutChoice, LayoutRuleValues["display"]> = {
  row: "flex",
  column: "flex",
  grid: "grid",
  masonry: "masonry",
};

/** The rules that only a row and a column have, and those that only a grid or masonry has. */
const FLEX_RULES: Record<
  Exclude<keyof FlexContainerRules, keyof GridContainerRules>,
  true
> = { direction: true, wrap: true, justify: true, align: true };
const TRACK_RULES: Record<
  Exclude<keyof GridContainerRules, keyof FlexContainerRules>,
  true
> = { columns: true, rows: true };

const rulesOf = (item: StudioItem): LayoutRules => item.layoutRules ?? {};

export const layoutChoiceOf = (rules: LayoutRules): LayoutChoice => {
  if (rules.display === "grid" || rules.display === "masonry") {
    return rules.display;
  }
  return rules.direction === "column" ? "column" : "row";
};

export const containerLayoutOf = (rules: LayoutRules): ContainerLayout =>
  rules.display === undefined ? "absolute" : layoutChoiceOf(rules);

const pixels = (key: RuleKey, label: string): RuleField => ({
  key,
  label,
  shape: "number",
  section: "layout",
  unit: "px",
  min: 0,
  max: MAX_PIXELS,
  decimal: true,
});

const options = (
  key: RuleKey,
  label: string,
  optionLabels: Record<string, string>,
  usual: string
): RuleField => ({
  key,
  label,
  shape: "enum",
  section: "layout",
  options: Object.keys(optionLabels),
  optionLabels,
  default: usual,
});

/** Which layout a container has, if any. */
export const layoutField = (): PrimitiveField => ({
  key: "layout",
  label: strings.layoutRules.layout,
  shape: "enum",
  section: "layout",
  options: [...CONTAINER_LAYOUTS],
  optionLabels: strings.layoutRules.choices,
});

/** The space between the elements and around them. */
export const spacingFields = (): RuleField[] => [
  { ...pixels("gap", strings.layoutRules.gap), default: 0 },
  { ...pixels("padding", strings.layoutRules.padding), default: 0 },
];

/** The gaps that replace the common one; an empty one shows what applies instead. */
export const gapFields = (
  rules: LayoutRules
): [row: RuleField, column: RuleField] => {
  const placeholder = String(rules.gap ?? 0);
  const { rowGap, columnGap } = strings.layoutRules;
  return [
    { ...pixels("row_gap", rowGap), optional: true, placeholder },
    { ...pixels("column_gap", columnGap), optional: true, placeholder },
  ];
};

/** `justify` works along the direction of the elements and `align` across it. */
const alongField = (
  label: string,
  start: string,
  center: string,
  end: string
): RuleField =>
  options(
    "justify",
    label,
    { start, center, end, "space-between": strings.layoutRules.spread },
    "start"
  );

const acrossField = (
  label: string,
  start: string,
  center: string,
  end: string
): RuleField =>
  options(
    "align",
    label,
    { start, center, end, stretch: strings.layoutRules.stretch },
    "stretch"
  );

const columnsField = (): RuleField => ({
  key: "columns",
  label: strings.layoutRules.columns,
  shape: "number",
  section: "layout",
  required: true,
  min: 1,
  max: MAX_COLUMNS,
  default: DEFAULT_COLUMNS,
});

/** Where the elements go: named as they look on the display, not by the direction. */
export const arrangementFields = (choice: LayoutChoice): RuleField[] => {
  if (choice === "grid" || choice === "masonry") return [columnsField()];
  const text = strings.layoutRules;
  const horizontal = choice === "row" ? alongField : acrossField;
  const vertical = choice === "row" ? acrossField : alongField;
  return [
    horizontal(text.horizontal, text.left, text.center, text.right),
    vertical(text.vertical, text.top, text.center, text.bottom),
    {
      key: "wrap",
      label: text.wrap,
      shape: "boolean",
      section: "layout",
      default: false,
    },
  ];
};

/** What applies without a rule that asks something of the container around an element. */
const CHILD_DEFAULTS: Partial<LayoutRuleValues> = {
  w: "auto",
  h: "auto",
  min_w: "auto",
  min_h: "auto",
  max_w: "auto",
  max_h: "auto",
  grow: 0,
  span: 1,
  row_span: 1,
};

const countField = (key: "span" | "row_span", label: string): RuleField => ({
  key,
  label,
  shape: "number",
  section: "layout",
  min: 1,
  max: MAX_COLUMNS,
  default: CHILD_DEFAULTS[key],
});

/** How an element asks for the free space of a row or a column; the rule is `grow: 1`. */
const fillField = (): RuleField => ({
  key: "grow",
  label: strings.layoutRules.fill,
  shape: "boolean",
  section: "layout",
  default: CHILD_DEFAULTS.grow,
});

/**
 * What an element can ask of the container around it beside its size. `grow` has no control
 * while it holds a share from YAML, which a switch cannot show.
 */
export const childFields = (
  layout: LayoutChoice,
  item: StudioItem
): RuleField[] => {
  if (layout === "masonry") return [];
  if (layout === "grid") {
    const { span, rowSpan } = strings.layoutRules;
    return [countField("span", span), countField("row_span", rowSpan)];
  }
  const isCustom = customRules(item).some(({ key }) => key === "grow");
  return isCustom ? [] : [fillField()];
};

/** The rules without a control; `grow` has one that can only say "fill the rest". */
const YAML_ONLY = [
  "rows",
  "aspect_ratio",
  "grow",
  "shrink",
  "align_self",
] as const;

/** Whether a rule of an element is only listed as "Set in YAML", with a button to remove it. */
export const isYamlOnly = (rule: string): boolean =>
  rule !== "grow" && YAML_ONLY.some((key) => key === rule);

/** A setting from YAML that no control can show. */
export interface CustomRule {
  key: "columns" | "padding" | (typeof YAML_ONLY)[number];
  /** The value as it was written. */
  text: string;
  /** What the control of the rule can hold instead; without it the rule has no control. */
  replacement?: number;
}

const textOf = (value: unknown): string =>
  Array.isArray(value) ? value.join(" ") : String(value);

/** The side of an element that lies along the direction of a row or a column. */
const sideAlong = (layout?: ContainerLayout): "w" | "h" | undefined => {
  if (layout === "row") return "w";
  return layout === "column" ? "h" : undefined;
};

/**
 * Whether an element holds the pixels that were set by hand in a row or a column that is too
 * full, and the others make room. `shrink: 0` says so in the rules.
 */
const holdsSize = (item: StudioItem, layout?: ContainerLayout): boolean => {
  const side = sideAlong(layout);
  const rules = rulesOf(item);
  return (
    side !== undefined && typeof rules[side] === "number" && rules.shrink === 0
  );
};

/**
 * The settings of an item that no control can show, such as columns of unequal width. In the
 * layout `around` it, a size that it holds has a control, so that is not one of them.
 */
export const customRules = (
  item: StudioItem,
  around?: ContainerLayout
): CustomRule[] => {
  const rules = rulesOf(item);
  const { columns, padding } = rules;
  const found: CustomRule[] = [];
  if (Array.isArray(columns)) {
    const replacement = columns.length;
    found.push({ key: "columns", text: textOf(columns), replacement });
  }
  if (Array.isArray(padding)) {
    const [replacement] = padding;
    found.push({ key: "padding", text: textOf(padding), replacement });
  }
  for (const key of YAML_ONLY) {
    const value = rules[key];
    const isFill = key === "grow" && (value === 0 || value === 1);
    const isHeld = key === "shrink" && holdsSize(item, around);
    if (value !== undefined && !isFill && !isHeld) {
      found.push({ key, text: textOf(value) });
    }
  }
  return found;
};

/** What applies without a rule. One that the layout needs has nothing instead. */
const defaultOf = (item: StudioItem, key: RuleKey): unknown => {
  if (isChildRule(key)) return CHILD_DEFAULTS[key];
  const rules = rulesOf(item);
  const fields = [
    ...spacingFields(),
    ...arrangementFields(layoutChoiceOf(rules)),
  ];
  const field = fields.find((candidate) => candidate.key === key);
  return field?.required ? undefined : field?.default;
};

/**
 * Sets one layout rule and leaves the others as they were written. A value that applies
 * anyway takes the rule out, and so does no value at all.
 */
export const setLayoutRule = (
  item: StudioItem,
  key: RuleKey,
  value: unknown
): void => {
  const missing = value === null || value === undefined;
  if (!missing && value !== defaultOf(item, key)) {
    item.layoutRules = { ...item.layoutRules, [key]: value };
    return;
  }
  if (!item.layoutRules) return;
  Reflect.deleteProperty(item.layoutRules, key);
  if (Object.keys(item.layoutRules).length === 0) delete item.layoutRules;
};

/** Lets an element give way again that goes `from` one layout `to` another one. */
export const releaseSize = (
  item: StudioItem,
  from: ContainerLayout | undefined,
  to?: ContainerLayout
): void => {
  if (from !== to && holdsSize(item, from)) setLayoutRule(item, "shrink", null);
};

/**
 * Sets a rule by hand, by a field or a handle. Pixels along a row or a column hold from then on,
 * until that side is Auto or a percentage.
 */
export const setRuleByHand = (
  item: StudioItem,
  key: RuleKey,
  value: unknown,
  around?: ContainerLayout
): void => {
  const isAlong = key === sideAlong(around);
  if (isAlong) releaseSize(item, around);
  setLayoutRule(item, key, value);
  if (isAlong && typeof value === "number") setLayoutRule(item, "shrink", 0);
};

/** What another layout makes of a container. */
export interface LayoutPlan {
  /** None are left in an absolute container that asks nothing of the one around it. */
  rules: ContainerItem["layoutRules"];
  /** The settings that only YAML can give back, with the name of the element they are of. */
  discarded: Array<{ item: string; rule: CustomRule }>;
}

const columnsFor = (
  choice: "grid" | "masonry",
  { columns = DEFAULT_COLUMNS }: LayoutRules
): LayoutRuleValues["columns"] =>
  choice === "masonry" && Array.isArray(columns) ? columns.length : columns;

/** What a container asks of the one around it, which does not depend on its own layout. */
const requestsOf = (container: ContainerItem): LayoutPlan["rules"] => {
  const requests = Object.entries(container.layoutRules ?? {}).filter(([key]) =>
    isChildRule(key)
  );
  return requests.length > 0 ? Object.fromEntries(requests) : undefined;
};

const rulesFor = (
  container: ContainerItem,
  choice: ContainerLayout
): LayoutPlan["rules"] => {
  if (choice === "absolute") return requestsOf(container);
  const first = isAutomatic(container) ? {} : FIRST_SPACING;
  const rules = { ...first, ...structuredClone(container.layoutRules) };
  const isFlex = DISPLAYS[choice] === "flex";
  for (const key of Object.keys(isFlex ? TRACK_RULES : FLEX_RULES)) {
    Reflect.deleteProperty(rules, key);
  }
  Object.assign(rules, { display: DISPLAYS[choice] });
  if (choice === "row") Reflect.deleteProperty(rules, "direction");
  if (choice === "column") Object.assign(rules, { direction: "column" });
  if (choice === "masonry") Reflect.deleteProperty(rules, "rows");
  if (choice === "grid" || choice === "masonry") {
    Object.assign(rules, { columns: columnsFor(choice, rulesOf(container)) });
  }
  return rules;
};

/**
 * The rules of a container with another layout. Gaps, padding and sizes stay. The rules of
 * its elements that mean nothing there go when the change is made (`misplaced-rules.ts`).
 */
export const planLayoutChange = (
  container: ContainerItem,
  choice: ContainerLayout
): LayoutPlan => {
  const rules = rulesFor(container, choice);
  const mode = choice === "absolute" ? undefined : DISPLAYS[choice];
  // A masonry keeps the number of columns, but not their unequal widths.
  const isDropped = ({ key }: CustomRule): boolean =>
    !(rules && key in rules) || (key === "columns" && choice === "masonry");
  const discarded = (
    item: StudioItem,
    isGone: (rule: CustomRule) => boolean,
    around?: ContainerLayout
  ): LayoutPlan["discarded"] =>
    customRules(item, around)
      .filter(isGone)
      .map((rule) => ({ item: item.name, rule }));
  return {
    rules,
    discarded: [
      ...discarded(container, isDropped),
      ...container.children.flatMap((child) =>
        discarded(
          child,
          ({ key }) => isMisplacedRule(key, mode),
          containerLayoutOf(rulesOf(container))
        )
      ),
    ],
  };
};
