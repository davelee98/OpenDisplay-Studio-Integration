/**
 * A dashboard file as YAML. It holds the same values as the JSON file, so what YAML has
 * beyond JSON is refused: tags, references, several documents and keys that are not text.
 */

import {
  Document,
  isAlias,
  isMap,
  isNode,
  isScalar,
  isSeq,
  Lexer,
  LineCounter,
  parseDocument,
  Scalar,
  visit,
  type Node,
  type YAMLMap,
} from "yaml";
import { strings } from "./strings";

/** The only version read: in YAML 1.1, `on` and `no` are not text. */
const YAML_VERSION = "1.2";

/**
 * The most parts (names, values, signs, line ends) a file may have. The parser needs seconds
 * for more, in which the page stands still. The most points a dashboard can have, 256 in each
 * of 256 polygons, take less than half of this.
 */
const MAX_TOKENS = 2_000_000;

/** What the parser says of a quote that nothing closes; it has no code of its own. */
const OPEN_QUOTE = /^Missing closing ['"]quote/;

/** A template that is the start of a value, without a quote before it. */
const TEMPLATE_WITHOUT_QUOTES = /^[^'"]*[-:,[] *\{[{%]/;

/**
 * Texts that any reader gives back exactly from a block of lines: more than one line, of
 * which none ends in a space and only later ones are indented, with spaces.
 */
const PLAIN_LINES = /^\S(?:.*\S)?(?:\n+ *\S(?:.*\S)?)+\n?$/;

/** Characters that cannot be seen, or that some readers take for the end of a line. */
const HIDDEN_CHARACTERS = /[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g;

/**
 * Texts that YAML 1.2 takes for text, but YAML 1.1 for a yes or no, a number, a date or
 * something of its own. `y` and `n` are not here: every reader in use takes them for text,
 * and `y` is the name of half of all coordinates.
 */
const OLD_VALUES = [
  /^(?:on|off|yes|no|=|<<)$/i,
  /^[-+]?\.?\d[\d_.:]*(?:e[-+]?\d+)?$/i,
  /^[-+]?0[bx][\da-f_]+$/i,
  /^\d{4}-\d/,
];

const escaped = (character: string): string => {
  const code = character.charCodeAt(0).toString(16);
  return code.length > 2
    ? `\\u${code.padStart(4, "0")}`
    : `\\x${code.padStart(2, "0")}`;
};

/**
 * How a text has to be written so that it is read as the same text; most need nothing. Some
 * readers stop at a tab that has no quotes around it.
 */
const styleOf = (text: string): Scalar.Type | undefined => {
  if (PLAIN_LINES.test(text) && text.search(HIDDEN_CHARACTERS) < 0) {
    return Scalar.BLOCK_LITERAL;
  }
  const needsQuotes =
    /[\t\n\r]/.test(text) ||
    text.search(HIDDEN_CHARACTERS) >= 0 ||
    OLD_VALUES.some((value) => value.test(text));
  return needsQuotes ? Scalar.QUOTE_DOUBLE : undefined;
};

/** The YAML text of a value that JSON can hold. */
export const writeYaml = (content: unknown): string => {
  const document = new Document(content, {
    aliasDuplicateObjects: false,
    version: YAML_VERSION,
  });
  visit(document, {
    Scalar: (_, node) => {
      if (typeof node.value === "string") node.type = styleOf(node.value);
    },
  });
  const text = document.toString({
    doubleQuotedMinMultiLineLength: Infinity,
    lineWidth: 0,
  });
  // Such a character is always in double quotes, where an escape means the same.
  return text.replace(HIDDEN_CHARACTERS, escaped);
};

/** What is wrong with a text, and the line it is on. */
export class YamlLineError extends Error {
  public readonly line: number;

  public constructor(message: string, line: number) {
    super(message);
    this.line = line;
  }
}

type Refuse = (message: (line: number) => string, node: Node) => never;

const mapValue = (map: YAMLMap, refuse: Refuse): Record<string, unknown> => {
  const entries = new Map<string, unknown>();
  for (const { key, value } of map.items) {
    const name = jsonValue(key, refuse);
    const place = isScalar(key) ? key : map;
    if (typeof name !== "string") {
      return refuse(strings.yamlFile.keyIsNotText, place);
    }
    if (entries.has(name)) refuse(strings.yamlFile.repeatedKey, place);
    entries.set(name, jsonValue(value, refuse));
  }
  return Object.fromEntries(entries);
};

/** The parsed YAML as the values JSON has. */
const jsonValue = (node: unknown, refuse: Refuse): unknown => {
  if (isAlias(node)) return refuse(strings.yamlFile.reference, node);
  if (isNode(node) && node.tag) return refuse(strings.yamlFile.tag, node);
  if (isMap(node)) return mapValue(node, refuse);
  if (isSeq(node)) return node.items.map((item) => jsonValue(item, refuse));
  return isScalar(node) ? node.value : null;
};

/**
 * Counts the parts of a text one by one, before the parser builds something of each. Gives
 * where the last quoted text starts, which is where a quote is open if the parser misses one.
 */
const checkSize = (text: string): number => {
  let tokens = 0;
  let lastQuoted = "";
  for (const token of new Lexer().lex(text)) {
    tokens += 1;
    if (tokens > MAX_TOKENS) throw new Error(strings.yamlFile.tooManyValues);
    if (/^['"]/.test(token)) lastQuoted = token;
  }
  // An open quote takes everything to the end of the text.
  return text.length - lastQuoted.length;
};

const syntaxMessage = (
  code: string,
  line: number,
  hasTemplate: boolean
): string => {
  switch (code) {
    case "MULTIPLE_DOCS":
      return strings.yamlFile.severalDocuments;
    case "RESOURCE_EXHAUSTION":
      return strings.app.fileTooDeep;
    default:
      return hasTemplate
        ? strings.yamlFile.templateWithoutQuotes(line)
        : strings.yamlFile.invalid(line);
  }
};

/** The value in a YAML text; a text that is no use raises a message for the user. */
export const readYaml = (text: string): unknown => {
  const openQuote = checkSize(text);
  const lineCounter = new LineCounter();
  const document = parseDocument(text, {
    lineCounter,
    // Would copy the line to every error, which takes long for a long line with many.
    prettyErrors: false,
    schema: "core",
    // The reader finds repeated keys itself: the library compares each key with all others.
    uniqueKeys: false,
    version: YAML_VERSION,
  });
  const lineAt = (offset: number): number => lineCounter.linePos(offset).line;
  const hasOpenTemplate = (line: number): boolean => {
    const [start, end] = lineCounter.lineStarts.slice(line - 1, line + 1);
    return TEMPLATE_WITHOUT_QUOTES.test(text.slice(start, end));
  };
  const [problem] = document.errors;
  if (problem) {
    const isOpenQuote = OPEN_QUOTE.test(problem.message);
    const line = lineAt(isOpenQuote ? openQuote : problem.pos[0]);
    const hasTemplate = !isOpenQuote && hasOpenTemplate(line);
    throw new YamlLineError(
      syntaxMessage(problem.code, line, hasTemplate),
      line
    );
  }
  if (document.directives.yaml.version !== YAML_VERSION) {
    throw new Error(strings.yamlFile.otherVersion);
  }
  return jsonValue(document.contents, (message, node) => {
    const line = lineAt(node.range?.[0] ?? 0);
    const isTemplate =
      message === strings.yamlFile.keyIsNotText && hasOpenTemplate(line);
    throw new YamlLineError(
      isTemplate ? strings.yamlFile.templateWithoutQuotes(line) : message(line),
      line
    );
  });
};
