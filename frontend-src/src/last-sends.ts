import { momentText, type Clock } from "./moment-text";
import { strings } from "./strings";
import type { HomeAssistant, LastSend } from "./types";

/**
 * Says in plain words why a display was updated, or why not. The backend tells only keys,
 * and a newer one may tell some that this page does not know.
 */

export interface SendRow {
  time: string;
  dashboard: string;
  /** What became of it, and for an update why. */
  sentence: string;
  /** Why something was tried that had no effect, how often, when it began. */
  note: string;
}

/** A picture that took longer than this had to wait for its display. */
const LONG_WAY_MS = 5 * 60 * 1000;

const textFor = (
  texts: Record<string, string>,
  key: string | null
): string | undefined =>
  key !== null && Object.hasOwn(texts, key) ? texts[key] : undefined;

const causeText = (
  { cause, detail }: LastSend,
  states: HomeAssistant["states"],
  clock: Clock
): string | undefined => {
  const text = strings.displays.sends;
  const { causes, entityChanged, anEntityChanged } = text;
  if (cause === "resent") return text.resent(momentText(detail ?? "", clock));
  if (cause === "rule" && detail) return text.ruleStarted(detail);
  if (cause === "rule_ended" && detail) return text.ruleEnded(detail);
  if (cause === "next" && detail) return text.ruleWentOn(detail);
  if (cause === "previous" && detail) return text.ruleWentBack(detail);
  if (cause !== "entity") return textFor(causes, cause);
  if (!detail) return anEntityChanged;
  const name = states?.[detail]?.attributes?.friendly_name;
  return entityChanged(typeof name === "string" && name ? name : detail);
};

const because = (text: string, why?: string): string =>
  why ? strings.displays.sends.because(text, why) : text;

const failureText = ({ reason, words }: LastSend): string => {
  const { failures, saidWords, unknownReason } = strings.displays.sends;
  if (reason === "display_failed" && words) return saidWords(words);
  return textFor(failures, reason) ?? unknownReason;
};

const sentenceOf = (send: LastSend, why?: string): string => {
  const { result, reason } = send;
  const text = strings.displays.sends;
  const lost = strings.delivery.reasons;
  switch (result) {
    case "sending":
      return because(text.sending, why);
    case "delivered":
      return because(text.updated, why);
    case "queued":
      return `${because(text.sent, why)}. ${text.asleep}`;
    case "unconfirmed":
      return `${because(text.sent, why)}. ${text.unconfirmed}`;
    case "unchanged":
      return text.notSent(
        reason === "already_waiting" ? text.alreadyWaiting : text.samePicture
      );
    case "replaced":
      return text.notSent(lost.replaced);
    case "dropped":
      return text.dropped(textFor(lost, reason) ?? text.unknownReason);
    case "failed":
      return text.failed(failureText(send));
    case "cancelled":
      return reason === "home_assistant_stopped"
        ? text.stoppedBy(text.failures.home_assistant_stopped)
        : text.stopped;
    case "paused":
      return text.notSent(text.paused);
    default:
      return text.unknownResult;
  }
};

/** These say themselves why there was a send. */
const TELLS_WHY = new Set<string>([
  "sending",
  "queued",
  "delivered",
  "unconfirmed",
]);

const historyOf = (send: LastSend, clock: Clock, why?: string): string => {
  const { count, at, endedAt, result } = send;
  const text = strings.displays.sends;
  if (count > 1) {
    const often = text.often(count, momentText(at, clock));
    return why ? text.lastBecause(often, why) : often;
  }
  const hasWaited =
    endedAt !== null && Date.parse(endedAt) - Date.parse(at) > LONG_WAY_MS;
  const isWhyOpen = why !== undefined && !TELLS_WHY.has(result);
  return [
    ...(hasWaited ? [text.waited(momentText(at, clock))] : []),
    ...(isWhyOpen ? [because(text.tried, why)] : []),
  ].join(". ");
};

/** Why pictures of these sends are gone, once for all of them. Empty if none is missed. */
export const goneNote = (sends: LastSend[]): string => {
  const { noRoom, restarted, noRoomOrRestarted } =
    strings.displays.sentPicture.older;
  const isAnyWithoutRoom = sends.some(({ picture }) => picture === "no_room");
  const isAnyRestarted = sends.some(({ picture }) => picture === "restarted");
  if (isAnyWithoutRoom && isAnyRestarted) return noRoomOrRestarted;
  if (isAnyWithoutRoom) return noRoom;
  return isAnyRestarted ? restarted : "";
};

/** What was sent, with the name that it had then. */
const dashboardOf = ({ dashboardId, dashboardName }: LastSend): string => {
  const { deleted, sends } = strings.displays;
  if (dashboardName) return dashboardName;
  return dashboardId ? deleted : sends.card;
};

/** When it ended, or began if it goes on. */
const shownTime = ({ at, endedAt }: LastSend): string => endedAt ?? at;

/**
 * In the order of the times shown. The backend tells them in the order in which they began,
 * and a picture for a sleeping display can arrive after later sends ended.
 */
export const newestFirst = (sends: LastSend[]): LastSend[] => {
  const moment = (send: LastSend): number => Date.parse(shownTime(send)) || 0;
  return sends.toSorted((one, other) => moment(other) - moment(one));
};

/** Whether a picture still waits for its display, or is being sent. */
export const isOnItsWay = ({ result }: LastSend): boolean =>
  result === "queued" || result === "sending";

export const sendRow = (
  send: LastSend,
  states: HomeAssistant["states"],
  clock: Clock
): SendRow => {
  const why = causeText(send, states, clock);
  return {
    time: momentText(shownTime(send), clock),
    dashboard: dashboardOf(send),
    sentence: sentenceOf(send, why),
    note: historyOf(send, clock, why),
  };
};
