# Widget contract (widget API 1)

A widget is a package folder. It lets the user pick *what* to show (entities,
calendars, a weather entity …) and a few options, and decides *how* to lay that out
inside its frame. It compiles to ordinary ODL elements, so preview, Media Source and
ODL tab treat it like any primitive. How to write one: [`docs/widget-sdk.md`](docs/widget-sdk.md).

```text
<widget_id>/                # folder name = id with "-" replaced by "_"
├── widget.yml              # manifest (required)
├── renderer.py             # pure ODL renderer (required)
├── provider.py             # optional widget-specific data provider
├── migrations.py           # optional conversion of options and sources of older versions
├── translations/
│   ├── en.json             # labels and runtime strings (required)
│   └── pl.json
├── states.yml              # optional states for editor examples, the devkit and tests
├── preview.yml             # optional preview sizes, palette and documentation pictures
└── preview.png             # optional picture for the list of widgets, at most 400 × 240 px, 200 KB
```

## Manifest

`widget.yml` is validated with precise errors (`agenda/widget.yml:
sources[0].selector: …`). Required: `api` (must be `1`), `id` (kebab-case), `name`,
`version` (semver), `description`, `icon` and `layout` (`defaultSize`, `minSize`).

| Key | Meaning |
|---|---|
| `minStudioVersion` | The oldest Studio that can load the package. An older one skips it and says which version it needs. |
| `category` | Section of the Library the tile appears under. |
| `sources[]` | What the user picks: `key`, `label`, a Home Assistant `selector` (entity, device, area), `required`, `max`, `data` (the data provider that resolves the picks) and `perSource[]` fields stored per pick (`label`, `color`, …). A field with its own `data` holds one more entity, whose data is in `context.field_data`. |
| `options[]` | How it looks: sections of fields, each with `key`, `label`, `selector` and `default`. The colour selector is `opendisplay_color`; `opendisplay_ranges` is a list of colored ranges of a scale, each `{from, color}`, which `sdk.spans_of` turns into stretches of the scale; `opendisplay_font` is the file name of an installed font. An option with `optional: true` may be left unset (`null`), which a renderer reads as automatic. With `showWhen` the panel shows an option only while another one has a certain value, see [Options that hide](docs/inklet-spec.md#options). |
| `homeData` | Data about the home itself, for which the user picks nothing: a name in `context.data` and the provider that returns its one value. |
| `displayData` | The same for data about the display that the picture is for, such as its battery. The dashboard is then drawn for each display. |
| `data` | Parameters for a provider; `"@options.days"` reads an option, and `"@pick.attribute"` a `perSource` field of the pick. |

## Stored item

```json
{
  "kind": "widget",
  "widget": {
    "type": "agenda",
    "version": "1.0.0",
    "sources": { "calendars": [{ "id": "calendar.ola", "label": "Ola", "color": "red" }] },
    "options": { "maxEvents": 5, "days": 14 }
  },
  "frame": { "x": 20, "y": 20, "width": 360, "height": 240 }
}
```

When the stored `version` is older than the package, its [migrations](docs/inklet-spec.md#migrations)
first convert `sources` and `options`. A checked item always has the installed version. Options are
then validated against their selectors and missing ones take their default.
A widget whose package is not installed keeps all it had and is drawn as a hatched
placeholder until the package returns.

## Data

A provider reads Home Assistant and returns plain, localized data. The built-in ones
(`entity_state`, `entity_status`, `entity_history`, `device_entities`, `calendar_events`,
`todo_items`, `weather_forecast`, `home_energy` and `display_status`) fetch each distinct source and
parameter combination once per render.
A provider can override `entities_read(source_id, value)` to return the set of entity ids to
watch. The default is `{source_id}`. For a device the preview watches its entities.
It can override `next_change(source_id, value)` to return when the value goes out of date by
itself. The default is `None`, for "not known".
A package may ship `provider.py` exporting `PROVIDER`; it is named
`<widget_id>:<name>`. The entities a render reads are reported to the panel so the
preview refreshes when one changes.

## Renderer

```python
from opendisplay_studio.sdk import WidgetContext, text


def render(context: WidgetContext) -> list[dict]: ...


RENDERER = render
```

`WidgetContext` carries `box` (the frame after padding), `display`, `language`,
`options`, `sources` (the picks, with per-source fields), `data` (`data[key][i]` belongs
to `sources[key][i]`), `now` (fixed for the render) and `t(key, **values)` for the
package's runtime strings.

A renderer must:

- be pure and deterministic: no Home Assistant, storage, network or clock but
  `context.now`;
- expect old data: when a source fails, `context.data` holds what it returned last, and
  `context.old_data_from(key)` tells since when;
- stay inside `context.box` (elements starting outside are dropped with a warning);
- adapt to small and large frames;
- draw a readable placeholder when a required source is missing;
- take under 200 ms (longer is reported as a warning).

`renderer.py` may also export `NEXT_CHANGE`, a second pure function of the same context. It
returns when the picture will look different without new data, as a `datetime` with a time zone,
or `None` when that is not known. The action `opendisplay_studio.send_dashboard` answers with the
earliest of these times. An error in it never harms the picture. See
[When it changes](docs/inklet-spec.md#when-it-changes).

The backend composes every widget and primitive into one ordered ODL list and renders
the screen once with `odl-renderer`.

## Loading

Built-in packages live in `custom_components/opendisplay_studio/widgets/`. Packages an
administrator adds in Settings or copies there live in `/config/opendisplay_studio/widgets/<widget_id>/`; an id
that is already taken is rejected. Another integration can
[bring packages](docs/inklet-spec.md#inklets-of-other-integrations) too; those of Studio and of the
administrator win the same id. Every package loads on its own: a broken one is
reported in the Library and skipped. **Reload widgets** (Library button, the WebSocket
command `opendisplay_studio/reload_widgets`, or the action
`opendisplay_studio.reload_widgets`) loads them again without restarting Home Assistant.
Every open panel gets the new widgets. `renderer` and `provider` in `widget.yml` have to be
paths inside the folder of the package; otherwise the package is reported and nothing of it runs.

Packages are Python code that runs inside Home Assistant. Only files an administrator
places in the config folder, or confirmed as an upload, and those of integrations that
are installed, are loaded. The backend can
[review an upload](docs/inklet-spec.md#review-of-an-upload), which reads it as data and runs nothing,
and [install or remove a package](docs/inklet-spec.md#installing-and-removing). Settings, Widgets
offers all of this.
