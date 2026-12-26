# Inklet specification

Status: Part 1 describes Studio 0.3.0 at commit `6b03815`. Part 2, the future specification, is
empty.

> **Inklet** is the working name for a Studio widget, always written with a capital I so that it
> is easy to find and replace. Code, file names and `widget.yml` keep the word `widget`.

Part 1 was extracted from the code, which is the truth when it and this page differ. Paths without
a folder are in `custom_components/opendisplay_studio/`. Statements marked *(tested)* were checked
by running the code for this page; the rest were read from it.

- [Part 1: Current specification](#part-1-current-specification)
- [Where the docs and the code disagree](#where-the-docs-and-the-code-disagree)
- [Part 2: Future Inklet specification](#part-2-future-inklet-specification)

---

## Part 1: Current specification

### What an Inklet is

An Inklet is a package folder that turns Home Assistant data into OpenDisplay Language (ODL)
elements inside a rectangular frame. The user picks **what** to show (its *sources*) and **how** it
looks (its *options*). The Inklet decides the layout. It produces ordinary ODL, so preview, Media
Source and device output share one path. An Inklet cannot draw anything ODL cannot.

From package to picture:

1. **Load.** [`WidgetRegistry`][registry] reads every package once at setup, and again on reload.
2. **Offer.** The panel gets each manifest, with labels in the user's language, from `bootstrap`.
3. **Place.** Dropping an Inklet from the Library stores an item with empty sources and default
   options.
4. **Validate.** On save, preview, send, at startup and after a reload, the stored item is checked against the
   manifest.
5. **Plan.** For every visible Inklet, the compiler registers one data request per pick.
6. **Resolve.** Each distinct request is fetched once, all at the same time.
7. **Render.** The renderer gets a `WidgetContext` and returns ODL elements. Elements that start
   outside the frame are dropped.
8. **Draw.** All elements of the dashboard are drawn by `odl-renderer` into one picture, in item
   order.

Steps 5 to 7 are in [`compiler.py`][compiler].

### Package layout

Sources: [`widgets/__init__.py`][registry], [`widget_reload.py`][reload],
[`widgets/preview.py`][previewpy].

| File | Required | Read by | Purpose |
|---|---|---|---|
| `widget.yml` | Yes. A folder without it is ignored silently | Loader | The [manifest](#manifest-widgetyml) |
| `renderer.py` | Yes, or the file named by the manifest's `renderer` | Loader | Exports `RENDERER`, a callable |
| `translations/en.json` | Yes | Loader | English labels and runtime strings; may be `{}` |
| `translations/<language>.json` | No | Loader | Other languages |
| `provider.py` | Only when the manifest names it with `provider` | Loader | Exports `PROVIDER`, an instance of `DataProvider` |
| `migrations.py` | No | Loader | Exports `MIGRATIONS`, which [converts older dashboards](#migrations) |
| `preview.png` | No | Loader | Picture in Settings: a PNG of at most 400 × 240 px and 200 KB (200 × 1024 bytes) |
| `states.yml` | No; a test requires it for built-ins | Editor, devkit, tests, docs | Simulated states |
| `preview.yml` | No | Devkit, docs | Sizes, palette and documentation pictures |
| `about.md` | No | Docs generator | Extra text on the generated catalog page |
| `__init__.py` | No; every built-in has one | Python | Makes a built-in a regular Python package |

A `preview.png` that breaks a limit is left out with a warning in the log. The Inklet still loads.

**Folder and id.** The folder name must equal the `id` with every `-` replaced by `_`:
`school-timetable` lives in `school_timetable/`.

**Three places.** All use the same format.

| Root | Contents | Loaded |
|---|---|---|
| `custom_components/opendisplay_studio/widgets/` | Built-in packages | First |
| `<config>/opendisplay_studio/widgets/` | Packages an administrator installed. The folder is created at setup | Second |
| A folder that another integration names | The packages of that integration, see [Inklets of other integrations](#inklets-of-other-integrations) | Last, by the alphabet of the domains |

Within a root, folders load in alphabetical order. Only direct subfolders are read.

**Id collisions.** The first package with an id wins. A later one is reported as
`id <id> is already installed; copy a package under a new id to customise it`. A user package
therefore cannot replace a built-in. The order is always the same, whatever was there first: built-in,
the user's, then the integrations by the alphabet of their domains. An Inklet of an integration that
loses is reported as `From <integration>: id <id> is already used by <who has it>`, and takes over at
the next reload once the other one is gone. A package can use the providers of those before it.

**Trust.** A package is Python code that runs inside Home Assistant without a sandbox. The backend can
[review an upload](#review-of-an-upload), which reads it as data only, and
[install it](#installing-and-removing) after an administrator confirmed exactly that file. The
confirmation is a warning and no protection: Studio does not check what the code does.

### Manifest: `widget.yml`

Source: [`widgets/manifest.py`][manifest]. The file is read with `yaml.safe_load` and checked with
voluptuous. Unknown keys are errors at every level except inside `selector`, `default` and the
parameters under `data`.

| Key | Type | Required | Default | Limits and effect |
|---|---|---|---|---|
| `api` | integer | Yes | | Must be `1`, the only widget API |
| `id` | string | Yes | | Kebab-case: `^[a-z0-9]+(?:-[a-z0-9]+)*$`. Unique across all packages |
| `name` | string | Yes | | Not empty. Used when no translation has `name` |
| `version` | string | Yes | | `MAJOR.MINOR.PATCH`, with an optional `-suffix`. At most 64 characters, as in [the stored item](#the-stored-item) |
| `minStudioVersion` | string | No | | The oldest Studio that can load the package, such as `0.4.0`. Same form and limit as `version`. See [Failure behaviour](#failure-behaviour) |
| `description` | string | Yes | | Not empty. Shown and searched in the Library |
| `icon` | string | Yes | | Not empty. Used as an `ha-icon` name, such as `mdi:calendar-text`; not checked |
| `category` | string | No | `General` | Not empty. Groups the Library |
| `author` | string | No | `""` | Shown in Settings and before an installation. A reader sees that only the file says it |
| `layout.defaultSize` | `{width, height}` | Yes | | Integers from 1 to 4096. Size of a new item |
| `layout.minSize` | `{width, height}` | Yes | | Integers from 1 to 4096. Limits resizing by mouse. A smaller Inklet gives a warning |
| `sources` | list | No | `[]` | See [Sources](#sources) |
| `homeData` | map | No | `{}` | Name to provider. See [Data about the home](#data-about-the-home) |
| `displayData` | map | No | `{}` | Name to provider. See [Data about the display](#data-about-the-display) |
| `options` | list of sections | No | `[]` | See [Options](#options) |
| `data` | map | No | `{}` | Provider name to parameters. See below |
| `renderer` | string | No | `renderer.py` | File that exports `RENDERER`. A path inside the folder of the package, also in a subfolder, written with `/`. An absolute path, `..` or a backslash is an error of the manifest |
| `provider` | string | No | none | File that exports `PROVIDER`. Without this key a `provider.py` is ignored *(tested)*. A path like that of `renderer` |

`minSize` is not compared with `defaultSize`.

**Parameters.** `data` gives each provider its parameters. A string that starts with `@options.`
is replaced by the value of that option at render time. A reference to an unknown option is a load
error. The parameters belong to the provider, so all sources that use it share them. From
[Agenda][agenda-yml]:

```yaml
data:
  calendar_events:
    days: "@options.days"
```

A string that starts with `@pick.` is replaced by that `perSource` field of the pick that is read,
and by `None` when the pick does not have it. Every source with this provider must have the field.
A reference to an unknown field, or for a provider that `homeData` or `displayData` uses, is a
load error. From [Gauge][gauge-yml]:

```yaml
data:
  entity_state: { attribute: "@pick.attribute" }
```

A Studio without this key passes the text to the provider, so a package that uses it needs
`minStudioVersion`.

**Keys** of sources, options and `perSource` fields match `^[A-Za-z][A-Za-z0-9_]*$`. Option keys
must be unique across all sections, and source keys across all sources, `homeData` and
`displayData`. Duplicate `perSource` keys are not detected.

**Errors** name the folder, the path and the reason. Only the first schema error is reported:

```text
agenda/widget.yml: sources[0].selector: must hold exactly one Home Assistant selector
```

**What loading does not check:**

- whether an option's `default` is valid for its selector *(tested)*;
- whether the name of a selector is known *(tested)*;
- whether the top-level `data` names a provider that exists. Only the `data` key of a source or of a
  `perSource` field, `homeData` and `displayData` are checked.

### Sources

Schema: [`widgets/manifest.py`][manifest]. Validation of picks: [`widgets/options.py`][options].

| Key | Type | Required | Default | Effect |
|---|---|---|---|---|
| `key` | name | Yes | | Key in `context.sources` and `context.data` |
| `label` | string | Yes | | Not empty. Label of the picker |
| `selector` | map with exactly one entry | Yes | | The Home Assistant selector shown in the panel |
| `required` | boolean | No | `false` | Marks the picker as required in the panel. The backend does not enforce it. Until every such source has a pick, the Inklet [waits](#development-and-testing): the editor shows an example, and it cannot become elements |
| `max` | integer from 1 to 100 | No | `10` | Most picks the backend accepts |
| `data` | string | No | none | The provider that reads each pick. It must exist, or the package is rejected |
| `perSource` | list of fields | No | `[]` | Extra fields stored with each pick |

A `perSource` field has `key`, `label` and `selector`, and may have `data`. It has no default and is
always optional.

**Entities in a field.** With `data`, the provider reads what the field holds, as it does for the
pick itself. So one pick can name several entities, such as the temperature, the humidity and the
battery of a room. [Table][w-table] works like that:

```yaml
sources:
  - key: rooms
    label: Rooms
    selector: { entity: { multiple: true } }
    data: entity_state
    perSource:
      - key: humidity
        label: Humidity
        selector: { entity: { filter: { domain: sensor } } }
        data: entity_state
```

- The renderer finds the value in `context.field_data["rooms"][i]["humidity"]`. A field without
  `data` in the manifest, or that the user left empty, has no key there. `context.data` is the same
  as without such fields.
- The field holds one id of at most 255 characters. A selector with `multiple` is a load error.
- It counts like a pick everywhere: the same entity with the same provider is fetched once, a change
  of it refreshes the picture, a failure is a warning with its last data or its placeholder, and
  `next_change` of the provider is asked.
- `context.old_data["rooms"][i]` is the oldest reading of the pick and its fields together.
- A field that has an `entity` selector but no `data` is only stored, as before.
- `@pick.` belongs to the entity of the pick itself. A provider gets `None` for the entity in a
  field.
- An older Studio rejects the package, so name the version with `minStudioVersion`.

**Single or multiple.** The panel allows several picks when the selector's configuration has a key
called `multiple`, whatever its value. `max` does not affect the picker, so a source for one entity
needs a selector without `multiple` as well as `max: 1`.

**Validation of a stored pick.** `id` is text of 1 to 255 characters. It is not checked against the
selector, the domain or the entities that exist. Any other key must be a `perSource` field, checked
like an [option](#options). A field that is absent stays absent. A source that is absent is stored
as `[]`. Duplicate ids are accepted.

From [Agenda][agenda-yml]:

```yaml
sources:
  - key: calendars
    label: Calendars
    selector:
      entity: { filter: { domain: calendar }, multiple: true }
    required: true
    max: 10
    data: calendar_events
    perSource:
      - key: color
        label: Color
        selector: { opendisplay_color: {} }
```

The code accepts any selector. Use `device_entities` for a `device` source. The other shared
providers read entities. An `area` source needs a provider of its own.

An import asks for the user's own entities in every source, option and `perSource` field with an
`entity` selector, and offers only what its filters allow. A filter it does not
know, from a later version of Home Assistant, offers nothing, and the entity stays. An Inklet with a
value in a field whose selector names something else of a home (`device`, `area`, `floor`, `label`,
`statistic`, `target`, …) is named, so the user can check it; there is no picker for these fields.
An import does not notice an entity in a field with a selector for a plain value, such as `text`.

### Options

Sources: [`widgets/manifest.py`][manifest], [`widgets/options.py`][options],
[`validation.py`][validation].

`options` is a list of sections. Each has a `section` name and a list of `fields`, both required.
Section names are only labels and translation keys.

| Field key | Type | Required | Default | Effect |
|---|---|---|---|---|
| `key` | name | Yes | | Key in `context.options` |
| `label` | string | Yes | | Not empty |
| `selector` | map with exactly one entry | Yes | | Sets the control, validation and neutral default |
| `default` | anything | No | see below | Value of a new item, and of a stored item without the option |
| `optional` | boolean | No | `false` | The option may be `null`, which a renderer reads as "automatic" |
| `showWhen` | map with exactly one entry | No | | Another option and the value, or the list of values, for which the panel shows this one |

**Default.** An option with `optional: true` and no `default` starts as `None`. Any other option
starts with its declared default, or else the neutral one below.

#### Field types

| Selector | Accepted value | Neutral default |
|---|---|---|
| `boolean` | `true` or `false` | `false` |
| `number` | A number, not a boolean, within `min` and `max` where given. `step` is not checked | `min`, or `0` |
| `select` | One of `options`, each compared as text | The first choice, or `""` |
| `text` | Text of at most 4096 characters | `""` |
| `date` | A day written as `2026-12-31`, or `""` for none | `""` |
| `opendisplay_color` | A color of any palette, `accent` or `transparent` | `black` |
| `opendisplay_font` | A file name matching `^[A-Za-z0-9][A-Za-z0-9 _.\-]{0,127}$`. It need not be installed | `ppb.ttf` |
| `opendisplay_ranges` | A list of colored ranges, at most `max` (12 if not given) | `[]` |
| `icon` | Text of at most 256 characters. No icon needs to have that name, see `drawable_icon` | `""` |
| Any other, such as `entity` | Text of at most 256 characters, or a list of at most 100 such texts | `""` |

Values are checked, never converted. `"5"` is not a number. A `select` always works with text, so a
`select` default must be quoted when it looks like a number: `default: 5` fails validation, and
`default: "5"` works *(tested)*.

**Colors.** The accepted values are the colors of every palette in [`palettes.json`][palettes], so a
color the display lacks is still valid: `black`, `white`, `red`, `yellow`, `green`, `blue`, the
grays from `#111111` to `#eeeeee`, the orange `#ff8000`, plus `accent` and `transparent`.

**Colored ranges.** Each entry is `{from, color}`. `from` is a number, or `null` for the start of
the scale. `color` is required. The order is not checked. [`spans_of`](#the-sdk) turns the list into
stretches of a scale. From [Gauge][gauge-yml]:

```yaml
- section: ranges
  fields:
    - key: ranges
      label: Ranges
      default: []
      selector: { opendisplay_ranges: { max: 8 } }
```

**Options that hide.** With `showWhen` the panel shows an option only while another one has a
certain value. From [Calendar][calendar-yml]:

```yaml
- key: showTitleBar
  showWhen: { view: upcoming }
- key: titleBarText
  showWhen: { showTitleBar: true }
- key: firstHour
  showWhen: { view: [day, week] }
```

- It names one option of the same package. An option is hidden too while the one it needs is
  hidden, so the text above needs the view `upcoming` as well. A section without a visible option
  is not shown.
- Only the panel hides. The value stays in the dashboard, in its YAML and in exports, is checked,
  and reaches the provider and the renderer. The option must therefore change nothing while it is
  hidden. A generated test proves that for the built-ins.
- Resetting a section also resets its hidden options.
- The option it names has one of the selectors `boolean`, `select`, `number`, `text`, `date`,
  `icon`, `opendisplay_color` and `opendisplay_font`.
- The package does not load when the option does not exist or has another selector, a value is not
  valid for it, the options depend on each other in a circle, or `showWhen` names `use24h`, which
  a dashboard can set itself.
- The manifest that the panel gets always has a list of values. A `perSource` field cannot have
  `showWhen`.

**Not supported.** `showWhen` has no "and", "or" between options, or "larger than". A `select` with
`multiple: true` does not work, because the backend compares the whole value with each choice.
Options cannot hold expressions.

**Validation.** An unknown option is an error, a missing one takes its default. The result holds
every declared option, so a renderer may read `context.options["key"]` directly.

#### Shared appearance options

By convention an Inklet has a section `appearance` with these fields. The loader does not require
or add them, so each manifest declares them.

| Key | Selector | Default | Read by |
|---|---|---|---|
| `showFrame` | `boolean` | `true`, but `false` for Section title | `Look` |
| `cornerRadius` | `number`, 0 to 24 | `6` | `Look` |
| `color` | `opendisplay_color` | `black` | `Look`, as the ink |
| `background` | `opendisplay_color` | `white` | `Look`, as the paper |
| `font` | `opendisplay_font` | `ppb.ttf` | The compiler and `compose` |
| `textSize` | `number`, 10 to 128, `optional` | none | `size_limit`. Only Agenda, Battery overview, Calendar, Sensor list, Status list, Table and To-do list have it |

All built-ins have the first five. The key `font` has special meaning in the backend: the compiler,
[`font_usage.py`][font-usage] and `compose` look for exactly that key.

### Translations

Sources: [`widgets/__init__.py`][registry], [`widgets/translations/`][shared-translations].

Each file in `translations/` is a flat JSON object of text by key. The file name without `.json` is
the language.

| Key | Translates |
|---|---|
| `name`, `description` | The Inklet's name and description |
| `categories.<category>` | The category |
| `sources.<key>` | Label of a source |
| `sources.<key>.<field>` | Label of a `perSource` field |
| `sections.<section>` | Heading of an option section |
| `options.<key>` | Label of an option |
| `options.<key>.<choice>` | Label of one choice of a `select` |
| `runtime.<key>` | Text the renderer draws, read with `context.t("<key>")` |

- **Panel labels** use the language of the Home Assistant user. For each key the order is: the exact
  language (`pt-BR`), its base (`pt`), English, then the text in the manifest.
- **Runtime strings** use the language of the dashboard. English is overlaid with the base language
  and then the exact one. An unknown key is drawn as the key itself.
- **Placeholders** use Python's `str.format`, for example `"Hello, {who}!"` with
  `context.t("greeting", who="Ola")`. Without arguments the text is not formatted.
- **Shared words.** [`widgets/translations/`][shared-translations] holds words for every package in
  English, German and Polish, such as `options.showFrame`, `sections.appearance` and
  `runtime.choose_entity`. The package's own text wins within the same language. An override in
  `en.json` alone does not replace a shared German or Polish word.
- **Choices written as `{value, label}`** lose their label. The panel shows the raw object as text
  unless a translation exists *(tested)*. Use plain values with translations instead.

### Migrations

Sources: [`widgets/migrations.py`][migrations], [`items.py`][items].

A new version of a package can rename, remove or change its options and sources. An optional
`migrations.py` beside the renderer converts what dashboards stored with an older version. The
loader finds it by its name. `widget.yml` has no key for it.

```python
def to_2_0_0(config):
    options = config["options"]
    if "size" in options:
        options["textSize"] = options.pop("size")
    return config


MIGRATIONS = {"2.0.0": to_2_0_0}
```

**Which ones run.** A key is the version that has the new form. Studio runs every migration that is
newer than the stored `version`, the oldest first. An item without a `version` is one of the
installed version, so none runs. A stored text that is no version counts as the oldest. Versions
have the order of semantic versioning: `2.0.0-beta` is older than `2.0.0`.

**What a migration gets.** `config` is a dictionary with two others, `options` and `sources`, as the
dashboard stored them. They are not checked yet: a key can be missing, or hold anything. They are
copies, so a migration may edit them.

**What it returns.** `config` with exactly these two keys, holding plain values: text, numbers,
`True`, `False`, `None`, lists and dictionaries with text as keys. A value that Home Assistant
cannot store and send, such as a set or a whole number over 64 bits, makes the migration fail.
Studio then checks both against the manifest, and fills missing options with their defaults.

**Rules**

- It is a pure function like a renderer: no Home Assistant, files, network or clock.
- It is fast and always returns. It runs in the event loop without a time limit, each time an item
  in the old form is checked. See [Limits and known gaps](#limits-and-known-gaps).
- It copes with options that already have the new form, as in the example. Two things store an old
  `version` beside new options: Studio kept the `version` when options were saved again before
  migrations existed, and a save with an older package writes the older version.
- A value that changes its meaning gets a new key. Never reuse an old key for another meaning, not
  even for another unit. `options["size"] *= 2` would double a value that is already new.
- It sees one item, not the dashboard. Only `options` and `sources` can change.

**When the result is stored.** Loading, reloading and drawing convert a copy in memory. The stored
dashboard keeps every byte until the user saves it. That save keeps the original as an earlier
version.

**Files and YAML.** An imported file and the edited YAML of the open dashboard are converted in the
same way when they are read.

**When it fails.** See [Failure behaviour](#failure-behaviour).

### The stored item

Sources: [`items.py`][items], [`dashboards.py`][dashboards], [`basic_layout.py`][basic-layout].

```json
{
  "id": "item-1",
  "kind": "widget",
  "name": "agenda_1",
  "locked": false,
  "hidden": false,
  "widget": {
    "type": "agenda",
    "version": "1.0.0",
    "sources": { "calendars": [{ "id": "calendar.ola", "label": "Ola", "color": "red" }] },
    "options": { "maxEvents": 5, "days": 14 }
  },
  "frame": { "x": 20, "y": 20, "width": 360, "height": 240 },
  "layout": { "padding": 0 },
  "expressions": { "visible": "{{ is_state('sun.sun', 'above_horizon') }}" }
}
```

After validation `options` holds every declared option, not only these two.

| Field | Rule |
|---|---|
| `id` | 1 to 64 characters, unique in the dashboard |
| `name` | At most 100 characters. Default `<type>_<n>` |
| `locked`, `hidden` | Boolean, default `false` |
| `widget.type` | 1 to 64 characters. The Inklet's `id` |
| `widget.version` | 1 to 64 characters. Default: the installed version |
| `frame.x`, `frame.y` | Integers from minus one to two times the display's size along that side |
| `frame.width`, `frame.height` | Integers from 1 to twice the display's size. Below `minSize` the editor shows a warning |
| `layout.padding` | 0 to 128, default 0. Shrinks the box the renderer gets |
| `expressions.visible` | A Home Assistant template. The only expression an Inklet can have |
| `region` | Basic dashboards only |

**Position.** An Inklet is a leaf; it cannot have children. It can be at the root or in a container
or group, where `x` and `y` are relative to the container.

**Version.** The panel stores the package version when it creates the item. If the package is
installed, a check compares both and runs the [migrations](#migrations) in between. The checked
item then always has the installed version, also when there was no migration or the stored version
is newer. The next save stores it.

**When the package is not installed**, `version`, `sources` and `options` are kept as they are,
without checks. When it returns, its migrations run.

**Basic dashboards.** Every item must be an Inklet with a `region`: the id of one region of the
dashboard's `layout`, also one that a split made. A region holds at most one Inklet. The backend
replaces `frame` with the region's rectangle on every validation. An advanced dashboard with a
`region` is rejected.

**Import.** [`item_fit.py`][item-fit] first moves and shrinks frames into the allowed range.
[`color_mapping.py`][color-mapping] then replaces colors the palette lacks, in
`opendisplay_color` and `opendisplay_ranges` options and in `opendisplay_color` fields of picks.
Inklets that are not installed are skipped in this step, and
[`import_report.py`][import-report] names them to the user before the import. See
[`dashboard_import.py`][dashboard-import]. Changing the display of a dashboard fits its elements
with the same functions, in [`display_change.py`][display-change].

### Data providers

Sources: [`data_providers/`][providers], [`resolver.py`][resolver].

A renderer never reads Home Assistant. A provider does, and returns plain data for one pick:

```python
class DataProvider(ABC):
    name: str

    async def async_fetch(self, hass, source_id, params, language) -> Any: ...
    async def async_fetch_for_display(
        self, hass, device_id, params, language, now
    ) -> Any: ...
    def entities_read(self, source_id, value) -> set[str]: ...
    def next_change(self, source_id, value) -> datetime | None: ...
    def placeholder(self, source_id) -> Any: ...
```

`async_fetch` is abstract and may return an `IncompleteData` instead of the data. The default `placeholder` returns `{"id": source_id, "missing": True}`.
`language` is that of the dashboard. `entities_read` is described under
[Preview refresh](#preview-refresh-and-dependencies), and `next_change` under
[When it changes](#when-it-changes).

**Requests.** A request is the provider name, the source id and the sorted parameters. Equal
requests are fetched once per render, for all Inklets together, and all requests run concurrently
in the event loop. Each has 10 s; then it counts as failed ([`contained_reading.py`][contained-reading]).
A provider that blocks the event loop, or that catches its own cancellation and goes on, cannot be
stopped. Work that it started in a thread goes on too. Parameter values must be hashable: with a parameter that refers to an `opendisplay_ranges` option, the Inklet
[fails](#failure-behaviour) *(tested)*. Hidden Inklets request nothing.

**In the renderer**, `context.data[key][i]` belongs to `context.sources[key][i]`. A source without
`data` in the manifest has no key in `context.data`. `context.field_data[key][i]` belongs to the same
pick, see [Entities in a field](#sources).

**Last data.** Studio keeps a copy of what each request returned last, for the same parameters and
language ([`last_data.py`][last-data]). When the provider fails later, the renderer gets a copy of
that, and `context.old_data` tells when it was read. Data is shown for at most 24 hours, measured
without the time of day, so a corrected clock changes nothing. It is in memory only, for the latest
256 requests, and belongs to the loaded Inklets: reloading them drops it. These are not kept: data
with `missing: True`, and data that `copy.deepcopy` cannot copy. An entity that no longer exists
gets the placeholder, not old data.

**A part that fails.** What Home Assistant knows now is never replaced by old data. A provider that
could read a source except for a part returns an `IncompleteData`:

| Field | Meaning |
|---|---|
| `value` | The data, a dictionary, with an empty value for the part. It is fresh |
| `missing_key` | The key of the part, or a tuple of keys that belong together. They come from the last data if it has all of them. `None` uses nothing old |
| `error` | The exception. The warning is the same as for a source that failed |
| `is_required` | `True` gives the placeholder when there is no last data for the key. Default `False` |

The provider has to stop reading the part itself before the 10 s are over: after that Studio stops
the provider, and the fresh values are lost too. The shared providers give a part 8 s. A wrong
`IncompleteData` raises `TypeError` and so counts as a failure of the provider. **`old_data` marks
the whole pick as old**, though only the part is: do not write "as of 08:00" next to a value that
can be fresh.

**On the display.** Built-in Inklets with data use the SDK's `@show_old_data` decorator.
It reserves a strip inside the box when any pick has a time in `context.old_data`, including
home data. A clock with an exclamation mark appears once, with the translated label
`runtime.old_data` where it fits. Other packages can [opt in](widget-sdk.md#2-say-what-the-user-picks-sources).
The age stays in the editor.

#### Data about the home

Some data belongs to the home and not to an entity, so there is nothing to pick. A manifest asks
for it with `homeData`: a name, and the provider. From [Sun and moon][sun-yml]:

```yaml
homeData:
  sky: sun-and-moon:sky
```

The provider is asked with an empty `source_id` and the parameters under `data`.
`context.data["sky"]` is a list with that one value, and `context.sources` has no such key. The
request is not a dependency of the preview, and a warning about it starts with the name of the
provider. The panel shows nothing for `homeData`.

#### Data about the display

Some data belongs to the display that shows the picture, such as its battery. A manifest asks for it
with `displayData`, in the same form as `homeData`. From [Status strip][status-strip-yml]:

```yaml
displayData:
  display: display_status
```

- The provider gets the device ID of the display as `source_id`. It is empty when the dashboard has
  no display, and the provider must be able to answer then.
- Studio calls `async_fetch_for_display`, which passes on to `async_fetch`. Override it only if you
  need `now`, the time of the picture. It is the same for all displays of one send.
- `context.data["display"]` is a list with one value, and `context.sources` has no such key.
- A dashboard with such an Inklet is drawn for each display it is sent to. The time and the data of
  the `sources` and `homeData` of all Inklets are the same in these pictures. Templates, images and
  the history of a `plot` are read again for each display, so they can differ when something changes
  in between.
- A preview, the Media Source and the list of dashboards use the linked display.
- The device ID is no dependency of the preview. What `entities_read` returns is one. A warning
  starts with the name of the provider.
- When the provider fails, its placeholder is used and never its [last data](#failure-behaviour).
- The panel shows nothing for `displayData`. A Studio without this key rejects the package, so set
  `minStudioVersion`.

#### Shared providers

| Provider | Parameters | Reads |
|---|---|---|
| `entity_state` | `attribute`, default `None` | The state object, and Home Assistant's translations for the words of an attribute |
| `device_entities` | none | The device, area and entity registries and current states |
| `entity_status` | none | The state object, and Home Assistant's translations and icons |
| `entity_history` | `hours`, default 24; `runs`, default `false`; `span`, default `hours`; `amounts`, default `false` | The state object, and the recorder's states or long-term statistics |
| `calendar_events` | `days`, default 14; `week`: empty, `current` or `next` | The action `calendar.get_events` |
| `todo_items` | `completed`, default `false` | The state object and the action `todo.get_items` |
| `weather_forecast` | `type`, default `daily`; `optional`, default `false` | The state object and the action `weather.get_forecasts` |
| `home_energy` | none | The sources of the energy dashboard, their power sensors and their long-term statistics. It is for `homeData` |
| `display_status` | none | The battery sensor of the display, and its signal from Home Assistant's Bluetooth. It is for `displayData` |

**`entity_state`** ([source][entity-state]):

| Key | Value | When the entity is missing |
|---|---|---|
| `id` | The entity id | same |
| `missing` | `False` | `True` |
| `name` | `friendly_name`, or the entity id | The entity id |
| `state` | The raw state, as text | `"unavailable"` |
| `display_state` | The state in the dashboard's language if the locale file has a word for it, else the raw state | `"—"` |
| `unit` | `unit_of_measurement`, or `""` | `""` |
| `icon` | An icon name without `mdi:`, from the device class or domain | From the domain |
| `device_class` | Text or `None` | `None` |
| `available` | `False` for `unavailable` and `unknown` | `False` |
| `last_changed` | ISO 8601 text | `""` |

With the parameter `attribute`, these keys are about that attribute ([source][entity-attribute]).
The others stay those of the entity.

| Key | Value | When the attribute is missing |
|---|---|---|
| `attribute` | Its name | same |
| `state` | The value as text, a number with all its digits; `true` or `false`; an ISO 8601 text for a date or time | `"unavailable"` |
| `display_state` | The value as it is shown, see below | `"—"` |
| `unit` | The unit of a number, or `""` | `""` |
| `device_class` | `None` | `None` |
| `available` | `True`, whatever the state is | `False` |

- A text or a switch has Home Assistant's word for it, such as `Heating`. Without one, a switch is
  `Yes` or `No` and a text stays as it is. When the words cannot be read, there is a warning.
- A list has its entries with commas. A date or time object is written in the dashboard's language,
  in Home Assistant's time zone and with a 24 hour clock. A text that looks like a time stays a text.
- `display_state` of a number has at most two decimals, as in Home Assistant.
- An attribute does not say its unit. A number has the usual one, where Studio knows it: degrees for
  temperatures, `%` for humidity, battery levels and the like, and the weather's own units.
  `brightness` of a light and `volume_level` of a media player become percent. Others have no unit.
- Missing are also: `None`, an empty text or list, a table and a number that is not finite.
- Web addresses and secrets are not shown, so they are missing too: `access_token`, `entity_picture`
  and `entity_picture_local`, and under any name a text with `://`, `/api/`, `token=` or `authSig=`,
  or a list with such a text. Many addresses hold a secret, and Studio cannot tell which, so this
  also hides harmless ones.
- Texts have at most 255 characters, like a state.
- An entity that is missing has the values of the table above, without `attribute`.

**`entity_status`** ([source][entity-status]) returns the same keys, worded for the kind of entity.
`display_state` is Home Assistant's own word in the dashboard's language, such as `Open` for a door
that is `on`, and `icon` follows the state. A state it has no word for stays as it is. An entity
that is missing, `unavailable`, `unknown` or empty is not `available`, has the word for that and the
icon `help-circle-outline`, so it does not look closed or locked. When the words or icons cannot be
read, it has those of `entity_state` and there is a warning. Without icons, a binary sensor, lock or
cover has the icon `help-circle-outline` too. Nothing is old then, because an old word could belong
to another state.

**`device_entities`** ([source][device-entities]) returns `id`, `missing`, `name`, `model`, `area`
and the lists `entity_ids` and `entities`. Missing devices have empty labels and lists.
The preview watches all `entity_ids`, including those awaiting a first state after a reload.
Only entries with a current state appear in `entities`.
The list contains visible, enabled states and readings in entity id order. Configuration entities
and those of Studio itself are excluded. Each entry adds `domain`, `category`, `short_name` and
`kind_name` to `entity_status`. For a main entity with no name of its own, `kind_name` gives Home
Assistant's word for its kind in the dashboard language when available.

**`entity_history`** ([source][entity-history]) returns the same as `entity_state`, plus `points`: a list of
`{"datetime": datetime, "value": float}`, oldest first. States that are not numbers are left out.
More than 240 values are averaged in equal groups down to at most 240. `points` is `[]` without a
recorder and in the placeholder. When the recorder fails or takes longer than 8 s, only `points` is
old, or `[]`; the state is the current one.

With `runs: true` there is also a list of runs, each a list of points in time order.
A nonnumeric or nonfinite state ends a run with the last known value at that time. An
empty final run marks an outage that has not ended. For more than 480 points, each of
120 equal time intervals keeps its first, lowest, highest and last sample in time order.
The recorder job does this reduction before returning. Without a recorder, `runs` is
empty. On a read failure only `runs` can be old in this mode, and `points` is empty.

A longer `span` reads Home Assistant's long-term statistics instead of states. `hours` and `runs`
are then ignored. The spans are in `LONG_SPANS` of [`sdk/charts.py`][sdk-charts], and `span_start`
gives the local midnight at which one begins:

| `span` | Days before today | One value per |
|---|---|---|
| `4-weeks` | 28 | day |
| `3-months` | 91 | day |
| `12-months` | 365 | week, from Monday |
| `5-years` | 1826 | month |

- `runs` has the form above: a point at the start of each period and one at the end of a run, never
  later than now. The first period can begin before the span does. A missing period starts a new
  run. An empty last run means that the last period ended over 2 hours ago.
- A value is the mean of the period. An entity without a mean, such as a meter, has its last reading
  in the period.
- `unit` is the unit of the values, and `state_unit` the one of the state. They differ only when Home
  Assistant cannot convert what it stored.
- `points` is `[]`. So is `runs` without a recorder and for an entity without statistics: Home
  Assistant has them only for sensors with a state class.
- On a read failure `runs` and `unit` can be old. Without older data `runs` is left out, so an empty
  list always means that there are no statistics. Another `span` raises `ValueError`.

The statistics are kept for 5 minutes ([`long_term_statistics.py`][long-term-statistics]). Home
Assistant adds to them once an hour and works out the periods from every hour at each read. Requests
for the same statistics share one read, also when the one that started it has given up waiting.

With `amounts: true` a meter, which is an entity with the `state_class` `total` or
`total_increasing`, has what it counted in each period instead of its readings:

- `amounts` is a list of `{"start": datetime, "end": datetime, "value": float}`, oldest first. It
  comes from the long-term statistics for `span: hours` too, so a meter that began again counts on.
  An hour is there only after it has ended.
- A period without statistics is missing, and the next one has what was used in it. An amount can be
  negative. A meter without statistics has `[]`.
- `points` and `runs` are `[]`. `unit` and `state_unit` are as above.
- On a read failure `amounts`, `runs` and `unit` can be old. Without older data `amounts` and `runs`
  are left out.

Any other entity has no `amounts`. Its `runs` are as above, but begin with the first period of the
bars. A removed entity gives the placeholder, for hours too. `bar_window` of `sdk/charts.py` has the
length of a bar, and the start and end of the axis:

| `span` | One bar is | Axis starts at |
|---|---|---|
| `hours`, up to 48 | an hour, in UTC | that many hours before the hour that runs |
| `hours`, from 49 | a day | the local midnight of the day in which the hours began |
| `4-weeks` | a day | 28 days before today |
| `3-months` | a week | the Monday of the week 91 days ago |
| `12-months` | a month | the first of the month 365 days ago |
| `5-years` | a year | 1 January of the year 1826 days ago |

**`calendar_events`** ([source][calendar-events]) returns `id`, `missing`, `icon` (the entity's own,
or `None`) and `events`. The range starts at today's midnight. With `week: current` it starts on
this week's Monday, and with `week: next` on the next Monday when today is a weekend. The
placeholder has `icon: None` and `events: []`. Each event:

| Key | Value |
|---|---|
| `summary`, `location`, `description` | Text, `""` when absent |
| `start`, `end` | `datetime` in Home Assistant's time zone. A date becomes midnight |
| `all_day` | `True` when the start was a date |
| `source` | The calendar's entity id |

**`todo_items`** ([source][todo-items]) returns `id`, `missing`, `name` as in `entity_state`, and
`items` in the order of the list: the open ones, or all with `completed: true`. An item without a
status is open. A list that Home Assistant has not read yet (`unknown`) [fails](#failure-behaviour),
because it would look like an empty one. The placeholder has `items: []`. Descriptions are not
passed on. Each item:

| Key | Value |
|---|---|
| `summary` | Text, `""` when absent |
| `completed` | `True` or `False` |
| `due` | `datetime` in Home Assistant's time zone, or `None` when absent or unreadable. A date becomes midnight |
| `due_has_time` | `False` when `due` was a date or is `None` |
| `source` | The entity id of the list |

**`weather_forecast`** ([source][weather-forecast]):

| Key | Value | Placeholder |
|---|---|---|
| `id`, `missing`, `name` | As in `entity_state` | `missing: True`, `name`: the entity id |
| `condition` | The state, such as `partlycloudy` | `"unknown"` |
| `temperature`, `apparent_temperature`, `humidity`, `wind_speed` | The attribute, or `None` | `None` |
| `temperature_unit` | The attribute, or `"°C"` | `"°C"` |
| `wind_speed_unit`, `precipitation_unit` | The attribute, or `""` | `""` |
| `forecast` | List of `{datetime, condition, temperature, templow, precipitation, precipitation_probability}`. `datetime` is local or `None`; the others may be `None`. The amount is in `precipitation_unit`, the probability in percent | `[]` |

The forecast is passed on as returned, past entries included. When it cannot be read, takes longer
than 8 s, or is empty although the entity offers this type, only the forecast is old, or empty
without an old one. The current conditions are fresh, and there is a warning. An entity that does not
offer the type gives the placeholder and a warning. With `optional: true`, for an Inklet that can do
without the forecast, it gives an empty `forecast` without a warning. An `unavailable` entity has no
current conditions, so it [fails](#failure-behaviour) as a whole.

**`home_energy`** ([source][home-energy]) is for [`homeData`](#data-about-the-home) and needs no
pick. It never returns the names or ids of the meters:

| Key | Value |
|---|---|
| `configured` | `False` when the energy dashboard has no solar, grid or battery. The other keys are then empty |
| `kinds` | What the home has, in this order: `solar`, `grid`, `battery` |
| `now` | Power in W, by kind and for `home`. From the grid and out of the battery is positive. `None` when a sensor does not answer. A kind without any power sensor has no key, and `home` has one only when every kind has |
| `battery_level` | Charge in percent, or `None`. Batteries count by their capacity |
| `today` | `date` (ISO date) and the energy since midnight in kWh: `solar`, `used` and `returned` (grid), `charged` and `discharged` (battery), and `home`. `None` when nothing is known. A flow that nobody measures has no key. `None` as a whole when there are no meters or no recorder |

- Only whole sums are given: when one of two solar roofs is not known, `solar` is `None`, and so is
  `home`. A roof or battery without a power sensor makes `now` `None` for its kind when another one
  has a sensor. The grid needs only one: Home Assistant splits a meter with two tariffs into two
  sources and gives the first the sensor. Below the horizon of the home, solar that does not
  answer is 0.
- `home` is solar, plus the grid, plus the battery, and never below 0, as in the energy dashboard.
- `today` is that of the statistics of full hours. Until the first one is written, at about 1:06, all
  its values are `None`. A meter without any for today gives `None` and a warning.
- When the recorder fails or takes longer than 8 s, only `today` is old. Compare its `date` with
  `context.now`, because it can be that of yesterday.
- Its [next change](#when-it-changes) is 6 minutes after the next full hour. A power that changes
  before that does not refresh a display, and not an open preview.

**`display_status`** ([source][display-status]) is for [`displayData`](#data-about-the-display):

| Key | Value |
|---|---|
| `drawn_at` | When the picture is drawn, as a local `datetime`, the same for all displays of one send. It is always new, so a picture that shows it is never the same as the one before |
| `battery` | Charge in percent, or `None` when it is not known or the display has no battery |
| `battery_low` | `True` from 15 % down until the battery has 20 % or more, as for the mark in the corner. It can be `True` while `battery` is `None`, for a display that sleeps |
| `battery_entity` | The battery sensor, or `None`. Do not show it |
| `signal` | 0 to 4 bars, or `None` when Bluetooth has not heard the display for some minutes. A bar more from -90, -80, -70 and -60 dBm |

Without a display, all but `drawn_at` are unknown.

#### Package providers

A package may ship one provider. The manifest names the file with `provider: provider.py`, the
file exports `PROVIDER = MyProvider()`, and sources refer to it as `<widget id>:<name>`, where
`name` is the provider's attribute. An Inklet can also use a provider of a package that loaded
before it.

| Provider | Parameters | Returns per calendar | Placeholder |
|---|---|---|---|
| `waste-collection:next` ([source][waste-provider]) | none | `id`, `missing`, `name`, `start` (local `datetime` of the next event, or `None`) | `name`: the entity id, `start: None` |
| `calendar:events` ([source][calendar-provider]) | `view`, `lookahead`, `firstDay`, `monthMode` | `id`, `missing`, `name`, `range_start` (ISO date), `events` as above | Empty text and `events: []` |

**`sun-and-moon:sky`** ([source][sun-provider]) has no parameters. It calculates the sun and the
moon of today from the location, height and time zone in the settings of Home Assistant, and never
returns the location. It is for `homeData`, needs no pick and has no placeholder of its own:

| Key | Value |
|---|---|
| `sun` | `None` when Home Assistant has no location (latitude and longitude are both 0), else the next four keys |
| `sun.start`, `sun.end` | Sunrise and sunset as local `datetime`, to the minute, or `None` when this day has none. A sunset after midnight belongs to the day before |
| `sun.always` | `up` or `down` when the sun does not cross the horizon, else `None` |
| `sun.minutes` | Minutes of daylight, 0 to 1440 |
| `moon.phase` | `new_moon`, `waxing_crescent`, `first_quarter`, `waxing_gibbous`, `full_moon`, `waning_gibbous`, `last_quarter` or `waning_crescent`. New moon, full moon and the quarters name the whole local day in which they fall |
| `moon.angle` | How far the moon is past new moon now, in degrees from 0 to 360 |
| `southern` | `True` south of the equator, where the moon is seen the other way round |
| `until` | The start of the next local day, in UTC. The provider reports it as its [next change](#when-it-changes) |

### Renderer contract

Sources: [`odl.py`][odl], [`compiler.py`][compiler], [`sdk/typeface.py`][typeface].

```python
def render(context: WidgetContext) -> list[dict[str, Any]]: ...


RENDERER = render
```

#### `WidgetContext`

A frozen dataclass:

| Attribute | Type | Meaning |
|---|---|---|
| `instance_id` | `str` | Id of the item. `"devkit"` in the devkit |
| `box` | `Box` | Where to draw, in display pixels: the frame, moved by its containers and shrunk by the padding |
| `display` | `DisplayContext` | `width`, `height`, `palette` (its id), `background`, `accent_color` and `font_dirs` |
| `language` | `str` | Language of the dashboard |
| `options` | `dict[str, Any]` | Every option, with defaults filled in |
| `sources` | `dict[str, list[dict]]` | The picks: `id` plus the `perSource` fields that are set |
| `data` | `dict[str, list[Any]]` | What the providers returned, in the order of the picks |
| `old_data` | `dict[str, list[datetime \| None]]` | In the order of `data`: when the data was read, in local time, or `None` for data of this render |
| `field_data` | `dict[str, list[dict[str, Any]]]` | In the order of `data`: what the providers returned for the [entities in the fields](#sources) of the pick, by field. Only for sources that have such fields |
| `old_data_from(key)` | method | The oldest of these times for one source key, or `None` when all of it is new |
| `now` | `datetime` | Local time, the same for every Inklet of a render |
| `strings` | `dict[str, str]` | Runtime strings, without the prefix `runtime.` |
| `t(key, **values)` | method | The runtime string for `key`, formatted when values are given |

`box` does not start at 0, 0. Its size is at least 1 × 1 and can be below `minSize`.

#### What to return

A list of ODL elements in absolute display coordinates, drawn in list order. Studio does not
validate them; `odl-renderer` is the first to reject a wrong field. In particular:

- `dlimg` elements have their image loaded, and `plot` elements their history, after rendering. One
  that cannot be loaded is dropped with a warning. A photo stands upright by its EXIF mark; `rotate`
  turns it from there.
- Before a dashboard file is imported, the user sees every text with `http://` or `https://` in the
  options and sources, and may leave that setting out. An address that the code puts together is
  not listed, so take addresses from an option.
- A text without `font` gets the font of the option `font`. A font that is not installed was
  already replaced by `ppb.ttf`, with a warning. This check covers only the option, not a font the
  renderer names in an element.
- A `text` with several lines at a top or bottom anchor gets `exact_layout: true`, because
  `odl-renderer` cannot draw it without. The ODL tab shows it. This needs a `y`, and `size` and
  `max_width` in pixels. Without a `y`, or with a percentage, such a text still fails, and the
  Inklet is replaced by its placeholder. A text with color markup (`parse_colors`) is drawn without
  `exact_layout`. An older Studio never adds it, but `api` stays 1.

**Outside the frame.** The compiler looks at one point of each element: `x`, `y` or `x_start`,
`y_start`. If both are integers and the point is outside the box, the element is dropped with a
warning, unless a warning about the content already explains it. The right and bottom edges count as
inside. Elements without such a point, such as a polygon, are always kept. An element that starts
inside and runs out is drawn as it is, because ODL has no clipping.

#### Rules

| Rule | Enforced |
|---|---|
| Pure and deterministic: no Home Assistant, storage, network or clock but `context.now` | No |
| Stay inside `context.box` | Only as described above |
| Finish within 200 ms | No. A warning after the fact; the result is used |
| Draw a readable message when a required source is empty | No; a test does so for built-ins |
| Adapt to small and large frames | No |

#### When it changes

Sources: [`next_change.py`][next-change], [`sdk/changes.py`][sdk-changes].

`next_change_at` in the answer of the action `opendisplay_studio.send_dashboard` is the earliest time
at which an Inklet is known to look different without new data. Two optional functions report it.
Both return an aware `datetime`, or `None` for "not known", never a guess:

```python
# renderer.py, beside RENDERER
def next_change(context: WidgetContext) -> datetime | None:
    return earliest(context, (event["end"] for event in shown_events(context)))


NEXT_CHANGE = next_change


# provider.py, for a value that goes out of date by itself; the default returns None
class Pictures(DataProvider):
    def next_change(self, source_id, value) -> datetime | None:
        return value["until"]
```

- `NEXT_CHANGE` runs after a successful render, in the same thread and with the same `context`. It
  has to be pure, like the renderer. It is not called for an Inklet that needs a source and has no
  pick at all. Return `None` when the Inklet only draws a message that time does not change, for
  example because one of several sources is missing: Studio cannot tell.
- The provider is asked in the event loop, once per request, right after reading and before any
  Inklet sees the value. For [data about the home](#data-about-the-home) `source_id` is empty.
  It is asked about old data too, but never about a placeholder or a value with `missing: True`.
- Only Inklets count that are drawn and lie at least partly on the display, with their providers.
  Hidden and failed ones, those that wait for a source and example data do not, nor an Inklet of
  which nothing is left in the picture.
- A time that is not later than the start of the drawing, before the sources were read, is ignored.
  The earliest of the others is rounded up to a whole second. Times are compared in UTC.
- It is no promise that nothing changes before. States, templates (also with `now()`), weather and
  new events can change the picture at any moment. After a slow upload it can be in the past.
- What only tells when the picture was made, such as the time in Clock and date, does not count.

| Inklet | Reports |
|---|---|
| Room status | The end of the busy time that runs, or the start of the next one, but at the latest midnight. With titles also each start and end within the busy time |
| Countdown | Midnight, or before it the end of the event that is counted to |
| Sun and moon | Midnight, from its provider |
| Energy overview | 6 minutes after the next full hour, from its provider. Home Assistant has written the energy of the hour then, and no kept answer is older |
| Agenda | The end of an event, also of one that is only counted, but at the latest midnight |
| Calendar | Midnight. Where events are a list and **Hide events that have ended** is on, also the end of an event before it. The day and the week by the hour are a list in a frame too small for the hours. The views with dates report midnight also when no calendar can be read |
| School timetable | The start or end of a lesson, but at the latest midnight |
| To-do list | Right after the time at which an item of today is due, or midnight. Nothing when no item has a due date, or when due dates are hidden and every open item is late already |
| Waste collection | Midnight, when a bin has a date |
| Weather | When the hour, or with a daily forecast the day, of the first entry is over |
| Hourly weather chart | When the time of the first bar is over |
| Hero weather | Midnight, when the lowest or highest of today or a later day is known |
| Clock and date | Midnight, unless it shows only the time |

A calendar without events reports midnight too, because the next day comes into its range. An
Inklet that only says that its source cannot be read reports nothing. The other built-ins never
report a time: they change with a state and not with the clock.

An older Studio ignores both functions, so `api` stays 1.

#### Threads and imports

**Threads.** Each renderer runs in a worker thread, one after another within a dashboard. Two
dashboards can render at the same time, so module-level state is not safe. All pictures of Studio
share two places for such work. An Inklet keeps one until it returns, but for 30 s at most
([Failure behaviour](#failure-behaviour)).

**Imports.** These names work in every package: `opendisplay_studio`, `opendisplay_studio.sdk`,
`opendisplay_studio.odl` and `opendisplay_studio.data_providers`. Built-ins use
`custom_components.opendisplay_studio.…` instead.

A user package cannot import another file of its own folder: both `from .helper import x` and
`from helper import x` fail to load *(tested)*. All code of a user package has to be in
`renderer.py` and `provider.py`. Built-ins can split their code, as Calendar does.

### The SDK

Source: [`sdk/__init__.py`][sdk]. Every name below is imported from `opendisplay_studio.sdk`.
Coordinates and sizes are integers in pixels.

**Context and geometry** ([`odl.py`][odl], [`sdk/layout.py`][sdk-layout])

| Export | What it does |
|---|---|
| `WidgetContext` | The renderer's input, described above |
| `DisplayContext` | The display's settings, described above |
| `Box(x, y, width, height)` | A rectangle. Has `right` and `bottom` (exclusive), `inset(amount)`, `moved(dx, dy)` and `as_dict()` |
| `clamp(value, minimum, maximum)` | Limits an integer to a range |
| `rows(box, weights, gap=0)` | Splits a box from top to bottom. `weights` is a count or a list of shares |
| `columns(box, weights, gap=0)` | The same, from left to right |
| `grid(box, column_count, row_count, gap=0)` | Equal cells in reading order |
| `inset(box, amount)` | Shrinks a box on every side, to at least 1 × 1 |

**Layout and look** ([`sdk/compose.py`][compose], [`sdk/look.py`][look])

| Export | What it does |
|---|---|
| `compose(context, root)` | Lays out a container, or a list of them, inside `context.box` and returns ODL |
| `Look.of(context)` | Reads the shared appearance options into `ink`, `paper`, `framed` and `radius` |

Methods of `Look`: `visible(color)` returns a picked color, or the ink when none is picked or it equals
the background. `highlight(color, display)` does the same for a color that calls attention, with
`accent` as the accent color of the display. `frame()` returns the container fields for the frame and background, or `{}` when
it is off. `text(value, **fields)`, `icon(name, **fields)`, `divider(**fields)` and
`vertical_divider(height, **fields)` return nodes in the ink color. `message(box, message)` returns
a framed column with one centered line, for a missing source. These return nodes for `compose`, not
finished ODL.

**Single ODL elements** ([`odl.py`][odl])

| Export | What it does |
|---|---|
| `text(value, *, x, y, size=20, color="black", anchor="lt", max_width=None, truncate=False)` | A `text` element. `truncate` has an effect only with `max_width`. Line breaks and a `max_width` without `truncate` give several lines, and `anchor` places them [as one block](widget-sdk.md#3-draw-inside-the-box). A text that fits `max_width` as a whole is drawn on one line, with spaces for its line breaks |
| `icon(name, *, x, y, size, color="black", anchor="lt")` | An `icon` element |
| `rectangle(box, *, fill=None, outline="black", width=1, radius=0)` | A `rectangle` covering `box` |
| `line(start, end, *, color="black", width=1)` | A `line` between two `(x, y)` points |
| `progress_bar(box, *, progress, fill="black", background="white", outline="black")` | A bar filled from the left; `progress` is limited to 0 to 100 |

An ODL type without a function here, such as `multiline`, `polygon`, `dlimg` or `plot`, can be
returned as a plain dictionary. For the history of an entity, take the values from the provider
`entity_history` and draw them with `line` and the helpers of [`sdk/charts.py`][sdk-charts], as the
built-in charts do. A `plot` has limits in an Inklet:

- The devkit cannot draw it, so the Inklet has no preview, no check and no pictures for its
  documentation. The editor shows no example data for it.
- It never shows the last known data when the history cannot be read, and it is left out when none
  of its entities has a number. When only one of several has no recorded state at all, the whole
  Inklet is replaced by its placeholder.
- It ignores the font that the user chose for the Inklet. Set its `font` yourself.
- The renderer of the Inklet does not get the values, so it cannot write the lowest one or mark a
  limit.
- Its labels can reach some pixels outside its corners.

**Measuring text** ([`sdk/fitting.py`][fitting], [`sdk/wrapping.py`][wrapping]). All use the
renderer's own fonts, in the font the user chose.

| Export | What it does |
|---|---|
| `fit_exact_text(element, *, width=None, height=None, min_size=None)` | Returns the text element to draw, its exact layout box and any shortages. Uses the current font unless the element names one |
| `text_width(value, size)` | Width in pixels. Color markup such as `[red]` counts as text |
| `line_height(size)` | Height of one line |
| `line_width(value, size)` | `text_width` with the spare room that keeps the layout from breaking the line |
| `fit_text(value, width, maximum, minimum=10, *, steady_digits=False)` | Largest size that fits `width`. Returns `minimum` even when that is too wide. `steady_digits` makes the size independent of which digits are shown |
| `fit_height(height, maximum, minimum=10)` | Largest size whose line fits `height`. Returns `minimum` even when that is too high |
| `largest_size(maximum, fits, minimum)` | Largest size for which `fits(size)` is true, by halving the range |
| `widest_digits(value, size)` | `value` with every digit replaced by the widest one |
| `truncate(value, width, size, mark="…")` | Cuts text with an ellipsis, or with `mark` such as `CUT_MARK` |
| `without_line_breaks(value)` | `value` without its line breaks |
| `CUT_MARK` | The dots that a text with `truncate` ends with when the layout cuts it |
| `REACH` | How many pixels too much still look right and give no hint |
| `one_line(text, width, size)` | The text on one line, cut with three dots when it is too wide |
| `wrap(text, width, size)` | A list of lines broken at words. A word wider than a line is cut |
| `clip(text, width, size, max_lines)` | The same with at most `max_lines` lines; the last one then ends in three dots |
| `size_limit(options, default)` | The option `textSize`, or `default` when it is unset |
| `SIZE_SCALE` | The share of the automatic size for the choices `auto`, `small`, `medium` and `large` of a size option |

Use `context.language` for numbers and temperatures. The decimal sign changes only the
displayed text. Keep the raw reading for comparisons. For times, pass
`use_24h=context.options.get("use24h", True)` to `format_time`. A dashboard with
`timeFormat` set supplies `use24h` to every renderer and hides that option in the inspector.
Without it the widget keeps its own setting.

**Dates, times and icons** ([`sdk/formatting.py`][formatting], [`sdk/locale.py`][locale],
[`sdk/events.py`][events], [`sdk/changes.py`][sdk-changes])

| Export | Example or meaning |
|---|---|
| `format_time(moment, *, use_24h=True)` | `14:05` or `2:05 PM` |
| `format_date(day)` | `12.08`, in every language |
| `format_long_date(day, language)` | `28 September`. The same as `long_date` |
| `format_relative_day(day, today, context)` | `today` and `tomorrow` from the runtime strings, else `Wed 12.08` |
| `week_start(today, *, next_on_weekend=False)` | Monday of the week, or of the next week on a weekend |
| `weekday_name(day, language, *, full=False)` | `Wed` or `Wednesday` |
| `month_name(month, language, form="alone")` | `form` is `alone`, `of` (as used after a day) or `short` |
| `month_year(day, language)` | `October 2026` |
| `short_date(day, language)` | `Aug 12` |
| `long_date(day, language)` | `28 September` |
| `day_heading(day, language, style)` | `numeric`: `12.08`. `full`: `Wednesday, 12 August`. Anything else: `Wed, Aug 12` |
| `state_word(raw_state, language)` | The word for a state such as `on` or `not_home`, or `None` |
| `earliest(context, moments)` | The first of the moments after `context.now`, in UTC, or `None`. Skips `None`. See [When it changes](#when-it-changes) |
| `next_midnight(context)` | The start of the next local day, in UTC. Where the clock skips midnight, the moment when it does |
| `next_hour(context)` | The next full hour on the local clock, in UTC |
| `last_day_of(start, end)` | Last day an event covers. An end at midnight belongs to the day before |
| `lines_of(text)` | The entries of a text option with one per line |
| `mentions_any(title, description, phrases)` | Whether an event contains one of the phrases, in any case |
| `drawable_icon(name, fallback)` | An icon someone typed, or `fallback` when no icon has that name |
| `condition_icon(condition)` | Icon for a weather condition, `weather-cloudy` when unknown |
| `entity_icon(entity_id, device_class=None)` | Icon from the device class or domain, `help-circle-outline` when unknown |

The locale files are English, German and Polish. Any other language, and a word that Polish lacks, gets
the English names and patterns.

**Sensor values** ([`sdk/readings.py`][readings]). These follow the option names of the built-in
sensor Inklets.

| Export | What it does |
|---|---|
| `Reading(name, icon, value, unit, color, is_attribute=False)` | What one entity shows. `text` joins value and unit. An attribute can be long, so cut it |
| `readings_of(context, ink)` | A `Reading` per pick. Needs a source `entities` and the options `decimals`, `showUnit` and, with alerts, `alertColor` |
| `format_value(state, display_state, decimals, language="en")` | A number with `decimals` places, or as reported for `"auto"` and when it is too large for a number, such as `7e1234567`. Other states give `display_state` |
| `value_of(data, decimals, language="en")` | The value in the data of `entity_state` as `readings_of` shows it, without its unit |
| `number_text(text, language)` | Write a numeric string with the decimal sign of the dashboard language. |
| `format_temperature(value, unit, decimals, language="en")` | A number with its unit, `°` when that is empty, or `—` for anything but a number. Never "-0" |
| `number_of(value)` | The number in a text, or `None` |
| `needs_number(data)` | Whether a dial needs another attribute: the chosen one is a word, or none is chosen for a thermostat, water heater, humidifier or weather |
| `limit_of(options, key)` | The number in a text option, or `None` |
| `is_alert(state, options)` | Whether the state is below `alertBelow` or above `alertAbove` |

**Lists** ([`sdk/lists.py`][lists]). For one line per entry, with a name and a value, and a last line
that counts what has no place. Status list and Battery overview use them.

| Export | What it does |
|---|---|
| `list_rows(height, needed, most=None)` | `ListRows(count, height, has_counter)`: the rows that fit and how high each is, with room kept for the counter when some do not |
| `most_important(entries, places, importance)` | The entries that get a place, lowest `importance` first, and those that do not. Both stay in order |
| `list_text_size(options, row_height, fits)` | The largest text size at which `fits(size)` is true, but not so small that nobody can read it |
| `text_room(value, size)` | The width a box needs to keep a text on one line |
| `value_width(name, value, size, room)` | The width of the value: whole, unless a long name needs some of it |
| `list_counter(look, value, width, color)` | The node of the last line |
| `fits_counter(value, width)` | Whether a text fits in the last line at its usual size |
| `LIST_GAP` | The space between the parts of a line and at its ends |

**Dials and ranges** ([`sdk/dial.py`][dial], [`sdk/ranges.py`][ranges])

| Export | What it does |
|---|---|
| `Dial(x, y, radius, start, sweep, low, high)` | A scale along an arc. Has `angle(value)`, `point(angle, distance)`, `place(value, distance)` and `end` |
| `Stroke(color, width)` | Color and thickness of a part |
| `dial` | The module with the drawing functions below |
| `Span(first, last, color)` | A stretch of a scale in one color |
| `spans_of(ranges, low, high)` | Turns an `opendisplay_ranges` value into sorted spans |
| `scale_of(options)` | The options `min` and `max` as `(low, high)`. A scale without a length is one unit long, or ends at the next number when one unit is nothing beside a huge one |

Functions of `dial`, all taking a `Dial` first: `band(first, last, *, thickness, color)`,
`outline_band(first, last, *, thickness, stroke)`, `ticks(values, *, inner, outer, stroke)`,
`pointer(value, *, inner, outer, stroke)`, `needle(value, *, length, stroke)` and
`hub(radius, color)`. Angles are in degrees, clockwise from three o'clock. `band`, `outline_band`
and `ticks` return lists; `pointer`, `needle` and `hub` return one element.

**Bars** ([`sdk/bars.py`][sdk-bars])

| Export | What it does |
|---|---|
| `bar_share(state, scale)` | How full the bar of a state is, in whole percent from 0 to 100, or `None` when it is not a number. A value outside the scale is 0 or 100 |
| `bar(look, progress, *, color, **fields)` | A `progress_bar` node for `compose` in one color. `fields` are its size (`w`, `h`, `grow`) and `direction` (`right`, `left`, `up`, `down`) |
| `colored_bar(look, value, scale, spans, *, direction="right", **fields)` | A bar in the color of each span it passes, in ink before the first one |
| `bar_text_width(value, size)` | The width in which a text beside a bar stays whole and on one line, in every font |
| `BAR_HEIGHT_SHARE`, `MIN_WIDTH_WITH_BARS` | The height of a bar in a line of text, as a share of the text size, and the narrowest frame of a list with bars |

#### What `compose` accepts

`compose` calls [`odl-layout`](https://github.com/OpenDisplay/odl-layout), pinned to 0.1.1 in
[`manifest.json`][ha-manifest]. This summary was read from that version:

| Container | Fields of its own |
|---|---|
| `row`, `column` | `children`, `justify` (`start`, `center`, `end`, `space-between`), `align` (`start`, `center`, `end`, `stretch`; default `center` in a row and `stretch` in a column) |
| `stack` | `children` on top of each other, `align` and `valign` (default `stretch`). A child with `position: absolute` uses `x` and `y` |
| `grid` | `children`, `cols` (default 1). A child may have `span` |
| `list` | `items`, `cols` or `max_cols`, `overflow_counter`, `overflow_text`, `overflow_size`, `overflow_color`. Hides items that do not fit |

- **Every container** also takes `gap`, `padding` (one, two or four values), `background`,
  `border`, `border_width` and `radius`.
- **Every child** takes `w`, `h`, `grow` and `align_self`. `{type: spacer}` takes free space.
- **Leaves** are the ODL types `text`, `multiline`, `icon`, `icon_sequence`, `qrcode`, `dlimg`,
  `rectangle`, `ellipse`, `progress_bar`, `plot`, `line`, `circle`, `arc` and `polygon`. Any other
  type inside a container raises `LayoutError`.
- **Sizes** are pixels, a percentage, or `xs`, `sm`, `md`, `lg`, `xl`, `xxl`. The names scale with
  the shorter side of the Inklet's own box, not of the display.
- **Lines of a text** are limited with `clamp`. `max_lines` limits nothing here: the layout keeps
  room for all lines and the renderer draws them, except with `exact_layout`.
- **Content that does not fit** is still returned, and the editor shows a warning. See
  [Content that does not fit](#content-that-does-not-fit).

Two limits come from Studio: the chosen `font` reaches `children` but not the `items` of a `list`,
and a dial has to be placed by arithmetic rather than by `compose`.

The smallest complete renderer is [`hello_world/renderer.py`][hello-renderer].

#### Content that does not fit

Sources: [`sdk/layout_overflow.py`][layout-overflow], [`widget_fit.py`][widget-fit],
[`render_warnings.py`][render-warnings].

The editor shows a hint automatically. A renderer does nothing for it and stays a pure function.

- `compose` notes what `odl-layout` reports for the render that is running. Its result is the same.
  This needs an `odl-layout` whose report lists `frame_overflows`; the pinned 0.1.1 has none, so
  there is no hint about the content.
- What counts is what is drawn, not the frames: blank space below the letters is no overflow. The
  report names the axis, for a row, column, grid or stack and for a single text or icon.
- Only layouts whose elements the renderer returns count, as they are or as copies. Copies may have
  other colors. For copies that are changed in another way, or that two layouts could explain, there
  is no hint.
- More than 3 px has to be missing. Up to that, only the edge of a letter touches what is next to it.
- An Inklet smaller than `minSize` gives a hint too. Each axis has at most one: the one with the
  larger shortage. If elements were dropped as well, the hint says that parts are not drawn.
- Rows that a `list` leaves out and text shortened by `clamp` or `truncate` give no hint.
- Not reported: anything placed without `compose`, a layout made in an earlier render and kept by the
  renderer, and one made in a thread that the renderer starts itself. The report also stays silent
  where the library cannot know what is drawn, such as text with `parse_colors`.

### Failure behaviour

Sources: [`widgets/__init__.py`][registry], [`compiler.py`][compiler], [`resolver.py`][resolver],
[`websocket.py`][websocket], [`media_source.py`][media-source].

| What goes wrong | Result |
|---|---|
| A package fails to load, for any reason, also when its code raises `SystemExit` or `CancelledError` | It is skipped, listed in `widgetErrors` and logged. Others load |
| `minStudioVersion` is newer than Studio | The same, with the message `needs OpenDisplay Studio <version> or newer; this is <version>`. It comes before every other check of the manifest, and no code of the package runs. A beta is older than its release: `0.4.0-beta.1` does not satisfy `0.4.0` |
| The package is not installed | The item is kept and drawn as a hatched frame with its type. Warning `widget_not_installed` |
| A provider raises anything, `SystemExit` included, or a wrong `IncompleteData` | The pick gets its last data, at most 24 hours old, or else the provider's placeholder. `displayData` always gets the placeholder. Warning `source_failed` with the source, the error and the `age` of the data in seconds. Without `age` there was none. An error other than `HomeAssistantError`, `KeyError` or `ValueError` is logged with its traceback, once like that of a renderer; the others are in the log at the debug level |
| A provider hangs | The same after 10 s, with the message "no answer within 10 s" |
| `placeholder` raises | The pick gets `{"id": source_id, "missing": True}` |
| The history of a `plot` cannot be read, or takes longer than 10 s | All plots of the dashboard are left out. One warning `history_failed` with the error |
| An entity does not exist | The shared state, history and weather providers return a placeholder without a warning |
| A renderer raises anything, `SystemExit` included | A placeholder in its frame. Warning `widget_failed` with the error |
| A renderer returns something that is not a list or other iterable of ODL elements, or one with a position that is no number, a value that is not plain, or without what Studio reads itself, such as the `url` of a picture ([`element_check.py`][element-check]) | The same |
| `NEXT_CHANGE` or `next_change` of a provider raises anything, `SystemExit` included, or returns something that is no `datetime` with a time zone, or a time that Home Assistant's zone cannot write | That function reports nothing. The Inklet is drawn, without a warning. Logged once like the error of a renderer |
| `renderer.py` exports a `NEXT_CHANGE` that is no function | The package fails to load, as above |
| `odl-renderer` rejects one of its elements, such as an unknown icon | The same, for the whole Inklet. The rejected elements stay visible in the ODL tab |
| A picture of a `dlimg` element cannot be loaded or decoded | Only that picture is left out. Warning `image_failed` with the address and the reason |
| The data it needs cannot be asked for, because a parameter is not hashable | The same |
| A renderer never returns | The same after 30 s, and other pictures go on. The time counts from the start of the renderer and includes `NEXT_CHANGE` and the example. The Inklet is not run again on any dashboard until that run ends, a reload brings other code (`.py` files) or Home Assistant restarts. Until then it has its placeholder at once. The log names it once. What the late run returns is not used. A thread cannot be stopped, so it keeps one of the threads of Home Assistant ([`hanging_runs.py`][hanging-runs]) |
| Four different Inklets never return; changed code counts as another one | No Inklet is run, built-ins included, until one of them ends or Home Assistant restarts. Each has a placeholder and a warning `widget_failed` that says so. Everything else is drawn |
| Rendering takes longer than 200 ms | Warning `widget_slow`. The result is used |
| Elements start outside the frame | They are dropped. One warning `elements_dropped` per Inklet, unless a `content_overflow` on the same axis explains it |
| Content does not fit, or the Inklet is below `minSize` | It is drawn. Warning `content_overflow` or `below_minimum_size` with the axis and the pixels |
| Nothing is picked | No error. `context.sources[key]` and `context.data[key]` are `[]`, and the renderer has to draw a message |
| `migrations.py` does not run, has no dictionary `MIGRATIONS`, or a key in it is no version, longer than 64 characters or newer than the package, or a value is no function | The package fails to load, as above |
| A migration raises anything, `SystemExit` included, or returns something that is no `config` | Like invalid options. The error names the item, the Inklet, both versions and the migration. The traceback is logged once |
| Migrated sources or options are invalid | Like invalid options. The error names the item, the Inklet and both versions |
| An item from a newer version than the installed one | It is used if its sources and options fit. Otherwise like invalid options, and the error names the newer version |
| Stored sources or options are invalid | `DashboardValidationError`. Saving or preview is refused. At startup and after a reload the dashboard is kept unchanged and shown as broken |

**The placeholder** is a frame with "<name> could not be drawn" in the language of the dashboard, cut
to fit ([`placeholders.py`][placeholders]). The error itself is only in the warning and the log. The
traceback is logged once per item and kind of failure, which is the type of the error and the line that
raised it. Until the Inklets are reloaded, the same failure is then only logged at the debug level.
All other items are drawn as without the failure, for the preview, the Media Source and sending.

**Plain values.** Studio copies what a renderer returns, so changing it later has no effect. Allowed are
text, numbers of up to 64 bits, `True`, `False`, `None`, bytes, lists, tuples and dictionaries. A date
or time becomes its text. An Inklet may return 200,000 values, nested 20 deep.

`odl-renderer` stops at the first element it cannot draw. Studio then replaces the Inklet of that
element and draws again ([`contained_drawing.py`][contained-drawing]). A primitive is left out, with
the warning `element_failed`. Without a failure, there is one drawing.

The whole dashboard still stops when Studio itself cannot compile a container or a primitive, or when
the renderer names no element. What the caller sees then:

| Caller | `DashboardCompileError`, `OdlRenderError` | Any other exception |
|---|---|---|
| Preview | Error `preview_failed`, and a warning in the log | Error `preview_failed`, with the traceback in the log |
| Send to device | Error `render_failed` | Not caught by Studio, except `HomeAssistantError`, which gives `send_failed` |
| Media Source | `Unresolvable`, and an error in the log | Not caught by Studio |

A warning is a code with the item's id and name and its values. The panel turns it into text in the
language of Home Assistant. For the Media Source and for sending, warnings are discarded: they never
appear in the picture and never stop it.

### Loading and reload

Sources: [`widget_reload.py`][reload], [`widgets/__init__.py`][registry].

Packages load at setup and on each of these:

| Trigger | Access | Result |
|---|---|---|
| **Reload widgets** in the Library, in Settings, and on an Inklet that is not installed | Admin | Calls the command below, updates the catalog, shows a notice and refreshes the preview |
| WebSocket command `opendisplay_studio/reload_widgets`, optional `language` (default `en`) | Admin | `{"widgets": [...], "widgetErrors": [{"folder", "message", "origin", "originName"}], "dashboards": [...], "brokenDashboards": [{"id", "name", "updatedAt", "error"}], "widgetsRevision"}`. The error `reload_failed` if nothing could be loaded |
| Action `opendisplay_studio.reload_widgets`, no fields | Whoever may call actions | Nothing. It fails with a reason if nothing could be loaded |

All use `async_reload_widgets`, which builds a new registry in the executor and then swaps it in.
Reloading the config entry does not reload packages.

**Only one reload runs at a time.** Whoever asks while one runs waits for one more run, together with
all others who ask by then. So everybody gets the files as they were when they asked, or later. A
run goes on when the one who asked has gone. One that fails changes nothing, and the next one runs as
usual. An installation or a removal waits for a reload in the same way, and a reload waits for it.

**A package whose code hangs** while it is loaded ends the reload after 60 seconds. The message in the
panel, the error of the action and the log name the package that was read then. Until it is repaired
or removed, each reload takes 60 seconds, changes nothing for any package, and leaves one more thread
that runs until Home Assistant is restarted. If the time is over before any package was read, Home
Assistant was too busy or its disk too slow. The messages say this then, and name no folder.

**Every open panel hears of a reload**, wherever it was started:

| Command | Access | Result |
|---|---|---|
| `opendisplay_studio/subscribe_widgets` | Admin | The event `{"widgetsRevision"}`, now and after each reload |
| `opendisplay_studio/list_widgets`, optional `language` (default `en`) | Admin | The same answer as `reload_widgets`, without loading anything |

`widgetsRevision` names the loaded packages. It is another one after each reload and each restart of
Home Assistant. `bootstrap` has it too. A panel that has another one asks for the list, also after the
connection was lost. It first waits until the user has ended a drag, closed a dialog or menu, and
finished a text with Enter or by leaving the field. A search does not count. It also waits while the
user is in a field of an Inklet that has other options or another version now. It shows no notice.

**Per package**, in order: read `widget.yml`, check the manifest, check the folder name, load the
renderer, load the provider, load translations, read `preview.png`, load `migrations.py`, check that
the `data` of every source exists, check that the id is free.

**Module names.** A user package's file is run from source under
`opendisplay_studio_widget_<folder>_<file>_<digest>`, where the digest covers the path of the folder
and all its `*.py` files. Changed code is therefore really loaded again, and a package on trial
never shares a module with the installed one. A built-in is imported normally, so
Python keeps its modules: a reload picks up a changed `widget.yml`, translation or picture, but
changed Python code only after a restart.

**Stored dashboards** are checked again after a reload. One that no longer validates is shown as
broken and keeps its stored record. One that validates again returns by itself. Items from an older
version are [converted](#migrations) in memory. A reload never writes a dashboard.

**The open editor** gets the new form right after a reload, also after one from elsewhere. The panel
sends the items of another version than the catalog to
`opendisplay_studio/migrate_widgets`, and puts the answers into the open dashboard and all its undo
and redo steps when they arrive. The command runs the same check as for a stored dashboard and
stores nothing.

| Command | Access | Result |
|---|---|---|
| `opendisplay_studio/migrate_widgets`, with `widgets`: at most 256 objects like `widget` in [The stored item](#the-stored-item) | Admin | `{"widgets": [{"widget"}]}` in the same order. One that cannot be converted comes back unchanged, with an `error` beside it |

- The conversion is no undo step and no unsaved change.
- Until the answer is there, the inspector shows the fields of the item's own version. An edit made
  meanwhile keeps the old form, and the panel asks for it again. If the panel never loaded that
  version, for example because the package was missing before, its options and sources cannot be
  edited until it is converted. The inspector says so.
- An answer is only used for an item with exactly the content that was sent.
- The clipboard is converted when it is pasted. Unless all of it gets the installed versions, nothing
  is pasted and the editor says why. A paste that waits goes in after the drag that is going on. It
  ends when the user opens another view or dashboard or the settings, or replaces the elements with
  those of a file.
- More than 256 different items go in several requests. If one gets no answer, its items keep their
  form and the editor says so. The other answers are used. A save, or the next reload, converts the
  rest.
- An edited text in the YAML tab stays as it is. **Apply** converts it.

### Inklets of other integrations

Source: [`widget_platforms.py`][platforms].

An integration for Home Assistant can bring Inklets. They are in the Library as soon as it is loaded.
Nothing has to be confirmed in Studio, because whoever installed the integration already trusted its
code. It needs one file, `custom_components/<domain>/opendisplay_studio.py`, with one function:

```python
from pathlib import Path


def async_get_widget_folder(hass):
    """Return the folder with the packages, one folder for each Inklet."""
    return Path(__file__).parent / "inklets"
```

- It returns the `Path` of a folder that exists, and nothing else. It runs in the event loop, so it
  must not read files or wait. It may be `async def`.
- Nothing imports Studio. The integration works without it and names it nowhere.
- Each folder in it is a package like any other, with the same loader and the same checks. A
  `provider.py` can import its own integration, with the full name:
  `from custom_components.<domain> import …`.
- An author best begins each `id` with the domain, such as `acme-solar-today`, so that it is unique.

**When they come.** Home Assistant loads the integration first, so they come after the other Inklets.
Until then, and without the integration, their items show the placeholder of a missing Inklet.
Displays that Studio keeps up to date wait two minutes after the start, so they do not get that
picture. The Media Source and an action in the first seconds can.

**When they go.** An integration with config entries offers its Inklets as long as one entry is not
disabled. Disabling or deleting the last one takes them away, and a new or enabled one brings them
back. Reloading an entry or one that fails changes nothing. Home Assistant does not tell when an
entry is disabled whose migration failed; the next reload of the Inklets notices it. An integration
from YAML offers them until the restart. One whose last entry was removed after Home Assistant had
started, but before Studio was set up, looks like one from YAML, so its Inklets stay until the restart
too. Items keep their settings, and stored dashboards are never written.

**Loaded once.** A package that loaded stays as it is until Home Assistant is restarted, also when an
update changed its files, because the old code of the integration runs until then too. So do its
`states.yml` and the list of the packages. A package that failed is tried again when somebody asks
for a reload, and when an entry is enabled or added after the Inklets of the integration were gone,
with the files that are there then. Another integration that arrives and an installation neither do
this nor wait for it. The same goes for a function that failed. Studio also asks it again when an entry
of the integration gets ready, three times at most, because it can need what only a loaded entry has.
Three mistakes last until Home Assistant is restarted, and the message says so: the file cannot be
imported, it has no such function, or an `async` function did not return in time.

**What goes wrong** is one entry in `widgetErrors` and one warning in the log, each with the name of
the integration. The warning comes once, and not again at each reload. Nobody else is affected.

| What | `folder` of the entry |
|---|---|
| The file cannot be imported or has no such function; the function raises an error, returns something else or a folder that does not exist or has no package | The domain |
| A package does not load, or its ID is taken | The folder of the package |

An integration may take 30 seconds for all of it. Its packages are loaded beside each other, so each
that hangs has its own entry, and the others load. Within this time a package with migrations also
converts what is stored, so that a migration that hangs does not do it in the event loop. What is not
done then is given up, and is not begun again as long as it runs. A function that does not return at all
stops Home Assistant, as any other code in the event loop does.

Studio does not guard against more than that. Packages that hang keep threads of Home Assistant busy
until the restart, and many of them leave none for others. An error whose text, or a module whose
`__getattr__`, reads files or waits does this in the event loop.

### Review of an upload

Sources: [`package_upload.py`][upload], [`installed_packages.py`][installed],
[`websocket_packages.py`][review].

The command tells what an uploaded package is and what it would
replace. **Nothing of the package runs, is imported or compiled, or is written to the disk**, and
nothing is kept after the answer. A mistake in its Python code is therefore not found. That the
command accepts a package does not mean that it is safe.

| Command | Access | Result |
|---|---|---|
| `opendisplay_studio/review_widget_package`, with `data`: the ZIP file in base64 | Admin | `{"digest", "id", "name", "version", "author", "description", "preview", "replaces"}` |

- `digest` is the SHA-256 of the ZIP file. `preview` is a data URL, or `null` without a usable picture.
- `name`, `author` and `description` come from the manifest, in one line, without control and
  direction characters, and with at most 100, 100 and 300 characters and four marks on a letter.
  `author` is `""` when the manifest has none that can be seen. Such a `name` becomes the `id`.
  The list of the widgets gives these texts in the same way, also the translated ones
  ([`strangers_text.py`][strangers]).
- `replaces` is `null` when the folder of the package is free. Otherwise it is
  `{"version", "author", "change", "fingerprint", "isCheckout", "usedBy"}`. It is read from the disk,
  so a package that did not load is told too. `version` is `null` when its `widget.yml` does not say it.
- `change` is `newer`, `older`, `same` for the same version with other files, `identical` for the
  same files, or `unknown` without an installed version.
- `fingerprint` is a hash over the paths and contents of the installed files. A link in the package
  counts with its target and is not followed. What cannot be read counts as such. `usedBy` lists
  the `id` and `name` of each stored dashboard with this Inklet, also of a broken one.
- `isCheckout` is `true` when the installed folder itself has a `.git`. Such a folder is neither
  replaced nor removed, see below. It is `false` for a link to a checkout.

**The ZIP file** holds one package, at any depth: the folder of its only `widget.yml`, which can have
any name. What is beside that folder is left out, and so are `__pycache__`, `__MACOSX`, `*.pyc` and
names that begin with a dot.

| What | Limit | Error code |
|---|---|---|
| ZIP file | 2 MB | `package_too_large` |
| Entries in it, also beside the package | 1000 | `package_too_large` |
| Package, unpacked | 8 MB and 200 files, counted while reading | `package_too_large` |
| `widget.yml` | 64 KB, UTF-8, without YAML aliases | `invalid_package` |
| `id` | 64 characters | `invalid_package` |
| Path of an entry, also beside the package | 200 characters, and 255 bytes for each part. Not absolute, and without `..`, a backslash, a colon and control characters. None twice, also not in other case | `invalid_package` |
| Entries of the package | Files and folders, no links or devices. Stored or deflate, without a password | `invalid_package` |

A link, a password or another packing beside the package does no harm, because nothing there is
read. A download of a whole repository may have one.

| Error code | When |
|---|---|
| `several_packages` | There is more than one `widget.yml` |
| `needs_newer_studio` | `minStudioVersion` is newer than this Studio. Checked before the rest of the manifest |
| `reserved_id` | The `id` belongs to a built-in |
| `provided_id` | The Inklet comes with another integration and is updated with it, also when it did not load. The name of the integration is `integration` in `translation_placeholders`. Only if the user has no package with this `id`: one that is there is used instead of the one of the integration, and can still be replaced |
| `invalid_package` | Also when the file is no ZIP file or a damaged one, the manifest is wrong, or the renderer, the provider or `translations/en.json` is missing |

Reviews run in the executor, one at a time.

### Installing and removing

Sources: [`package_installation.py`][installation], [`package_folders.py`][folders],
[`websocket_packages.py`][review], [`package-work.ts`][package-work] for the panel.

| Command | Access | Result |
|---|---|---|
| `opendisplay_studio/install_widget_package`, with `data`, `digest`, `replaces`, optional `accept_broken` (default `false`) and `language` (default `en`) | Admin | The answer of `reload_widgets`, and the `id` of the Inklet |
| `opendisplay_studio/remove_widget_package`, with `folder`, optional `force` (default `false`) and `language` (default `en`) | Admin | The answer of `reload_widgets` |

`data` is the same ZIP file as in the review, `digest` is what the review answered, and `replaces` is
its `replaces.fingerprint`, or `null` if that was `null`. The backend keeps nothing between the two
commands. `folder` is the name of the folder: the `id` with `_` for each `-`, or the `folder` of an
entry in `widgetErrors`.

**An installation** goes through these steps. Until step 5, the installed package is untouched.

1. Compare `digest`, review the file again, and compare `replaces` with what is on the disk. Before
   this, nothing of the upload is written.
2. Write the files to `<config>/opendisplay_studio/installing/<random>/new/<folder>/`, which the
   loader does not read. They get the usual rights of new files, whatever the ZIP file says.
3. **Trial:** load the package from there with the normal loader. This is the first time that its code
   runs. It may take 30 seconds.
4. Within the same time, convert and check every stored dashboard and group template with the new
   package. Also look which other Inklets of the user would not load any more, because the new package
   lacks a [provider](#package-providers) that they use. If something can be used now but not with the
   new package, stop and name it, unless `accept_broken` is `true`. That is one yes for all. What
   became broken is in `brokenDashboards` and `widgetErrors` of the answer.
5. Compare `replaces` again, move the installed package to `installing/`, and move the new one to its
   place. If that fails, the old one goes back.
6. Load all packages as in a reload, before another installation, removal or reload can begin. The
   code of a package therefore runs twice. If the new one does not load this time, the error is
   `not_reloaded`.

**A removal** moves the package out of `widgets/`, deletes it and loads all again. Items on
dashboards keep their settings and show the placeholder of a missing Inklet. Without `force`, it
first names what needs the package: dashboards, group templates, and other Inklets that use its
provider, with the dashboards and templates that have those. If an integration brings an Inklet with
the same `id`, that one takes over. Then only dashboards and templates that cannot be used with it are
named, such as one with an option that it does not have. As long as the integration is active, the
package cannot be added again (`provided_id`), also when the Inklet of the integration does not load.
The panel says so before it removes a package that something needs.

- **Stored dashboards and templates are never written** by any of this.
- **A link** in the place of a package is replaced and removed as a link. Its target stays. So do the
  targets of links inside a package.
- **A `.git` directly in the folder** keeps it from being replaced and removed. It is in no
  fingerprint, and deleting it could delete the only copy of a history.
- **Other hidden files are lost** when a package is replaced: names that begin with a dot, such as
  `.vscode`, are in no fingerprint and no upload, and nothing tells of them. The same goes for
  `__pycache__` and `*.pyc`.
- **One at a time.** Of two installations of the same package, the second gets `changed_installed`.
- **Whoever asked may go away.** The work goes on to its end, unless Home Assistant stops.
- **When Home Assistant stops in the middle**, the next start finds the old package or the new one,
  as a whole. Before it loads the packages, it puts back one that was moved away without a
  successor, and deletes `installing/`. Moving a package and tidying up never run at the same time.
  What cannot be deleted stays, with a warning in the log, until the next start, installation or
  removal.
- **Code that hangs in the trial** goes on in its thread until it ends or Home Assistant is
  restarted. The message of `load_failed` says so, and a warning in the log names the package. Nothing
  is installed, and the next reload or installation does not wait for it. A removal looks in the same
  way what would break, also with `force`. If that hangs, nothing is removed. If integrations came or
  went meanwhile, it reloads the packages and looks again, three times at most.

| Error code | When | Details |
|---|---|---|
| Those of the review | The file is refused | |
| `changed_upload` | `data` is not the file with this `digest` | |
| `changed_installed` | What is in the place of the package is not what the review saw. Review again | |
| `is_checkout` | The installed folder itself has a `.git`. `force` and `accept_broken` do not change this | |
| `load_failed` | The package raised an error, called `sys.exit()` or did not finish in the trial. The message has the reason of the loader. For a removal: a migration of the Inklet that would take over did not finish. Nothing was removed. Disabling the integration helps. Without `integration`, the check took too long or the integrations changed each time | Only for such a removal: `integration`, its name |
| `dashboards_would_break` | See step 4. Also when only templates or other Inklets are concerned | `dashboards`, `templates` and `widgets`, each a list of `id` and `name`. `dashboards` and `templates` hold those that cannot be used, and those that lose an Inklet in `widgets`. Without those that are broken already |
| `write_failed` | The disk is full, a right is missing, or `installing/` and `widgets/` are on different disks. What was installed is still in its place, or comes back at the next start, installation or removal | |
| `package_in_use` | Only for a removal without `force`: something needs the package | `usedBy` (dashboards), `templates` and `widgets` (other Inklets that would not load), each a list of `id` and `name`. `usedBy` and `templates` hold broken ones too. If an integration brings the Inklet as well: its name as `integration`, and `takesOver`, which is `false` if its Inklet did not load |
| `not_found` | There is no such package of the user. A folder without a `widget.yml` is none | |
| `not_reloaded` | The package **is** installed or removed, but the reload failed. If the whole reload failed, the widgets from before are used until the next reload that works. If only this package did not load in its place, it is in `widgetErrors` and the others are new | `folder`, `path` and `seconds` if a package hangs, only `seconds` if none was read in time. `folder` and `reason` if only this one did not load. Otherwise nothing |

The details are in `translation_placeholders` of the error. The message is English.

**In the panel** (Settings, Widgets) all of this is one dialog at a time:

- The file is read once, and the same bytes are sent for the review and the installation.
- The question names the package and warns that it is a program which Studio cannot check, for every
  package and each time. It starts on Cancel. Nothing can be confirmed for files that are installed
  already and for a checkout.
- After `changed_installed` the panel reviews the same bytes again and asks again. After
  `dashboards_would_break` or `package_in_use` it names everything in the lists and asks once more.
- While the backend works, the dialog can be closed. The result is shown under Widgets, or
  wherever the user is by then. Without an answer, because the connection was lost, the panel says
  that it does not know, and hears of the change by `subscribe_widgets`.
- `not_reloaded` is told as installed or removed, with what is missing.
- After an installation the panel names the dashboards that became broken with it and the packages
  that stopped loading. It takes them from the answer.
- Remove is on each package of the user, also on one that did not load, and never on a built-in.

### What the panel receives and shows

Sources: [`widgets/__init__.py`][registry], [`websocket.py`][websocket],
[`widget-fields.ts`][widget-fields], [`ods-inspector.ts`][inspector], [`ods-library.ts`][library].

`opendisplay_studio/bootstrap` returns `widgets` and `widgetErrors`. Each definition, sorted by id:

| Key | Content |
|---|---|
| `id`, `version`, `icon`, `author`, `layout` | From the manifest |
| `name`, `description`, `category` | Translated |
| `builtin` | Whether Studio ships it |
| `origin` | `builtin`, `user`, or the domain of the integration that brings it. An entry in `widgetErrors` has it too. Only a package of `user` can be removed |
| `originName` | The name of that integration, in one line, without control and direction characters, and with at most 100 characters. Its domain if nothing of the name can be seen. Only for one of an integration |
| `preview` | `preview.png` as a data URL, or `null` |
| `sources` | From the manifest, with translated labels |
| `options` | From the manifest, with translated labels, a `default` for every field, and `select` choices as `{value, label}` |

`data`, `renderer`, `provider`, `api` and `minStudioVersion` are not sent.

**Controls.** `widgetFieldAsPrimitive` describes an option or `perSource` field like a field of a
primitive, so both use the same controls:

| Selector | Control |
|---|---|
| `boolean` | Switch |
| `number` | Number field with `min`, `max` and `unit_of_measurement`. Rounds to whole numbers unless `step: any` |
| `select`, single | Choice of the translated labels |
| `text` | One line, or several with `multiline: true` |
| `opendisplay_color` | Color picker with the display's colors. An `optional` field has an Auto choice |
| `opendisplay_font` | Font list |
| `opendisplay_ranges` | List of ranges |
| `attribute` in `perSource` | Home Assistant's `ha-form`, with the attributes of the picked entity except those that hold a secret or say nothing on a picture |
| `state` | Home Assistant's `ha-form`, with the states of an entity: the picked one in `perSource`, and the first pick of the first source in an option. When that pick has a field `attribute`, the list has the values of that attribute |
| Anything else | Home Assistant's `ha-form` |

An unset `optional` field shows "Auto". Sources always use `ha-form` with the manifest's selector.
Below the picker, each pick has an expandable row with its `perSource` fields. When exactly one pick
is replaced by another in its place, the new one keeps those fields, except an attribute.

**Properties panel.** Order: `Layout` (position, size, padding, visibility; not in a Basic
dashboard), `Data sources`, then the option sections, of which the first is open. A section with
changed values can be reset. An Inklet that is not installed shows a warning and a reload button.

**Library.** Entries are grouped by category and show icon, name and description. User packages have
a "user" badge, and packages that failed are listed. `preview.png` appears only in Settings.

**Placing.** A new item gets `defaultSize`, reduced to the working area, and empty sources. In a
Basic dashboard it goes to the chosen region if that is free, or else to the first free one.
Resizing by mouse stops at `minSize`; typed sizes and regions do not, but give a warning.

**Automatic layouts.** For each dimension, the dashboard size rule comes first, then the
space allocated by Flexbox, Grid or Masonry, then the package's `layout.defaultSize`.
The layout engine applies the dashboard's constraints and aspect ratio. A frame below
`layout.minSize` gives a warning and stays that size. Changing readings or missing source
data never changes the frame.

Studio copies the package default into `widget.fallbackSize` when validating a new item in
an automatic container. It has exactly two fields, `width` and `height`, whole numbers
from 1 to 4096. If the package is missing, its placeholder uses the saved size for open
dimensions, or 100 px each without it. Reinstalling a package makes its current defaults
count again and leaves the saved size alone.

### Preview refresh and dependencies

Sources: [`compiler.py`][compiler], [`preview-refresh.ts`][preview-refresh].

- The preview adds the set from `DataProvider.entities_read(source_id, value)` for each pick
  to `dependencies.entities`, along with the entities the templates use. The default is
  `{source_id}`. For a device the provider returns the ids of its entities. A hook that
  raises or returns anything other than a set of strings falls back to the default.
- When one of those states changes, the panel composes the preview again after 500 ms.
- The panel also composes every minute, but only when a **template** reads the clock. An Inklet
  cannot ask for that. Times such as "in 2 days", a lesson in progress or the clock stay as drawn
  until something else causes a render.
- The entities of a `plot` and the camera or image entity of a `dlimg` are dependencies too, also if
  the renderer names them by itself, if the element was left out because it has no data yet, and if
  the Inklet lies outside the display. Those of an element that starts outside the frame of its
  Inklet are not: the renderer decides where it goes, so a new state of them never brings it back.
  If an Inklet fails, its sources still count.
- The Media Source renders on every request, so nothing there depends on this.
- The preview does not use [`next_change_at`](#when-it-changes). Automatic refreshing of a display
  uses both: the entities of the last picture and `next_change_at` decide when it is drawn again.

### Development and testing

Sources: [`scripts/widget_devkit/`][devkit], [`scripts/widget_docs.py`][docs-generator],
[`tests/widgets/`][golden-tests]. The guide is [`widget-sdk.md`](widget-sdk.md). The devkit needs
the integration's Python packages, but no running Home Assistant.

**Examples in the dashboard editor.** A visible Inklet waits while any of its required
sources has no pick, also when another source has one. It can then show a labeled example. The first
preview that needs it reads the package's `states.yml` off the event loop. Reloading packages clears the cached states. Each candidate needs picks
for all required sources and corresponding provider data in the same order. Studio prefers
the most matching provider parameters, then English, then file order. Among as many matches, a
parameter that the manifest names earlier counts more. The state supplies picks,
data and time. The dashboard supplies the language, options, palette and frame.

Only the picture in the editor uses the example. Its item ID appears in `exampleItems`.
The ODL tab, warnings, dependencies and delivered pictures use the actual configuration.
Only an image prepared for upload resolves as sent media. The send response lists the names
of visible Inklets that drew a missing-source prompt in `sourcePrompts`.
An unusable example falls back to the normal drawing. Simulated picks never request live
images or recorder history. The example ends once every required source has a pick, even if one
fails.

**`states.yml`** maps each state ID to a scenario. Include at least one state.

| Key | Required | Meaning |
|---|---|---|
| `name` | No | Title in the preview page |
| `language` | Yes | Language of the runtime strings |
| `now` | Yes | ISO 8601 time, used as `context.now` |
| `options` | Yes, may be `{}` | Overrides of the defaults. Only `check` validates them |
| `sources` | Yes, may be `{}` | Picks by source key |
| `data` | Yes, may be `{}` | What the provider would return for each pick, in the same order |
| `field_data` | When a pick has an [entity in a field](#sources) | By source key, one map per pick in the same order: field to what its provider would return. `{}` for a pick without one |
| `old_data` | No | Reading times by source key |

For each source in `old_data`, list one entry per pick in order. Use the ISO 8601 time
of the last reading for old data and `null` for a fresh reading.

At any depth, text under the keys `now`, `start`, `end`, `due` and `datetime` becomes a
`datetime`. Under `until` and `drawn_at` only a time with a zone does; any other text stays as
it is. From [Weather][weather-states]:

```yaml
missing-sources:
  name: No weather entity chosen yet
  language: en
  now: "2026-09-30T08:30:00+02:00"
  options: {}
  sources:
    weather: []
  data:
    weather: []
```

**`preview.yml`**:

| Key | Default | Meaning |
|---|---|---|
| `palette` | `bw` | A palette id |
| `sizes` | 800 × 480, 800 × 240, 400 × 480 and 400 × 240 | List of `{name, width, height}` |
| `docs` | none | Documentation pictures: `{title, state, size, options, palette}`. The last two are optional. `size` is the name of a size |

**Commands**, from the repository root:

| Command | Does |
|---|---|
| `python -m scripts.widget_devkit serve [--root <folder>] [--port 8765]` | Preview page on 127.0.0.1. Draws each size, with state, options, palette and data to change. Watches `.py`, `.yml` and `.json` files |
| `python -m scripts.widget_devkit render --out <folder> [--root <folder>] [--widget <id>] [--option KEY=VALUE]` | Writes a PNG per state and size. `--option` can be repeated |
| `python -m scripts.widget_devkit check [--root <folder>] [--widget <id>]` | Says what is wrong with each Inklet, see below |
| `python -m scripts.widget_docs` | Rewrites [`widgets/README.md`](widgets/README.md), its pictures and each built-in's `preview.png` |

`--root` defaults to the built-ins; use `examples/widgets` for the example package.

**What `check` looks for.** It loads the packages beside the built-in ones, as Studio does, and draws
every state in each language of the package's `translations/` and in the state's own. The sizes are a
grid of 4 × 4 from the minimum to the default size, twice the default (at most 800 × 480) and those of
`preview.yml`. It reports:

- a package that does not load, or a `states.yml` that is missing or cannot be used, for example
  because of an option that Studio refuses;
- an error of the renderer, with its line, and what `odl-renderer` leaves out or replaces;
- content that needs more room than the frame has, by the same rule as the hint in the editor;
- anything drawn more than 3 px past an edge of the frame, and elements that start outside it;
- a label without English text (also of a category or of a choice that is no number), a key that
  another language of the package lacks, and a runtime string that the renderer asks for and nobody
  defined. An empty text counts as missing;
- for each state, a [`NEXT_CHANGE` or `next_change`](#when-it-changes) of the package that raises, that
  returns something other than a `datetime` with a time zone or `None`, or a time not later than the
  state's `now`. A provider is not asked about a pick with a time in `old_data`, or with `missing: true`.

Below the minimum size only errors count. The exit code is 0 without a problem, 1 with one and 2 when
no package was found. Known defects of built-ins are listed in
`scripts/widget_devkit/known_defects.py` and are not reported.

**What the preview shows.** Each size has its own layout warnings and an expandable
**ODL YAML** section with the elements used to draw that picture. The preview and the PNGs
from `render` send all elements to `odl-renderer`, so part of a label may still be visible
when its anchor is outside the frame. Studio and `check` drop elements anchored outside the
frame before drawing.

The preview and `render` omit dashboard padding, option validation and fonts installed by the
user. The palette sets only `palette` and `accent_color`. The picture keeps its original colors.

**Tests of built-ins.** Each state is drawn at the minimum, default and a large size (twice the
default, at most 800 × 480):

- in `bw`, compared pixel for pixel with `tests/widgets/golden/<id>/<state>-<size>.png`;
- in `spectra6`, checked only for size.

In both, no element may start outside the frame. Every built-in needs a state `missing-sources` that
draws text; one without sources draws what it always draws. `UPDATE_GOLDEN=1 python -m pytest tests/widgets` writes the pictures again. On `studio_v2`
run it on Linux with `.venv-dev/bin/python`, made by `python -m scripts.dev_environment`, because the
released renderer draws old icons. Another test fails when the generated catalog page is out of date.

**Example.** [`examples/widgets/hello_world/`][hello] is a complete user package.
[`tests/test_example_widget.py`][example-test] installs and renders it.

### Catalog

The generated [catalog page](widgets/README.md) has every option and pictures. In short:

| Id | Source and most picks | Default size | Minimum size | Provider | Distinctive options |
|---|---|---|---|---|---|
| [`agenda`][w-agenda] | `calendars`, 10 | 360 × 240 | 180 × 90 | `calendar_events` | `maxEvents`, `days`, `groupByDay`, `emptyText` |
| [`battery`][w-battery] | `entities`, 1 | 200 × 100 | 24 × 24 | `entity_state` | `style`, `percentagePlacement`, `orientation`, `lowLevel` |
| [`battery-overview`][w-battery-overview] | `entities`, 100 | 280 × 200 | 160 × 80 | `entity_state` | `sortLowest`, `maxRows`, `lowLevel`, `alertColor` |
| [`calendar`][w-calendar] | `calendars`, 10 | 800 × 480 | 240 × 140 | `calendar:events` | `view` (`upcoming`, `agenda`, `day`, `week`, `weeks`), `firstHour`, `lastHour`, `monthMode`, `ignore` |
| [`clock`][w-clock] | none | 280 × 140 | 120 × 64 | none | `format` (`both`, `time`, `date`), `showWeekday`, `size` |
| [`countdown`][w-countdown] | `calendar`, 1 (optional) | 240 × 160 | 160 × 80 | `calendar_events` | `title`, `date`, `yearly`, `showDate`, `ignore` |
| [`device-card`][w-device] | `device`, 1 | 240 × 160 | 160 × 80 | `device_entities` | `title`, `showArea`, `maxRows`, `decimals`, `showIcon`, `showDividers` |
| [`energy-overview`][w-energy] | none | 400 × 240 | 160 × 80 | `home_energy` | `showNow`, `showToday`, `showSolar`, `showGrid`, `showBattery`, `showHome`, `decimals` |
| [`gauge`][w-gauge] | `entities`, 1 | 240 × 160 | 96 × 64 | `entity_state` | `style` (`needle`, `arc`, `bar`), `orientation`, `min`, `max`, `ranges` |
| [`hero-weather`][w-hero] | `weather`, 1 | 320 × 200 | 160 × 80 | `weather_forecast` | `decimals`, `accentColor` |
| [`history-chart`][w-history] | `entities`, 1–4 | 400 × 200 | 200 × 100 | `entity_history` | `span` (`hours`, `4-weeks`, `3-months`, `12-months`, `5-years`), `hours`, `bars`, `low`, `high`, `showLegend`, `use24h` |
| [`hourly-weather-chart`][w-hourly] | `weather`, 1 | 400 × 200 | 200 × 100 | `weather_forecast` | `hours`, `rain`, `use24h`, `accentColor` |
| [`room-status`][w-room] | `calendar`, 1 | 240 × 160 | 160 × 80 | `calendar_events` | `title`, `showTitles`, `busyColor`, `ignore` |
| [`school-timetable`][w-school] | `calendars`, 1 | 800 × 480 | 360 × 200 | `calendar_events` | `days`, `weekend`, `aliases`, `stripText`, `highlightColor` |
| [`section-title`][w-section] | none | 280 × 48 | 80 × 24 | none | `text`, `icon`, `align`, `showLine`, `size` |
| [`sensor-card`][w-card] | `entities`, 1; `secondary`, 1 (optional) | 280 × 160 | 120 × 80 | `entity_state` | `valueSize`, `align`, `secondaryText`, `alertBelow`, `alertAbove`, `coloredStates` |
| [`sensor-chart`][w-chart] | `entities`, 1 | 385 × 225 | 200 × 120 | `entity_history` | `hours`, `smoothing`, `placement`, `showMinMax` |
| [`sensor-list`][w-list] | `entities`, 12 | 280 × 200 | 160 × 80 | `entity_state` | `showDividers`, `showBars`, `min`, `max`, `alertBelow`, `alertAbove` |
| [`status-list`][w-status] | `entities`, 24 | 280 × 200 | 160 × 80 | `entity_status` | `onlyActive`, `emptyText`, `columns`, `activeColor` |
| [`sun-and-moon`][w-sun] | none | 360 × 160 | 120 × 64 | `sun-and-moon:sky` | `show` (`both`, `sun`, `moon`), `showDayLength`, `size` |
| [`table`][w-table] | `rows`, 20, each with up to three more entities | 360 × 200 | 160 × 80 | `entity_state` | `nameTitle`, `title1` to `title4`, `showTotal`, `showDividers`, `showUnit`, `decimals` |
| [`thermometer`][w-thermometer] | `entities`, 1 | 200 × 200 | 96 × 96 | `entity_state` | `min`, `max`, `majorStep`, `ranges`, `needleColor` |
| [`todo-list`][w-todo] | `lists`, 10 | 280 × 200 | 160 × 80 | `todo_items` | `maxItems`, `showCompleted`, `showDue`, `emptyText`, `overdueColor` |
| [`waste-collection`][w-waste] | `bins`, 4 | 296 × 128 | 160 × 96 | `waste-collection:next` | `highlightDays`, `alertColor` |
| [`weather`][w-weather] | `weather`, 1 | 360 × 200 | 160 × 100 | `weather_forecast` | `forecastType`, `forecastItems`, `showWind` |

Clock and date, Energy overview, Section title and Sun and moon have no source. Each other one has
one, marked `required` except in Countdown, which can use a typed date instead. Sensor card has a
second, optional one. The versions are in each `widget.yml`.
All have English and German translations. Texts without a Polish translation are shown in English.

### Limits and known gaps

| Limit | Value |
|---|---|
| Items per dashboard, all kinds | 256 |
| Depth of containers | 8 |
| Picks per source | `max`, at most 100 |
| Text option | 4096 characters |
| Entries of a list option | 100, or 12 ranges by default |
| Renderer time before a warning | 200 ms |
| Points of history | 240 averaged, optionally 480 in runs. For a long span one per day, week or month. At most 48 amounts of hours or 29 of days |
| Long-term statistics | The latest 64 answers, for 5 minutes |
| Time for one source | 10 s |
| Last data | 256 requests, shown for at most 24 hours |

- **A package update without a migration can break dashboards.** An option or source removed from a
  manifest makes stored items that still have it invalid, unless a [migration](#migrations) converts
  them. The whole dashboard is then [kept as broken][dashboards-record] and cannot be shown, edited
  or sent until the option returns. The same happens when limits or choices become stricter.
- **An older package cannot read newer options.** There is no migration back.
- **An open panel does not notice a reload that it did not start**, by the action or in another
  browser. It keeps the fields of the old version until **Reload widgets** is pressed there or the
  page is loaded again. An option changed in between, after a save that returned the new form, can
  be refused by the next save.
- **A migration that never returns stops Home Assistant.** It runs in the event loop without a time
  limit, when Studio starts and at each reload. After a restart it stops it again, until the folder
  of the package is removed. A slow one delays everything else in Home Assistant.
- **A renderer that never returns keeps its thread**, and a loop also keeps using the processor,
  until Home Assistant restarts. It delays the first picture with it by 30 s, and then only shows a
  placeholder.
- **A provider that blocks the event loop holds all of Home Assistant up**, and with it every
  picture. Pictures, sources and history are read one after the other, each kind for at most 10 s, so a
  render can wait 30 s. See [Failure behaviour](#failure-behaviour).
- **An optional option cannot return to Auto in the panel.** `optionsFromForm` drops `null`
  ([`widget-fields.ts`][widget-fields]), so clearing Text size or resetting its section keeps the
  old value. Read from the code, not tried in a browser.
- **A user package cannot split its code** into helper files.
- **Not every overflow is reported.** See [Content that does not fit](#content-that-does-not-fit).
- **No clock refresh** of the preview for Inklets that show times, such as Clock and date.
- **Options take no expressions.** An option can depend on one other option, not on several.
- **`minSize` is not enforced**: Basic regions and typed sizes can go below it, with a warning.

---

## Where the docs and the code disagree

Line numbers of `ROADMAP.md` are those of the working copy on 23 December 2026.

| Doc | Says | Code |
|---|---|---|
| [`WIDGET_CONTRACT.md` 12][contract-12], [58][contract-58] | A package may ship `provider.py` exporting `PROVIDER` | It is ignored unless the manifest has `provider: provider.py` ([line 131][loader-131]). The keys `provider`, `renderer`, `author` are not described there |
| [`WIDGET_CONTRACT.md` 98][contract-98], [`ROADMAP.md` 712][roadmap-712] | Reload loads changed code without a restart | True for user packages. Built-in Python modules stay cached ([line 91][loader-91]) |
| [`ROADMAP.md` 560][roadmap-560] | `preview.png` is a Library thumbnail | Shown only in Settings ([`ods-settings-widgets.ts` 130][settings-130]) |
| [`ROADMAP.md` 645][roadmap-645] | `entity_state` returns `attributes` | It does not. It also returns `missing` and `available` ([`entity_state.py` 50][es-50]) |
| [`ROADMAP.md` 652][roadmap-652] | `display_state` uses Home Assistant's translations | It uses ten words from Studio's own locale files; only `entity_status` uses Home Assistant's ([`entity_state.py` 21][es-21]) |
| [`ROADMAP.md` 664][roadmap-664] | `from opendisplay_studio.sdk import WidgetContext, odl` | The SDK does not export `odl` ([`sdk/__init__.py` 80][sdk-80]). `format_datetime` (line 663) does not exist either |
| [`ROADMAP.md` 679][roadmap-679] | `data` always has a list per source | Only for sources with a `data` key (`_plan_widgets` in [`compiler.py`][compiler]) |
| [`ROADMAP.md` 692][roadmap-692] | A renderer may return warnings | It can return only elements (`_render_widget` in [`compiler.py`][compiler]) |
| [`ROADMAP.md` 730][roadmap-730], comment above the sections of an item in [`ods-inspector.ts`][inspector] | Data sources first, `Layout` last | `Layout` comes first in the code below it, as `CLAUDE.md` says |
| [`ROADMAP.md` 889][roadmap-889] | Every devkit request sees the current code | Not for helper modules of a built-in, such as `calendar/events.py`, which Python caches ([import][calendar-import]) |
| [`ROADMAP.md` 895][roadmap-895] | Default sizes include a small one | There are four, without a small one ([`scenario.py` 38][scenario-38]) |
| [`widget-sdk.md` 60][sdkdoc-60] | `Look` carries two options, draws a white background, and draws in black or white | Four options, and any color the user picks ([`look.py` 39][look-39]) |

---

## Part 2: Future Inklet specification

This part is space for the future specification. "Related" names open steps of the
[roadmap](../ROADMAP.md) (R) and [Lean Taffy](../LAYOUT.md) (L) that would change the area.
[B numbers](../LAYOUT_BACKLOG.md) identify deferred enhancements.

### What an Inklet is

_To be written._

### Package layout

_To be written._

Related: R 8.3.4, R 10.3

### Manifest: `widget.yml`

_To be written._

Related: R 10.3, L 3

### Sources

_To be written._

Related: R 8.2.1, R 9.8, R 9.11

### Options

_To be written._

Related: R 8.3.4, B11, B32, L 5

### Translations

_To be written._

### The stored item

_To be written._

Related: R 8.3.4, R 8.5.3, R 13.1, L 5

### Data providers

_To be written._

Related: R 8.2.1, R 13.3, R 13.4, R 14.4

### Renderer contract

_To be written._

Related: R 13.2, R 13.3, R 14.4, L 1, L 2, L 3

### The SDK

_To be written._

Related: R 13.3, L 1, L 2, L 3, B11, B32

### Failure behaviour

_To be written._

Related: R 13.1, R 13.2, R 13.3, R 13.4, R 13.5

### Loading and reload

_To be written._

### What the panel receives and shows

_To be written._

Related: R 8.5.3, L 5

### Preview refresh and dependencies

_To be written._

Related: R 14.4, R 15.1

### Development and testing

_To be written._

Related: R 10.3, R 13.5, L 0

### Catalog

_To be written._

Related: R 9.4, R 9.6, R 9.7, R 9.8, R 9.9, R 9.10, R 9.11, R 9.13

### Limits and known gaps

_To be written._

Related: R 8.3.4, R 13.1, R 13.2, R 13.3, R 13.4, L 2

### Open questions

_To be written._

[agenda-yml]: ../custom_components/opendisplay_studio/widgets/agenda/widget.yml
[basic-layout]: ../custom_components/opendisplay_studio/basic_layout.py
[calendar-events]: ../custom_components/opendisplay_studio/data_providers/calendar_events.py
[calendar-import]: ../custom_components/opendisplay_studio/widgets/calendar/provider.py#L17
[calendar-provider]: ../custom_components/opendisplay_studio/widgets/calendar/provider.py
[color-mapping]: ../custom_components/opendisplay_studio/color_mapping.py
[compiler]: ../custom_components/opendisplay_studio/compiler.py
[contained-drawing]: ../custom_components/opendisplay_studio/contained_drawing.py
[contained-reading]: ../custom_components/opendisplay_studio/contained_reading.py
[element-check]: ../custom_components/opendisplay_studio/element_check.py
[layout-overflow]: ../custom_components/opendisplay_studio/sdk/layout_overflow.py
[hanging-runs]: ../custom_components/opendisplay_studio/hanging_runs.py
[placeholders]: ../custom_components/opendisplay_studio/placeholders.py
[widget-fit]: ../custom_components/opendisplay_studio/widget_fit.py
[render-warnings]: ../custom_components/opendisplay_studio/render_warnings.py
[compose]: ../custom_components/opendisplay_studio/sdk/compose.py
[contract-12]: ../WIDGET_CONTRACT.md#L12
[contract-58]: ../WIDGET_CONTRACT.md#L58
[contract-98]: ../WIDGET_CONTRACT.md#L98
[dashboard-import]: ../custom_components/opendisplay_studio/dashboard_import.py
[import-report]: ../custom_components/opendisplay_studio/import_report.py
[dashboards]: ../custom_components/opendisplay_studio/dashboards.py
[dashboards-record]: ../custom_components/opendisplay_studio/dashboards.py
[devkit]: ../scripts/widget_devkit
[dial]: ../custom_components/opendisplay_studio/sdk/dial.py
[docs-generator]: ../scripts/widget_docs.py
[w-device]: ../custom_components/opendisplay_studio/widgets/device_card/widget.yml
[device-entities]: ../custom_components/opendisplay_studio/data_providers/device_entities.py
[entity-history]: ../custom_components/opendisplay_studio/data_providers/entity_history.py
[entity-attribute]: ../custom_components/opendisplay_studio/data_providers/entity_attribute.py
[entity-state]: ../custom_components/opendisplay_studio/data_providers/entity_state.py
[entity-status]: ../custom_components/opendisplay_studio/data_providers/entity_status.py
[es-21]: ../custom_components/opendisplay_studio/data_providers/entity_state.py#L21
[es-50]: ../custom_components/opendisplay_studio/data_providers/entity_state.py#L50
[example-test]: ../tests/test_example_widget.py
[events]: ../custom_components/opendisplay_studio/sdk/events.py
[fitting]: ../custom_components/opendisplay_studio/sdk/fitting.py
[font-usage]: ../custom_components/opendisplay_studio/font_usage.py
[formatting]: ../custom_components/opendisplay_studio/sdk/formatting.py
[calendar-yml]: ../custom_components/opendisplay_studio/widgets/calendar/widget.yml
[gauge-yml]: ../custom_components/opendisplay_studio/widgets/gauge/widget.yml
[golden-tests]: ../tests/widgets
[ha-manifest]: ../custom_components/opendisplay_studio/manifest.json
[hello]: ../examples/widgets/hello_world
[package-work]: ../frontend-src/src/package-work.ts
[hello-renderer]: ../examples/widgets/hello_world/renderer.py
[inspector]: ../frontend-src/src/ods-inspector.ts
[display-change]: ../custom_components/opendisplay_studio/display_change.py
[item-fit]: ../custom_components/opendisplay_studio/item_fit.py
[items]: ../custom_components/opendisplay_studio/items.py
[library]: ../frontend-src/src/ods-library.ts
[loader-131]: ../custom_components/opendisplay_studio/widgets/__init__.py#L131
[loader-91]: ../custom_components/opendisplay_studio/widgets/__init__.py#L91
[lists]: ../custom_components/opendisplay_studio/sdk/lists.py
[locale]: ../custom_components/opendisplay_studio/sdk/locale.py
[long-term-statistics]: ../custom_components/opendisplay_studio/long_term_statistics.py
[look]: ../custom_components/opendisplay_studio/sdk/look.py
[look-39]: ../custom_components/opendisplay_studio/sdk/look.py#L39
[manifest]: ../custom_components/opendisplay_studio/widgets/manifest.py
[folders]: ../custom_components/opendisplay_studio/package_folders.py
[installation]: ../custom_components/opendisplay_studio/package_installation.py
[installed]: ../custom_components/opendisplay_studio/installed_packages.py
[media-source]: ../custom_components/opendisplay_studio/media_source.py
[migrations]: ../custom_components/opendisplay_studio/widgets/migrations.py
[next-change]: ../custom_components/opendisplay_studio/next_change.py
[odl]: ../custom_components/opendisplay_studio/odl.py
[options]: ../custom_components/opendisplay_studio/widgets/options.py
[platforms]: ../custom_components/opendisplay_studio/widget_platforms.py
[palettes]: ../custom_components/opendisplay_studio/palettes.json
[preview-refresh]: ../frontend-src/src/preview-refresh.ts
[previewpy]: ../custom_components/opendisplay_studio/widgets/preview.py
[providers]: ../custom_components/opendisplay_studio/data_providers/__init__.py
[ranges]: ../custom_components/opendisplay_studio/sdk/ranges.py
[readings]: ../custom_components/opendisplay_studio/sdk/readings.py
[registry]: ../custom_components/opendisplay_studio/widgets/__init__.py
[reload]: ../custom_components/opendisplay_studio/widget_reload.py
[last-data]: ../custom_components/opendisplay_studio/data_providers/last_data.py
[review]: ../custom_components/opendisplay_studio/websocket_packages.py
[resolver]: ../custom_components/opendisplay_studio/data_providers/resolver.py
[roadmap-560]: ../ROADMAP.md#L560
[roadmap-645]: ../ROADMAP.md#L645
[roadmap-652]: ../ROADMAP.md#L652
[roadmap-664]: ../ROADMAP.md#L664
[roadmap-679]: ../ROADMAP.md#L679
[roadmap-692]: ../ROADMAP.md#L692
[roadmap-712]: ../ROADMAP.md#L712
[roadmap-730]: ../ROADMAP.md#L730
[roadmap-889]: ../ROADMAP.md#L889
[roadmap-895]: ../ROADMAP.md#L895
[scenario-38]: ../scripts/widget_devkit/scenario.py#L38
[sdk]: ../custom_components/opendisplay_studio/sdk/__init__.py
[sdk-80]: ../custom_components/opendisplay_studio/sdk/__init__.py#L80
[sdk-bars]: ../custom_components/opendisplay_studio/sdk/bars.py
[sdk-charts]: ../custom_components/opendisplay_studio/sdk/charts.py
[sdk-changes]: ../custom_components/opendisplay_studio/sdk/changes.py
[sdk-layout]: ../custom_components/opendisplay_studio/sdk/layout.py
[sdkdoc-60]: widget-sdk.md#L60
[settings-130]: ../frontend-src/src/ods-settings-widgets.ts#L130
[shared-translations]: ../custom_components/opendisplay_studio/widgets/translations
[sun-provider]: ../custom_components/opendisplay_studio/widgets/sun_and_moon/provider.py
[sun-yml]: ../custom_components/opendisplay_studio/widgets/sun_and_moon/widget.yml
[todo-items]: ../custom_components/opendisplay_studio/data_providers/todo_items.py
[typeface]: ../custom_components/opendisplay_studio/sdk/typeface.py
[validation]: ../custom_components/opendisplay_studio/validation.py
[w-agenda]: ../custom_components/opendisplay_studio/widgets/agenda
[w-battery]: ../custom_components/opendisplay_studio/widgets/battery
[w-battery-overview]: ../custom_components/opendisplay_studio/widgets/battery_overview
[w-calendar]: ../custom_components/opendisplay_studio/widgets/calendar
[w-card]: ../custom_components/opendisplay_studio/widgets/sensor_card
[w-history]: ../custom_components/opendisplay_studio/widgets/history_chart
[w-chart]: ../custom_components/opendisplay_studio/widgets/sensor_chart
[w-clock]: ../custom_components/opendisplay_studio/widgets/clock
[w-countdown]: ../custom_components/opendisplay_studio/widgets/countdown
[w-gauge]: ../custom_components/opendisplay_studio/widgets/gauge
[w-hero]: ../custom_components/opendisplay_studio/widgets/hero_weather
[w-hourly]: ../custom_components/opendisplay_studio/widgets/hourly_weather_chart
[w-list]: ../custom_components/opendisplay_studio/widgets/sensor_list
[w-room]: ../custom_components/opendisplay_studio/widgets/room_status
[w-school]: ../custom_components/opendisplay_studio/widgets/school_timetable
[w-section]: ../custom_components/opendisplay_studio/widgets/section_title
[w-status]: ../custom_components/opendisplay_studio/widgets/status_list
[w-sun]: ../custom_components/opendisplay_studio/widgets/sun_and_moon
[w-thermometer]: ../custom_components/opendisplay_studio/widgets/thermometer
[w-todo]: ../custom_components/opendisplay_studio/widgets/todo_list
[w-waste]: ../custom_components/opendisplay_studio/widgets/waste_collection
[w-weather]: ../custom_components/opendisplay_studio/widgets/weather
[w-table]: ../custom_components/opendisplay_studio/widgets/table
[w-energy]: ../custom_components/opendisplay_studio/widgets/energy_overview
[waste-provider]: ../custom_components/opendisplay_studio/widgets/waste_collection/provider.py
[home-energy]: ../custom_components/opendisplay_studio/data_providers/home_energy.py
[display-status]: ../custom_components/opendisplay_studio/data_providers/display_status.py
[status-strip-yml]: ../custom_components/opendisplay_studio/widgets/status_strip/widget.yml
[strangers]: ../custom_components/opendisplay_studio/strangers_text.py
[upload]: ../custom_components/opendisplay_studio/package_upload.py
[weather-forecast]: ../custom_components/opendisplay_studio/data_providers/weather_forecast.py
[weather-states]: ../custom_components/opendisplay_studio/widgets/weather/states.yml
[websocket]: ../custom_components/opendisplay_studio/websocket.py
[widget-fields]: ../frontend-src/src/widget-fields.ts
[wrapping]: ../custom_components/opendisplay_studio/sdk/wrapping.py
