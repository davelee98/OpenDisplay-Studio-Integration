# OpenDisplay Studio functionality

Studio turns one dashboard into one e-paper image at a chosen resolution. An administrator
designs the dashboard in Home Assistant (HA). The backend reads live data, compiles OpenDisplay
Language (ODL) elements and draws a PNG with `odl-renderer`. The same design can be previewed,
sent to a display, kept up to date there or published as a dynamic HA Media Source.

This inventory covers the `studio_v2` branch after Studio 0.3.0. It follows the source and
existing behavior tests. It does not measure hardware performance or verify a live installation.
The [roadmap](../ROADMAP.md) describes intended behavior and future work. The
[layout plan](../LAYOUT.md) coordinates Studio with the layout and rendering libraries.

## Setup and dashboard management

Install through HACS, restart HA when prompted, add OpenDisplay Studio under Devices & services
and confirm the single local entry. HACS specifies HA 2026.10.0 or later. The sidebar panel and
editing WebSocket commands require an administrator. The integration loads the renderer in HA.
A physical display is optional for design and Media Source use.

- The gallery opens, creates, renames, duplicates, configures and deletes dashboards. Cards show
  mode, status and the display with the picture of the saved dashboard. Duplicating creates a
  separate Draft with a new ID.
- The backend draws the pictures of the cards as the dashboards are designed, upright, with the
  data of now and without example data. It draws one at a time and only for cards on the screen.
  Until its new picture is there, or when that cannot be drawn, a card keeps the older one. A card
  without one shows a drawing of the display.
  Pictures are kept in memory only, so a restart draws them again. A picture is drawn again after
  a save or a reload of the widgets, and when the list is opened and it is older than five
  minutes. Changes that are not saved do not show, and nothing is sent to a display.
- A stored dashboard that no longer validates, for example because a package update removed an
  option, stays in the gallery as Broken with the reason. Its record is never changed. It
  cannot be opened, renamed, duplicated, sent or used as a Media Source. It can be exported
  exactly as stored, which Import cannot read, or deleted. Studio checks the records again at
  startup and after each reload of the widgets, so the dashboard returns by itself with its
  Draft or Ready status. Saving a valid edit from an editor that was already open also repairs
  it.
- Choose Advanced (default) or Basic on creation. A dashboard keeps its mode.
  Older documents without a mode open in Advanced.
- Copy as Advanced, in the menu of a Basic dashboard, makes a new Advanced Draft with the same
  picture. As with Duplicate, it copies the saved dashboard, also its display settings and linked
  device, and leaves out unsaved changes and earlier versions. The panel sends `as_advanced` with
  `create_dashboard`; the backend sets the frames from the regions, then drops the grid.
- Start from a loaded OpenDisplay device, a predefined profile or custom dimensions. Device
  discovery takes the first display of each loaded OpenDisplay entry. It supplies size and
  palette and associates a device ID for sending. A display configured at 90° or 270° is listed
  with its width and height swapped, because OpenDisplay turns every picture for it. Check the
  orientation in the display preview. It is drawn as the display hangs. The rotation says how far the
  picture is turned clockwise, so a display that hangs turned to the right has 270°, and one that
  hangs turned to the left 90°.
- **Find out which way up**, below that preview in both dialogs, sends a card to the linked display
  and asks which number is at its top left. The numbers 1 to 4 go clockwise, so they stand for 0°,
  90°, 180° and 270°. The answer replaces the rotation in the dialog and is applied with the rest of
  it. The card has the size that the display has now, not that of the dashboard, and is never turned.
  - Studio sends it only when the user presses **Send card** or **Send again**. It stays on the
    display until a dashboard is sent, and that send always goes out.
  - A display that is not loaded gets the reason instead of the button. With OpenDisplay from HACS,
    a card can wait for a display that is asleep, so the dialog says that it can take some minutes.
  - The command is `send_orientation_card` with a `device_id`. It answers `no_device`,
    `render_failed` or `send_failed` when no card was sent. Nothing is stored.
  - `subscribe_delivery` tells of a card as of any other picture, with an empty `dashboardId` and
    `dashboardName`.
- `list_devices` answers those displays as `devices`. As `unavailable` it answers the names of
  displays that are set up but not loaded, such as one that was asleep when HA started or whose
  setup failed. HA cannot send to these. Ignored and disabled entries are in neither list. The
  [guide](#the-guide) shows these names. As `uploadSettings` it answers the values of `ditherMode` and
  `refreshMode` that the installed OpenDisplay offers.
- `list_devices` also answers the `margins` of each device: how many pixels its frame hides at the
  top, right, bottom and left. They belong to the display and not to a dashboard. Every dashboard
  gets smaller there, without stretching, so that all of it can be seen. The previews, the pictures
  of the list, the Media Source and sending all do this.
- Display settings include background, padding, rotation, snap size and Media Source orientation.
  An optional `columnGrid` has `columns`, `rows`, `margin` and `gap`. It divides the area inside
  the padding for snapping in Advanced. No picture, no ODL and nothing that is sent has it. An
  exported file and the YAML tab do. Another display keeps the numbers, and one turned by a
  quarter swaps columns and rows. Importing into the open dashboard keeps the grid that is there.
  The eight palette choices span monochrome, red and/or yellow, Spectra 6, seven colors and
  4- or 16-level grayscale. A new dashboard takes the colors of its device, and a profile offers
  its own.
- The button in the header shows the size and the device of the open dashboard and opens
  Dashboard settings, from every tab. Dashboard settings in the menu of a card opens the
  dashboard first. The dialog has the name, language, time format, the choice of a display and
  the other display settings. The collapsed section **Sending** has dithering and the refresh mode,
  each with **Default of OpenDisplay** first and then what `uploadSettings` has, or every value if
  the panel could not ask. A value that is set but not offered stays, marked as not offered; a
  send uses the default instead. The New dashboard dialog does not have this section. Apply makes
  one undo step of all of it, and Save stores it. An edited YAML has to be applied or discarded
  first.
- Another size, palette or padding goes through `change_display`. The backend fits the elements
  as an import does and stores nothing. In Basic it sets the frames from the regions, and refuses
  a layout that does not fit. In Advanced, elements keep their place, but one farther outside
  than a dashboard can store moves nearer, and one that is too large gets smaller. A container with
  the full width or height gets the size of the new display and is not named for that. A background
  the new palette lacks becomes white, and comes back when the user picks a display that has it
  before leaving the dialog.
- Apply shows a second step when the change has something to tell, with Back, Cancel and Apply.
  Without anything to tell, the change is made at once. The second step has:
  - each color the elements use and the new palette lacks, with the nearest color to begin with, as
    in the import. Only another palette asks. Colors written in a text, as in `[red]Hot[/red]`, count when
    the text has Color markup, also in the texts around the value of an entity. Colors in
    templates, in the state of an entity and those of an Inklet that is
    not installed stay;
  - in Advanced, the elements that were wholly on the display and are now cut or gone, and those
    that were partly on it and are now gone. Hidden elements count too. Of a container that is gone,
    only the container is named. Studio goes by the current preview and waits for it. If that cannot
    be drawn, it says that it cannot tell. It does not know a rotation that a template gives;
  - in Advanced, the elements whose place or size a dashboard for the new display cannot store.
- The chosen colors are part of the same undo step. If the elements change while the second step is
  open, for example when a save ends, Studio shows it again for the elements as they are then.
- When Dashboard settings are applied while an Inklet has been updated, its options come back in
  their [new form](inklet-spec.md#migrations), in the same undo step.
- **Try another display** in the toolbar of both editors shows the open dashboard on any display,
  unsaved edits included. The dialog works on a copy: the document, undo, the link to the display
  and the canvas stay as they are, and nothing is saved or sent. It has the choice of a display of
  Dashboard settings without the card that finds out which way up. Each choice goes through
  `change_display` like Apply does, with the nearest color for each one the display lacks, and
  `preview_sending` draws the result as the display would get it: upright, with real data and
  without examples. Below the picture are the names that the second step of Dashboard settings
  gives, and the Inklets that have no source yet. A refusal takes the place of the picture. The
  next choice replaces one that is still being drawn. A picture is shown once it has arrived, and
  one that does not arrive is a refusal too. States that change do not draw it again.
- In a narrow window the toolbar drops what is needed least: the number of layers, then the texts
  of **Try another display**, of the padding, and of Pan and Grid. On a phone it scrolls sideways.
- In a narrow window the bar at the top drops its texts too, first the name of Studio, then the
  texts of the display and the state. It has two rows when there is no more room, and more on a phone.
- When Studio is narrower than 900 px, the side panels are gone and the canvas has the full width. A
  bar at the bottom has the tabs **Add**, **Elements** and **Properties**, in Basic **Layout**,
  **Widgets** and **Properties**. A tab opens its panel above the bar and makes the canvas smaller.
  The same tab, the X or `Escape` closes it. Selecting an element never opens a panel. After a tap on
  an element or widget in the library, its properties are shown. While the dashboard has hints, a
  warning sign with their number is on the **Properties** tab. In Basic the properties open in the
  **Widgets** step, so a tap on the canvas selects a widget and never joins regions. With the panel
  closed, a line under **Layout** or **Widgets** marks the step. The width that counts is that of
  Studio, so an open sidebar of Home Assistant matters.
- An open panel takes two fifths of the window. Its title can be dragged, and the line in the middle
  of it is a button that changes between that and the highest, where only the toolbars are left of
  the canvas. A slow drag ends in the nearest height or closes the panel, and a fling down closes it.
  The height counts for all panels until Studio is closed. In a window up to 500 px high, such as a
  phone held sideways, a panel always takes all but the upper toolbar, and the bar at the top has two
  rows. The line is no button there; dragging it down still closes the panel.
- While something is selected and no panel is open, a bar at the bottom of the canvas has **×** to let
  go of it, its name or the number of elements, **Edit** for its properties and **Delete**, which asks
  as everywhere. In Basic it is there in the **Widgets** step. For an empty region **Edit** opens the
  widgets, and there is nothing to delete.
- In a narrow Studio a fitted view leaves the zoom buttons and that bar free, whether or not something
  is selected, so selecting moves neither the view nor a button. The bar is above the zoom buttons, or
  at the left of them where the window is wide enough. On a phone held sideways it ends beside the
  display. A canvas up to 240 px high, as over an open panel of a phone, has no zoom buttons.
  Only **Fit** is there while the view is not fitted and the bar of the selection is not shown.
- In a narrow Studio the hints are over the canvas, above the zoom buttons and that bar, or beside
  the bar on a phone held sideways. When a panel
  leaves less than about 80 px of the canvas, they are at the end of the panel instead, and a hint of
  the picture waits until there is room; the sign on the **Properties** tab stays. No hint covers the
  bar at the top or the toolbars. A long one scrolls.
- In a narrow Studio the toolbar begins with Undo and Redo. A message about work takes the place of
  the size of the display, so that they do not move.
- Where Home Assistant hides its sidebar, a button at the left of the header of every page opens it.
- **Send to device** uses the settings as they are in the editor. The action
  `opendisplay_studio.send_dashboard` keeps the display of the last save.
- Picking another device takes its colors, which can still be changed. A profile offers its own
  colors and those the dashboard has. A custom size ends the link to the device. A linked device
  that is not loaded stays linked and can be chosen again.
- When the linked device has another size than the dashboard, the editor says so and offers
  Dashboard settings. This happens when the display was turned by 90° or 270°. Studio changes
  nothing by itself.
- The panel follows HA's language with English fallback and German and Polish translations.
  In Dashboard settings you can change the language of widget content and choose a 12- or
  24-hour clock. A new dashboard uses the Home Assistant profile clock. Existing dashboards
  retain per-widget clock switches until a time format is chosen. German and Polish widgets
  use decimal commas.
- Save persists the current document in HA Store under `opendisplay_studio.dashboards`.
  Studio writes the file atomically and reads it back before confirming any change. If the
  file cannot be verified, the backend answers `save_unconfirmed` and the user can retry with
  their edits still open. A dashboard deletion must be confirmed before its history is removed.
  Edits and the Draft/Ready toggle affect the working copy until saved. Undo and redo use
  in-memory snapshots with up to 100 undo steps.
- A save names the version it was made from with its `updatedAt`. This advances on save unless
  nothing changed and Studio cannot rule out a pending copy in history after an interrupted
  save. Keeping the timestamp then prevents that copy from displacing an earlier version.
  If the dashboard has another timestamp or the save names none, nothing is saved and the backend
  answers `dashboard_changed`. The editor then asks: open the newer version, save this one as a
  copy (a Draft), or overwrite the version it showed. A deleted dashboard can only be saved as a
  copy, and a newer version that is broken cannot be opened. Escape keeps the unsaved changes.
  Renaming in the gallery shows the newer version and asks for the change again.

- Every save that changes something keeps the version it replaces: Save in the editor, also when it
  overwrites or stores an import or other settings, Rename and going back. Unsaved edits and a save
  without a change make no version. The first save of a dashboard in an older form is a change: it
  adds new settings and converted widgets, and keeps the original once. A new dashboard, a copy and
  an imported one start without any.
- The versions of a dashboard are in a store of their own, `opendisplay_studio.versions.<id>`: the
  last 10, exactly as they were stored, or fewer when they are over 5 MB together. It is read only
  for a save of this dashboard and for Earlier versions in the gallery. A replaced version is stored
  before the save. Studio reads the file back and keeps the previous history alongside that one
  extra record until the dashboard save is confirmed. If a save stops in between, the current
  dashboard still has all its earlier versions, including the one chosen for a restore. If only
  the history write fails, a confirmed save has `versionLost` and the user is told. An overwrite
  (`overwrite` in `update_dashboard`) and going back then stop with `version_not_kept`.
- Earlier versions shows the time, name, status and picture of each. The pictures are drawn one
  after another with the data of now. A version that no longer validates says why and cannot be
  chosen. Going back restores everything, also the name and the Draft or Ready status. It names the
  current version as any save does, so a newer one of somebody else is shown first.

See [HACS requirements](../hacs.json),
[manifest](../custom_components/opendisplay_studio/manifest.json),
[device discovery](../custom_components/opendisplay_studio/devices.py),
[earlier versions](../custom_components/opendisplay_studio/versions.py),
[gallery and editor](../frontend-src/src/ods-app.ts) and [history](../frontend-src/src/history.ts).

## Two ways to arrange content

### Basic

Pick a ready-made layout when you create the dashboard or later in Layout; 2 × 2 is the default,
and only layouts that suit the display are offered. In Layout, you can also set columns and rows
independently from 1 to 12, gap from 0 to 64 px and outer padding. A layout
that puts a widget too far outside the display is refused with a message, and the open dashboard
keeps your changes. Choose opposite corners to merge whole regions into a rectangle.
Every cell belongs to exactly one region. Double-clicking a merged region splits it back into
cells. The backend computes pixel frames for the preview and saved dashboard.

**Moving the lines between regions.** In Layout, drag a line, or focus it with Tab and use the arrow
keys: 1 px, or with Shift the next stop, and after the last stop as far as the line goes. Left and
right move a line between columns, up and down one between rows.

- A line of the grid moves as a whole, and all regions beside it change. Where a merged region
  covers it there is no line, and that region keeps its size. The line of a split region moves only
  its parts. If a region beside a line is split the same way, only the part at the line changes.
- Stops are 1/4, 1/3, 1/2, 2/3 and 3/4 of the width or height without the gaps, and the place in an
  equal grid. They pull a dragged line within 8 px. Alt, Ctrl or Cmd turns that off.
- No side becomes smaller than 24 px or than its widget needs. The line stops there and a message
  names the widget. What is smaller already can grow.
- While a line is dragged or has the focus, every region shows its size in pixels. The regions
  follow the backend. The picture, the dashboard and Undo change once, when the line is let go.
  Escape puts it back. A key that is held down is one undo step.
- There are no lines to drag when the grid is larger than the display.

**Splitting a region.** In Layout, select a region, even a single cell, and choose *Side by side* or
*One above the other* on the left. It becomes two equal parts with the usual gap between them.

- The left or top part keeps the letter, the widget and the selection. The other part is empty and
  gets the next letter. No other region changes.
- Each part needs 24 px. Otherwise the button is off and the reason is below it, such as "Region B
  is 50 px wide. Side by side needs 56 px." A grid larger than the display cannot be split.
- A widget may need more room than its part has. Then it shows the usual warning.
- A part can be split again, and its line can be moved like the others.
- To join, a click on a part stands for its whole region. Clicking two parts of one region makes it
  whole again. After the first click a hint says that the next one joins. Escape or *Cancel* stops
  that, so that the next click chooses another region.

**Sizes and splits in the YAML.** The YAML gives columns and rows different sizes and lists the
splits:

```yaml
layout:
  columns: 2
  rows: 2
  gap: 8
  columnSizes: [1, 3]   # a quarter and three quarters
  rowSizes: [2, 1]
  regions: [...]        # as in any grid
  splits:
    - region: region-1
      newRegion: region-5
      direction: columns
      sizes: [1, 1]
```

- Sizes are shares of the space without the gaps, as whole numbers from 1 to 100000. Without
  `columnSizes` or `rowSizes` the columns or rows are equal. On another display the shares stay.
- `region` keeps the left or top part and `newRegion` gets the other one, with the usual gap
  between them. `columns` puts the parts side by side, `rows` one above the other. Splits are done
  in their order, up to 144 of them, so a later one can cut a part again. A widget goes into
  a new region as into any other.
- Studio stores and exports these settings as they were written. A layout that has them must leave
  every column, row and part at least one pixel, also where no widget is. Otherwise it is refused
  as one that does not fit the display.
- Joining takes a split region as a whole and keeps the other splits and all sizes.
- Double-clicking a part takes back the last split it came from, with later splits of the two
  halves. The region keeps the first widget in them. Another one moves to a free
  region, and Studio asks first when there is none.
- Another number of columns or rows makes these equal again. The regions that stay keep their
  splits. A ready-made layout drops sizes and splits.

The `layout_frames` command answers the `cells`, `regions` and `dividers` of a layout on a display.
A divider is a `line` of the grid or belongs to the split that made `newRegion`. It has its
`direction`, the first pixel (`start`) and the number of pixels (`available`) that the sizes share
out, and `pieces`, the gaps where it lies between regions. It answers `layout_does_not_fit` when
sizes or splits have no room, and `invalid_layout` for any other mistake.

In Widgets, drop a widget into an empty region or click to use the selected free region,
falling back to the first free one. Edit its sources and appearance on the right. Regions
determine position and size. There is no free placement, structure tree or arrange bar.

Drag a widget to another region, or select it and press an arrow key to move it to the
neighbouring one. If that region holds a widget, the two swap. Only the regions of the widgets
change, and it is one undo step. Escape or a drop beside the regions changes nothing. A finger drags
only the widget of the selected region. On any other region, and on the cells in Layout, it moves
the view. It moves a line between regions at once.

**Changing the layout keeps the widgets.** A widget stays where its region is still there: a
joined region keeps the first occupied one of its parts, and a split one keeps its widget in the
first cell. Widgets whose region goes away move to the free regions in reading order, from top to
bottom and left to right. A ready-made layout has only new regions, so every widget is placed in
that order. If there are too few regions, a dialog names the widgets that would be removed before
anything changes. The change is one undo step.

See [region operations](../frontend-src/src/grid-layout.ts),
[split regions](../frontend-src/src/region-splits.ts),
[moving a line](../frontend-src/src/divider-move.ts),
[room for a split](../frontend-src/src/split-room.ts),
[ready-made layouts](../frontend-src/src/ready-made-layouts.ts),
[widget placement](../frontend-src/src/basic-ops.ts),
[layout validation](../custom_components/opendisplay_studio/basic_layout.py) and
[dividers](../custom_components/opendisplay_studio/layout_dividers.py).

### Starter dashboards

Studio has eight ready-made dashboards, as files with named [slots](#the-dashboard-file) instead of
entities. The command `opendisplay_studio/list_starters` returns those that suit a display, in the
language of the dashboard.

The New dashboard dialog offers them after the display, with an empty dashboard first. Each has its
name, what it shows, its editor and a picture with example data. The editor, the layout and the
padding are asked for only for an empty dashboard. When the display changes, the panel asks again. If
the picked starter no longer fits, the choice goes back to an empty dashboard and the dialog says so.

**Create dashboard** with a starter opens the entity step of the import. Its questions have the names
of the slots. **Skip** leaves all of them empty. A refused choice or a failed save keeps the step with
everything in it, and **Cancel** goes back to the dialog. The new dashboard is a Draft with the whole
display of the dialog, also its device and rotation. The name may stay empty: the dashboard then has that of the
starter, or "My day copy" when "My day" is in use. The dialog says which one.

When a display is changed while the sources are read, no step opens for the old one. A padding that
leaves no room on the display removes the starters and is shown with its error. A starter that the
user picked comes back when it fits again, unless something else was picked. When no answer comes
after **Create dashboard**, the dashboard may be stored or not. Studio then loads the list again and
asks the user to look there first, because a second try could make it twice.

| Starter | Mode | Shows | Offered for |
|---|---|---|---|
| My day | Basic | Agenda, weather today, date | 400 × 300, 792 × 272, 480 × 648 and larger |
| Weather | Basic | Weather today, sun and moon, next hours | the same as My day |
| Family board | Basic | Calendar, to-do list, waste collection | 648 × 480, 480 × 648 and larger |
| Climate at home | Basic | Indoor temperature and humidity, outdoor temperature over a day | the same as My day, also 300 × 400 |
| Door sign | Basic | Room status | every predefined display except 152 × 522; also 296 × 128 and 250 × 122 |
| Waste collection | Basic | The next collections | the same as Door sign |
| Home overview | Advanced | Date, weather, agenda, climate, doors and lights | 800 × 480 |
| House check | Advanced | Batteries, doors and lights, outdoor temperature, more sensors | 800 × 480 |

A Basic starter is offered when each region has at least the `minSize` of its Inklet, whichever way
up the display is. Climate at home also needs a width of 300 pixels, because names and readings are
cut off below that. An Advanced one has fixed frames, so it needs a display of its own size.

See [the starters](../custom_components/opendisplay_studio/starters.py) and
[their files](../custom_components/opendisplay_studio/starters/). After changing a starter, or an
Inklet that is in one, run `python -m scripts.starter_pictures`.

### Advanced

Add primitives, widgets and containers from the library. The canvas and searchable structure
tree share selection. Properties follow the selection. The browser overlays handles, guides,
outlines and drop targets on the backend image using measured item bounds. The squares
that resize leave the middle of an element free, however small it is, so that dragging it there
moves it. The points of a small line or polygon do not.

- With a finger, only a selected element that can be moved is dragged. Everywhere else one finger
  moves the view, and a tap selects or deselects. Two fingers zoom from 25 % to 500 % around the
  point between them. If the first one was dragging something, that is taken back without an undo
  step. The handles reach further outside on a touch screen. There is no selection box by finger.
  In the library and the tree a finger scrolls and drags nothing. A tap adds or selects, and the
  buttons and menu commands that move an element up and down change the order.
  Each press counts by itself, so a laptop with a mouse and a touch screen has both. Only one drag
  runs at a time: a press of another pointer takes it back, as leaving Design does.
  When the phone is turned or a panel opens while a finger is down, a view that was fitted is
  fitted again once the finger is lifted.
- Snap to pixels or to columns, chosen with nothing selected. With columns, the left and top
  edges of an element or a selection go to where a column or row starts, and the right and bottom
  edges to where one ends, from 8 px away. Between them nothing is rounded. A nearer line of
  another element wins. A column also wins over the edges and the center of the display when it is
  as near. Points of lines and polygons snap too, and a level line stays level. A new element
  goes to a close column with its left edge and to a close row with its top edge, but never off
  the display. Elements in
  a container use the snap size. `Grid` always shows the columns; without it they show during a drag.
  Where the columns have no room, the editor says so and snaps to pixels.
- Pan, zoom, fit the display, snap to the grid, drag, resize and nudge by 1 px or the snap
  step, which goes to the next column if there are columns and stops at the last one. Rotate individual primitives except the canvas-wide debug grid. Shift snaps turns
  to 15° increments. Whole-display rotation is separate.
- Drag an element within, into, out of or between containers that arrange their elements. A
  marker shows its place, and nothing else changes until the drop. The arrow keys, the tree and
  cut and paste do the same without a pointer.
- Give a container directly on the display the full width, the full height or both with switches in
  its properties. It fills the display inside the outer padding and follows another display, a turn
  and another padding. A full side has no handles, its fields are read-only, and dragging, arrow
  keys, aligning and distributing leave it alone. The switches go off in another container and in a
  group. In YAML they are `fillsWidth` and `fillsHeight`. The numbers of a full side can be left out
  there, and others written beside it are replaced by the size of the display.
- Select multiple items, align edges or centers and distribute gaps horizontally or vertically.
  The reference can be the selection, parent container or display working area.
- Select all with `Ctrl+A` or from the context menu of the canvas: the visible elements directly on
  the display, or in the group that was entered. Give the selection the width or the height of the
  element selected first, which has a stronger frame and is named in the tooltip. Icons, circles and
  QR codes keep their proportions. Text, turned and locked elements, a straight line across its
  direction, elements driven by an expression or placed by a layout, and full sides keep their size.
- Rename, hide, lock, reorder, cut, copy, paste at a position, duplicate and delete. The last
  sibling draws on top. `Alt` with an up or down arrow moves a row. Context menus, toolbars and keyboard commands share the command
  registry. Press `?` for shortcuts and Escape to abandon a gesture.
- Containers store children relative to their top-left corner and can draw a background.
  Moving a container moves its subtree. Reparenting preserves the visual position. Children
  may extend beyond the container and remain visible. A container can also arrange its elements
  in a row, a column, a grid or a masonry, and become absolute again with every element where it
  is. In such a container the first child is on top of the tree. The commands, the arrow keys and
  the tree change the order of its children and move them in and out, and an element that cannot
  be arranged is refused with the reason. Its children have a handle for the width and one for the
  height, where the layout leaves them to the child. Groups omit the background, select as a unit and scale their contents when resized. Enter
  or double-click to edit members.
- Convert an Inklet to elements from its context menu, in an advanced dashboard. It becomes a group
  in the same place, with the same name and lock, of the texts, icons and shapes that it draws now.
  Studio first asks and names the number of elements. They have fixed values and look the same; only
  an image from an address is still loaded again. One undo brings the Inklet back with its sources
  and options. The entry is dimmed while a source is missing, the package is not installed or the
  Inklet is hidden, so example data is never converted. The bar above the canvas says "Preparing the
  elements…" when that takes longer than a second. The user can go on meanwhile; then nothing is
  converted, and a hint says so. Studio refuses with the reason when the dashboard has no room,
  when an element cannot be stored or when the Inklet draws nothing.
- The 16 primitive definitions cover text (`text`, `multiline`), symbols (`icon`,
  `icon_sequence`, `qrcode`), images (`dlimg`), drawing (`line`, `rectangle`,
  `rectangle_pattern`, `circle`, `ellipse`, `arc`, `polygon`), data (`progress_bar`, `plot`)
  and diagnostics (`debug_grid`). The inspector uses definitions for defaults and controls,
  including fonts, palette colors, anchors, polygon points and chart series.

See [commands](../frontend-src/src/commands.ts),
[alignment](../frontend-src/src/align-selection.ts),
[same size](../frontend-src/src/match-size.ts),
[rotation](../frontend-src/src/rotation.ts),
[primitive definitions](../custom_components/opendisplay_studio/primitives/)
and [field coverage](odl-coverage.md).

## Widgets and live data

Both editors mark widgets showing **Example data** on the canvas and in their properties.
A widget can show an example until each source that it requires has a pick. The ODL tab,
earlier versions, Media Source and device use the widget's own source prompt. Sending proceeds
immediately and names the widgets whose source prompts appear in the sent picture.

The [widget catalog](widgets/README.md) gives sizes, options and pictured examples for the
built-in widgets. Widgets combine source selections with presentation options. Shared controls
include frame visibility, corner radius, foreground, background and font. The panel shows an option
only when it matters. A hidden one keeps its value, and
[`showWhen`](inklet-spec.md#options) says when it shows.

| Widget | Input and result |
|---|---|
| Agenda | Merge calendars into upcoming events with optional grouping, time and location, and count those without a place |
| Calendar | Show calendar events by day, as an agenda, by the hour or in a week grid |
| To-do list | Merge to-do lists into one, the first due on top, with a warning for what is overdue |
| Clock and date | Show the time of the last refresh, the date or both, in the dashboard's language |
| Room status | Show whether a room or person is free or busy, until when, and what is next, from one calendar |
| Section title | Show a heading on one line, with an optional icon and line |
| Countdown | Count the days until a date or the next event of a calendar |
| School timetable | Arrange one calendar by weekday and lesson slot, highlighting active lessons |
| Waste collection | Highlight upcoming collections from up to four calendars |
| Weather | Show current conditions and a daily or hourly forecast |
| Hero weather | Show the temperature as one large number, with the condition and today's lowest and highest |
| Hourly weather chart | Show the temperature of the next hours as a curve, with the amount or the chance of rain as bars |
| Sun and moon | Show sunrise, sunset, day length and the phase of the moon for the home |
| Energy overview | Show solar, grid, battery and home, now and today, from the sources of the energy dashboard |
| Sensor card | Fit one entity reading to a tile, with a second line for a text or another entity and colors for up to four states |
| Device card | Show one device with its name, area and automatically selected readings |
| Sensor list | Show several entity readings in rows, with a bar for each on one scale if wanted |
| Table | Show a row for each room or thing with a name, up to four entities, column titles and a total |
| Status list | Show doors, lights, locks and similar entities with their state in words, or only the active ones |
| Sensor chart | Combine one reading and its historical line chart |
| History chart | Compare up to four entities over hours, weeks, months or years as step charts with two scales and a legend, and the amounts of meters as bars |
| Status strip | Show when the picture was made, with the battery and signal of the display it is on, without any setup |
| Battery | Show a charge percentage and filled battery symbol |
| Battery overview | List many batteries with a bar and percentage, the lowest first, with a warning for low ones |
| Gauge | Place a value on a half dial with a marker or arc, or on a bar that lies or stands |
| Thermometer | Place a temperature needle on a round dial |

Sensor card, Sensor list, Gauge and Thermometer can show an attribute of an entity instead of its
state. Each pick has the field "Attribute" with Home Assistant's own list. The value has
Home Assistant's word for it, or the usual unit, where Studio knows it. An attribute that is missing
is "—". Web addresses and secrets are not shown, so they are "—" too, even a harmless address. A dial whose entity or attribute has only words asks for an attribute with a number.

The compiler resolves HA Jinja expressions, flattens the tree and requests data for visible
widgets. Shared providers cover entity state, history and long-term statistics, device readings,
calendar events, to-do items, weather forecasts, the energy of the home and the status of the
display. Equivalent requests are shared within a render. Python widget renderers receive data,
time, language, display and frame information and return ODL. The compiler warns when the content
of a widget does not fit or the widget is below its minimum size. It drops elements whose integer
anchor lies outside the widget frame. It does not check the entire drawing, so text or shapes can
still extend beyond the edge.

The `{}` control keeps a literal alongside a template. Primitive fields and item visibility
can use expressions. Widget options and container geometry have no general template support.
Nested coordinate templates require a single expression so the parent offset can be added.
Expression-driven geometry restricts moves and resize handles. A failed evaluation skips the
affected item and reports a warning. The preview watches tracked HA state changes with a
500 ms delay and refreshes clock-dependent templates every minute.

A Text element can also show the value of an entity without a template. It is stored in the map
`bindings` beside the literal, and a field has a template or a binding, never both. The editor has
no fields for it yet (19.3b); a file or the YAML tab can contain it:

```yaml
bindings:
  value:
    kind: entity
    entity: sensor.kitchen
    decimals: 1 # auto, or 0 to 3
    unit: auto # auto, none, or {text: "°C"}
    before: "Kitchen: "
    after: ""
```

- `decimals: auto` shows a number as the entity reports it, not rounded as on the pages of Home
  Assistant. A state that is no number is a word in the language of the dashboard, if Studio knows
  it, or else the state itself.
- An entity that has no value now, or that Home Assistant does not have, shows "—" without a unit.
  A missing one also gives a warning in the editor. An empty state shows only the texts around it.
- By itself a display shows that an entity is `unknown` with its next allowed update. One that is
  missing or `unavailable` has to be so for 5 minutes first.
- With Color markup, colors written in a state are used, as with a template. With another palette,
  a color in `before` or `after` gets its shortest name if the usual one makes the text longer than
  100 characters. If even that is too long, the colors in both texts stay as they are.
- Nothing is read for an element that is hidden by hand. One that a template hides does not make a
  picture due and gives no warning.
- Typing a text, a template and a reset each replace the entity.

Images can come from web or data URLs, camera or image entities, allowed local files under
`/local/` or `/media/`, or Media Sources that resolve to readable files. Local image files
have a 16 MiB limit, web images 32 MiB. Each image has 10 s to load. A photo stands upright,
whichever way the camera was held (EXIF). The backend leaves out any
image that cannot be loaded or decoded, and plots without numeric Recorder history, and reports
warnings.

See [compiler](../custom_components/opendisplay_studio/compiler.py),
[providers](../custom_components/opendisplay_studio/data_providers/),
[refresh logic](../frontend-src/src/preview-refresh.ts),
[images](../custom_components/opendisplay_studio/images.py) and
[plot history](../custom_components/opendisplay_studio/history.py).

### The guide

The guide leads to a first dashboard in three steps. It opens by itself when Studio opens and there
is no dashboard, not even a broken one. Once it was closed, it stays closed in that browser. It opens
again with **Set up your display** in the empty list and with **Guide me** in the New dashboard dialog,
which hands over its display.

1. **Pick your display.** The same choice as in the New dashboard dialog, with the first device
   selected. **Continue without a display** goes on with a size. When there is no device, the guide
   links to the integrations of HA, where new displays appear, and **Look again** asks for them
   again. Displays that are set up but cannot be reached are named.
2. **Pick what it shows.** The starters that suit the display, with the first one selected, then its
   sources. **Start with an empty dashboard** opens the New dashboard dialog with this display.
3. **Send it.** The picture of `preview_sending`, the display it goes to, the widgets without a
   source, that Studio [keeps the display up to date](#keeping-displays-up-to-date) with it, and the
   usual dashboard that it replaces.
   - **Send to** the display stores the dashboard as Ready, linked to the display, makes it the usual
     one of the display with the updates on, and then sends what was stored. The guide then says what
     the answer to the send tells, as the editor does.
   - **Keep as draft** stores a Draft and opens it. Nothing is sent. Without a display it is the only
     choice.

| What happens | Result |
|---|---|
| The guide is closed before the last step is confirmed | Nothing is stored. The choices stay until the page is loaded again |
| The dashboard cannot be saved | Nothing is sent. The step stays with the reason |
| No answer comes to the save | The guide ends, and nothing is sent. Studio loads the list again and asks the user to look there first, because a second try could store it twice |
| No answer comes to the send | The guide says that the dashboard is saved and that the picture may be on its way. **Try again** only sends |
| The dashboard is saved and cannot be sent | It stays, as Ready. **Try again** only sends |
| The display cannot be kept up to date with it | The picture is sent all the same. The guide says why, and **Try again** repeats only what failed |
| The guide is closed while it saves or sends | Both go on. The page then says how it ended, until the user closes the message |
| The picture cannot be drawn | Nothing can be sent. The dashboard can be kept as a Draft |

Going back keeps what was chosen. Another starter asks for its own sources again. When the display
changes, the starters are asked for again, and the guide says when the picked one no longer fits.

See the [steps](../frontend-src/src/guide.ts) and what is
[done between them](../frontend-src/src/guide-session.ts).

## Preview, delivery and reuse

| Action | What the recipient gets |
|---|---|
| Design | Working PNG with a margin of 40% of the shorter side, capped at 256 px |
| Send to device | Current design, including unsaved edits or a Draft, sent to the linked display |
| Send to other displays | The same, sent to the displays ticked in the menu |
| Find out which way up | A black and white card with a number in each corner, no part of any dashboard |
| Action `opendisplay_studio.send_dashboard` | Saved Ready dashboard with live data, sent to its linked display or to the displays chosen in the action |
| Save as Ready | Browsable image rendered from saved content and live data on each request |
| YAML | The dashboard as an editable text, without identity, status and device. Apply puts it in the open dashboard as one undo step |
| ODL | Read-only ODL YAML with absolute coordinates, primitive templates, the present values of entities in texts and expanded widgets, always in the full size of the display: what its frame hides belongs to the display |
| Export | Version 2 file, as JSON or YAML, with name, mode, language, optional time format, display settings (device ID omitted), item tree and, in Basic, the whole grid |

The backend can also show what a send would give, before anything is sent. The command
`preview_sending` draws an open or saved dashboard with live data and the source prompts, without
examples and without a margin. The picture is upright; turned by the dashboard's rotation, it is
the one the display gets if the data has not changed. The last step of the [guide](#the-guide)
shows it.
Web addresses are taken out of the reason when any picture cannot be drawn, also in the HA log.

An Inklet that fails shows "<name> could not be drawn" in its place, and the rest is drawn, in every
output above. An Inklet that is not done after 30 seconds counts as failed too:

- The first picture with it takes those 30 seconds longer. After that it is not started again on any
  dashboard, so other pictures take no longer than usual. The editor shows the reason, in English
  like the other reasons, and the HA log names the Inklet once.
- It is drawn again when that run ends after all, when **Reload widgets** or the action brings an
  updated version, or after a restart of HA.
- While four different Inklets hang, no Inklet is drawn. Texts, shapes, pictures and plots still are.

**Send to device** has a small arrow, **Send to other displays**, when another display has the size of
the dashboard. A dashboard without a display has the button **Send to…** instead, if one fits.

- The menu lists its own display first, whatever its size is now, then the others by name. Its own
  display is ticked, or the only one there is. The ticks stay until another dashboard is opened or
  its display changes. They are not stored.
- It names the displays whose colors differ from those of the dashboard, says that others of another
  size are not listed, and names those that OpenDisplay could not load.
- The dashboard is turned the same way for all displays. For one that hangs another way round,
  duplicate the dashboard.

For periodic delivery, call the action `opendisplay_studio.send_dashboard` in an HA automation.
It takes the ID of a Ready dashboard as `dashboard_id`; the automation editor lists them by name.
Optional `device_id` names one or more displays to use instead of the linked one. Any HA user can
call it.

- The dashboard is drawn once for each different frame, always with the same data. Displays whose
  frames hide the same pixels, or nothing, get the same picture. With a Status strip each display
  has its own picture, with its own battery and signal. The time and the data of all other Inklets
  are the same. Templates, texts that show an entity, images and the history of plots are read
  again for each display. The picture goes to one display after the other, as **Send to device**
  would send it.
- The menu of the editor sends in the same way, but as a person: at once, also a Draft or changes
  that are not saved.
- A Draft, a broken or unknown dashboard, an empty list of displays, or no display at all is
  refused and nothing is sent.
- An automation updates a display at most once in its minimum interval: 15 minutes on battery, solar
  or an unknown power source, 1 minute on USB. Every call of the action is an automation, also with
  `force` and whoever makes it. **Send to device** and the card with the four numbers are sends by a
  person. They go at once. The interval begins with each picture of Studio that got there, whatever
  dashboard it shows: at its delivery, for a picture that waited when it arrived, or, if OpenDisplay
  does not tell, when it accepted the picture. A skipped, failed, dropped, replaced or waiting
  picture does not count, and neither does another sender.
- A call that comes too early, or while Studio or a person is sending to that display, is
  remembered. Its answer is `waiting`, and nothing is drawn yet. Each display keeps the latest call
  only; if one for the same dashboard had `force`, that stays. When the time comes, Studio reads the
  saved dashboard again, checks it as for a new call, and draws it with the data of then. If it is a
  Draft, deleted, too large or too small by then, or the display is not available, nothing is sent,
  and the reason is in the log only. It is not tried again.
- A display that is [paused](#entities-of-a-display) gets nothing from a call, also with `force`.
  The answer is `paused`, with `resumes_at` if the pause has an end. Nothing is remembered, and what
  waited for the display when the pause began is dropped. An upload that has begun goes on, and a
  picture that waits in OpenDisplay may arrive. A dashboard that is being drawn is not sent. A
  person sends as always. That neither ends the pause nor moves its end. A display that is not
  loaded, or that the dashboard does not fit, is an error as without a pause.
- Calls for several displays that waited go out one after the other. An upload, or the drawing of a
  send by a person, that has not ended after 15 minutes no longer holds calls back. The log names
  the display once, and the next call replaces that upload.
- While OpenDisplay from HACS keeps a picture of a person for a sleeping display, no call replaces
  it, not even with `force`. The calls wait, also one for the same dashboard. Once the picture has
  arrived, the interval begins, and then the latest call goes out. If it is dropped, expires or is
  lost, that call goes at once, or when the interval of the last real delivery is over. If nothing
  tells what became of it, that is a minute after its `expires_at`. A picture of an automation is
  replaced by the next call, and that of another sender by any send.
- OpenDisplay always says until when it keeps a picture. If a version did not, nobody could tell
  when it arrived. The picture of a person then holds calls back for one interval, as one that was
  accepted without saying more.
- Studio notes who sent a picture in memory only. A reload of the Studio entry does not change that.
  After a restart of HA nobody knows, but OpenDisplay forgets its queue then too. If OpenDisplay
  itself is loaded again, its picture is lost, and the call that waits goes a minute later, so that
  the display is back.
- A send of the same dashboard by a person drops an earlier call that waits, but only once its
  picture is on the display, or was accepted and nobody can tell more. While that picture waits for a
  sleeping display, the call stays, and goes out if the picture never arrives. A send of another
  dashboard leaves the call too, and it goes after the interval that this send began.
- What waits is lost when HA restarts. It outlives a reload of the Studio entry, which HA also does
  by itself half a minute after one of the entities was enabled. If the entry is unloaded for more
  than a minute, it is lost too. The time of the last update of each display is stored in
  `opendisplay_studio.deliveries`, so a restart does not shorten the interval. If it cannot be read,
  the display may be updated at once. The file is written 10 seconds after a result, but at most
  every 15 minutes, and when HA stops. A crash can lose the last quarter of an hour.
- The same file has the last 20 sends of each display: when, which dashboard, why, and how it ended.
  Each send of Studio that is drawn is one entry, also that of a person, and so is one that is
  refused because the display is not available or has another size, or because a dashboard that
  waited can no longer be sent. A call that only waits, or that a later call replaced before it was
  drawn, is none. What had not ended when HA stopped counts as lost or stopped afterwards. After a
  crash it is not in the list, because nobody can tell whether it got there. The
  [details of the display](#keeping-displays-up-to-date) show them.
- When a display could not be updated for 24 hours, a repair issue in HA names it, the time and the
  last reason. The time counts from the first send that failed since a picture last got there. Only
  the time in which HA ran and the display was not paused counts, and the same file has it, so a
  restart does not begin it again. It does begin again if the next attempt comes more than 24 such
  hours after the last failure, or 8 days without refreshing. An issue that is there already stays,
  but without refreshing it ends after those 8 days too. An issue comes only with a failure: an
  upload that fails or never ends, a picture that expires, or a refresh that is due while the
  display is not loaded or its dashboard is broken, deleted or of another size. Studio looks at a
  display that is held back like that every 15 minutes. Without refreshing it takes more than one
  failure. For a display that sleeps, the time in which pictures wait for it is added up, also over
  restarts, and 24 hours of that are a failure. The time in which none waits does not count. The
  issue goes away when a picture gets there, when the display shows the right picture already, or
  when it is removed, ignored or disabled. Another dashboard, or turning the refreshing on or off,
  removes it too. It stays while the dashboard is a Draft.
- Other displays need the size of the turned picture. The linked display is exempt. Colors may
  differ.
- The upload has the `ditherMode` and `refreshMode` of the dashboard, for every display alike and for
  **Send to device** too. If one is not set, or the installed OpenDisplay does not offer its value,
  that one is left out and the default of OpenDisplay applies. Studio reads what is offered from the
  description of `opendisplay.upload_image`, and notes a value it leaves out in the debug log. An
  action without a description gets every value.
- A display that already shows exactly this picture is skipped. Studio still draws the dashboard,
  because it compares the pixels, together with how the picture is uploaded and the display's size,
  colors and rotation. `force: true` sends it anyway, as **Send to device** always does.
- Only a picture whose upload ended without an error counts, and only if nothing newer replaced it.
- OpenDisplay from HACS must also answer `delivered`. A picture it queues for a sleeping display
  counts once it has arrived, if nothing else was sent to the display since. The image entity that
  it has for each display must be enabled and available: only that one tells when a queued picture,
  or that of another sender, lands later. Without it every send goes out. While a queued picture
  of an automation waits, another picture goes out. The same one is not handed over again: the
  answer is `queued` with its `expires_at`. `force` sends it anyway.
- Another `opendisplay.upload_image` or `opendisplay.drawcustom` ends the comparison for the displays
  it names, or for all of them if it names an area or a label. So does a new picture on the image
  entity of OpenDisplay from HACS. The picture of such a call can land after a later one of Studio,
  and nothing tells that for sure: the image entity never hears of it if the call is stopped just
  before its end. So Studio sends repeats too, until the call is five minutes old, with either
  OpenDisplay integration. Studio sends nothing because of that; the next
  send goes out. Studio cannot see an upload from a phone or another Home Assistant, or a display that
  shows its start screen after a battery change. `force` helps there.
- Studio keeps this in memory only. After a restart of HA each display gets its next picture once.
- If the same picture is already on its way to a display, a second send waits for it instead of
  starting over. If that upload fails, the second one sends. If several wait, only the one that came
  in last sends, and the others end as `replaced`, or as `unchanged` if they waited for that new
  attempt too. One whose automation was stopped while it waited does not count. If something newer
  was sent to the display meanwhile, the second one sends nothing and ends like the upload it waited
  for: with its error, or with its status. Another picture, or `force`, replaces an upload at once.
- An earlier send never replaces the picture of a later one. If a later send from Studio has begun its
  upload to a display while this dashboard was drawn or went to another display, that display does
  not get this picture. That also holds with `force`, for **Send to device** and for the card with
  the four numbers. A later send also counts if it was `unchanged` or waits for the same picture. One
  that could not be drawn does not count. Other senders do not either. If the upload of the later
  picture failed, the editor shows that error, and the action still says `replaced`.
- Some calls of the action end as `waiting` instead. That happens if a person sent another dashboard
  while this one was drawn. It also happens if that person sent the same one and it has not arrived
  yet, or its upload failed, or if the later picture is that of an older call that had waited. This
  call then goes out as soon as the display may be updated, in place of an older call that waits. It
  is dropped if the same dashboard arrives from the person.
- Every display is tried. If one is unknown, unavailable or of another size, or its upload reports
  a failure, the action ends with an error that names each such display and why. An upload that
  stops because OpenDisplay is unloaded or reloaded counts as failed.
- The optional response has a `status` for each device ID under `results`. New statuses can come, so
  do not treat an unknown one as a failure.
  - `delivered`: OpenDisplay reported that the whole picture was sent.
  - `queued`: the display is asleep and OpenDisplay keeps the picture until it wakes up. `expires_at`
    says when that ends, as ISO 8601 text. A transfer that has begun by then can still arrive. The
    action does not wait, and says what was known when OpenDisplay answered for each display.
  - `unconfirmed`: OpenDisplay accepted the request without saying more. A newer picture may have
    replaced it. The OpenDisplay integration of Home Assistant itself never says more.
  - `unchanged`: the display was skipped.
  - `replaced`: the picture was not sent, because a later send from Studio had already begun, or a
    later call already waits.
  - `paused`: the user paused the display. The dashboard is not sent, now or later. `resumes_at`
    says when the pause ends, as ISO 8601 text, if it has an end.
  - `waiting`: the dashboard is sent later. `send_at` says when, as ISO 8601 text, as far as it is
    known now. During an upload that is the interval from now on. Another delivery moves the time,
    and if the upload fails, the dashboard goes at once. While the picture of a person waits for a
    sleeping display, it is the latest time at which that wait ends, a minute after `expires_at`, or
    the end of the interval if that is later. The dashboard goes earlier if the wait ends earlier.
    A picture that arrives at the very end moves it by one interval.
- Studio follows a queued picture until it arrives or is dropped, with the events
  `opendisplay_content_delivered` and `opendisplay_content_expired` and the binary sensor **Update
  pending** of OpenDisplay from HACS, or its image entity if the sensor is disabled. If neither
  tells when the picture was queued, its arrival never makes Studio skip a repeat. A picture
  is dropped when its time is over, when OpenDisplay gives up, when a newer picture takes its place,
  when OpenDisplay is loaded again, or when the display is removed. One that still arrives after its
  time stays dropped, and the next send goes out. If there is no news a minute after its time is
  over, nobody can tell what became of it.
- The editor shows this for the display of the open dashboard, in a hint over the canvas that moves
  nothing:
  - After **Send to device** it says for five seconds that the picture is on the display, or that
    OpenDisplay does not report whether it arrived.
  - After a send from the menu each display has its own line with its name in front. The lines of
    several displays appear together after the last upload, and stay until you close them. The line
    of a picture that waits says later what became of it. One other display alone has a line that
    goes as after **Send to device**. A line goes earlier when another picture reached that display,
    because it would no longer be true. All lines end when you send again or open another dashboard.
  - If a newer send to the same display had already begun, this one is left out. The hint says so,
    and names the newer dashboard if it is another one.
  - A picture that waits is shown until its wait ends, with the latest time at which it can go out.
    You can close the hint. It is also there after the page is loaded again, and it names the
    picture if that is of another dashboard, or the card of **Find out which way up**. If a newer
    picture got through meanwhile, it says that the waiting one replaces it.
  - The end of a wait is shown until you close it, send again or open another dashboard, but only on
    a page that saw the picture wait. It says when the picture arrived, or why it was dropped. A
    picture that took the place of another one is shown instead of that end.
  - Widgets that ask for sources are named in the same hint, but only for the last picture that was
    sent from this page. For an older one that still waits, and after the page is loaded again,
    they are not named.
  - Times are in the time zone of the Home Assistant profile.
  - The page listens only while the editor of a dashboard is shown. The end of a wait that it saw
    is told on the way back from the list of dashboards or the settings.
  - After a restart of Home Assistant nothing is shown, because the queue of OpenDisplay is gone too.
    Without a connection nothing is said about a wait. If the panel cannot listen, sending works,
    the answer to it is shown, and the next send tries to listen again.
- OpenDisplay from HACS 4.3 keeps a waiting picture when a newer one gets through directly. The old
  one then replaces the newer when the display wakes up again. Studio notices that and does not skip
  the next send, but cannot prevent it.
- The response also has `next_change_at`, one time for the whole dashboard: the earliest one at
  which an Inklet on the display is known to look different, as ISO 8601 text with the offset of
  Home Assistant's time zone, or `null`. States, templates, weather and new events can change the
  picture earlier. Agenda, Calendar, School timetable, Room status, Countdown, To-do list, Waste
  collection, Weather, Hourly weather chart, Hero weather, Sun and moon, Energy overview and the date
  in Clock and date report a time. The others change only with a state. The time is there for skipped displays
  too, also when every display was skipped. It is `null` when every display has to wait. When the
  action fails there is no answer, and so no time.
- The error of a failed upload names the display, also when only one was chosen. For the action and
  for **Send to device** alike it repeats what OpenDisplay says if that is translated and holds no
  web address. Bluetooth addresses are taken out, also in the log. If OpenDisplay could not download the picture, Studio always uses its own text. The
  details of errors it does not repeat are only in the HA log, without addresses.
- Once HA is stopping, no further upload starts, and the displays left count as failed.

While an automation is open, its form shows raw data for up to five seconds after a change to the
list of Ready dashboards, until HA has fetched the new list.

Preview refresh and reading the Media Source
`media-source://opendisplay_studio/<dashboard-id>` alone never update hardware. Media Source output normally follows device rotation, with an
option to keep the design orientation. In both it leaves free what the frame of the display hides
that the dashboard is linked to. A dashboard without a display fills the picture. Direct send applies device rotation once
and calls `opendisplay.upload_image` with the cropped image.
The [renderer](../custom_components/opendisplay_studio/rendering.py) limits drawing and PNG
encoding to two concurrent jobs. Earlier layout work runs outside that limit.
The PNG cache holds up to 32 entries for up to
300 seconds. Anyone with a valid temporary image URL can read it until expiry or eviction.
Use the stable Media Source identifier, not that URL, wherever a picture is needed later.

**Import in the gallery makes a new Draft.** It takes the whole design of the file, Basic or
Advanced, and opens the new dashboard. The display is the one the file was made for, so nothing
is fitted or recolored, and no device is linked. A name that is in use gets "copy". A file that
is not valid creates nothing.

**Import in the editor replaces the content.** The file must be of the same mode as the open
dashboard. The backend adjusts geometry to the target's permitted ranges and offers mappings for
missing palette colors. This can leave items off-screen. In Basic the grid and the widgets are
replaced together, and the target display decides their frames. The file supplies the language and
time format when present. Confirmation is one undo step. The target keeps its identity, name,
status and display. Save separately.

**A dialog says what is missing.** Before either import, Studio lists the widgets and fonts that
are not installed. The widgets keep their settings and draw a placeholder; the text is drawn in
another font. The list leaves out a font that an expression chooses, and of a widget of your own
it knows only the option named `font`. The gallery asks only when there is something to tell.
Generated ODL cannot restore the editable design.

**The dialog lists every web address.** Studio loads what an Image element points to, so an
imported dashboard could contact someone else's server, and a template in the address could send
it the state of an entity. Before either import, Studio lists each `http` or `https` address
once, with the elements that use it. A template is listed as it is written, whatever it gives.
Of a widget, every text with an address in its options or sources is listed. Entities, media
sources, `/local`, `/media` and `data:` are not web addresses. Nothing is loaded and no template
is evaluated for the list. An address stays unless the user leaves it out: then the Images that
use it are gone, and a widget only loses that setting, which takes its default. The backend
applies the choices and validates the result. An address that a widget's own code puts together
cannot be listed.

**Each address comes with its server.** The backend reads the server with the parser that loads the
address and returns it in ASCII, because a user name before an `@`, blank characters or letters that
look like others can hide it. A server is called not known when the address cannot be read, or when
a template could change it. Of a widget's text, every server it could mean is named, up to ten. With
more, the dialog says that there may be another. The panel writes out characters that cannot be
seen. A server can redirect to another one, which nobody can know before. A media source is resolved
by the Home Assistant integration behind it, which can contact its own service. A file with more
than 100 different addresses is refused.

**Then the dialog asks for the user's own entities.** This is its second step, before anything is
imported. It lists each entity of the file once, with the elements that use it and whether it
exists here, the missing ones first. Entities are found in the sources, options and per-source
fields of a widget that have an `entity` selector, in the series of a plot, in an Image with a
camera or image entity, in a text that shows an entity, and in templates. The
picker offers only what fits every use. An empty row keeps the entity of the file, and `Skip` keeps
all of them. Two entities can become the same one, or change places.

**What Studio cannot change is named, so the user can check it.** A widget that is not installed has
no manifest, so it keeps its entities. A widget with a source or option that names something else of
a home (a selector such as `device`, `area`, `floor`, `label`, `statistic` or `target`) keeps that,
and there is no picker for it.

**The backend decides what fits.** It applies the filters of the selectors: domain, device class,
integration, supported features, capabilities, unit, device, and included or excluded entities. With
a filter Studio or this version of Home Assistant does not know, nobody can tell what fits: the
dialog says so, offers nothing and keeps the entity. The backend checks each choice again,
applies all of them to the file at once and validates the result. A choice that does not match
the file or a selector imports nothing.

**Templates are read, not run.** An entity in a template is a quoted text that is an id as a whole,
or `states.domain.object`. Only these are replaced. In doubt, a template is listed so the user can
check it, and that part stays, even when another part is replaced. That is so for:

- any other use of `states`, such as `states.sensor`, `states[...]` with a part of an id, or `states`
  under another name
- a function, filter or test for entities that gets anything but whole quoted ids, such as a variable
- any function, filter or test for areas, devices, floors, labels or integrations
- an id put together from parts, a template from another file, and one that is not valid

**A group can be a file of its own.** `opendisplay-studio-group` holds one container, the width,
height, padding and palette of its display, and named source slots. `export_group` writes it and
`prepare_group` reads it, with the same review as an import. The size of the file, 256 elements and 8
levels are checked before the review. If a side of the open display is smaller than that of the
file, the group is scaled down as a whole (`group_scale.py`) and moved into the working area. That
also scales the elements, the gap, the padding and the sizes in pixels inside a container that
arranges its elements, and the outline of a background. Dragging the handles of a group does not,
because there the user changes the room and not the scale. Templates stay as they are, and the review
names the elements whose place or size comes from one, and those that reached their smallest size. The
editor inserts it through the clipboard, in one undo step, and not while a drag, a menu or a dialog
is open. Neither entry exists in Basic.

**A template is a group that Home Assistant keeps.** "Save as template…" stores the file of a group
under a name, and the library adds a copy with a click, a tap or a drag with the mouse. It goes the same way as a file, but
nobody is asked for its entities and web addresses again. The copy is called as the template, and a
deleted template leaves it as it is. [ARCHITECTURE.md](../ARCHITECTURE.md#group-templates) has the store.

**A file with too many is imported as it is.** With more than 200 different entities, or more than
512 KB of templates, nothing is asked. The dialog says so, the entities of the file stay, and its
slots stay empty.

### Entities of a display

Each display that OpenDisplay has set up gets four entities of Studio on its device, also while it is
not loaded. Ignored and disabled displays have none, and those of a removed display are removed.

- The `select` **Dashboard** offers the Ready dashboards made for the display or for its size. While
  the display is not loaded, that is the last size known since the start of HA, for the list and for
  the check of a choice alike. So whatever the list offers can be stored. A chosen dashboard
  that is a Draft, broken or of another size now stays in the list, and choosing it gives the reason.
  A deleted one is `unknown`. Choosing stores the usual dashboard first and then sends it. If the
  send fails, or the display is not loaded, the choice stays and the call fails with the reason.
- What an automation asks of **Dashboard** and **Send now** means the usual dashboard. If it waits,
  or is being drawn, and another dashboard is chosen meanwhile, here or in the panel, it is dropped.
  A call of the action names its dashboard and stays.
- Of dashboards with the same name all but the oldest have a number, such as "Weather (2)". All stored
  dashboards count, so an option means the same one on each display. A rename, a deletion or a
  new one of the same name changes the options, so another dashboard can get the same number.
- The `button` **Send now** sends the usual dashboard, even if the display shows that picture. It is
  unavailable while the display is not loaded or has no dashboard.
- The `switch` **Automatic refreshing** is the `automatic` of the schedule. The first choice of a
  dashboard turns it on. It cannot be turned on without one.
- The `switch` **Pause Studio updates** pauses the display without an end, and is on during any
  pause. Turning it on again takes the end of a pause away. It is always available, and automations
  may use it. During a pause Studio does not refresh the display and tries nothing again. After it,
  the display is looked at once: what changed is one picture, if the interval and the quiet hours
  allow it, and if nothing changed, nothing is sent before the longest interval is over. The pause
  is stored in `opendisplay_studio.pauses` and survives a restart. If that file cannot be read, no
  display counts as paused, and the tab **Displays** says so.
- The `sensor` **Last update** has the time from which the minimum interval counts.
- HA decides who may use them, so any user who may control entities can. A person is a call with a
  user that nothing else caused. The sends of a person go at once. Those of an automation wait as
  calls of the action do. A program with its own token and a script that a person started count as a
  person. A voice satellite has no user, so it counts as an automation. Assist in the app or the
  browser has one.
- HA exposes none of them to voice assistants by itself. Its sentences can turn the switches on and
  off and ask for the sensor. There is none for a `select` or a `button`; a script does that.
- They never cause a refresh themselves, also not of a dashboard that shows them. Another entity that
  follows them can, such as a template sensor of **Last update**: the display is then due after each
  send, at the pace of the minimum interval. Device card leaves them out.

### The dashboard file

A file is one object, written as JSON or as YAML:

| Key | Meaning |
|---|---|
| `format` | `"opendisplay-studio-dashboard"` |
| `version` | `2`; version 1 is still read |
| `exportedAt` | When it was exported; not read |
| `dashboard` | `name`, `mode`, `language`, optional `timeFormat` (`"12"` or `"24"`), `display`, `items` and, for a Basic one, `layout`. `display` has an optional `ditherMode` and `refreshMode` only if they are set |
| `slots` | Optional: sources its maker leaves for the user to fill |

`slots` is for files made for others, such as a starter without entities of its own. Export never
writes it, and no dashboard stores it. The import asks once for each slot, checks the answer
against the selectors of all sources it fills, and stores normal sources. A skipped slot leaves
them empty.

```json
"slots": [
  {
    "id": "weather",
    "label": "Weather",
    "fills": [
      { "item": "today", "source": "weather" },
      { "item": "week", "source": "weather" }
    ]
  },
  {
    "id": "humidity",
    "label": "Indoor humidity",
    "fills": [{ "item": "bathroom", "source": "entities" }],
    "selector": {
      "entity": { "filter": { "domain": "sensor", "device_class": "humidity" } }
    }
  }
]
```

- `id`: unique in the file, up to 64 characters. `label`: what the user is asked for, up to 100.
- `fills`: at least one source. `item` is the `id` of a widget in the file, and `source` a key of
  its manifest with an `entity` selector.
- Such a source is empty in the file, and only one slot fills it. There can be 50 slots.
- `selector`: optional, for a source that takes more kinds of entities than the label asks for. It
  has an `entity` with a `filter`, or a list of up to 10 filters of which one has to match. A filter
  can have `domain`, `device_class` and `unit_of_measurement`, each a text of up to 64 characters
  or a list of 1 to 20 of them. An answer has to fit it as well as the selectors of all sources.
  Versions of Studio before this setting refuse a file that has one.
- A slot takes as many entities as the source with the lowest limit: `max` when the selector has
  `multiple`, otherwise one.
- A widget that is not installed is not filled. A slot with no other widget is not asked for.

**YAML is another way to write the same file.** Studio reads a file named `.yaml` or `.yml` as YAML
and checks what is in it as it does for JSON. Files are YAML 1.2, in which `on`, `no` and dates
without quotes are text. Export puts them in quotes, so other programs read them as text too.

Studio refuses these, and names the line where it can:

- a key twice in the same place, or a key that is not text, such as `1:`
- a tag, such as `!!str`, `!!binary` or `!secret`
- a reference (`*name`); an anchor that nothing refers to is ignored
- more than one document, or a file that says it is YAML 1.1, where `on` and `no` are not text
- a file with more than two million parts (names, values, signs and line ends)
- `.inf`, `.nan` and numbers too large for JSON, which a JSON file cannot have either

Comments are read and then lost: a dashboard does not store them.

**Files of version 1 are still read.** They have no mode, language or grid. Without region
references they are Advanced, also when they are empty. A file with widgets in regions has lost
its grid: the gallery makes a new Advanced Draft from it after asking, with the widgets where
they were saved, and the editor refuses it.

See [rendering](../custom_components/opendisplay_studio/delivery.py),
[Media Source](../custom_components/opendisplay_studio/media_source.py),
[HTTP endpoint](../custom_components/opendisplay_studio/http.py),
[file format](../custom_components/opendisplay_studio/dashboard_files.py),
[import](../custom_components/opendisplay_studio/dashboard_import.py),
[another display](../custom_components/opendisplay_studio/display_change.py) and
[mode checks](../custom_components/opendisplay_studio/dashboards.py).

### Keeping displays up to date

The tab **Displays** of the settings lists every display that Home Assistant has reached at least
once. A row has the name, the usual dashboard and the last update. It says if the display is paused,
if its battery is low, if it cannot be reached, and if some of its settings cannot be used. It opens
the details, and **All displays** or Escape leads back to the row. Escape first closes what is open
inside. A single display is open at once, without a list. If the open display is removed, the list
comes back and says so.

A change is stored at once, except the pixels under **Hidden by the frame**. If that fails, the
details show the stored value again and say why, or the page does if they were left meanwhile.
Studio asks before it leaves pixels that are not saved, also for another tab or the list of
dashboards. The list and the details follow every change, whoever makes it.

| In the details | What it says or does |
|---|---|
| **Pause updates** | Asks for how long: 1 hour, 4 hours, 1 day, 1 week or until resumed. While the display is paused, it says until when, with the day if that is not today, and has **Resume** and **Change** instead. **Change** gives the pause another length, counted from now, and nothing is sent in between. While a picture waits for the display, it says that this one may still arrive. It follows a pause that the switch in Home Assistant began or ended. The button is not there if the file with the pauses cannot be read |
| **Usual dashboard** | The dashboard that Studio keeps on the display. It offers Ready dashboards of the size of the display. A chosen one that was deleted, is a Draft, is broken or has another size stays named as such |
| **Keep up to date** | Turned on when a dashboard is chosen for the first time. Off, the dashboard stays chosen |
| **Last update** | When a picture of Studio last arrived |
| **Next update** | When the next one goes out and what it waits for. If nothing waits: when something in the dashboard changes, with the longest interval. During a pause: after the pause. If only the user can solve what is wrong, such as a deleted dashboard, it says that too |
| **Last sends** | The last sends of Studio to the display, the newest first: five, and up to 20 after **Show all**. See below |
| **Shortest interval** (More) | 1 minute to 1 day. The default is 15 minutes, or 1 minute with a cable. Below 15 minutes on battery or unknown power there is a warning. One above the longest interval raises that too |
| **Longest interval** (More) | 5 minutes to 7 days, at first 1 hour. After it Studio checks the dashboard and sends it if the display shows anything else, also over the picture of another sender |
| **Quiet hours** (More) | None at first. They hold only the updates that Studio makes by itself |
| **Battery low (12 %)** | Under the name, from 15 % down until the battery has 20 % again. Without a percent while the display does not tell it |
| **Show when the battery is low** (More) | On at first. Whether the pictures for the display have the mark of a low battery. Only for a display with a battery that Home Assistant knows |
| **Hidden by the frame** (More) | The pixels that the frame covers at each edge, none at first. They are stored with **Save** |

The four fields of **Hidden by the frame** are around a drawing of the display as it hangs. It is
turned like the usual dashboard, or like the dashboards made for the display if they agree. The
arrows turn the drawing with its hidden edges and the numbers in the fields, not the display or a
dashboard. Turned to the right, the left edge of the display is at the top. Whichever way it is
turned, Studio stores the edges of the display itself. The frame can hide at most half of each side.
The fields are disabled while the display is not loaded. If what is stored does not count, because
it is damaged or does not fit a smaller display, the details say so. They are stored together with the
choice about the mark of a low battery, so damage in one of them stops both until the user saves
again. The details show what is still valid and ask to check both. If no answer comes to a save, they
say that too, until the display has the numbers.

On the canvas the hidden edges are hatched around the dashboard. What hangs out of the dashboard
shows through. Positions and sizes stay those of the dashboard, so everything is edited as on a
display without a frame. After a save the dashboard that is open in the same window gets a new
picture. It does not become unsaved, and there is nothing to undo.

When the battery of a display is low, its pictures have a small mark in the top right corner of the
upright dashboard: from 15 % down, until it is 20 % or more. A display that sleeps since keeps it.
The mark lies above everything and covers what is there. A small display has a mark of 20 x 12 px,
one of 800 x 480 px has 40 x 24 px. The editor, the list, the Media Source and earlier versions show
it for the display of the dashboard, and a send shows the battery of each display. The mark is not
in the YAML, the ODL or an exported file, and it cannot be selected. The card with the numbers in
the corners never has it. A battery that gets low or is charged sends nothing by itself.

**Show when the battery is low** turns the mark off or on for one display, also while Home Assistant
cannot reach it. A change updates the display only if its battery is low, and gives the dashboard
that is open in the same window a new picture. While the mark is in the picture, the panel with the
properties says whose battery is low and where the mark can be turned off. The sentence is not there
while that panel is collapsed or, in a narrow Studio, closed.

After **Send to device** the editor offers to keep the display up to date with the dashboard, in one
button. It is there only while the open dashboard is Ready, saved and exactly what was sent. If the
display is kept up to date with another dashboard, the editor says that this one returns at the next
update, also after a send of a Draft, until it is back. Otherwise it names the usual dashboard that the
button replaces. After a send to several displays there is one button for all of them, without those
that failed. The dashboard that returns is named in the line of its display.

If the display is paused, the editor says after each send that this picture stays until the pause ends
or another one is sent, and promises no return. The button still works: the display is kept up to
date with the dashboard after the pause. After a send to several displays only the lines of the
paused ones say so. It is not said of a picture that did not get there, or once another one took its
place or is on its way. The last step of the guide says the same
instead of promising updates.

Each of the **Last sends** has the name of the dashboard as it was then, the time at which it ended,
or began if it still goes on, and a sentence that says why the display was updated, or why not. They
are in the order of these times:

- An update names its cause, such as the entity that changed. One without a name, or that is gone, is
  shown with its ID.
- A send that changed nothing says why: the picture is the same, a newer one took its place, the
  display did not wake up in time, it is paused, or it failed. Below that it says why it was tried.
  What OpenDisplay says about a failure is shown in its own words, in English.
- Such sends in a row are one row, with their number and since when.
- A picture for a sleeping display keeps its row until it arrives. The row then says since when it
  waited.
- The last picture that is known to have arrived keeps its row, however many sends failed since.

Studio keeps the pictures of these sends in memory, at most 16 MiB for all displays, until Home
Assistant restarts. It never writes them to a file. **Show the picture** in a row opens the picture
as it was sent, upright, with its time, the display and what became of it. **Send again** sends
exactly this picture to the same display, with the data of then. It goes out at once, also in a
pause, and gets a row of its own. The dialog stays open and says whether the picture arrived or
waits, and what follows: the usual dashboard at the next update, or nothing until the pause ends. A
row whose picture is gone has no button, and one sentence below the list says why. The dialog says
why a picture cannot be sent: the display is out of reach or needs another size now, or the picture
is gone meanwhile. If the same send was tried again and has a newer picture, the dialog offers to
look at that one first. If the dialog is closed while it sends, a problem is told in the page.

What waits for an interval, for quiet hours or for the end of a pause is under **Next update** and
not in this list. Pictures of other senders are not in it either.

If the stored settings of a display cannot be used, its details say so, and the first change starts
from the defaults. If the whole file cannot be read, the tab says so instead of showing displays without settings,
and nothing can be changed. The file `.storage/opendisplay_studio.schedules` is left as it is.

A change of an entity in the dashboard, a time that a widget knows, and the longest interval make an
update due. Entities of OpenDisplay that follow a send, such as the battery or "Last seen", do not.
A template sensor or another integration that follows them can still cause updates, at the pace of the
shortest interval.

Studio also reads the condition of each display from Home Assistant: its battery, whether it can be
reached, signal and last contact, firmware and what the display has. It also knows the last picture
that arrived for sure, one that was handed over since, what waits for the display and what did not
arrive. The panel does not show this yet. See [Condition of a display](../ARCHITECTURE.md#condition-
of-a-display).

See the [rules of the settings](../frontend-src/src/display-schedules.ts) and the
[way it works in the backend](../ARCHITECTURE.md#automatic-refreshing).

## Administration, limits and extension points

- Settings shows usage totals, font samples, affected dashboards, installed widgets and
  package failures. Install TTF or OTF files up to 2 MiB each or confirm removal.
- **Add package** under Widgets, or dropping a file there, takes one ZIP file up to 2 MB with one
  package. Studio shows its name, version, author, description and picture, warns that it is a
  program which Studio cannot check, and installs exactly this file after a confirmation. It tells
  an update from an older version, from other files under the same version number and from files that
  are installed already. If dashboards, templates or other widgets would stop working, it names them
  and asks once more. A package whose installed folder is a Git checkout is not replaced.
- An installation can take up to a minute and a half. Its dialog can be closed meanwhile. The
  result appears under Widgets, or at the top of whatever is open by then.
- **Remove** is on the card of each package that the user added, also of one that did not load. If
  something uses it, Studio names it and asks once more. Dashboards keep their settings and show a
  placeholder.
- A trusted package can also be copied to `/config/opendisplay_studio/widgets/<widget_id>/`. Packages
  execute Python inside HA. After copying, reload through the panel or `opendisplay_studio.reload_widgets`.
  Every open window of Studio then has the new widgets, as soon as its user has ended a drag, closed a
  dialog and finished a text that is being typed. Broken packages are skipped individually. Missing widgets preserve configuration and
  draw a placeholder. A package can convert the options and sources of older dashboards with a
  [`migrations.py`](inklet-spec.md#migrations). Loading and drawing convert a copy, and only a
  save of the dashboard stores it.
- The store allows 100 dashboards. Names allow 100 characters. Each dashboard supports
  256 items and eight container levels. Each display dimension is 64–4096 px. Snap is
  1–256 px. A column grid has 1–48 columns and rows, a margin of 0–1024 px and a gap of
  0–256 px. Padding is 0–1024 px and must leave a working area. Position limits extend
  one display length beyond either edge. Templates allow 2,048 characters.
  The editor stops at the limits for places, sizes, container levels and names: a handle, an arrow
  key, aligning or a number field goes no farther, and resizing a group stops when something in it
  reaches a limit. Icons and text in a group keep their smallest size when the group shrinks
  further. A group that is too large or begins too far out, a ninth container level, and ungrouping
  that would leave an element too far out are refused with a reason and change nothing.
  Only Save checks the rest: an empty text or one that is too long, more than 64 icons in a
  sequence, more than 1,273 bytes in a QR code, a template that is too long, a second debug grid,
  and the number of items.
- Schema version 1 has no migrations. Records that fail validation are kept as
  [broken dashboards](#setup-and-dashboard-management). Keep HA backups before upgrades.
  Multiple screens per dashboard remain outside this implementation.

The [widget SDK](widget-sdk.md) covers manifests, translations, optional providers and pure
renderers. The SDK provides layout, text fitting, dial, formatting and ODL helpers. Run
`python -m scripts.widget_devkit serve` with simulated states for local preview or use
`python -m scripts.widget_devkit render --out <folder>` for images.
`python -m scripts.widget_devkit check` reports errors, cut-off text, drawing outside the
frame and missing translations, with the state, size and language. Regenerate the catalog
with `python -m scripts.widget_docs`.

Verification references include [widget image tests](../tests/widgets/),
[preview and output comparisons](../tests/test_output_matches_preview.py),
[import tests](../tests/test_dashboard_import.py) and [editor scenarios](../frontend-src/e2e/).
