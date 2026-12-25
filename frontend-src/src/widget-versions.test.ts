import { describe, expect, it } from "vitest";
import { copyItems } from "./clipboard";
import { setWidgetOptions, setWidgetPicks } from "./dashboard-ops";
import { dashboardWith, containerItem, widgetItem } from "./test-support";
import { loadWidgetDefinitions } from "./widget-definitions";
import { allItems } from "./tree";
import type {
  Dashboard,
  MigratedWidget,
  WidgetConfig,
  WidgetDefinition,
  WidgetItem,
} from "./types";
import { MAX_WIDGETS_PER_REQUEST, WidgetVersions } from "./widget-versions";

const [template] = loadWidgetDefinitions();

const definition = (version: string, id = "notice"): WidgetDefinition => ({
  ...template,
  id,
  version,
});

const notice = (
  id: string,
  version = "1.0.0",
  options: WidgetConfig["options"] = { message: id }
): WidgetItem => ({
  ...widgetItem(id),
  widget: { type: "notice", version, sources: {}, options },
});

const configs = (dashboard: Dashboard): WidgetConfig[] =>
  allItems(dashboard.items).flatMap((item) =>
    item.kind === "widget" ? [item.widget] : []
  );

/** A backend with version `version`, which calls the option `headline` from 2.0.0 on. */
const backend = (version = "2.0.0") => {
  const asked: WidgetConfig[][] = [];
  const migrate = (widgets: WidgetConfig[]): Promise<MigratedWidget[]> => {
    asked.push(widgets);
    return Promise.resolve(
      widgets.map((widget): MigratedWidget => {
        const { message } = widget.options;
        if (message === "bad") return { widget, error: "it failed" };
        return {
          widget: { ...widget, version, options: { headline: message } },
        };
      })
    );
  };
  return { asked, migrate };
};

/** The versions a panel knows after a reload that brought 2.0.0 in place of 1.0.0. */
const reloaded = (): WidgetVersions => {
  const versions = new WidgetVersions();
  versions.useCatalog([definition("1.0.0")]);
  versions.useCatalog([definition("2.0.0")]);
  return versions;
};

const headline = (text: string) => ({
  type: "notice",
  version: "2.0.0",
  sources: {},
  options: { headline: text },
});

describe("WidgetVersions", () => {
  it("converts widgets at any depth and leaves everything else as it is", async () => {
    const versions = reloaded();
    const other = { ...widgetItem("other") };
    const open = dashboardWith([
      containerItem("box", [notice("inside")]),
      other,
      notice("outside"),
    ]);
    const before = structuredClone(open);

    await versions.ask(versions.unasked([open]), backend().migrate);
    const converted = versions.convert(open);

    expect(configs(converted)).toEqual([
      headline("inside"),
      other.widget,
      headline("outside"),
    ]);
    expect(converted.items[1]).toBe(other);
    expect(open).toEqual(before);
    const withoutWidgets = (dashboard: Dashboard) =>
      allItems(dashboard.items).map(({ id, name }) => ({ id, name }));
    expect(withoutWidgets(converted)).toEqual(withoutWidgets(open));
  });

  it("gives each of two identical widgets a form of its own", async () => {
    const versions = reloaded();
    const same = { message: "Door open" };
    const open = dashboardWith([
      notice("first", "1.0.0", same),
      notice("second", "1.0.0", same),
    ]);
    await versions.ask(versions.unasked([open]), backend().migrate);
    // As the editor does for an edit. Such a copy keeps that two items share an object.
    const edited = structuredClone(versions.convert(open));
    const picks = [{ entityId: "sensor.hall" }];

    setWidgetOptions(edited, "first", { headline: "Window open" });
    setWidgetPicks(edited, "first", "values", picks);

    expect(configs(edited)).toEqual([
      { ...headline("Window open"), sources: { values: picks } },
      headline("Door open"),
    ]);
    expect(configs(versions.convert(open))).toEqual([
      headline("Door open"),
      headline("Door open"),
    ]);
  });

  it("keeps the same object when there is nothing to convert", () => {
    const versions = reloaded();
    const open = dashboardWith([
      notice("new", "2.0.0"),
      containerItem("box", [widgetItem("missing package")]),
    ]);

    expect(versions.unasked([open])).toEqual([]);
    expect(versions.convert(open)).toBe(open);
  });

  it("asks once for the same widget in several steps", async () => {
    const { asked, migrate } = backend();
    const versions = reloaded();
    const steps = [
      dashboardWith([notice("a")]),
      dashboardWith([notice("a"), notice("b")]),
    ];

    const asking = versions.ask(versions.unasked(steps), migrate);
    expect(versions.unasked(steps)).toEqual([]);
    await asking;

    expect(asked).toEqual([[notice("a").widget, notice("b").widget]]);
    expect(versions.unasked(steps)).toEqual([]);
    expect(steps.map((step) => configs(versions.convert(step)))).toEqual([
      [headline("a")],
      [headline("a"), headline("b")],
    ]);
  });

  it("leaves a widget edited meanwhile as it is and asks for it again", async () => {
    const versions = reloaded();
    const { migrate } = backend();
    const asking = versions.ask(
      versions.unasked([dashboardWith([notice("a")])]),
      migrate
    );
    const edited = dashboardWith([
      notice("a", "1.0.0", { message: "typed meanwhile" }),
    ]);
    await asking;

    expect(versions.convert(edited)).toBe(edited);
    const again = versions.unasked([edited]);
    expect(again).toHaveLength(1);
    await versions.ask(again, migrate);
    expect(configs(versions.convert(edited))).toEqual([
      headline("typed meanwhile"),
    ]);
  });

  it("keeps a widget that cannot be converted, and does not ask forever", async () => {
    const versions = reloaded();
    const open = dashboardWith([notice("bad"), notice("good")]);

    await versions.ask(versions.unasked([open]), backend().migrate);

    expect(configs(versions.convert(open))).toEqual([
      notice("bad").widget,
      headline("good"),
    ]);
    expect(versions.unasked([open])).toEqual([]);
    expect(versions.failure(open)).toBe("it failed");
    expect(versions.failure(dashboardWith([notice("good")]))).toBeUndefined();
  });

  it("asks again after the next reload", async () => {
    const versions = reloaded();
    const open = dashboardWith([notice("bad")]);
    await versions.ask(versions.unasked([open]), backend().migrate);

    versions.useCatalog([definition("2.0.0")]);

    expect(versions.unasked([open])).toHaveLength(1);
    expect(versions.failure(open)).toBeUndefined();
  });

  it("drops an answer that comes after another reload", async () => {
    const versions = reloaded();
    const open = dashboardWith([notice("a")]);
    const asking = versions.ask(versions.unasked([open]), backend().migrate);
    versions.useCatalog([definition("2.0.0")]);
    await asking;

    expect(versions.convert(open)).toBe(open);
    expect(versions.unasked([open])).toHaveLength(1);
  });

  it("does not take a version that the panel does not know yet", async () => {
    const versions = reloaded();
    const open = dashboardWith([notice("a")]);

    await versions.ask(versions.unasked([open]), backend("3.0.0").migrate);

    expect(versions.convert(open)).toBe(open);
  });

  it("does not ask again for what got no answer until it is edited", async () => {
    const versions = reloaded();
    const open = dashboardWith([notice("a")]);
    const lost = () => Promise.reject(new Error("Connection lost"));

    expect(await versions.ask(versions.unasked([open]), lost)).toBe(false);

    expect(versions.convert(open)).toBe(open);
    expect(versions.unasked([open])).toEqual([]);
    expect(versions.unasked([dashboardWith([notice("b")])])).toHaveLength(1);
  });

  it.each([0, 1, 2])(
    "uses the answers that arrived when part %i fails",
    async (failing) => {
      const versions = reloaded();
      const { asked, migrate } = backend();
      const names = Array.from(
        { length: 2 * MAX_WIDGETS_PER_REQUEST + 1 },
        (_, index) => `n${index}`
      );
      const open = dashboardWith(names.map((name) => notice(name)));
      const failingOnce = (widgets: WidgetConfig[]) => {
        const answer = migrate(widgets);
        return asked.length - 1 === failing
          ? Promise.reject(new Error("Connection lost"))
          : answer;
      };

      const isAnswered = await versions.ask(
        versions.unasked([open]),
        failingOnce
      );

      expect(isAnswered).toBe(false);
      expect(asked).toHaveLength(3);
      const isLost = (index: number) =>
        Math.floor(index / MAX_WIDGETS_PER_REQUEST) === failing;
      expect(configs(versions.convert(open))).toEqual(
        names.map((name, index) =>
          isLost(index) ? notice(name).widget : headline(name)
        )
      );
    }
  );

  it("asks in parts that the backend accepts", async () => {
    const versions = reloaded();
    const { asked, migrate } = backend();
    const count = MAX_WIDGETS_PER_REQUEST + 1;
    const open = dashboardWith(
      Array.from({ length: count }, (_, index) => notice(`n${index}`))
    );

    await versions.ask(versions.unasked([open]), migrate);

    expect(asked.map((widgets) => widgets.length)).toEqual([count - 1, 1]);
    expect(configs(versions.convert(open)).at(-1)).toEqual(
      headline(`n${count - 1}`)
    );
  });

  it("converts what was copied", async () => {
    const versions = reloaded();
    const copied = copyItems(dashboardWith([notice("a")]), ["a"]);

    expect(versions.outdated([copied])).toEqual([notice("a").widget]);
    await versions.ask(versions.outdated([copied]), backend().migrate);

    expect(versions.outdated([copied])).toEqual([]);
    expect(versions.convert(copied).items[0]).toMatchObject({
      id: "a",
      widget: headline("a"),
    });
  });

  it("describes a widget by the version whose form it has", () => {
    const versions = new WidgetVersions();
    const first = definition("1.0.0");
    const second = definition("2.0.0");
    versions.useCatalog([first]);
    versions.useCatalog([second]);

    expect(versions.definitionOf(notice("a").widget)).toBe(first);
    expect(versions.definitionOf(notice("a", "2.0.0").widget)).toBe(second);
    versions.useCatalog([]);
    expect(versions.definitionOf(notice("a").widget)).toBeUndefined();
  });

  it("does not describe a widget of a version that it never saw", () => {
    const versions = new WidgetVersions();
    versions.useCatalog([definition("2.0.0")]);

    expect(versions.definitionOf(notice("a").widget)).toBeUndefined();
  });
});
