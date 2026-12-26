import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GuideNews } from "./guide-session";
import { applyLanguage } from "./i18n";
import { plainText } from "./package-results";
import { PackageWork } from "./package-work";
import { questionText, reviewText } from "./package-texts";
import { strings } from "./strings";
import type {
  HomeAssistant,
  InstalledCatalog,
  PackageReplaced,
  PackageReview,
  WidgetCatalog,
  WidgetDefinition,
} from "./types";

type Message = Record<string, unknown> & { type: string };
type Answer = (message: Message) => unknown;

const REVIEW = "opendisplay_studio/review_widget_package";
const INSTALL = "opendisplay_studio/install_widget_package";
const REMOVE = "opendisplay_studio/remove_widget_package";

const review = (changes: Partial<PackageReview> = {}): PackageReview => ({
  digest: "digest of the file",
  id: "washing-machine",
  name: "Washing machine",
  version: "1.2.0",
  author: "Jane Doe",
  description: "Says when it is done.",
  preview: null,
  replaces: null,
  ...changes,
});

const replaced = (changes: Partial<PackageReplaced> = {}): PackageReplaced => ({
  version: "1.1.0",
  author: "Jane Doe",
  change: "newer",
  fingerprint: "what was there",
  isCheckout: false,
  usedBy: [],
  ...changes,
});

const catalog = (
  changes: Partial<InstalledCatalog> = {}
): InstalledCatalog => ({
  id: "washing-machine",
  widgetsRevision: "2",
  dashboards: [],
  brokenDashboards: [],
  widgets: [],
  widgetErrors: [],
  ...changes,
});

const broken = (id: string, name: string) => ({
  id,
  name,
  updatedAt: "",
  error: "",
});

/** The refusal of the backend, as Home Assistant hands it on. */
const refusal = (code: unknown, details?: Record<string, unknown>) => ({
  code,
  message: "in the words of the backend",
  ...(details && { translation_placeholders: details }),
});

/** A ZIP file that counts how often it is read. */
class CountedFile extends File {
  public reads = 0;

  public override arrayBuffer(): Promise<ArrayBuffer> {
    this.reads += 1;
    return super.arrayBuffer();
  }
}

const zip = (name = "washing.zip") => new CountedFile(["PK bytes"], name);

/** A panel with a backend that gives these answers one after the other. */
const panel = (...answers: Answer[]) => {
  const sent: Message[] = [];
  const news: GuideNews[] = [];
  const shown: WidgetCatalog[] = [];
  const looks = { atPackages: true };
  const hass = {
    language: "en",
    callWS: async (message: Message) => {
      sent.push(message);
      const answer = answers.shift();
      if (!answer) throw new Error(`Nobody expected ${message.type}`);
      return answer(message);
    },
  } as unknown as HomeAssistant;
  const work = new PackageWork({
    hass: () => hass,
    load: async (ask) => {
      const answer = await ask();
      shown.push(answer);
      return answer;
    },
    lists: () =>
      catalog({
        brokenDashboards: [broken("old", "Broken long ago")],
        widgetErrors: [{ folder: "old", message: "", origin: "user" }],
      }),
    isLooking: () => looks.atPackages,
    tell: (told) => news.push(told),
    withdraw: (told) => news.splice(news.indexOf(told), 1),
    changed: () => {},
  });
  return { work, sent, news, shown, looks };
};

const refuses =
  (code: unknown, details?: Record<string, unknown>): Answer =>
  () => {
    throw refusal(code, details);
  };

const said = (work: PackageWork): string => {
  const { result } = work.state;
  return result ? plainText(result) : "";
};

const PACKAGE = { folder: "washing_machine", name: "Washing machine" };

describe("adding a package", () => {
  it("reads the file once and sends the same bytes twice", async () => {
    const file = zip();
    const { work, sent } = panel(
      () => review(),
      () => catalog()
    );

    await work.add([file]);
    await work.confirm();

    expect(file.reads).toBe(1);
    expect(sent.map(({ type }) => type)).toEqual([REVIEW, INSTALL]);
    expect(sent[0].data).toBe(btoa("PK bytes"));
    expect(sent[1]).toMatchObject({
      data: sent[0].data,
      digest: "digest of the file",
      replaces: null,
      accept_broken: false,
    });
    expect(work.state.result?.type).toBe("success");
    expect(said(work)).toContain("“Washing machine” is installed.");
  });

  it("asks first, and a question that is closed sends nothing", async () => {
    const { work, sent } = panel(() => review());

    await work.add([zip()]);
    expect(work.state.question?.kind).toBe("install");
    work.close();
    await work.confirm();

    expect(work.state.question).toBeUndefined();
    expect(sent).toHaveLength(1);
  });

  it("sends the fingerprint of what the review saw", async () => {
    const { work, sent } = panel(
      () => review({ replaces: replaced() }),
      () => catalog()
    );

    await work.add([zip()]);
    await work.confirm();

    expect(sent[1].replaces).toBe("what was there");
    expect(said(work)).toContain("updated");
  });

  it.each([
    [[zip("notes.txt")], "is not a .zip file"],
    [[zip("a.zip"), zip("b.zip")], "one package at a time"],
    [[new File([new Uint8Array(2 * 1024 * 1024 + 1)], "a.zip")], "2 MB"],
  ])("refuses a wrong choice before it reads it", async (files, text) => {
    const { work, sent } = panel();

    await work.add(files);

    expect(said(work)).toContain(text);
    expect(sent).toEqual([]);
  });

  it("does nothing for a second click", async () => {
    let finish = (): void => {};
    const { work, sent } = panel(
      () => review(),
      () => new Promise((resolve) => (finish = () => resolve(catalog())))
    );
    await work.add([zip()]);

    const first = work.confirm();
    await work.confirm();
    await work.add([zip()]);
    work.askToRemove(PACKAGE);
    expect(work.state).toMatchObject({ isWorking: true, isClosed: false });
    finish();
    await first;

    expect(sent.map(({ type }) => type)).toEqual([REVIEW, INSTALL]);
    expect(work.state).toMatchObject({ isWorking: false });
  });

  it("goes on when its dialog is closed, and tells it elsewhere", async () => {
    let finish = (): void => {};
    const { work, news, looks } = panel(
      () => review(),
      () => new Promise((resolve) => (finish = () => resolve(catalog())))
    );
    await work.add([zip()]);
    const done = work.confirm();
    work.close();
    expect(work.state).toMatchObject({ isWorking: true, isClosed: true });
    looks.atPackages = false;
    finish();
    await done;

    expect(news).toHaveLength(1);
    expect(news[0].text).toContain("“Washing machine” is installed.");
    expect(work.state.result).toBeUndefined();
  });

  it("takes back that it has a question once that is answered", async () => {
    const { work, news, looks } = panel(
      () => review(),
      refuses("dashboards_would_break", {
        dashboards: [{ id: "k", name: "Kitchen" }],
      }),
      () => catalog()
    );
    await work.add([zip()]);
    looks.atPackages = false;
    await work.confirm();
    expect(news.map(({ type }) => type)).toEqual(["info"]);

    work.close();

    expect(news).toEqual([]);
  });

  it("tells a file that cannot be read from an answer that is missing", async () => {
    const file = zip();
    file.arrayBuffer = () => Promise.reject(new DOMException("gone"));
    const { work, sent } = panel();

    await work.add([file]);

    const { unreadable, noAnswer } = strings.settings.widgets.packages;
    expect(said(work)).toContain(unreadable);
    expect(said(work)).not.toContain(noAnswer);
    expect(work.state.isReading).toBe(false);
    expect(sent).toEqual([]);
  });

  it("shows what broke from the answer, and nothing that was broken before", async () => {
    const { work } = panel(
      () => review(),
      refuses("dashboards_would_break", {
        dashboards: [{ id: "k", name: "Kitchen" }],
        templates: [{ id: "t", name: "Header" }],
        widgets: [{ id: "w", name: "Dryer" }],
      }),
      () =>
        catalog({
          brokenDashboards: [
            broken("old", "Broken long ago"),
            broken("h", "Hall"),
          ],
          widgetErrors: [
            { folder: "old", message: "", origin: "user" },
            { folder: "dryer", message: "", origin: "user" },
          ],
        })
    );

    await work.add([zip()]);
    await work.confirm();
    expect(work.state.question).toMatchObject({
      kind: "breaks",
      losses: {
        dashboards: ["Kitchen"],
        templates: ["Header"],
        widgets: ["Dryer"],
      },
    });
    await work.confirm();

    expect(work.state.result?.type).toBe("warning");
    expect(said(work)).toContain("Hall");
    expect(said(work)).toContain("dryer");
    expect(said(work)).not.toContain("Kitchen");
    expect(said(work)).not.toContain("long ago");
  });

  it("sends the yes to the second question with the same bytes", async () => {
    const { work, sent } = panel(
      () => review(),
      refuses("dashboards_would_break", { templates: [], widgets: [] }),
      () => catalog()
    );
    await work.add([zip()]);
    await work.confirm();
    await work.confirm();

    expect(sent[2]).toMatchObject({
      data: sent[0].data,
      digest: "digest of the file",
      accept_broken: true,
    });
  });

  it("shows a new review when another window was faster", async () => {
    const file = zip();
    const { work, sent } = panel(
      () => review(),
      refuses("changed_installed"),
      () => review({ replaces: replaced({ fingerprint: "newer" }) }),
      () => catalog()
    );
    await work.add([file]);
    await work.confirm();

    expect(work.state.question).toMatchObject({
      kind: "install",
      isAgain: true,
      review: { replaces: { fingerprint: "newer" } },
    });
    await work.confirm();
    expect(sent.at(-1)?.replaces).toBe("newer");
    expect(file.reads).toBe(1);
  });
});

describe("removing a package", () => {
  it("asks, and asks again when something needs it", async () => {
    const { work, sent } = panel(
      refuses("package_in_use", {
        usedBy: [{ id: "k", name: "Kitchen" }],
        templates: [],
        widgets: [],
      }),
      () => catalog()
    );

    work.askToRemove(PACKAGE);
    expect(sent).toEqual([]);
    await work.confirm();
    expect(work.state.question).toMatchObject({
      kind: "in-use",
      losses: { dashboards: ["Kitchen"], templates: [], widgets: [] },
    });
    await work.confirm();

    expect(
      sent.map(({ type, folder, force }) => [type, folder, force])
    ).toEqual([
      [REMOVE, "washing_machine", false],
      [REMOVE, "washing_machine", true],
    ]);
    expect(said(work)).toContain("“Washing machine” is removed.");
  });
});

describe("removing one that an integration brings too", () => {
  const texts = () => strings.settings.widgets.packages;
  const inUse = (takesOver: boolean) =>
    refuses("package_in_use", {
      usedBy: [{ id: "k", name: "Kitchen" }],
      templates: [],
      widgets: [],
      integration: "Acme Solar",
      takesOver,
    });

  it.each([true, false])(
    "does not promise that it can be added again, whether it loads or not: %s",
    async (takesOver) => {
      const { work } = panel(inUse(takesOver));
      work.askToRemove(PACKAGE);
      await work.confirm();

      const { question } = work.state;
      expect(question).toBeDefined();
      const note = question ? questionText(question).note : undefined;
      const text = takesOver ? texts().inUseTakenOver : texts().inUseBlocked;
      expect(note).toBe(text("Acme Solar"));
      expect(note).toContain("cannot add the package again");
      expect(note).not.toContain("until you add");
    }
  );

  it("says that the one of the integration takes its place", async () => {
    const widget = {
      id: "washing-machine",
      origin: "acme_solar",
      originName: "Acme Solar",
    } as WidgetDefinition;
    const { work } = panel(() => catalog({ widgets: [widget] }));
    work.askToRemove(PACKAGE);
    await work.confirm();

    expect(work.state.result?.type).toBe("success");
    expect(work.state.result?.details).toEqual([
      texts().takenOver("Acme Solar"),
    ]);
  });

  it("names the way out when the other one hangs", async () => {
    const { work } = panel(
      refuses("load_failed", { integration: "Acme Solar" }),
      refuses("load_failed")
    );
    const said = [];
    for (let time = 0; time < 2; time += 1) {
      work.askToRemove(PACKAGE);
      await work.confirm();
      expect(work.state.result?.type).toBe("error");
      expect(work.state.result?.reason).toBe("in the words of the backend");
      said.push(work.state.result?.details.join());
    }

    expect(said).toEqual([
      texts().successorHangs("Acme Solar"),
      texts().removalNotChecked,
    ]);
    expect(said[0]).toContain("Disable the integration");
  });
});

/** Every code of the backend that is no question, and whether its own reason is shown. */
const FAILURES: Array<[code: string, reason: boolean]> = [
  ["invalid_package", true],
  ["package_too_large", true],
  ["several_packages", true],
  ["needs_newer_studio", true],
  ["reserved_id", false],
  ["changed_upload", false],
  ["is_checkout", false],
  ["load_failed", true],
  ["not_found", false],
  ["write_failed", true],
];

describe.each(["en", "de"])("the texts in %s", (language) => {
  beforeEach(() => applyLanguage(language));
  afterEach(() => applyLanguage("en"));

  it.each(FAILURES)("tell what %s means", async (code, hasReason) => {
    const { work } = panel(() => review(), refuses(code));
    await work.add([zip()]);
    await work.confirm();

    const { result } = work.state;
    expect(result?.type).toBe("error");
    expect(result?.details).toEqual([
      strings.settings.widgets.packages.errors[code],
    ]);
    expect(result?.reason).toBe(
      hasReason ? "in the words of the backend" : undefined
    );
  });

  it("tell what a refused file is", async () => {
    const { work } = panel(refuses("reserved_id"));

    await work.add([zip()]);

    expect(said(work)).toContain("washing.zip");
    expect(work.state.question).toBeUndefined();
  });

  it("name the integration that brings a widget", async () => {
    const answer = refuses("provided_id", { integration: "Acme Solar" });
    const { work } = panel(answer, () => review(), answer);

    await work.add([zip()]);
    const ofReview = work.state.result;
    await work.add([zip()]);
    await work.confirm();

    for (const result of [ofReview, work.state.result]) {
      expect(result?.type).toBe("error");
      expect(result?.reason).toBeUndefined();
      expect(result?.details.join()).toContain("Acme Solar");
    }
  });

  it("show the words of the backend for a code nobody knows", async () => {
    const { work } = panel(() => review(), refuses("from_the_future"));
    await work.add([zip()]);
    await work.confirm();

    expect(said(work)).toContain("in the words of the backend");
  });

  it("promise nothing when the backend does not say what happened", async () => {
    const text = strings.settings.widgets.packages;
    const { work } = panel(() => review(), refuses("unknown_error"));
    await work.add([zip()]);
    await work.confirm();
    expect(work.state.result?.type).toBe("warning");
    expect(said(work)).toContain(text.maybeInstalled("Washing machine"));
    expect(said(work)).toContain("in the words of the backend");
    expect(said(work)).not.toContain(text.connectionLost);
  });

  // The folder can be gone already when the disk refuses the rest.
  it.each(["unknown_error", "write_failed"])(
    "promise nothing about a removal after %s",
    async (code) => {
      const text = strings.settings.widgets.packages;
      const { work } = panel(refuses(code));
      work.askToRemove(PACKAGE);
      await work.confirm();
      expect(said(work)).toContain(text.maybeRemoved("Washing machine"));
      expect(said(work)).not.toContain(text.notRemoved("Washing machine"));
    }
  );

  it.each([
    [
      { folder: "slow_one", seconds: 60 },
      ["/config/opendisplay_studio/widgets/slow_one", "60"],
    ],
    [{ seconds: 60 }, ["Home Assistant", "60"]],
    [{ folder: "washing_machine", reason: "no such module" }, ["no such"]],
    [undefined, ["in the words of the backend"]],
  ])(
    "say that a package is installed and not loaded, with %o",
    async (details, parts) => {
      const { work } = panel(() => review(), refuses("not_reloaded", details));
      await work.add([zip()]);
      await work.confirm();

      const text = strings.settings.widgets.packages;
      expect(work.state.result?.type).toBe("warning");
      expect(said(work)).toContain(text.installedNotLoaded("Washing machine"));
      expect(said(work)).not.toContain(text.notInstalled("Washing machine"));
      for (const part of parts) expect(said(work)).toContain(part);
    }
  );

  it("say that a package is removed and still loaded", async () => {
    const { work } = panel(refuses("not_reloaded"));
    work.askToRemove(PACKAGE);
    await work.confirm();

    const text = strings.settings.widgets.packages;
    expect(work.state.result?.type).toBe("warning");
    expect(said(work)).toContain(text.removedNotLoaded("Washing machine"));
  });

  it("do not guess after the connection was lost", async () => {
    const { work } = panel(() => review(), refuses(3));
    await work.add([zip()]);
    await work.confirm();

    const text = strings.settings.widgets.packages;
    expect(work.state.result?.type).toBe("warning");
    expect(said(work)).toContain(text.maybeInstalled("Washing machine"));
  });

  it("have a title, a button and a note for each kind of change", () => {
    const text = strings.settings.widgets.packages;
    const of = (replaces: PackageReplaced | null) =>
      reviewText(review({ replaces }));

    expect(of(null)).toEqual({
      heading: text.installTitle,
      confirm: text.install,
    });
    expect(of(replaced())).toEqual({
      heading: text.updateTitle,
      confirm: text.update,
    });
    expect(of(replaced({ change: "older", version: "1.3.0" }))).toEqual({
      heading: text.olderTitle,
      confirm: text.installOlder,
      note: text.olderNote("1.3.0"),
    });
    expect(of(replaced({ change: "same" }))).toEqual({
      heading: text.replaceTitle,
      confirm: text.replace,
      note: text.sameNote,
    });
    expect(of(replaced({ change: "unknown", version: null }))).toEqual({
      heading: text.replaceTitle,
      confirm: text.replace,
      note: text.unknownNote,
    });
    expect(of(replaced({ change: "identical" }))).toEqual({
      heading: text.identicalTitle,
      note: text.identicalNote,
    });
    expect(of(replaced({ isCheckout: true }))).toEqual({
      heading: text.checkoutTitle,
      note: text.checkoutNote(
        "/config/opendisplay_studio/widgets/washing_machine"
      ),
    });
  });

  it("never sound as if Studio had checked a package", () => {
    const { trust, trustBody } = strings.settings.widgets.packages;
    expect(`${trust} ${trustBody}`).toMatch(
      language === "en" ? /cannot check/ : /kann nicht prüfen/
    );
  });
});
