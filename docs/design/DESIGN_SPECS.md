# OpenDisplay Studio UI Design Specs

Status: describes the design that is built  
Scope: information architecture and UI/UX direction only  
References: September 27, 2026 mockups in [`references/`](./references/)

This document gives the reasons and rules of the design. It ranks below
[`ROADMAP.md`](../../ROADMAP.md), which decides what is built. The
[functionality inventory](../studio-functionality.md) has the details of each
feature. The reference screens define intent and density; they are not layouts to copy
pixel-for-pixel. Home Assistant conventions and tokens take precedence where a
reference conflicts with the host application.

## 1. Product vocabulary

- **Dashboard** is the user-facing saved design. It has a stable identity, a
  name, display configuration, elements, status, and generated output.
- **Dashboards** is the navigation label for the dashboard collection. In the
  editor, `Dashboards / <dashboard name>` is the breadcrumb back to that
  collection.
- **Display configuration** is the dashboard's resolution, rotation and color palette.
- **OpenDisplay device** is an existing device supplied by the Home Assistant
  OpenDisplay integration. Selecting it prefills the display configuration and links the
  dashboard to it for sending. It sends nothing.
- One **Dashboard** contains one renderable canvas and one output. There is no
  separate Screen entity or nested list of screens inside a dashboard.

## 2. Visual direction

The application uses a Home Assistant-native shell that follows the user's light or dark
theme, with compact editor controls and a visually dominant canvas. The interface should
feel precise and tool-like without becoming visually dense. The dashboard surface may
itself be dark or use an e-paper palette; that does not change the surrounding
application theme.

Use Home Assistant components, icons, focus behavior, typography, and tokens
wherever possible, including:

- `--primary-background-color`, `--secondary-background-color`, and
  `--card-background-color` for surfaces;
- `--primary-text-color` and `--secondary-text-color` for hierarchy;
- `--divider-color` for separators and panel boundaries;
- `--primary-color` for selected, active, and primary-action states;
- `--error-color`, `--warning-color`, and success theme tokens for status;
- `--ha-space-*` spacing tokens and logical CSS properties;
- `--header-height` plus `--safe-area-inset-top` for the editor header.

Hard-coded colors are reserved for the actual display palette preview. Controls
must retain visible keyboard focus, adequate contrast, accessible names, and
tooltips for icon-only actions.

## 3. Application model

The interface has five primary states:

1. **Dashboards** — startup dashboard gallery.
2. **New Dashboard** — one modal with three mutually exclusive setup sources.
3. **Guide** — three steps to the first dashboard on a display.
4. **Editor** — one workspace with the tabs `Design`, `YAML` and `ODL`, for an Advanced
   or a Basic dashboard.
5. **Settings** — what belongs to the whole of Studio and not to one dashboard.

There is no separate top-level Preview or Data page in this specification.
Preview is part of the design workspace, and data-source configuration is
contextual to a selected widget.

## 4. Dashboards: collection

![Dashboard gallery](./references/01-dashboard-library.png)

This is the first screen shown when OpenDisplay Studio opens.

- Header: `Dashboards`, item count, `Settings`, `Import`, and the primary
  `New Dashboard` action.
- Utility row: dashboard search and a compact sort selector, defaulting to
  `Last updated`.
- Content: a responsive card grid with an add card as the first item.
- Dashboard card: picture of the saved dashboard, name, mode, resolution, palette, status
  (`Draft`/`Ready`), last-updated metadata, and a menu with the actions for this dashboard.
- Selecting a dashboard opens it in the editor. Selecting either add affordance
  opens the same New Dashboard modal.
- Search and empty states must preserve the page structure rather than replace
  it with a different layout. With no dashboard at all, the place beside the add card
  has a large `Set up your display` button that opens the guided start.

The cards should communicate the saved design at a glance. Bulk actions, folders, and
sharing are not part of the gallery.

### 4.1 Settings and displays

Settings opens from the gallery and has one tab for each subject: an overview, the displays,
the fonts and the widgets. Each tab begins with what it is for.

`Displays` has two levels. The first is a list with one row for each display: its name, its usual
dashboard and its last update, and below that, with an icon and words, what needs a look, such as
a pause or a low battery. The whole row opens the details of its display, and `All displays` or
Escape leads back. The focus goes to the name of the display on the way in and to its row on the
way back. A single display is open at once, without a list.

The details have everything about one display: the usual dashboard, the last update and what comes
next, a pause, the last sends and the settings for the updates. Rarely needed ones stay folded
under `More`. A change is stored at once, without a save button. Only the pixels that the frame
hides have one, because the four numbers belong together. They stand around a drawing of the
display, which can be turned until it hangs like the real one. Whoever leaves the details before a
change is stored, also for another tab or the list of dashboards, is asked first. See [Keeping
displays up to date](../studio-functionality.md#keeping-displays-up-to-date).

## 5. New Dashboard

The modal asks first for the display and the name, and then for the content: a starter, or
an empty dashboard in Advanced or Basic. The source of the display is a device, a
predefined display or a custom size. Switching source changes only the fields of the
display. `Create Dashboard` stays disabled until the visible source has valid required
values.

### 5.1 Custom display configuration

![Custom dashboard setup](./references/02-new-dashboard-custom.png)

- Dashboard name, required unless a starter gives one.
- `Custom size` selected as the setup source.
- Width and height entered directly by the user. The predefined displays are a source of
  their own.
- Palette selected from the palettes supported by OpenDisplay Studio, including
  the six-color Spectra option.
- Existing canvas defaults such as outer padding and snap size belong in the
  collapsed advanced section; their default values remain unchanged unless the
  user edits them.

The reference label `Display Type` is interpreted as palette/color capability,
not as a new hardware taxonomy.

### 5.2 From an OpenDisplay device

![OpenDisplay device setup](./references/03-new-dashboard-device.png)

- `From device` selected as the setup source.
- List only devices currently exposed by the Home Assistant OpenDisplay
  integration.
- Show the device-friendly name, resolution, and palette/color
  capability available from Home Assistant. Additional device metadata is
  shown only when it helps distinguish otherwise similar devices.
- Selecting a device prefills the dashboard's resolution and palette, and links the
  dashboard to it.
- A clear empty state explains when no compatible OpenDisplay device exists. The guided
  start also links to the integrations of Home Assistant, names displays that cannot be
  reached and can look again.

The product catalog, prices, `ready-to-use`/`DIY` grouping, and product purchase
imagery in the visual reference are not part of OpenDisplay Studio. They are
replaced by the user's real Home Assistant devices. No hostname, port, or
renderer configuration is requested here.

### 5.3 The guide

Three steps for a beginner: pick the display, pick what it shows, send it. The guide opens
by itself while there is no dashboard, until it was closed once. After that it opens from
the empty gallery and from the New Dashboard modal. It uses the same display and starter
choices as the modal, asks one thing at a time, and stores no dashboard before the last step
is confirmed. See [the guide](../studio-functionality.md#the-guide).

## 6. Editor workspace

![Designer workspace](./references/04-designer-workspace.png)

### 6.1 Global header

- Left: OpenDisplay Studio identity followed by
  `Dashboards / <dashboard name>`. `Dashboards` returns to the gallery, and the name is
  editable in place. Beside it, a button shows the display and opens Dashboard settings.
- Center: the tabs `Design`, `YAML` and `ODL`.
- Right: the file, send, status, shortcut and save actions. `Export` and `Import` are icons.
  `Save` is the primary action.
- `Send to device` sends to the display of the dashboard. When others have the same size, a small
  arrow beside it opens a list of them. A dashboard without a display has `Send to…` instead,
  which opens the same list. If no display fits it, there is no button.
- The header goes by its own width, not by that of the window. It drops texts first, then the
  tabs get a row of their own, and on a phone the actions too. `Export` is not offered there.

The reference application's `Components` command is not adopted. The header aligns with the
Home Assistant sidebar/header height and respects the top safe area.

### 6.2 Three-column design layout

The Design view is a full-height, three-column workspace:

1. **Library** on the left.
2. **Canvas and preview** in the center.
3. **Structure and properties** on the right.

Both side panels are collapsible. The right panel remains resizable within a
useful minimum and maximum width. Panels scroll independently, so selecting or
editing an element never moves the canvas viewport.

### 6.3 Library

- Compact search at the top.
- Sections that fold: containers first, then the primitives by category (`Text`, `Shapes`,
  `Icons & media`, `Data`, `Tools`), and the widgets last.
- Catalog entries use a small icon and a short name.
- Clicking an entry adds the element. Dragging an entry creates it at the pointer position
  on the canvas. The library stays compact enough to preserve canvas width.

### 6.4 Canvas and preview

- Neutral workspace surrounds a fixed-size dashboard surface.
- The dashboard surface uses the selected resolution, palette, background, and
  outer padding.
- If the frame of the linked display hides some pixels, those edges are hatched around the
  dashboard. The hatch belongs to the overlay and cannot be selected.
- Design preview is generated from the same dashboard model used for output.
  Selection handles and editor guides are an interaction overlay and never
  become part of rendered media. Frames have the primary color with a black or white line
  beside it, whichever stands out from it, because the picture below can have any color.
- Existing interaction requirements remain: pan, zoom, fit/reset controls,
  snap-size alignment, stable pointer-relative drag/drop, element movement,
  eight directional resize handles, a live size badge, and `Shift` to preserve
  aspect ratio while resizing.
- Canvas selection and structure-tree selection are bidirectionally linked.
  Selecting, moving, or editing an item must not reset pan, zoom, or scroll.
- Undo and redo cover element creation, movement, resize, property changes,
  visibility, locking, ordering, and deletion.

The picture of the saved dashboard in the Dashboards gallery is a clean preview
without editor chrome. The authoritative Media Source image remains the rendered result, not a
screenshot of selection overlays.

### 6.5 Structure and properties

The right column has two vertically arranged, independently scrollable areas.

![Compact text properties](./references/05-properties-text.png)

![Compact scale and tick properties](./references/06-properties-scale.png)

**Structure**

- Search and a compact list/tree of every canvas element.
- Selecting a row selects the same element on the canvas.
- Ordering reflects visual stacking order and can be changed by drag-and-drop
  with an explicit insertion marker.
- Existing visibility, lock, and delete actions remain available; destructive
  deletion requires confirmation. Secondary row actions may appear on hover to
  reduce noise.

**Properties**

- With no element selected: background, outer padding, and snap settings. Display and
  colors are in Dashboard settings, which opens from the header.
- Selecting an element on the canvas or in Structure opens the same contextual
  inspector directly below Structure. Both selections remain synchronized.
- A compact selected-element summary identifies the element with its type icon,
  name, and kind before the property sections. The tree, the context menu and the keyboard
  hide elements. A template for the visibility is the last field of `Layout`.
- Properties are grouped into compact accordions. `Layout` is always first,
  followed only by sections supported by the selected primitive or widget, for
  example `Text`, `Scale`, `Ticks`, `Indicators`, `Appearance`, `Data source`,
  and `Presentation`. A widget option that changes nothing at the moment is hidden and keeps
  its value. Irrelevant empty sections are not rendered.
- Primitive and widget schemas define their fields, grouping, defaults, and
  control types. The inspector shell must not hard-code a separate layout for
  every element type.
- Related values use paired two-column fields when space permits: X/Y,
  width/height, from/to, angle/rotation, or minor/major values. They reflow to
  one column before causing horizontal scrolling.
- Matrix-like settings use short column headings and aligned rows instead of
  repeating long labels. Numeric controls show their unit suffix inside the
  field.
- The sections of appearance and of widget options show a dot and a right-aligned `reset`
  action while something in them differs from the defaults. It resets only that section, in
  one undo step, and its tooltip names the section.
- Color is never presented as a permanently expanded list, radio list, or
  button grid. A color field is one compact row with a swatch and the color name, and opens
  a popover with the colors of the dashboard palette. The six Spectra colors therefore
  occupy one closed row.
- Where applicable, color choices are limited to the active dashboard palette.
  A text name or value accompanies every swatch so color is never the only cue.
- Dropdowns are preferred for enumerations that would consume significant
  vertical space. Segmented controls are reserved for a few short, frequently
  changed modes; booleans use the appropriate Home Assistant switch or
  checkbox pattern.
- Controls use short persistent labels, compact Home Assistant fields, thin
  dividers, and minimal vertical gaps. Density never relies on placeholders and
  does not remove keyboard focus, accessible names, or required target sizes.
- Structure and Properties scroll independently. Selecting an element or
  editing any property must not scroll or reposition the canvas.
- Property changes update the Design preview immediately, mark the dashboard as
  changed, and participate in undo/redo.

The font, overflow, scale, tick, and indicator controls in the references
demonstrate organization and density. They do not add those capabilities to an
element that does not already support them.

### 6.6 Basic

A Basic dashboard uses the same header, canvas and properties, with less to decide:

- The left panel has two tabs. `Layout` divides the display into regions, and `Widgets`
  fills them, with one widget in each.
- The region decides the place and the size of a widget. So there is no structure tree, no
  arrange bar and no `Layout` section in the properties.

See [Basic](../studio-functionality.md#basic).

## 7. Data management

There is no global data-management screen in the references. Home Assistant
data is configured inside the selected widget's Properties section:

- use Home Assistant selectors for entities, calendars, devices, or other
  sources requested by the widget schema;
- persist source references and widget options, not current values;
- show current values in the design preview when available;
- resolve authoritative values again when rendering output.

This keeps data configuration next to the element that consumes it and avoids
exposing the entire Home Assistant state machine as an editor-wide data model.

## 8. ODL and YAML tabs

`ODL` is an alternate view of the currently open dashboard, not a separate
dashboard or storage model.

- Show the generated ODL YAML for the design as it is now, saved or not, in its stacking
  order.
- Provide a clearly visible `Copy` action.
- Keep generated ODL read-only. `YAML` edits the dashboard itself and applies the text
  explicitly; see [the tab behaviour](../../LAYOUT.md#dashboard-yaml-and-rendered-odl).
- Returning to `Design` restores the canvas viewport and selection.

## 9. Shared patterns and reference differences

| Area | Shared direction | Required adaptation |
| --- | --- | --- |
| Surfaces | Low-contrast shell with one blue primary accent | Use Home Assistant theme tokens, light or dark, instead of fixed reference colors |
| Density | Compact controls, short labels, clear selected state | Preserve accessibility and touch targets where HA components require them |
| Creation | One modal with the display and name first, persistent actions | Replace product catalog content with configured OpenDisplay devices |
| Navigation | Collection first, then a named editor context | Replace the reference brand with OpenDisplay Studio and `Dashboards / name` |
| Editor | Library, dominant canvas, structure plus properties | Retain only current OpenDisplay Studio actions and supported primitives/widgets |
| Preview | Immediate visual representation of the design | Keep editor overlays separate from generated Media Source output |
| ODL | Tabs for the same dashboard | Read-only generated ODL with Copy; the YAML tab edits the dashboard |

The first reference is a full-page collection, the second and third are two
states of the same creation modal, and the fourth is the editing workspace.
They should not be merged into one overloaded screen.

## 10. Responsive and state behavior

- The Dashboards card grid reduces columns as space narrows.
- The creation modal keeps its actions visible while its body scrolls.
- The editor is desktop-first. The user can fold the side panels of Advanced to rails. On a small
  screen the canvas matters more than the panels. When Studio itself is narrower than 900 px,
  whatever the width of the window, the canvas has the full width and a bar 48 px high at the
  bottom has the tabs `Add`, `Elements` and `Properties`, in Basic `Layout`, `Widgets` and
  `Properties`. A tab opens a sheet above the bar with the same panel as in the wide editor. The
  tab, the X or `Escape` closes it. Only adding or renaming an element opens a panel by itself;
  selecting one never does. In Basic a line under `Layout` or `Widgets` marks the step while the
  sheet is closed, and `Properties` goes with `Widgets` ([ROADMAP 7.2](../../ROADMAP.md#phase-7--group-scaling-and-responsive-layout)).
- The sheet is half or high, and its title is the handle. High leaves the toolbars of the canvas free.
  While the sheet is closed, a bar over the canvas has the name of the selection, `Edit` and
  `Delete`. That bar, the zoom bar and the hints never cover each other, the header or the toolbars,
  and a fitted view leaves the room of both bars free. In the lists a finger scrolls, because a list
  that moves its entries cannot be read.
- Every page has the menu button of Home Assistant at the left of its header. It shows only where
  Home Assistant hides its sidebar.
- Define consistent loading, empty, validation, disabled, and error states using
  Home Assistant patterns. Avoid layout shifts when those states change.

## 11. Scope guardrails

This design has no marketplace, product catalog, dashboard sharing, multiple screens per
dashboard, editable ODL, global data manager or separate Preview page, and not the
`Components` feature of the reference editor. Any of these requires a step in the
[roadmap](../../ROADMAP.md) and an update to this specification.
