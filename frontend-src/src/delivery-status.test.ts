import { afterEach, describe, expect, it } from "vitest";
import {
  afterAnswer,
  afterClose,
  afterListeningEnded,
  afterNews,
  afterSendBegan,
  deliveryMessage,
  isSentThere,
  type DeliveryState,
} from "./delivery-status";
import { applyLanguage } from "./i18n";
import type { Delivery, DeliveryNews, HomeAssistant } from "./types";

/** Thursday, 14:05 where the browser is. */
const NOW = new Date(2026, 11, 24, 14, 5);
const at = (day: number, hour: number, minute: number): string =>
  new Date(2026, 11, day, hour, minute).toISOString();
const EXPIRY = at(25, 18, 20);

const delivery = (
  uploadId: number,
  status: Delivery["status"],
  changes: Partial<Delivery> = {}
): Delivery => ({
  uploadId,
  dashboardId: "hall",
  dashboardName: "Hall",
  status,
  ...changes,
});
const queued = (uploadId: number, changes: Partial<Delivery> = {}) =>
  delivery(uploadId, "queued", { expiresAt: EXPIRY, ...changes });
const arrived = (uploadId: number, changes: Partial<Delivery> = {}) =>
  delivery(uploadId, "delivered", {
    expiresAt: EXPIRY,
    settledAt: at(24, 14, 5),
    ...changes,
  });
const dropped = (
  uploadId: number,
  reason: Delivery["reason"],
  changes: Partial<Delivery> = {}
) => delivery(uploadId, "dropped", { expiresAt: EXPIRY, reason, ...changes });
const kitchen = { dashboardId: "kitchen", dashboardName: "Kitchen" };
const card = { dashboardId: "", dashboardName: "" };

const news = (
  latest: Delivery | null,
  waiting: Delivery[] = [],
  ended: Delivery | null = null
): DeliveryNews => ({ latest, waiting, ended });

/** The state after these messages, one after another. */
const told = (...messages: DeliveryNews[]): DeliveryState =>
  messages.reduce(afterNews, {});

const locale = (
  language: string,
  time_format: "12" | "24" = "24"
): HomeAssistant["locale"] => ({ language, time_format });

const shown = (state: DeliveryState, language = "en", now = NOW) =>
  deliveryMessage(state, {
    dashboardId: "hall",
    language,
    locale: locale(language),
    now,
  });
const text = (state: DeliveryState): string | undefined => shown(state)?.text;

const WAITING =
  "The display is asleep. The picture is waiting and goes out when it wakes up, by Fri 18:20 at the latest";

afterEach(() => applyLanguage("en"));

describe("the answer to a send", () => {
  it("says that the picture is on the display", () => {
    const state = afterAnswer(told(news(delivery(1, "delivered"))), {
      delivery: delivery(1, "delivered"),
      sourcePrompts: [],
      isReplaced: false,
    });

    expect(shown(state)).toEqual({
      type: "success",
      text: "The picture is on the display",
    });
  });

  it("does not claim more than OpenDisplay reported", () => {
    const state = afterAnswer(
      {},
      {
        delivery: delivery(1, "unconfirmed"),
        sourcePrompts: [],
        isReplaced: false,
      }
    );

    expect(shown(state)).toEqual({
      type: "info",
      text: "Sent. OpenDisplay does not report whether it arrived",
    });
  });

  it("is shown for a queued picture when there is no news", () => {
    const state = afterAnswer(
      {},
      { delivery: queued(1), sourcePrompts: [], isReplaced: false }
    );

    expect(state.answer?.delivery).toEqual(queued(1));
    expect(text(state)).toBe(WAITING);
  });

  it("leaves a queued picture to the news", () => {
    const state = afterAnswer(told(news(queued(1), [queued(1)])), {
      delivery: queued(1),
      sourcePrompts: [],
      isReplaced: false,
    });

    expect(state.answer).toBeUndefined();
    expect(text(state)).toBe(WAITING);
  });

  it("does not bring back a wait that ended before the answer", () => {
    const state = afterAnswer(
      told(news(queued(1), [queued(1)]), news(arrived(1), [], arrived(1))),
      { delivery: queued(1), sourcePrompts: ["Agenda"], isReplaced: false }
    );

    expect(text(state)).toBe(
      "The waiting picture arrived at 14:05. The display asks for sources for: Agenda"
    );
  });

  it("does not bring back the closed end of its wait", () => {
    const state = afterAnswer(
      told(news(queued(1), [queued(1)]), news(arrived(1), [], arrived(1))),
      { delivery: queued(1), sourcePrompts: [], isReplaced: false }
    );

    expect(
      shown(afterNews(afterClose(state), news(arrived(1))))
    ).toBeUndefined();
  });

  it("comes before an older picture that still waits", () => {
    const older = queued(1);
    const state = afterAnswer(told(news(delivery(2, "delivered"), [older])), {
      delivery: delivery(2, "delivered"),
      sourcePrompts: [],
      isReplaced: false,
    });

    expect(text(state)).toBe("The picture is on the display");
    expect(text(afterClose(state))).toBe(
      `${WAITING}. It then replaces the newer picture on the display`
    );
  });
});

describe("a send that a newer one replaced", () => {
  const REPLACED = "A newer picture was sent to this display meanwhile";
  const OWN = "Not sent: a newer send of this dashboard has replaced this one";
  const replacedBy = (newer: Delivery, state: DeliveryState = {}) =>
    afterAnswer(state, {
      delivery: newer,
      sourcePrompts: [],
      isReplaced: false,
      isReplaced: true,
    });

  it.each([
    ["delivered", kitchen, `${REPLACED}: “Kitchen”`],
    ["unconfirmed", kitchen, `${REPLACED}: “Kitchen”`],
    ["sending", kitchen, `${REPLACED}: “Kitchen”`],
    ["queued", kitchen, `${REPLACED}: “Kitchen”`],
    ["delivered", card, REPLACED],
    ["sending", card, REPLACED],
    ["delivered", {}, OWN],
    ["unconfirmed", {}, OWN],
    ["sending", {}, OWN],
    ["queued", {}, OWN],
  ] as const)(
    "is told when the newer one is %s: %o",
    (status, of, expected) => {
      const newer = delivery(2, status, of);
      const waiting = status === "queued" ? [newer] : [];

      for (const before of [{}, told(news(newer, waiting))]) {
        expect(shown(replacedBy(newer, before))).toEqual({
          type: "info",
          text: expected,
        });
      }
    }
  );

  it("is told although the newer one is that whose wait ended last", () => {
    const newer = arrived(2, kitchen);
    const state = replacedBy(newer, told(news(newer, [], newer)));

    expect(text(state)).toBe(`${REPLACED}: “Kitchen”`);
  });

  it("goes on being told when the newer one arrives", () => {
    const sending = delivery(2, "sending");
    const state = afterNews(
      replacedBy(sending, told(news(sending))),
      news(delivery(2, "delivered"))
    );

    expect(text(state)).toBe(OWN);
  });

  it("says nothing yet of what the newer one replaces when it arrives", () => {
    const newer = queued(2, kitchen);
    const state = replacedBy(
      newer,
      told(news(delivery(3, "delivered"), [newer]))
    );

    expect(text(state)).toBe(`${REPLACED}: “Kitchen”`);
  });

  it("does not hide the wait of the newer one when its hint is closed", () => {
    const newer = queued(2, kitchen);
    const state = replacedBy(newer, told(news(newer, [newer])));

    expect(text(afterClose(state))).toContain(
      "“Kitchen” is waiting for this display"
    );
  });
});

describe("the answer to a send that OpenDisplay still works on", () => {
  it("does not claim that OpenDisplay keeps quiet", () => {
    const state = afterAnswer(
      {},
      { delivery: delivery(1, "sending"), sourcePrompts: [], isReplaced: false }
    );

    expect(shown(state)).toBeUndefined();
  });
});

describe("an answer and the news about the same upload", () => {
  it("do not contradict each other when its own wait ended", () => {
    const state = afterAnswer(told(news(arrived(1), [], arrived(1))), {
      delivery: arrived(1),
      sourcePrompts: [],
      isReplaced: false,
    });

    expect(text(state)).toBe("The picture is on the display");
  });

  it("does not bring back a closed hint when the answer to a newer one is closed", () => {
    const closed = afterClose(told(news(queued(1), [queued(1)])));
    const answered = afterAnswer(
      afterNews(closed, news(delivery(2, "delivered"), [queued(1)])),
      {
        delivery: delivery(2, "delivered"),
        sourcePrompts: [],
        isReplaced: false,
      }
    );

    expect(shown(afterClose(answered))).toBeUndefined();
  });

  const early = afterAnswer(
    {},
    { delivery: queued(1), sourcePrompts: [], isReplaced: false }
  );

  it("are one picture when the answer came before the first news", () => {
    expect(text(afterNews(early, news(queued(1), [queued(1)])))).toBe(WAITING);
    expect(text(afterNews(early, news(arrived(1))))).toBe(
      "The waiting picture arrived at 14:05"
    );
  });

  it("stay closed when the first news come", () => {
    const closed = afterClose(early);

    expect(shown(closed)).toBeUndefined();
    expect(
      shown(afterNews(closed, news(queued(1), [queued(1)])))
    ).toBeUndefined();
  });

  const delivered = {
    delivery: delivery(2, "delivered"),
    sourcePrompts: [],
    isReplaced: false,
  };
  const onDisplay = afterAnswer(
    told(news(delivery(2, "delivered"), [queued(1)])),
    delivered
  );

  it("is no longer the one on the display once an older one arrived", () => {
    const state = afterNews(
      onDisplay,
      news(delivery(2, "delivered"), [], arrived(1))
    );

    expect(text(state)).toBe("The waiting picture arrived at 14:05");
  });

  it("knows that the older one arrived before the answer did", () => {
    const state = afterAnswer(
      told(news(delivery(2, "delivered"), [], arrived(1))),
      delivered
    );

    expect(text(state)).toBe("The waiting picture arrived at 14:05");
  });

  it("is no longer the one on the display once a newer one got through", () => {
    expect(
      shown(afterNews(onDisplay, news(delivery(3, "delivered"))))
    ).toBeUndefined();
  });

  it("stays while nothing else reached the display", () => {
    const states = [
      news(delivery(2, "delivered"), [], dropped(1, "expired")),
      news(delivery(3, "sending"), [queued(1)]),
      news(delivery(3, "failed"), [queued(1)]),
    ].map((message) => afterNews(onDisplay, message));

    expect(states.map(text)).toEqual(
      Array(3).fill("The picture is on the display")
    );
  });
});

describe("news that nobody renews", () => {
  const silent = () => afterListeningEnded(told(news(queued(1), [queued(1)])));

  it("are not shown, and no answer is held back for them", () => {
    expect(shown(silent())).toBeUndefined();
    expect(
      text(
        afterAnswer(silent(), {
          delivery: queued(2),
          sourcePrompts: [],
          isReplaced: false,
        })
      )
    ).toBe(WAITING);
    expect(
      text(
        afterAnswer(afterListeningEnded(told(news(arrived(2), [queued(1)]))), {
          delivery: queued(3),
          sourcePrompts: [],
          isReplaced: false,
        })
      )
    ).toBe(WAITING);
  });

  it("still tell which picture this page saw waiting", () => {
    expect(text(afterNews(silent(), news(arrived(1))))).toBe(
      "The waiting picture arrived at 14:05"
    );
  });

  it("do not keep an end from another upload with the same number", () => {
    const end = afterNews(
      told(news(queued(1), [queued(1)])),
      news(arrived(1), [], arrived(1))
    );
    const restarted = afterListeningEnded(end);

    expect(text(afterNews(restarted, news(arrived(1))))).toContain("arrived");
    expect(
      shown(afterNews(restarted, news(delivery(1, "delivered"))))
    ).toBeUndefined();
  });
});

describe("missing sources", () => {
  const sent = (status: Delivery) =>
    afterAnswer(told(news(status, status.settledAt ? [] : [status])), {
      delivery: status,
      sourcePrompts: ["Agenda", "Weather"],
      isReplaced: false,
    });
  const PROMPTS = "The display asks for sources for: Agenda, Weather";

  it("are added to every state of the picture that has them", () => {
    expect(
      text(
        afterAnswer(
          {},
          { ...sent2("delivered"), sourcePrompts: ["A"], isReplaced: false }
        )
      )
    ).toBe(
      "The picture is on the display. The display asks for sources for: A"
    );
    expect(
      text(
        afterAnswer(
          {},
          { ...sent2("unconfirmed"), sourcePrompts: ["A"], isReplaced: false }
        )
      )
    ).toBe(
      "Sent. OpenDisplay does not report whether it arrived. The display asks for sources for: A"
    );
    expect(text(sent(queued(1)))).toBe(`${WAITING}. ${PROMPTS}`);
  });

  it("are not mentioned for a picture that never reached the display", () => {
    const state = afterNews(
      sent(queued(1)),
      news(dropped(1, "expired"), [], dropped(1, "expired"))
    );

    expect(text(state)).not.toContain("sources");
  });

  it("are still named after a send that failed", () => {
    expect(text(afterSendBegan(sent(queued(1))))).toBe(
      `${WAITING}. ${PROMPTS}`
    );
  });

  it("are not said of another picture", () => {
    const next = queued(2, kitchen);
    const state = afterNews(sent(queued(1)), news(next, [next]));

    expect(text(state)).not.toContain("sources");
  });

  const sent2 = (status: Delivery["status"]) => ({
    delivery: delivery(1, status),
  });
});

describe("a picture that waits", () => {
  it("is shown as soon as the dashboard is opened", () => {
    expect(shown(told(news(queued(1), [queued(1)])))).toEqual({
      type: "info",
      text: WAITING,
    });
  });

  it("is named if it is of another dashboard", () => {
    const other = queued(1, kitchen);

    expect(text(told(news(other, [other])))).toBe(
      "“Kitchen” is waiting for this display. It goes out when the display wakes up, by Fri 18:20 at the latest"
    );
  });

  it("can be the card that shows which way up the display hangs", () => {
    const waiting = queued(1, card);

    expect(text(told(news(waiting, [waiting])))).toBe(
      "The card with the numbers is waiting for this display. It goes out when the display wakes up, by Fri 18:20 at the latest"
    );
  });

  it("is the newest one if there are several", () => {
    const other = queued(2, kitchen);

    expect(text(told(news(other, [other, queued(1)])))).toContain("“Kitchen”");
    expect(text(told(news(other, [queued(1), other])))).toContain("“Kitchen”");
  });

  it("stays closed until something else happens to it", () => {
    const state = told(news(queued(1), [queued(1)]));
    const closed = afterClose(state);
    const sending = delivery(2, "sending");

    expect(shown(closed)).toBeUndefined();
    expect(
      shown(afterNews(closed, news(sending, [queued(1)])))
    ).toBeUndefined();
    expect(text(afterSendBegan(closed))).toBe(WAITING);
    expect(text(afterNews(closed, news(queued(2), [queued(2)])))).toBe(WAITING);
    expect(text(afterNews(closed, news(arrived(1), [], arrived(1))))).toBe(
      "The waiting picture arrived at 14:05"
    );
  });
});

describe("the end of a wait", () => {
  const waited = told(news(queued(1), [queued(1)]));

  it("says when the picture arrived, until it is closed", () => {
    const state = afterNews(waited, news(arrived(1), [], arrived(1)));

    expect(shown(state)).toEqual({
      type: "success",
      text: "The waiting picture arrived at 14:05",
    });
    expect(shown(afterClose(state))).toBeUndefined();
  });

  it.each([
    ["expired", "it did not wake up in time"],
    ["not_delivered", "OpenDisplay could not deliver it"],
    ["replaced", "a newer picture took its place"],
    ["lost", "OpenDisplay no longer has it, for example after a reload"],
  ] as const)("says why it was dropped: %s", (reason, why) => {
    const end = dropped(1, reason);

    expect(shown(afterNews(waited, news(end, [], end)))).toEqual({
      type: "warning",
      text: `The waiting picture did not reach the display: ${why}`,
    });
  });

  it("does not guess when OpenDisplay never said how it ended", () => {
    const end = delivery(1, "unconfirmed", { expiresAt: EXPIRY });

    expect(shown(afterNews(waited, news(end, [], end)))).toEqual({
      type: "info",
      text: "OpenDisplay did not report whether the waiting picture arrived",
    });
  });

  it("names another dashboard and the card", () => {
    const ends = [
      arrived(1, kitchen),
      dropped(1, "replaced", kitchen),
      arrived(1, card),
      dropped(1, "replaced", card),
    ];

    expect(ends.map((end) => text(told(news(end, [], end))))).toEqual([
      "“Kitchen” arrived on this display at 14:05",
      "“Kitchen” did not reach this display: a newer picture took its place",
      "The card with the numbers arrived at 14:05",
      "The card with the numbers did not reach the display: a newer picture took its place",
    ]);
  });

  it("is told of a picture that waited while a newer one got through", () => {
    const newer = delivery(2, "delivered");
    const state = told(news(newer, [queued(1)]), news(newer, [], arrived(1)));

    expect(text(state)).toBe("The waiting picture arrived at 14:05");
  });

  it("is known from the newest picture if the connection was lost", () => {
    expect(text(afterNews(waited, news(arrived(1))))).toBe(
      "The waiting picture arrived at 14:05"
    );
    expect(text(afterNews(waited, news(dropped(1, "expired"))))).toContain(
      "did not wake up in time"
    );
  });

  it("is not shown on a page that never saw the picture wait", () => {
    expect(shown(told(news(arrived(1))))).toBeUndefined();
    expect(shown(told(news(dropped(1, "expired"))))).toBeUndefined();
  });

  it("is not taken from an upload with the same number after a restart", () => {
    const later = { expiresAt: at(26, 9, 0) };

    expect(shown(afterNews(waited, news(arrived(1, later))))).toBeUndefined();
    expect(
      shown(afterNews(waited, news(delivery(1, "delivered"))))
    ).toBeUndefined();
    expect(shown(afterNews(waited, news(null)))).toBeUndefined();
  });

  it("goes with the next send, from here or anywhere else", () => {
    const state = afterNews(waited, news(arrived(1), [], arrived(1)));

    expect(shown(afterSendBegan(state))).toBeUndefined();
    expect(
      shown(afterNews(state, news(delivery(2, "sending"))))
    ).toBeUndefined();
    expect(text(afterNews(state, news(arrived(1))))).toContain("arrived");
  });

  it("gives way to the picture that took the place, and does not return", () => {
    const state = afterNews(
      waited,
      news(queued(2), [queued(2)], dropped(1, "replaced"))
    );

    expect(text(state)).toBe(WAITING);
    expect(shown(afterClose(state))).toBeUndefined();
  });
});

describe("times and languages", () => {
  const withEnd = (expiresAt: string) => {
    const waiting = queued(1, { expiresAt });
    return told(news(waiting, [waiting]));
  };

  it("leaves the day out for today, and names the date a week ahead", () => {
    expect(text(withEnd(at(24, 18, 20)))).toContain("by 18:20 at the latest");
    expect(text(withEnd(at(31, 14, 5)))).toMatch(/by .*31.* at the latest/);
  });

  it("names the day of an arrival that was not today", () => {
    const state = told(news(arrived(1), [], arrived(1)));

    expect(shown(state, "en", new Date(2026, 11, 25, 9, 0))?.text).toBe(
      "The waiting picture arrived at Thu 14:05"
    );
  });

  it("uses the clock of the Home Assistant profile", () => {
    const message = deliveryMessage(told(news(arrived(1), [], arrived(1))), {
      dashboardId: "hall",
      language: "en",
      locale: locale("en", "12"),
      now: NOW,
    });

    expect(message?.text).toMatch(/arrived at 2:05\sPM$/);
  });

  it("takes the hour and the day from the time zone of the profile", () => {
    const inZone = (now: string, timeZone: string) =>
      deliveryMessage(
        told(
          news(arrived(1), [
            queued(1, { expiresAt: "2026-12-25T04:30:00+00:00" }),
          ])
        ),
        {
          dashboardId: "other",
          language: "en",
          locale: locale("en"),
          timeZone,
          now: new Date(now),
        }
      )?.text;

    // In New York it is still Thursday, 23:30, on both sides of midnight in London.
    expect(inZone("2026-12-24T23:50:00Z", "America/New_York")).toContain(
      "by 23:30 at"
    );
    expect(inZone("2026-12-25T00:10:00Z", "America/New_York")).toContain(
      "by 23:30 at"
    );
    expect(inZone("2026-12-24T23:50:00Z", "Europe/London")).toContain(
      "by Fri 04:30 at"
    );
    expect(inZone("2026-12-25T00:10:00Z", "Europe/London")).toContain(
      "by 04:30 at"
    );
  });

  it("speaks German", () => {
    applyLanguage("de");
    const end = dropped(1, "expired");

    expect(shown(told(news(queued(1), [queued(1)])), "de")?.text).toBe(
      "Das Display schläft. Das Bild wartet und wird übertragen, sobald das Display aufwacht, spätestens Fr., 18:20"
    );
    expect(shown(told(news(end, [], end)), "de")?.text).toBe(
      "Das wartende Bild hat das Display nicht erreicht: Das Display ist nicht rechtzeitig aufgewacht"
    );
  });

  it("speaks Polish", () => {
    applyLanguage("pl");
    const end = arrived(1, kitchen);

    expect(shown(told(news(end, [], end)), "pl")?.text).toBe(
      "Dashboard „Kitchen” dotarł na ten wyświetlacz (14:05)"
    );
  });
});

describe("whether the display has the sent picture, or still gets it", () => {
  const sentAs = (sent: Delivery, isReplaced = false): DeliveryState =>
    afterAnswer(told(news(sent, sent.status === "queued" ? [sent] : [])), {
      delivery: sent,
      sourcePrompts: [],
      isReplaced,
    });
  const later = { settledAt: at(24, 15, 0) };

  it("is known only after a send", () => {
    expect(isSentThere({})).toBe(false);
    expect(isSentThere(sentAs(arrived(1)))).toBe(true);
    expect(isSentThere(sentAs(delivery(1, "unconfirmed")))).toBe(true);
    expect(isSentThere(sentAs(arrived(1), true))).toBe(false);
  });

  it("holds while it waits and after it arrived", () => {
    const waiting = sentAs(queued(1));
    expect(isSentThere(waiting)).toBe(true);
    const there = afterNews(waiting, news(arrived(1), [], arrived(1)));
    expect(isSentThere(there)).toBe(true);
  });

  it.each(["expired", "not_delivered", "replaced", "lost"] as const)(
    "ends for good when the picture is dropped: %s",
    (reason) => {
      const end = dropped(1, reason);
      const lost = afterNews(sentAs(queued(1)), news(end, [], end));
      expect(isSentThere(lost)).toBe(false);
      // Closing the hint, or a later failure of another picture, changes nothing.
      expect(isSentThere(afterClose(lost))).toBe(false);
      const failed = news(delivery(2, "failed", later));
      expect(isSentThere(afterNews(lost, failed))).toBe(false);
    }
  );

  it("ends for a wait that is over unseen", () => {
    const quiet = afterListeningEnded(sentAs(queued(1)));
    expect(isSentThere(quiet)).toBe(true);
    expect(isSentThere(afterNews(quiet, news(null)))).toBe(false);
  });

  it("ends when another picture arrives, also with a lower number", () => {
    const state = afterNews(sentAs(arrived(5)), news(arrived(1, later)));
    expect(isSentThere(state)).toBe(false);
    const failed = news(delivery(2, "failed", later));
    expect(isSentThere(afterNews(state, failed))).toBe(false);
  });

  it("is not claimed while another picture is on its way", () => {
    const state = sentAs(arrived(1));
    const other = delivery(2, "sending", kitchen);
    expect(isSentThere(afterNews(state, news(other)))).toBe(false);
    const waits = afterNews(state, news(queued(2), [queued(2)]));
    expect(isSentThere(waits)).toBe(false);
    // That one never got there, so the display still has the first.
    const gone = dropped(2, "expired", later);
    expect(isSentThere(afterNews(waits, news(gone, [], gone)))).toBe(true);
  });

  it("is not claimed while an older picture still waits", () => {
    const state = afterAnswer(told(news(arrived(2), [queued(1)])), {
      delivery: arrived(2),
      sourcePrompts: [],
      isReplaced: false,
    });
    expect(isSentThere(state)).toBe(false);
  });

  it("holds for one that arrives after a newer one", () => {
    const passed = afterNews(sentAs(queued(1)), news(arrived(2), [queued(1)]));
    expect(isSentThere(passed)).toBe(true);
    const end = arrived(1, later);
    expect(isSentThere(afterNews(passed, news(arrived(2), [], end)))).toBe(
      true
    );
  });

  it("counts for the last send alone", () => {
    const end = dropped(1, "expired");
    const lost = afterNews(sentAs(queued(1)), news(end, [], end));
    const next = afterAnswer(afterNews(lost, news(arrived(2))), {
      delivery: arrived(2),
      sourcePrompts: [],
      isReplaced: false,
    });
    expect(isSentThere(next)).toBe(true);
  });
});

describe("a picture of no dashboard that was sent from here", () => {
  const weather = { dashboardId: "", dashboardName: "Weather" };
  const calendar = { dashboardId: "", dashboardName: "Calendar" };
  const textOf = (state: DeliveryState) =>
    deliveryMessage(state, {
      dashboardId: "",
      language: "en",
      locale: locale("en"),
      now: NOW,
    })?.text;
  const answered = (sent: Delivery, isReplaced = false) =>
    afterAnswer(
      {},
      {
        delivery: sent,
        sourcePrompts: [],
        isReplaced,
      }
    );

  it("is told as this picture", () => {
    expect(textOf(answered(queued(1, weather)))).toBe(WAITING);
  });

  it("is not mistaken for one that somebody sent elsewhere", () => {
    const next = queued(2, calendar);
    const end = dropped(1, "replaced", weather);
    const state = afterNews(
      { ...answered(queued(1, weather)), answer: undefined },
      news(next, [next], end)
    );
    expect(textOf(state)).toContain("“Calendar” is waiting for this display");
    const there = arrived(2, calendar);
    expect(textOf(afterNews(state, news(there, [], there)))).toContain(
      "“Calendar” arrived on this display"
    );
  });

  it("names the one that was newer", () => {
    expect(textOf(answered(arrived(2, calendar), true))).toBe(
      "A newer picture was sent to this display meanwhile: “Calendar”"
    );
  });
});
