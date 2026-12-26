import { afterEach, describe, expect, it } from "vitest";
import { applyLanguage } from "./i18n";
import { goneNote, newestFirst, sendRow } from "./last-sends";
import type { Clock } from "./moment-text";
import type {
  HomeAssistant,
  LastSend,
  SendCause,
  SendFailure,
  SendResult,
  SentPictureState,
} from "./types";

const CLOCK: Clock = {
  language: "en",
  locale: { language: "en", time_format: "24" },
  timeZone: "UTC",
  now: new Date("2026-12-24T18:20:00Z"),
};
const STATES: HomeAssistant["states"] = {
  "sensor.outside": {
    state: "3",
    attributes: { friendly_name: "Outside temperature" },
  },
  "sensor.nameless": { state: "3" },
};

const sendWith = (values: Partial<LastSend> = {}): LastSend => ({
  id: "one",
  at: "2026-12-24T18:00:00Z",
  endedAt: "2026-12-24T18:01:00Z",
  dashboardId: "weather",
  dashboardName: "Weather",
  cause: "entity",
  detail: "sensor.outside",
  result: "delivered",
  reason: null,
  words: null,
  count: 1,
  picture: "kept",
  ...values,
});
const row = (values: Partial<LastSend> = {}) =>
  sendRow(sendWith(values), STATES, CLOCK);

/** Every cause, so that a new one cannot be left out. */
const CAUSES: Record<SendCause, string> = {
  person: "somebody asked for it",
  orientation_card: "somebody wanted to know which way up the display hangs",
  automation: "an automation asked for it",
  entity: "Outside temperature changed",
  content_time: "something in it depends on the time",
  longest_interval: "the longest interval was over",
  saved: "the dashboard was saved",
  reloaded: "the widgets were loaded again",
  battery_mark: "the mark for a low battery was turned on or off",
  start: "Studio had just started or found the display",
  chosen: "this dashboard was chosen or “Keep up to date” was turned on",
  returned: "the display showed another picture before",
  turn: "it was its turn in the list of the display",
  next: "the rule “sensor.outside” went to the next dashboard",
  previous: "the rule “sensor.outside” went to the previous dashboard",
  retry: "the last try did not work",
  margins: "the margins of the display were changed",
  resent: "somebody sent an earlier picture again",
  rule: "the rule “sensor.outside” started",
  rule_ended: "the rule “sensor.outside” was over",
};

const FAILURES: Record<SendFailure, string> = {
  dashboard_broken: "the dashboard is broken",
  dashboard_draft: "the dashboard is a draft",
  dashboard_unknown: "the dashboard was deleted",
  display_changed: "the display needs a picture of another size now",
  display_failed: "OpenDisplay could not send the picture",
  display_size: "the dashboard has another size than the display",
  display_unavailable: "Home Assistant could not reach the display",
  home_assistant_stopped: "Home Assistant was stopped",
  not_loaded: "Studio was turned off",
  picture_not_read: "OpenDisplay could not read the picture",
  render_failed: "Studio could not draw the dashboard",
  upload_failed:
    "the picture could not be sent. The log of Home Assistant says why",
  upload_stopped: "OpenDisplay was turned off or loaded again meanwhile",
};

afterEach(() => applyLanguage("en"));

describe("why a display was updated", () => {
  it.each(Object.entries(CAUSES))("is said for %s", (cause, why) => {
    expect(row({ cause: cause as SendCause }).sentence).toBe(
      `Updated because ${why}`
    );
  });

  it("names an entity by its ID if it is gone or has no name", () => {
    for (const detail of ["sensor.gone", "sensor.nameless"]) {
      expect(row({ detail }).sentence).toBe(
        `Updated because ${detail} changed`
      );
    }
    expect(row({ detail: null }).sentence).toBe(
      "Updated because an entity changed"
    );
  });

  it.each([
    ["en", "Updated because somebody sent the picture of 14:05 again"],
    ["de", "Aktualisiert, weil jemand das Bild von 14:05 erneut gesendet hat"],
    ["pl", "Zaktualizowano, ponieważ ktoś ponownie wysłał obraz z 14:05"],
  ])(
    "says in %s of when a picture is that was sent again",
    (language, text) => {
      applyLanguage(language);
      const detail = "2026-12-24T14:05:00+00:00";

      expect(row({ cause: "resent", detail }).sentence).toBe(text);
    }
  );
});

describe("a rule", () => {
  it.each([
    [
      "en",
      "the rule “Laundry” started",
      "the rule “Laundry” was over",
      "what it showed for a while was over",
    ],
    [
      "de",
      "die Regel „Laundry“ begonnen hat",
      "die Regel „Laundry“ zu Ende war",
      "zu Ende war, was es vorübergehend gezeigt hat",
    ],
    [
      "pl",
      "rozpoczęła się reguła „Laundry”",
      "zakończyła się reguła „Laundry”",
      "zakończyło się to, co pokazywał tymczasowo",
    ],
  ])(
    "is named in %s, and its end is told without a name too",
    (language, started, ended, unnamed) => {
      applyLanguage(language);
      const sentence = (cause: SendCause, detail: string | null): string =>
        row({ cause, detail }).sentence;

      expect(sentence("rule", "Laundry")).toContain(started);
      expect(sentence("rule_ended", "Laundry")).toContain(ended);
      expect(sentence("rule_ended", null)).toContain(unnamed);
    }
  );
});

describe("a rule that moves the list", () => {
  it.each([
    [
      "en",
      "Updated because the rule “Button” went to the next dashboard",
      "Updated because the rule “Button” went to the previous dashboard",
      "Updated because a rule went to the next dashboard",
      "Updated because a rule went to the previous dashboard",
    ],
    [
      "de",
      "Aktualisiert, weil die Regel „Button“ zum nächsten Dashboard gewechselt hat",
      "Aktualisiert, weil die Regel „Button“ zum vorherigen Dashboard gewechselt hat",
      "Aktualisiert, weil eine Regel zum nächsten Dashboard gewechselt hat",
      "Aktualisiert, weil eine Regel zum vorherigen Dashboard gewechselt hat",
    ],
  ])(
    "is named in %s, or told without a name",
    (language, on, back, unnamedOn, unnamedBack) => {
      applyLanguage(language);
      const sentence = (cause: SendCause, detail: string | null): string =>
        row({ cause, detail }).sentence;

      expect(sentence("next", "Button")).toBe(on);
      expect(sentence("previous", "Button")).toBe(back);
      expect(sentence("next", null)).toBe(unnamedOn);
      expect(sentence("previous", null)).toBe(unnamedBack);
    }
  );
});

describe("what became of a send", () => {
  const TEXTS: Record<SendResult, string> = {
    sending: "Being sent because Outside temperature changed",
    queued:
      "Sent because Outside temperature changed. " +
      "The display is asleep and gets it when it wakes up",
    delivered: "Updated because Outside temperature changed",
    unconfirmed:
      "Sent because Outside temperature changed. " +
      "OpenDisplay does not report whether it arrived",
    unchanged: "Not sent: the picture is the same",
    replaced: "Not sent: a newer picture took its place",
    dropped: "Did not reach the display: Studio does not know why",
    failed: "Failed: Studio does not know why",
    cancelled: "Stopped before it was sent",
    paused: "Not sent: the display is paused",
  };

  it.each(Object.entries(TEXTS))("is said for %s", (result, text) => {
    expect(row({ result: result as SendResult }).sentence).toBe(text);
  });

  it.each(Object.entries(FAILURES))("tells the failure %s", (reason, why) => {
    const failed = row({ result: "failed", reason: reason as SendFailure });

    expect(failed.sentence).toBe(`Failed: ${why}`);
    expect(failed.note).toBe("Tried because Outside temperature changed");
  });

  it("quotes what OpenDisplay said", () => {
    expect(
      row({ result: "failed", reason: "display_failed", words: "No route" })
        .sentence
    ).toBe("Failed: OpenDisplay says “No route”");
  });

  it("tells why a waiting picture was lost, or the same one not sent", () => {
    const sentence = (values: Partial<LastSend>) => row(values).sentence;

    expect(sentence({ result: "dropped", reason: "expired" })).toBe(
      "Did not reach the display: it did not wake up in time"
    );
    expect(sentence({ result: "unchanged", reason: "already_waiting" })).toBe(
      "Not sent: the same picture was already waiting for the display"
    );
    expect(
      sentence({ result: "cancelled", reason: "home_assistant_stopped" })
    ).toBe("Stopped before it was sent: Home Assistant was stopped");
  });
});

describe("words that this page does not know", () => {
  const unknown = "from_the_future" as never;

  it("leave a plain sentence", () => {
    expect(row({ cause: unknown }).sentence).toBe("Updated");
    expect(row({ result: unknown }).sentence).toBe(
      "Studio does not know what became of it"
    );
    expect(row({ result: "failed", reason: unknown, cause: unknown })).toEqual({
      time: "18:01",
      dashboard: "Weather",
      sentence: "Failed: Studio does not know why",
      note: "",
    });
  });

  it("are not looked up in what every object has", () => {
    const inherited = "constructor" as never;

    expect(row({ cause: inherited }).sentence).toBe("Updated");
    expect(row({ result: inherited }).sentence).toBe(
      "Studio does not know what became of it"
    );
  });
});

describe("the time", () => {
  it("is when it ended, or began if it goes on", () => {
    expect(row().time).toBe("18:01");
    expect(row({ result: "sending", endedAt: null }).time).toBe("18:00");
  });

  it("says since when a picture waited that arrived much later", () => {
    const at = "2026-12-24T14:20:00Z";

    expect(row({ at }).note).toBe("Waited since 14:20");
    expect(row({ at, result: "dropped", reason: "expired" }).note).toBe(
      "Waited since 14:20. Tried because Outside temperature changed"
    );
    expect(row().note).toBe("");
  });

  it("of sends that count together goes with how many they are", () => {
    const at = "2026-12-24T12:05:00Z";
    const unchanged = { at, result: "unchanged", count: 12 } as const;

    expect(row(unchanged)).toMatchObject({
      time: "18:01",
      note: "12 times since 12:05, last because Outside temperature changed",
    });
    expect(row({ ...unchanged, cause: "new" as never }).note).toBe(
      "12 times since 12:05"
    );
  });
});

describe("the order", () => {
  const ids = (sends: Array<Partial<LastSend>>) =>
    newestFirst(sends.map(sendWith)).map(({ id }) => id);

  it("is that of the time shown, so an arrival is above what ended before", () => {
    const asked = "2026-12-24T10:20:00Z";
    const sent = "2026-12-24T10:00:00Z";
    const again = { id: "again", at: asked, endedAt: asked };
    const arrived = "2026-12-24T10:40:00Z";

    expect(ids([again, { id: "asleep", at: sent, endedAt: null }])).toEqual([
      "again",
      "asleep",
    ]);
    expect(ids([again, { id: "asleep", at: sent, endedAt: arrived }])).toEqual([
      "asleep",
      "again",
    ]);
  });

  it("takes the last end of those that count together", () => {
    const at = "2026-12-24T09:00:00Z";
    const counted = { id: "counted", at, endedAt: "2026-12-24T12:00:00Z" };
    const single = { id: "single", at: "2026-12-24T10:00:00Z" };

    expect(
      ids([{ ...single, endedAt: "2026-12-24T11:00:00Z" }, counted])
    ).toEqual(["counted", "single"]);
  });

  it("stays for equal times, and one without a time comes last", () => {
    const none = { id: "none", at: "", endedAt: null };

    expect(ids([none, { id: "a" }, { id: "b" }, { id: "c" }])).toEqual([
      "a",
      "b",
      "c",
      "none",
    ]);
  });
});

describe("what was sent", () => {
  it("is named as it was, or said in words", () => {
    const named = (values: Partial<LastSend>) => row(values).dashboard;

    expect(named({ dashboardId: "" })).toBe("Weather");
    expect(named({ dashboardName: "" })).toBe("A deleted dashboard");
    expect(
      named({ dashboardId: "", dashboardName: "", cause: "orientation_card" })
    ).toBe("The card with the numbers");
  });
});

describe("in other languages", () => {
  it.each([
    [
      "de",
      "Aktualisiert, weil sich Outside temperature geändert hat",
      "12-mal seit 12:05, zuletzt, weil der letzte Versuch fehlgeschlagen ist",
    ],
    [
      "pl",
      "Zaktualizowano, ponieważ zmieniła się encja Outside temperature",
      "12 razy od 12:05, ostatnio dlatego, że ostatnia próba się nie powiodła",
    ],
  ])("they are whole sentences in %s", (language, updated, often) => {
    applyLanguage(language);

    expect(row().sentence).toBe(updated);
    expect(
      row({
        at: "2026-12-24T12:05:00Z",
        cause: "retry",
        result: "failed",
        count: 12,
      }).note
    ).toBe(often);
  });
});

describe("pictures that are gone", () => {
  const noteFor = (...pictures: Array<SentPictureState | null>): string =>
    goneNote(pictures.map((picture) => sendWith({ picture })));
  const GONE = "Older pictures are no longer there.";

  it("are told of once for all sends", () => {
    expect(noteFor("kept", "no_room", "no_room")).toBe(
      `${GONE} Studio keeps only the latest ones.`
    );
    expect(noteFor("restarted", "kept", "restarted")).toBe(
      `${GONE} Studio keeps pictures only until Home Assistant restarts.`
    );
    expect(noteFor("restarted", "no_room")).toBe(
      `${GONE} Studio keeps only the latest ones, and only until Home Assistant restarts.`
    );
  });

  it("are not told of if none is missed", () => {
    expect(noteFor("kept", null)).toBe("");
    expect(noteFor("magic" as never)).toBe("");
  });

  it("leave the rows as they are", () => {
    expect(row({ picture: "no_room" }).note).toBe("");
  });
});
