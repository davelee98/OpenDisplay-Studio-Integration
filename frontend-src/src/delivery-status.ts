import { profileTimeFormat, profileTimeZone } from "./dashboards";
import { strings } from "./strings";
import type {
  Delivery,
  DeliveryNews,
  HomeAssistant,
  SentDashboard,
} from "./types";

/**
 * What the editor says about the pictures for the display of the open dashboard. These are
 * pure functions; `DeliveryWatch` feeds them.
 */

export interface DeliveryState {
  /** The last news of the backend. They count only while somebody listens to the next ones. */
  news?: DeliveryNews;
  isListening?: boolean;
  /** The pictures that this page last saw waiting, by the news or by an answer. */
  seenWaiting?: Delivery[];
  /** The answer to the last send from this page, which is shown for a few seconds. */
  answer?: SentDashboard;
  /** The picture that waited while this page looked, once its wait ended. */
  ended?: Delivery;
  /** The waiting picture whose hint the user closed. */
  closed?: Delivery;
  /** The last picture sent from this page, and its widgets that ask for sources. */
  sent?: SentDashboard;
}

export interface DeliveryMessage {
  type: "success" | "info" | "warning";
  text: string;
}

interface MessageContext {
  /** The open dashboard. */
  dashboardId: string;
  language: string;
  locale: HomeAssistant["locale"];
  /** That of the browser, if there is none. */
  timeZone?: string;
  now: Date;
}

/** The user's language and clock, for the open dashboard. */
export const messageContext = (
  hass: HomeAssistant,
  dashboardId: string
): MessageContext => ({
  dashboardId,
  language: hass.language,
  locale: hass.locale,
  timeZone: profileTimeZone(hass),
  now: new Date(),
});

/** The numbers start again when Home Assistant does, but no two waits end at the same time. */
const isSameUpload = (
  one: Delivery | null | undefined,
  other: Delivery | null | undefined
): boolean =>
  Boolean(one && other) &&
  one?.uploadId === other?.uploadId &&
  one?.expiresAt === other?.expiresAt;

const liveNews = ({
  news,
  isListening,
}: DeliveryState): DeliveryNews | undefined => (isListening ? news : undefined);

/**
 * Whether the answer to a send still says how things are. That it was replaced stays true.
 * The news know more about a wait, and a picture is on the display only until another one
 * gets there.
 */
const isAnswerValid = (
  { delivery, isReplaced }: SentDashboard,
  news?: DeliveryNews
): boolean => {
  if (isReplaced) return true;
  if (delivery.status === "sending") return false;
  if (!news) return true;
  if (delivery.status === "queued") return false;
  return ![news.latest, news.ended].some(
    (other) => other?.status === "delivered" && !isSameUpload(other, delivery)
  );
};

const withValidAnswer = (state: DeliveryState): DeliveryState => {
  const { answer } = state;
  return answer && !isAnswerValid(answer, liveNews(state))
    ? { ...state, answer: undefined }
    : state;
};

/** A wait that ended while nobody listened: the newest picture still tells how it ended. */
const endedUnseen = (
  seenWaiting: Delivery[] = [],
  latest: Delivery | null
): Delivery | undefined => {
  const hasWaited = seenWaiting.some((seen) => isSameUpload(seen, latest));
  return latest && hasWaited && latest.status !== "queued" ? latest : undefined;
};

export const afterNews = (
  state: DeliveryState,
  news: DeliveryNews
): DeliveryState => {
  const { latest, waiting } = news;
  const ended =
    news.ended ??
    endedUnseen(state.seenWaiting, latest) ??
    (isSameUpload(latest, state.news?.latest) ? state.ended : undefined);
  return withValidAnswer({
    ...state,
    news,
    isListening: true,
    seenWaiting: waiting,
    ended,
  });
};

/** Nobody would tell now that a wait is over, so nothing is said of it any more. */
export const afterListeningEnded = (state: DeliveryState): DeliveryState => ({
  ...state,
  isListening: false,
});

/** With a new send, the last one is no longer talked about. */
export const afterSendBegan = (state: DeliveryState): DeliveryState => ({
  ...state,
  answer: undefined,
  ended: undefined,
  closed: undefined,
});

export const afterAnswer = (
  state: DeliveryState,
  answer: SentDashboard
): DeliveryState => {
  const { delivery } = answer;
  const isFirstToTell = delivery.status === "queued" && !liveNews(state);
  return withValidAnswer({
    ...state,
    answer,
    seenWaiting: isFirstToTell ? [delivery] : state.seenWaiting,
    sent: answer,
  });
};

/** The answer goes first, then the newest that waits, then how the last wait ended. */
const shownDelivery = (state: DeliveryState): Delivery | undefined => {
  if (state.answer) return state.answer.delivery;
  const [waiting] = (liveNews(state)?.waiting ?? []).toSorted(
    (one, other) => other.uploadId - one.uploadId
  );
  return isSameUpload(waiting, state.closed)
    ? undefined
    : (waiting ?? state.ended);
};

/** The user closed the hint that is shown. */
export const afterClose = (state: DeliveryState): DeliveryState => {
  const shown = shownDelivery(state);
  // The user has not yet read that the newer picture waits.
  const isWait = shown?.status === "queued" && !state.answer?.isReplaced;
  const closed = isWait ? shown : state.closed;
  return state.answer
    ? { ...state, answer: undefined, closed }
    : { ...state, ended: undefined, closed };
};

/** Counts the days, as they are in a time zone. */
const dayNumber = (moment: Date, timeZone?: string): number => {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(moment);
  const part = (name: string): number =>
    Number(parts.find(({ type }) => type === name)?.value);
  const day = Date.UTC(part("year"), part("month") - 1, part("day"));
  return day / (24 * 60 * 60 * 1000);
};

/** The time alone for today, else with the day of the week, or the date if that is far. */
const momentText = (
  moment: string | undefined,
  { language, locale, timeZone, now }: MessageContext
): string => {
  const date = new Date(moment ?? "");
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.abs(dayNumber(date, timeZone) - dayNumber(now, timeZone));
  const isFar = days > 6;
  return new Intl.DateTimeFormat(language, {
    timeZone,
    ...(days > 0 && { weekday: "short" }),
    ...(isFar && { day: "numeric", month: "short" }),
    hour: "numeric",
    minute: "2-digit",
    hourCycle: profileTimeFormat(locale) === "12" ? "h12" : "h23",
  }).format(date);
};

const textsFor = (delivery: Delivery, dashboardId: string) => {
  const text = strings.delivery;
  if (!delivery.dashboardName) return text.card;
  return delivery.dashboardId === dashboardId
    ? text.own
    : text.other(delivery.dashboardName);
};

/** What became of a picture that has waited. */
const endMessage = (
  delivery: Delivery,
  context: MessageContext
): DeliveryMessage => {
  const texts = textsFor(delivery, context.dashboardId);
  switch (delivery.status) {
    case "delivered": {
      const time = momentText(delivery.settledAt, context);
      return { type: "success", text: texts.arrived(time) };
    }
    case "dropped": {
      const why = strings.delivery.reasons[delivery.reason ?? "not_delivered"];
      return { type: "warning", text: texts.dropped(why) };
    }
    default:
      return { type: "info", text: texts.unknown };
  }
};

const baseMessage = (
  delivery: Delivery,
  state: DeliveryState,
  context: MessageContext
): DeliveryMessage => {
  const text = strings.delivery;
  if (state.answer?.isReplaced) {
    const { replaced } = textsFor(delivery, context.dashboardId);
    return { type: "info", text: replaced };
  }
  if (delivery.status === "queued") {
    const until = momentText(delivery.expiresAt, context);
    const { waiting } = textsFor(delivery, context.dashboardId);
    return { type: "info", text: waiting(until) };
  }
  if (!state.answer) return endMessage(delivery, context);
  return delivery.status === "delivered"
    ? { type: "success", text: text.delivered }
    : { type: "info", text: text.unconfirmed };
};

/** What the editor shows now, if anything. */
export const deliveryMessage = (
  state: DeliveryState,
  context: MessageContext
): DeliveryMessage | undefined => {
  const delivery = shownDelivery(state);
  if (!delivery) return undefined;
  const { type, text } = baseMessage(delivery, state, context);
  const latest = liveNews(state)?.latest;
  const prompts = isSameUpload(state.sent?.delivery, delivery)
    ? (state.sent?.sourcePrompts ?? [])
    : [];
  const sentences = [text];
  const isWaitTold = delivery.status === "queued" && !state.answer?.isReplaced;
  if (isWaitTold && latest?.status === "delivered") {
    sentences.push(strings.delivery.replacesNewer);
  }
  if (prompts.length > 0 && delivery.status !== "dropped") {
    sentences.push(strings.delivery.asksForSources(prompts.join(", ")));
  }
  return { type, text: sentences.join(". ") };
};

/** What to say of a send alone, where nobody follows what comes after its answer. */
export const answerMessage = (
  hass: HomeAssistant,
  dashboardId: string,
  answer: SentDashboard
): DeliveryMessage =>
  deliveryMessage(
    afterAnswer({}, answer),
    messageContext(hass, dashboardId)
  ) ?? { type: "info", text: strings.delivery.unconfirmed };
