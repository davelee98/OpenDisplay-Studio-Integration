# Writing a widget

A widget is a folder with a manifest, a renderer and translations. The rules it must
follow are in [`WIDGET_CONTRACT.md`](../WIDGET_CONTRACT.md); this page shows how to
write one, with the built-in **Agenda** as the worked example.

## 1. Start from the example

Copy `examples/widgets/hello_world/` and rename the folder and the `id` (the folder
name is the id with `-` replaced by `_`). It is the smallest package that works:

```yaml
# widget.yml
api: 1
id: hello-world
name: Hello world
version: 1.0.0
description: Greets someone.
icon: mdi:hand-wave
layout:
  defaultSize: { width: 240, height: 100 }
  minSize: { width: 120, height: 50 }
options:
  - section: content
    fields:
      - key: who
        label: Who to greet
        default: world
        selector: { text: {} }
```

```python
# renderer.py
from opendisplay_studio.sdk import Look, WidgetContext, compose, fit_text


def render(context: WidgetContext) -> list[dict]:
    look = Look.of(context)
    box = context.box
    greeting = context.t("greeting", who=context.options["who"])
    size = fit_text(greeting, box.width - 32, maximum=box.height // 2)
    return compose(
        context,
        {
            "type": "column",
            "justify": "center",
            "padding": 8,
            **look.frame(),
            "children": [look.text(greeting, size=size, align="center")],
        },
    )


RENDERER = render
```

A renderer does not place elements by hand. It describes a **layout** — rows, columns,
grids and stacks of text, icons and shapes — and `compose` lets
[`odl-layout`](https://github.com/OpenDisplay/odl-layout) turn it into ODL elements
inside the widget's box. `Look` carries the two options every widget offers,
**Show frame**, **Corner radius**, **Color** and **Background** (`showFrame`,
`cornerRadius`, `color` and `background` in the
`appearance` section): `look.frame()` is the frame and white background (or nothing),
`look.text()`, `look.icon()` and `look.divider()` draw in black, or in white when the
color and background are picked. Declare the four options in `widget.yml` like the
example does.

`translations/en.json` holds the labels the panel shows (`name`, `description`,
`options.<key>`, `sections.<section>`, `sources.<key>`) and the strings the renderer
uses, prefixed `runtime.` (`t("greeting")` reads `runtime.greeting`). Add `pl.json`
(or any language) for the rest; English fills what is missing.

The words every widget uses (the Appearance section, Show frame, Corner radius, Color,
Background, the Sensors category and a few more) are translated once, in
`custom_components/opendisplay_studio/widgets/translations/<language>.json`, and every
package gets them. A package that says one of them differently gives the same key in its
own file, which wins.

## 2. Say what the user picks: sources

Agenda picks calendars. A **source** names the selector, the data provider that
resolves the picks and the fields kept per pick:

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
      - { key: label, label: Label, selector: { text: {} } }
      - { key: color, label: Color, selector: { opendisplay_color: {} } }

data:
  calendar_events:
    days: "@options.days"     # a provider parameter that reads an option
```

The renderer receives the picks in `context.sources["calendars"]` (each with its `id`,
`label`, `color`) and what the provider returned in `context.data["calendars"]`, one
entry per pick in the same order.

One pick can hold more entities, so that a room has a temperature, a humidity and a battery. Give a
field its own `data`:

```yaml
    perSource:
      - key: humidity
        label: Humidity
        selector: { entity: { filter: { domain: sensor } } }
        data: entity_state
```

`context.field_data["rooms"][i].get("humidity")` is what the provider returned for it, or `None` when
the user left the field empty. `context.data` has only the pick itself. Studio reads each entity once,
draws again when one of them changes and asks for all of them when somebody imports the dashboard. In
`states.yml` write these values under `field_data`, one map per pick:

```yaml
  field_data:
    rooms:
      - humidity: { state: "48", unit: "%" }
      - {}
```

A package with such a field needs a Studio newer than 0.3.0. An older one skips it, see
[Name the Studio version you need](#name-the-studio-version-you-need).

To pick a device, use `selector: { device: {} }` and `data: device_entities`. Each pick gives
you the device name, model, area and a list of entities with their current states, without settings,
controls and the entities that Studio adds to a display. See
[Device card](../custom_components/opendisplay_studio/widgets/device_card/widget.yml).
For a provider that reads several entities per pick, override `entities_read(source_id, value)`
to return their ids as a set. The preview refreshes when any of those states changes, and so
does a display that Studio keeps up to date. By default they watch the picked id.

When a source fails or takes longer than 10 seconds, `context.data` holds what it returned
last, up to 24 hours old. `context.old_data_from("calendars")` tells you since when: it
returns the time the oldest of that data was read, or `None` when all of it is new.

Every built-in widget with a data source or `homeData` uses the SDK's warning strip.
Other packages can opt in the same way. At the end of `renderer.py`, wrap your renderer
when you export it, or put `@show_old_data` above its definition. Use just one of these.

```python
from opendisplay_studio.sdk import show_old_data

RENDERER = show_old_data(render)
```

When a pick includes earlier data, the SDK gives your renderer a shorter `context.box`.
Fit the content to that box, even at the widget's minimum size. Below it the SDK draws
one clock with an exclamation mark and, where it fits, “Some data is old” in the dashboard
language. Fresh data leaves the box unchanged.

`context.old_data["calendars"]` has the time of each pick. Without earlier data you get the
placeholder of the provider, with `missing` set. For a weather entity, a history or a
provider of a package, only a part of a pick may be old while the rest is new. The mark is
for the whole pick, so do not write the time next to a current value.

To preview cached data, add `old_data` to a state in `states.yml`. Each source key holds
one ISO timestamp or `null` per pick, in source order. See the History chart’s `old-data`
state. It asks `entity_history` for `runs: true` so it can leave gaps between runs and
stop a cached curve at the last successful read. The [provider contract](inklet-spec.md)
describes the point format. The shared `sdk.charts` module supplies `decimal_scale` for round
numeric ticks, `full_hours` for local clock marks and `hour_label` for their labels.

For weeks, months or years, give `entity_history` a `span` of `LONG_SPANS`. In `sdk.charts`,
`span_start` tells where its axis begins and `date_marks` offers dates to write below it, from
the closest to the widest. Write the unit of `unit` on the scale, and the one of `state_unit`
beside the current state. `runs` is empty for an entity without statistics, and left out when
they could not be read.

For bars, also give `entity_history` `amounts: true`. A meter, such as energy or rain, then has
`amounts` with the `start`, `end` and `value` of each hour, day, week, month or year. Any other
entity still has `runs`, for a line in the same chart. `bar_window` tells how long a bar is and
where the axis begins and ends, and its `periods()` has the place of each bar. Leave a period
without an amount visibly empty: nobody knows whether it was 0.

### When only a part of a source fails

If you write a provider and it can read some of a source without waiting, such as a state,
do not lose that when the rest fails. Return an `IncompleteData`:

```python
import asyncio

from homeassistant.exceptions import HomeAssistantError
from opendisplay_studio.data_providers import DataProvider, IncompleteData


class Departures(DataProvider):
    name = "departures"

    async def async_fetch(self, hass, source_id, params, language):
        stop = {"name": source_id, "missing": False, "departures": []}
        try:
            async with asyncio.timeout(8):
                stop["departures"] = await read_departures(hass, source_id)
        except TimeoutError, OSError:
            error = HomeAssistantError("no answer")
            return IncompleteData(stop, "departures", error)
        return stop
```

The name is then new, and the departures are the last ones that could be read, or the empty
list. The limit of 8 seconds is yours: after 10 seconds Studio stops the whole provider, and
everything it had is lost. The editor shows the text of a `HomeAssistantError`. Studio takes
most other errors for a mistake in the code and writes them to the log with a traceback.

A widget can also show something about the home itself, for which there is nothing to pick.
**Sun and moon** needs the location of the home, and asks its own provider for what it can
be used for:

```yaml
homeData:
  sky: sun-and-moon:sky       # a name for context.data, and a provider
```

`context.data["sky"]` is then a list with one entry. The location of a home is private: let
the provider return what follows from it, and not the location.

The shared provider `home_energy` works the same way. It gives your widget the power now and the
energy today of what the energy dashboard has: solar, grid, battery and home. The
[specification](inklet-spec.md#shared-providers) lists its keys.

For something about the display that shows the picture, use `displayData`. **Status strip** gets the
battery and signal of the display this way:

```yaml
minStudioVersion: 0.4.0       # the first Studio that knows displayData
displayData:
  display: display_status
```

`context.data["display"]` is again a list with one entry. Any value in it can be `None`, because a
dashboard need not have a display and a display need not report everything. When a dashboard goes to
several displays, your widget is drawn for each of them. Think twice before you show the time
`drawn_at`: it is always new, so the display gets a new picture at every check.

## 3. Draw inside the box

```python
for pick, data in zip(
    context.sources["calendars"], context.data["calendars"], strict=True
):
    for event in data["events"]:
        ...
```

Agenda merges the events of every calendar, drops finished ones, sorts them (all-day
first within a day), keeps the first *N* and draws one row each, marked with the
calendar's label and colour. Use the SDK instead of measuring by hand:

| Helper | Use |
|---|---|
| `compose(context, layout)` | Lay a row/column/grid/stack description out inside the box with `odl-layout`. |
| `bar`, `colored_bar`, `bar_share` | A bar for `compose` that is filled as far as a value is on a scale, in one color or in those of its ranges. |
| `Look.of(context)` | The ink and paper colors, the frame and its corner radius, from the appearance options. |
| `text`, `icon`, `rectangle`, `line`, `progress_bar` | Build single ODL elements. `text` can have several lines. |
| `fit_text(value, width, maximum)` | Largest font size at which `value` fits, measured with the renderer's own fonts. |
| `fit_height(height, maximum)` | Largest font size whose line of text fits `height`. |
| `largest_size(maximum, fits, minimum)` | Largest size for which your own test `fits(size)` is true, found with few tries. |
| `line_width(value, size)` | Width to give a line of text (`w`), so that the layout never breaks it. |
| `truncate(value, width, size)` | Cut with an ellipsis. |
| `size_limit(context.options, default)` | The largest text size the user allows (the `textSize` option, empty means automatic), else `default`. |
| `without_line_breaks(value)` | A text without its line breaks, such as the title of an event. |
| `SIZE_SCALE[choice]` | How much of the automatic size the choices `auto`, `small`, `medium` and `large` of a size option use. |
| `ALIGN_JUSTIFY[choice]` | The `justify` of a row for the choices `left`, `center` and `right` of an alignment option. |
| `rows`, `columns`, `grid`, `inset` | Split the box into numbers, to size things before they are laid out. |
| `format_time`, `format_relative_day`, `weekday_name` | Localized times and days. |
| `format_value(state, display_state, decimals, language="en")` | A sensor reading with the chosen decimal sign. |
| `number_text(text, language)` | Write a numeric string with the decimal sign of the dashboard language. |
| `format_temperature(value, unit, decimals, language="en")` | A temperature with its unit, or `—` when there is none. |
| `condition_icon`, `entity_icon` | Icons for weather conditions and entity kinds. |

Use `context.language` for numbers and temperatures. The decimal sign changes only the
displayed text. Keep the raw reading for comparisons. For times, pass
`use_24h=context.options.get("use24h", True)` to `format_time`. A dashboard with
`timeFormat` set supplies `use24h` to every renderer and hides that option in the inspector.
Without it the widget keeps its own setting.

The user may pick a font for a widget (the `font` option in the appearance section, a file
name). You do not pass it on: every `fit_text`, `text_width` and `line_height` call measures
with it while your renderer runs, and `compose` puts it on the text it lays out. A font
that is no longer installed is replaced by the default one before your renderer is called.

To place text yourself, give `sdk.fit_exact_text` an element from `sdk.text`. With no
limits it measures the original. With `width` it can wrap, and with `min_size` it can
shrink to fit the available width and height. Return the measured element so the renderer
uses the same layout.

```python
from opendisplay_studio import sdk


def render(context):
    box = context.box
    label = sdk.text("Living room", x=box.x, y=box.y, size=28)
    fitted = sdk.fit_exact_text(label, width=box.width, height=box.height, min_size=10)
    return [fitted.element]
```

`fitted.box` includes the font's ascent and descent. `fitted.shortages` reports any
space still missing at the chosen size. A font on the element overrides the Inklet font.

Several lines need no fitting. Give `sdk.text` a `max_width`, and a long text
continues on the next line. Line breaks in the text do the same.

```python
note = sdk.text(state["name"], x=box.x, y=box.y, max_width=box.width)
```

All lines are one block, which `anchor` places at `x` and `y`. With several lines, `y` is the edge
of the box around the lines and not of the letters. So the text starts a little lower than a
single line would, and with a bottom anchor it ends a little above `y`. A text that fits
`max_width` as a whole is drawn on one line, with spaces for its line breaks. Studio does not
limit the number of lines. Use `sdk.clip` for that.

To draw the history of an entity, use the provider `entity_history` and not the ODL element
`plot`. The devkit and the example data in the editor cannot show a `plot`. The
[specification](inklet-spec.md#the-sdk) lists its other limits.

You do not have to report content that does not fit. `compose` finds it, and the editor
shows a hint such as "Weather: the content needs 40 px more height". This also happens when
a user makes the widget smaller than its `minSize`.

- Only layouts whose elements you return count, so you may try several and keep the one that
  fits. Return the elements of `compose` as they are. Copies count too, also with other
  colors, but a copy that you change in another way gives no hint.
- Call `compose` in every render. Elements that you keep from an earlier render, or compose
  in a thread of your own, give no hint.
- Rows that a `list` leaves out and text shortened with `clamp` or `truncate` give no hint.
  Limit the lines of a text with `clamp`: `max_lines` limits nothing here, all lines are drawn.
- Up to 3 px too little gives no hint.
- What you place yourself, without `compose`, is not measured.

Draw a readable message when a required source is missing (`context.t("choose_calendars")`)
and design for the smallest and a large frame, not only the default.

### Always return

A renderer has to come to an end. Studio gives up after 30 seconds, draws the placeholder of a
failed widget and does not run your code again until that run ends, you load changed code or Home
Assistant restarts. Python cannot stop a thread, so a loop without an end goes on and slows Home
Assistant down. Never wait for a lock, a file or the network; that belongs in a provider.

A provider may use the network, and Studio does not ask the user before it does. So do not send
values of the home to a server, and say in the description of your widget which server it asks.

### Return what an element can store

With **Convert to elements…** in its context menu, a user turns your widget into a group of the
elements it draws, with the values of that moment. It is all or nothing: the group looks the same
to the pixel, or your widget is not converted and the reason names the field. That holds at the
dashboard's own size: on a display with margins, a text can be a pixel off. Nothing has to be
declared. Keep to this:

- Return the types and fields of the [ODL elements](odl-coverage.md) with values that the
  properties of such an element accept: text and icons of at most 256 px, a
  circle with an outline of at most 32 px. A wider arc, or a wider level or upright line, becomes
  several.
- Keep the number of elements low. A dashboard can have 256. A curve as one `line` for each
  value uses them up quickly, so join values that are closer than a pixel.
- A widget with a `plot` is not converted, because the plot would go on with new data. Draw the
  curve from the data of your sources instead.
- A `dlimg` becomes an image element with the same address. It still loads its picture each time.
- A `progress_bar` without a background or fill color becomes rectangles. It cannot show its
  percentage then.
- A widget without a source, or with one that Home Assistant no longer has, is not converted. For a
  source that is not an entity, your provider says so with `"missing": True`.
- Studio gives up after 20 seconds.

### Say when it changes

A display shows the same picture for hours. If your widget depends on the time, such as an
event that ends, tell Studio when it will look different. An automation, or the automatic
refreshing of Studio, can then update the display at that moment. Write a second function in
`renderer.py` and export it as `NEXT_CHANGE`:

```python
from opendisplay_studio.sdk import earliest, next_midnight


def next_change(context):
    ends = [event["end"] for event in shown_events(context)]
    return earliest(context, [*ends, next_midnight(context)])


NEXT_CHANGE = next_change
```

- It gets the same `context` as your renderer, and must be as pure. Choose the events with the
  same code as the renderer (`shown_events` here), so that the time and the picture agree.
- Return a `datetime` with a time zone, or `None` when you do not know. Never guess, and do not
  return a time only to refresh often. Return `None` too when your widget only draws a message
  that time does not change, such as "Choose a calendar".
- `earliest` picks the first moment after `context.now`, or `None`. It skips `None` and what has
  passed. `next_midnight` is for a date or a word such as "tomorrow", and `next_hour` for
  content per hour. Use them instead of adding 24 hours: a day can have 23 or 25.
- A time that says when the picture was made, such as "updated 14:05", does not count.
- When the function raises or returns something else, your widget is still drawn. Studio
  writes the mistake to the log, and `widget_devkit check` finds it.

Does the data itself go out of date, such as a picture of the day? Then say so in your
provider, which knows the source:

```python
class Pictures(DataProvider):
    name = "pictures"

    async def async_fetch(self, hass, source_id, params, language): ...

    def next_change(self, source_id, value):
        return value["until"]
```

`value` is what `async_fetch` returned. In `states.yml` write such a time under the key `until`,
`start`, `end`, `due` or `datetime`, so that it becomes a `datetime`. Studio takes the earliest
of all times it is told. A widget without any of this works as before.

## 4. Install and reload

While you work on it, copy the folder to `/config/opendisplay_studio/widgets/`, then press
**Reload widgets** in the Library (or call the action `opendisplay_studio.reload_widgets`).
The widget appears under its category with a *user* badge. A package that fails to load is
listed with the reason under the Library's warning; the others keep working. Other windows of
Studio get the reloaded widgets by themselves.

### Give it to others as a ZIP file

Other people add your package in the settings of Studio, under **Widgets**, with **Add package**.
For that it has to be one ZIP file:

1. Set `version` and `author` in `widget.yml`. Studio shows both before the installation, and your
   `description` and `preview.png`. Without `author` it says "Author not provided". Raise the
   version for each release, so that Studio can tell an update.
2. Pack the folder that holds `widget.yml`. On Windows choose **Compress to ZIP file** in its menu,
   on a Mac **Compress**. Or run this beside the folder on any computer with Python:

   ```bash
   python -m zipfile -c my_widget.zip my_widget/
   ```

3. Try it: add the file in your own Studio. If the package is already there, Studio says what is
   different.

The download of a repository on GitHub (**Code**, **Download ZIP**) works too, if the repository has
only one `widget.yml`. Studio takes the folder that `widget.yml` is in and leaves out everything
beside it, `__pycache__` and names that begin with a dot. The name of the ZIP file and of the folder
in it do not matter. A ZIP file can have 2 MB, and the package 8 MB and 200 files when it is
unpacked. The [reference](inklet-spec.md#review-of-an-upload) has all limits.

Your code first runs after the user confirmed the installation, once for a trial and once for real.
So do nothing at import except defining things. If the trial fails, takes longer than 30 seconds or
would break dashboards that work now, Studio says so, and an older version stays as it was. A folder
with a `.git` in it is neither replaced nor removed in the settings, so your own checkout is safe.

The code of a package stays in its folder. `renderer` and `provider` in `widget.yml` are paths inside
it, written with `/`, such as `renderer.py` or `code/draw.py`. If one is absolute or has `..` or a
backslash, nothing of the package runs. The warning then says
`my_widget/widget.yml: renderer: must be a path inside the folder of the package, written with /`,
and items on a dashboard keep their settings and show the placeholder of a missing widget. Copy the
file into the folder, correct the path and reload. A link in a package that you copied by hand is
followed, also to a file elsewhere.

### Change an option later

Dashboards store the options and sources of your widget. If a new version renames, removes or
limits one, convert what older dashboards hold. Otherwise those dashboards are shown as broken.

1. Raise the `version` in `widget.yml`, for example from `1.4.0` to `2.0.0`.
2. Add a migration to `migrations.py`, next to `renderer.py`:

```python
# migrations.py
def to_2_0_0(config):
    options = config["options"]
    if "size" in options:
        options["textSize"] = options.pop("size")
    return config


MIGRATIONS = {"2.0.0": to_2_0_0}
```

The key is the version that has the new form. `config` holds the stored `options` and `sources`, so
you can rename a source the same way. Edit it and return it.

- **Keep old migrations.** Studio runs all that a dashboard still needs, the oldest first. A
  dashboard from 1.0.0 then also reaches 3.0.0.
- **Never use an old key for another meaning.** Studio could not tell the old value from a new one.
- **Check whether a key is there**, as in the example. An option can be missing, or already have its
  new name.
- **Only calculate, and quickly.** Do not read Home Assistant, files, the network or the clock. All
  of Home Assistant waits while a migration runs.
- **A new option needs no migration.** It takes its default.

Studio converts a copy. The stored dashboard changes when the user saves it, and Studio then keeps
the original as an earlier version. If a migration fails, only the dashboards that need it are shown
as broken, with the reason. Nothing is lost: repair the package and reload the widgets. A dashboard
that is open while the widgets are reloaded is converted too, with its undo steps. The exact
rules are in the [Inklet specification](inklet-spec.md#migrations).

### Read an attribute of an entity

`entity_state` returns the state of each pick. To let the user show an attribute instead, such as
the target temperature of a thermostat, give each pick a field for it and pass that to the provider:

```yaml
sources:
  - key: entities
    label: Entity
    selector: { entity: {} }
    data: entity_state
    perSource:
      - { key: attribute, label: Attribute, selector: { attribute: {} } }

data:
  entity_state: { attribute: "@pick.attribute" }
```

`state`, `display_state`, `unit` and `available` are then those of the attribute, so your renderer
needs no change. The panel offers the attributes of the picked entity. A pick without the field shows
its state. Web addresses and secrets are not shown: they count as missing. `sdk.needs_number(data)`
tells a dial that the user has to choose an attribute with a number.

`"@pick.<key>"` works for every provider and every `perSource` field. It needs a Studio newer than
0.3.0. An older one passes the text on as it is, so name the version as described
[below](#name-the-studio-version-you-need).

### Let the user pick a state

An option with the selector `state` offers the states of the entity that is picked first in your first
source, with Home Assistant's names in the user's language. It stores the state itself, such as
`unlocked`, so compare it with `state` and not with `display_state`:

```yaml
- { key: warnState, label: Warn when, default: "", selector: { state: {} } }
```

When the pick shows an [attribute](#read-an-attribute-of-an-entity), in a field with the key
`attribute`, the list has the values of that one.

This needs a Studio newer than 0.3.0. An older one shows the list without the states of the entity, so
name the version as described [below](#name-the-studio-version-you-need).

### Hide an option that does nothing

An option can show only while another one has a certain value. Name that option and the value, or
several values:

```yaml
- key: hours
  label: Hours to show
  default: 24
  selector: { number: { min: 1, max: 168, mode: box } }
  showWhen: { span: hours }
- key: showWeekday
  label: Show weekday
  default: true
  selector: { boolean: {} }
  showWhen: { format: [both, date] }
```

Only the settings panel hides it. The option keeps its value, and your renderer still gets it. So
hide only what your renderer ignores then: nobody can see a hidden option that changes the picture.
An option hides too while the one it needs is hidden.

A package with `showWhen` needs a Studio newer than 0.3.0. An older one skips it, see below.

### Name the Studio version you need

If your widget uses something that only a newer Studio has, name the oldest version that works in
`widget.yml`:

```yaml
minStudioVersion: 0.4.0
```

An older Studio then skips the widget and tells the user which version it needs. Dashboards that use
the widget are kept, and it works again after the update.

- **Write all three numbers.** `0.4` is refused.
- **Add the key when that version is released.** Until then your widget does not load in a
  development version of Studio, which still has the number of the last release.
- **A beta comes before its release.** `0.4.0-beta.1` does not satisfy `0.4.0`. If the beta is
  enough for you, name the beta.
- **Studio 0.3.0 and older do not know the key.** They skip the widget too, but only say
  `extra keys not allowed`.

## 5. Preview it with simulated states

The dashboard editor also uses these states for **Example data** when a widget needs a source that
has no pick yet, also when the user has chosen another one. Put a useful example first, with a pick
for each required source and one reading per pick. Studio prefers states that match the most
provider parameters and then English examples. It draws with the state's time and the dashboard's
options and language. Keep drawing a clear prompt while a required source has no pick. That is what
appears on the display, in the Media Source and in the ODL tab. Reload widgets after editing the
file to refresh the examples in Studio.

A widget looks different with ten calendar entries, with two and with none. Put those
situations in `states.yml`, next to `widget.yml`; each is one scenario:

```yaml
# states.yml
two-children:
  name: Two children's calendars merged
  language: en
  now: "2026-09-30T08:30:00+02:00"
  options: { showLocation: true }
  sources:
    calendars:
      - { id: calendar.ola, label: Ola, color: red }
  data:
    calendars:
      - id: calendar.ola
        events:
          - { summary: Swimming, start: "2026-09-30T16:00:00+02:00",
              end: "2026-09-30T17:00:00+02:00", all_day: false, location: City pool }

empty:
  name: Nothing planned
  language: en
  now: "2026-09-30T08:30:00+02:00"
  options: {}
  sources:
    calendars: [{ id: calendar.ola }]
  data:
    calendars: [{ id: calendar.ola, events: [] }]
```

`data` is what each source's data provider would return, so no Home Assistant is
needed. Add a state called `missing-sources` as well: the widget must draw a readable
message when nothing is picked. A widget without sources has that state too and draws
what it always draws, as **Clock and date** does. The sizes to draw are listed in `preview.yml`
(by default the TRMNL-like full, half and quadrant sizes of an 800×480 display):

```yaml
# preview.yml
palette: bw
sizes:
  - { name: full, width: 800, height: 480 }
  - { name: quadrant, width: 400, height: 240 }
  - { name: small, width: 296, height: 128 }
```

Start the preview from the repository root:

```bash
python -m scripts.widget_devkit serve --root examples/widgets
```

and open <http://127.0.0.1:8765>. The page draws the chosen state at every size through
the real `odl-renderer`. Save `renderer.py`, `widget.yml`, a translation, `states.yml`
or `preview.yml` and the page refreshes by itself. In the page you can switch the
state, change any option, switch the palette and edit the state's data as JSON to
try another situation. If the renderer raises an error, the page shows it.

Expand **ODL YAML** below a picture to see the elements drawn at that size. The section
stays open while you change options. Layout warnings appear under the affected picture,
so you can see which sizes fall below the minimum or leave too little room for the content.

On a dashboard, a renderer that raises an error or returns an element that cannot be
drawn is replaced by a placeholder; the editor and the log show the error.
Leave out `--root` to preview the built-in widgets.

`python -m scripts.widget_devkit render --out pictures` writes a PNG per state and
size instead (`--option showFrame=false` sets an option; repeat it for more).

### Use VS Code

1. Set up the [development environment](../README.md#working-on-the-layout-and-renderer-libraries)
   with `python -m scripts.dev_environment` from the Studio repository root. Install the
   Python, Python Debugger and Red Hat YAML extensions in VS Code.
2. Open **examples/widgets/hello_world** as the workspace folder. Use **Python: Select
   Interpreter** to choose the repository's `.venv-dev` Python. The YAML extension checks
   `widget.yml` and `states.yml` against the two local schemas.
3. Run **Tasks: Run Task** and choose **Preview widgets**. Open <http://127.0.0.1:8765>.
4. Set a breakpoint inside `render` in `renderer.py` and press F5 to **Debug one state**.
   After you continue, the Debug Console shows the ODL for `default` at the first size
   in `preview.yml`. Change the last argument in `.vscode/launch.json` to `long-name`
   to try the Polish greeting.

Keep your copy under `examples/widgets/` while developing and replace `hello-world` in
the launch arguments with your widget ID. You can install the whole folder unchanged.
The loader checks cross-references and duplicate keys when it loads the package. If you
change Studio's manifest rules, regenerate the example's `widget.schema.json` from the
repository root with `python -m scripts.widget_schema`.

### The picture in the list of widgets

Put a `preview.png` in the folder of your widget and the Settings view shows it on the card
of the widget, whether the package is built in or one you installed. Every picture is shown
in the same area, so it must be a PNG of at most 400 × 240 pixels and 200 KB; a larger
one is left out with a warning in the log, and the widget still loads. For the built-in
widgets `python -m scripts.widget_docs` writes it from the first entry of `docs` in
`preview.yml`, shrunk to fit; a widget of your own can use the picture the preview page
or `widget_devkit render` draws.

## 6. Test it

One command looks for everything that is easy to miss in the preview:

```bash
python -m scripts.widget_devkit check --root examples/widgets
```

It draws every state in every language you translated. It checks a grid of 16 sizes from
the minimum to the default, twice the default size (up to 800 × 480) and all sizes in
`preview.yml`. It reports errors, cut-off text, drawing outside the frame, missing
translations and a wrong [next change](#say-when-it-changes). Here is an example.

```text
hello-world
  translations/pl.json has no text for options.who.
  The content needs more height than the frame has, so a part is cut off or covered (up to 45 px).
    long-name: 120 x 50, 120 x 66, 160 x 50 in de, en, pl
There are problems.
```

Fix a text that is cut off with a smaller size (`fit_text`), `truncate`, or a larger `minSize`
in `widget.yml`. `--widget <id>` checks one widget. The exit code is 0 when all is well and 1
when there is a problem, so a script can use it. Leave out `--root` to check the built-in
widgets, where a missing Polish text is no problem. On `studio_v2` the command needs the development libraries, see the
[README](../README.md).

### Golden images

Built-in widgets are drawn from their `states.yml` at their minimum, default and a
large size, through the real `odl-renderer`, and compared with golden images. A state
that cannot be drawn without leaving the frame fails the test. Another test checks every
built-in widget using nine of the 16 grid sizes plus all preview sizes and the large size.
States with known defects and those with identical inputs keep the full grid. Run
`UPDATE_GOLDEN=1 python -m pytest tests/widgets`, look at the PNGs, and commit them
with the widget. On `studio_v2` run it on Linux with `.venv-dev/bin/python`, made by
`python -m scripts.dev_environment`, because the released renderer draws old icons.

For the documentation, add a `docs` list to `preview.yml` (title, state, size and
options of each picture) and run `python -m scripts.widget_docs`: it writes
[`docs/widgets/README.md`](widgets/README.md), the list of every widget with its
sources, options and pictures.
