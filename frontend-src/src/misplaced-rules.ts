import type {
  FlexChildRules,
  GridChildRules,
  LayoutContainerRules,
  MasonryChildRules,
} from "./layout-schema";
import { isContainer } from "./tree";
import type { StudioItem } from "./types";

type Mode = LayoutContainerRules["display"];

const SIZE_RULES: Record<keyof MasonryChildRules, true> = {
  w: true,
  h: true,
  min_w: true,
  min_h: true,
  max_w: true,
  max_h: true,
  aspect_ratio: true,
};
const FLEX_RULES: Record<keyof FlexChildRules, true> = {
  ...SIZE_RULES,
  grow: true,
  shrink: true,
  align_self: true,
};
const GRID_RULES: Record<keyof GridChildRules, true> = {
  ...SIZE_RULES,
  span: true,
  row_span: true,
};

/** What an item can ask of the container it is in, by the `display` of the container. */
const RULES_BY_MODE: Record<Mode, object> = {
  flex: FLEX_RULES,
  grid: GRID_RULES,
  masonry: SIZE_RULES,
};
const CHILD_RULES = { ...FLEX_RULES, ...GRID_RULES };

/** Whether a rule asks something of the container around an item, not about its own elements. */
export const isChildRule = (rule: string): boolean => rule in CHILD_RULES;

/**
 * Whether a rule asks something of the container around an item that it cannot give. How an
 * item arranges its own elements is never misplaced. `mode` is the `display` around it.
 */
export const isMisplacedRule = (rule: string, mode?: Mode): boolean =>
  isChildRule(rule) && !(mode && rule in RULES_BY_MODE[mode]);

/** The `display` of a container that arranges its elements. */
export const modeOf = (item: StudioItem): Mode | undefined =>
  isContainer(item) && item.layoutRules && "display" in item.layoutRules
    ? item.layoutRules.display
    : undefined;

/**
 * Removes the layout rules that have no meaning where an item is now. An item taken out
 * of an automatic container would keep its size rules, and the backend refuses to draw
 * or save a dashboard with a rule that does not apply (`layout_rules.py`).
 *
 * `parentMode` is the `display` of the container that `items` are in, if it has one.
 */
export const removeMisplacedRules = (
  items: StudioItem[],
  parentMode?: Mode
): void => {
  for (const item of items) {
    const mode = modeOf(item);
    if (!parentMode && !mode) {
      delete item.layoutRules;
    }
    for (const rule of Object.keys(item.layoutRules ?? {})) {
      if (isMisplacedRule(rule, parentMode)) {
        Reflect.deleteProperty(item.layoutRules ?? {}, rule);
      }
    }
    if (isContainer(item)) {
      removeMisplacedRules(item.children, mode);
    }
  }
};
