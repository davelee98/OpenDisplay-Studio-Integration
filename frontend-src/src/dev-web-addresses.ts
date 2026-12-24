import { allItems } from "./tree";
import type { StudioItem, WebAddress } from "./types";

/**
 * The harness's stand-in for `web_addresses.py`. Both pass the cases of
 * `tests/fixtures/web_addresses.json`. Only how a server is read is simpler here: the tests of
 * the backend cover the addresses that try to hide it.
 */

const IMAGE_ADDRESS = /^https?:\/\//;
const FIXED_SERVER = /^https?:\/\/([a-z0-9.-]+(?::\d+)?)[/?#]/;
const ADDRESSES_IN_TEXT = /https?:\/\/([^\s/?#"'<>,]+)/gi;
const ADDRESS_IN_TEXT = /https?:\/\//i;

/** The most servers one text of a widget names. */
const MAX_SERVERS = 10;

/** One address of an element, as the element uses it. */
interface Use {
  address: string;
  /** What it is used for. */
  use: string;
  template: boolean;
  servers: string[];
  serverUnknown: boolean;
}

/** A text of a widget and where it is in the settings. */
interface PlacedText {
  text: string;
  place: string;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const hasTemplate = (text: string): boolean => /\{\{|\{%/.test(text);

const useOfImage = (address: string, template: boolean): Use => {
  const server = template
    ? FIXED_SERVER.exec(address)?.[1]
    : URL.parse(address)?.host;
  return {
    address,
    use: template ? "imageTemplate" : "image",
    template,
    servers: server ? [server] : [],
    serverUnknown: !server,
  };
};

const serversIn = (text: string): string[] => [
  ...new Set([...text.matchAll(ADDRESSES_IN_TEXT)].map(([, server]) => server)),
];

/** How many addresses a text counts for. */
export const addressCount = (text: string): number =>
  Math.max(1, serversIn(text).length);

const useOfText = ({ text: address, place }: PlacedText): Use => {
  const template = hasTemplate(address);
  const servers = serversIn(address);
  return {
    address,
    use: `widget:${place}`,
    template,
    servers: servers.slice(0, MAX_SERVERS),
    serverUnknown:
      template || servers.length === 0 || servers.length > MAX_SERVERS,
  };
};

/**
 * Every text in the settings of a widget, the names of the settings too. The entries of a list
 * have the same place.
 */
const textsOf = (value: unknown, place: string): PlacedText[] => {
  if (typeof value === "string") return [{ text: value, place }];
  if (Array.isArray(value)) {
    return value.flatMap((entry) => textsOf(entry, place));
  }
  if (!isObject(value)) return [];
  return Object.entries(value).flatMap(([key, entry]) => {
    const inner = `${place}.${key}`;
    return [{ text: key, place: inner }, ...textsOf(entry, inner)];
  });
};

const usesOf = (item: StudioItem): Use[] => {
  if (item.kind === "widget") {
    const { type, options, sources } = item.widget;
    return textsOf({ options, sources }, type)
      .filter(({ text }) => ADDRESS_IN_TEXT.test(text))
      .map(useOfText);
  }
  if (item.kind !== "primitive" || item.primitive.type !== "dlimg") return [];
  const { url } = item.primitive;
  const template = item.expressions?.url;
  return [
    ...(template === undefined ? [] : [useOfImage(template, true)]),
    ...(IMAGE_ADDRESS.test(url) ? [useOfImage(url, false)] : []),
  ];
};

/** The harness's id of an address; that of the backend is shorter. */
export const addressId = (address: string): string => `address:${address}`;

/** The ids of the addresses an element is not imported without. */
export const leavingOut = (item: StudioItem): string[] =>
  item.kind === "primitive"
    ? usesOf(item).map(({ address }) => addressId(address))
    : [];

export const webAddresses = (items: StudioItem[]): WebAddress[] => {
  const found = new Map<string, WebAddress>();
  for (const item of allItems(items)) {
    for (const { use, ...described } of usesOf(item)) {
      const { address, template, servers, serverUnknown } = described;
      const entry = found.get(address) ?? {
        ...described,
        uses: [],
        id: addressId(address),
        images: [],
        widgets: [],
      };
      const users = item.kind === "widget" ? entry.widgets : entry.images;
      if (!users.includes(item.name)) users.push(item.name);
      if (!entry.uses.includes(use)) entry.uses.push(use);
      entry.template ||= template;
      entry.servers = [...new Set([...entry.servers, ...servers])];
      entry.serverUnknown ||= serverUnknown;
      found.set(address, entry);
    }
  }
  return [...found.values()];
};

/** The settings of a widget without the left-out texts; `undefined` when nothing is left. */
const without = (value: unknown, leftOut: ReadonlySet<string>): unknown => {
  if (typeof value === "string") return leftOut.has(value) ? undefined : value;
  if (Array.isArray(value)) {
    return value
      .map((entry) => without(entry, leftOut))
      .filter((entry) => entry !== undefined);
  }
  if (!isObject(value)) return value;
  const kept = entriesWithout(value, leftOut);
  // A pick of a source is nothing without what it picks.
  return "id" in value && !("id" in kept) ? undefined : kept;
};

const entriesWithout = <T extends object>(
  settings: T,
  leftOut: ReadonlySet<string>
): T =>
  Object.fromEntries(
    Object.entries(settings)
      .filter(([key]) => !leftOut.has(key))
      .map(([key, entry]) => [key, without(entry, leftOut)])
      .filter(([, entry]) => entry !== undefined)
  ) as T;

export const withoutWebAddresses = (
  items: StudioItem[],
  leftOut: ReadonlySet<string>
): StudioItem[] =>
  items.flatMap((item): StudioItem[] => {
    if (item.kind === "container") {
      const children = withoutWebAddresses(item.children, leftOut);
      return [{ ...item, children }];
    }
    if (item.kind === "primitive") {
      return usesOf(item).some(({ address }) => leftOut.has(address))
        ? []
        : [item];
    }
    const options = entriesWithout(item.widget.options, leftOut);
    const sources = entriesWithout(item.widget.sources, leftOut);
    return [{ ...item, widget: { ...item.widget, options, sources } }];
  });
