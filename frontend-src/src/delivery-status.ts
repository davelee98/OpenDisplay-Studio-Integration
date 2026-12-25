import { profileTimeFormat } from "./dashboards";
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
  /** The last news of the backend; without it, only the answers to sends are known. */
  news?: DeliveryNews;
  /** The answer to the last send from this page, which is shown for a few seconds. */
  answer?: Delivery;
  /** The picture that waited while this page looked, once its wait ended. */
  ended?: Delivery;
  /** The waiting picture whose hint the user closed. */
  closed?: Delivery;
  /** The last picture sent from this page, and its widgets that ask for sources. */
  sent?: { delivery: Delivery; prompts: string[] };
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
  now: Date;
}

/** The numbers start again when Home Assistant does, but no two waits end at the same time. */
const isSameUpload = (
  one: Delivery | null | undefined,
  other: Delivery | null | undefined
): boolean =>
  Boolean(one && other) &&
  one?.uploadId === other?.uploadId &&
  one?.expiresAt === other?.expiresAt;

const newestWaiting = (news: DeliveryNews | undefined): Delivery | undefined =>
  news?.waiting.toSorted((one, other) => other.uploadId - one.uploadId)[0];

/** A wait that ended while nobody listened: the newest picture still tells how it ended. */
const endedUnseen = (
  before: DeliveryNews | undefined,
  { latest }: DeliveryNews
): Delivery | undefined => {
  const hasWaited = before?.waiting.some((delivery) =>
    isSameUpload(delivery, latest)
  );
  return latest && hasWaited && latest.status !== "queued" ? latest : undefined;
};

export const afterNews = (
  state: DeliveryState,
  news: DeliveryNews
): DeliveryState => {
  const isSameLatest = news.latest?.uploadId === state.news?.latest?.uploadId;
  const ended =
    news.ended ??
    endedUnseen(state.news, news) ??
    (isSameLatest ? state.ended : undefined);
  return { ...state, news, ended };
};

/** With a new send, the last one is no longer talked about. */
export const afterSendBegan = (state: DeliveryState): DeliveryState => ({
  news: state.news,
  sent: state.sent,
});

export const afterAnswer = (
  state: DeliveryState,
  { delivery, sourcePrompts }: SentDashboard
): DeliveryState => ({
  ...state,
  sent: { delivery, prompts: sourcePrompts },
  // The news know more about a wait than the answer, also that it is over already.
  answer: delivery.status === "queued" && state.news ? undefined : delivery,
});

/** The answer goes first, then what waits, then how the last wait ended. */
const shownDelivery = (state: DeliveryState): Delivery | undefined => {
  if (state.answer) return state.answer;
  const waiting = newestWaiting(state.news);
  return isSameUpload(waiting, state.closed)
    ? undefined
    : (waiting ?? state.ended);
};

/** The user closed the hint that is shown. */
export const afterClose = (state: DeliveryState): DeliveryState => {
  if (state.answer) return { ...state, answer: undefined };
  return { ...state, closed: newestWaiting(state.news), ended: undefined };
};

/** The time alone for today, else with the day of the week, or the date if that is far. */
const momentText = (
  moment: string | undefined,
  { language, locale, now }: MessageContext
): string => {
  const date = new Date(moment ?? "");
  if (Number.isNaN(date.getTime())) return "";
  const midnight = (day: Date): number => new Date(day).setHours(0, 0, 0, 0);
  const days = Math.abs(
    Math.round((midnight(date) - midnight(now)) / (24 * 60 * 60 * 1000))
  );
  const isFar = days > 6;
  return new Intl.DateTimeFormat(language, {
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
  if (delivery.status === "queued") {
    const until = momentText(delivery.expiresAt, context);
    const { waiting } = textsFor(delivery, context.dashboardId);
    return { type: "info", text: waiting(until) };
  }
  if (delivery !== state.answer) return endMessage(delivery, context);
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
  const latest = state.news?.latest;
  const prompts = isSameUpload(state.sent?.delivery, delivery)
    ? (state.sent?.prompts ?? [])
    : [];
  const sentences = [text];
  if (delivery.status === "queued" && latest?.status === "delivered") {
    sentences.push(strings.delivery.replacesNewer);
  }
  if (prompts.length > 0 && delivery.status !== "dropped") {
    sentences.push(strings.delivery.asksForSources(prompts.join(", ")));
  }
  return { type, text: sentences.join(". ") };
};
