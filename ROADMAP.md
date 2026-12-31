# ROADMAP — OpenDisplay Studio editor

The complete plan for Studio. The Advanced editor follows a reference LVGL designer but
produces OpenDisplay Language; being easy for a beginner comes before matching it. Each
phase lists what we add, how it must behave, and how it is accepted. The order is under
[Order of the open phases](#order-of-the-open-phases). Rules for *how* to build are in
[`CLAUDE.md`](CLAUDE.md). *Why* we build, and the principles every step must respect, are in
[`VISION.md`](VISION.md).

Tick a step's box in the same change that completes it.

## Starting point (September 2026)

- Lit panel: the `ods-app` shell and one element per area (see 1.1) + Python
  backend rendering with `odl-renderer` 0.5.13. The backend PNG is the canvas image.
- Dashboard gallery, New dashboard dialog, Design/Code views, undo/redo, pan and
  zoom, snap, 8 resize handles, flat layer list with hide/lock/delete/reorder.
- 8 of 16 ODL types (`text`, `rectangle`, `line`, `circle`, `ellipse`, `icon`,
  `qrcode`, `progress_bar`), each with a reduced field set, no expressions.
- One semantic widget (`temperature`).

## Phase overview

| # | Phase | Depends on |
|---|---|---|
| 0 | Vocabulary: Projects → Dashboards | — |
| 1 | Foundations (element split, strings, commands, definitions, document model) | 0 |
| 2 | LVGL shell and density | 1 |
| 3 | Expressions | 1 |
| 4 | All 16 ODL primitives | 1, 3 |
| 5 | Structure tree, containers, groups | 2 |
| 6 | Context menus, clipboard, keyboard shortcuts | 5 |
| 7 | Group scaling and responsive layout | 5, 6 |
| 8 | Widget platform (package format, sources, SDK, dynamic loading) | 1, 2, 3 |
| 9 | Widget catalog (Sensor card, Agenda, Weather, …) | 8 |
| 10 | Finishing | See milestone order for each step |
| 11 | Import and export of dashboards | 1, 8 |
| 12 | Basic editor (a grid of regions, a widget in each) | 8, 9 |
| L | Lean Taffy and dashboard YAML | Completed editor and Inklet work, 11, 12.1–12.6 |
| 13 | Reliability (no dashboard is lost, a failure stays in its Inklet) | 8 |
| 14 | Delivery to displays | 8, 13 |
| 15 | Scheduling | 13, 14 |
| 16 | First dashboard | 11, 12.1–12.6 for imports. Also 13 from 16.5 onward |
| 17 | Color and photos | 14 |
| 18 | More Inklets | 8, 9 |
| 19 | Easier editing | 5, 6 |
| 20 | Everyone's Inklets | 8, 13 |
| 21 | Touch and slideshow | 15 |
| 22 | AI assistants | 13, 16 |

After 2's inspector shell, 3 and 5 can run together. Phase 8 can run alongside 4–7.
Phases 13 and 14 need only the completed steps of phase 8.

### Order of the open phases

Follow the milestones in order, then the steps as listed within each milestone.
Step numbers stay fixed so [FEATURES.md](FEATURES.md) and existing links keep working.

0. [Lean Taffy](#milestone-0--lean-taffy) · Start with L0.1. Deliver dashboard YAML before
   visual layout controls (L0, 13.1, L1–L3, 16.1–16.4, 19.10–19.11, L5, L6).
1. [Dependable](#milestone-1--dependable) · Protect saved work and contain failures (13.2–13.11).
2. [Everyday use](#milestone-2--everyday-use) · Set up one display and keep it current
   (16.5–16.9, 10.1, 16.12–16.13, 14.1–14.4, 14.7, 15.1, 15.4–15.5, 15.10).
3. [Advanced capabilities](#milestone-3--advanced-capabilities) · Finish 16 and 15, then
   work through 17–22 and the earlier steps listed there.

Phase 14 is complete. What is left of 15 can go on.
Update the documents in 10.2 as work lands.
An Inklet from 9 or 18 can come earlier if a step needs it.

**Inklet** is the working name for a Studio widget, always written with a capital I so that it
is easy to find and replace. Code, file names and `widget.yml` keep the word `widget`.
Phases 0–12 were written before the name and still say widget.

---

## Phase 0 — Vocabulary: Projects → Dashboards (done)

We design and manage **Dashboards**; the old word no longer appears in code,
storage keys, WebSocket commands, tests, or docs (exempt: `pyproject.toml` and
its `[project]` table, `package-lock.json`, `playwright.config.ts`, whose
`projects` key is imposed by Playwright, and the policy files `CLAUDE.md` /
`ROADMAP.md`).

- [x] **0.1 Backend rename.** Module, store, errors, compile and validate
  functions, limits, locals and log messages use `dashboard`.
- [x] **0.2 Storage.** No migration: the dashboard model is pre-release and its
  shape still changes (flat list → tree). New key `opendisplay_studio.dashboards`,
  `STORAGE_VERSION = 1`, document `schemaVersion = 1`. Data saved by earlier
  builds under the old key is never read; it can be deleted from `.storage`.
- [x] **0.3 WebSocket API.** `create_dashboard` / `update_dashboard` /
  `delete_dashboard`, payload keys `dashboard` / `dashboard_id`, bootstrap
  returns `dashboards`, error code `invalid_dashboard`. Backend and frontend
  ship together, no aliases.
- [x] **0.4 Frontend rename.** Type `Dashboard`, state, CSS classes, dev
  harness, e2e specs.
- [x] **0.5 Guard.** A test failed on the old word in the source tree and file names. It was
  removed in December 2026 together with the ban; `dashboard` stays the name.

**Accepted when:** the guard test passes and all backend and frontend tests are
green. (Met.)

---

## Phase 1 — Foundations

- [x] **1.1 Split the panel into elements** (behaviour unchanged, existing e2e
  green). Elements, one per file, tag `ods-<name>`: `ods-app` (shell, owns
  dashboards, open dashboard, selection, history, viewport), `ods-gallery`,
  `ods-new-dashboard-dialog`, `ods-header`, `ods-library`, `ods-canvas`,
  `ods-zoom-bar`, `ods-structure`, `ods-inspector`, `ods-property-field`,
  `ods-context-menu`, `ods-code-view`. The panel tag is now `ods-app`
  (`PANEL_WEB_COMPONENT`). Children get data through properties and report
  intent through the typed events in `events.ts`; only `ods-app` changes the
  dashboard. Pure logic moved to framework-free modules with Vitest tests:
  `history.ts`, `geometry.ts`, `pointer-gesture.ts`, `viewport.ts`,
  `dashboard-ops.ts`, `dashboards.ts`, `item-fields.ts`, `item-labels.ts`,
  `math.ts`. New e2e: `e2e/elements.spec.ts`, one group per element.
- [x] **1.2 Strings module** `strings.ts`; all UI text moves there. One entry
  per concept (field labels are shared by the inspector and the forms); text
  with a value is a function. `strings.guard.test.ts` fails on text written
  inline in templates, attributes, labels, errors or conditions; the hardware
  catalogue in `display-profiles.ts` is data and exempt from the last rule.
- [x] **1.3 Command registry** `commands.ts`: `{ id, label, icon, shortcuts,
  isEnabled(ctx), run(ctx, actions) }`. Undo/redo, delete, hide and lock are in
  it. Buttons (canvas history, layer rows) describe themselves from the registry
  (`commandView`) and fire one `command` event; the keyboard handler in
  `ods-app` dispatches through `commandForKey`. `Del`/`Backspace` now delete the
  selected element (with confirmation).
- [x] **1.4 Primitive definitions.** `primitives/<type>.yml` for the 8 existing
  types (current fields only), a loader (`PrimitiveRegistry`), `bootstrap`
  returning them, one generic backend validator (`normalize`) replacing
  `_validate_primitive_item`, and definition-driven new-item defaults, layout
  fields and appearance form in the panel. The dev harness and the unit tests read
  the real YAML files. Renderer deltas: `docs/odl-coverage.md`.
- [x] **1.5 Document model.** Items form a tree: `container` items hold `children`
  whose coordinates are relative to the container, and `grouped` marks a group
  (a container without background). Every item has a `name` (defaults to
  `<type>_<n>`, numbered per type) and may carry an `expressions` map (see 3.1).
  Backend: `items.py` validates the tree (unique ids, depth 8, 256 items), and
  `flatten.py` + `compiler.py` turn it into absolute ODL (container background as
  one `rectangle`, hidden container hides its subtree, `itemBounds` for every
  node). Frontend: `name`, `ContainerItem`, `expressions` in `types.ts`; new items
  get a default name and every label shows `item.name`. The panel still edits a
  flat list until phase 5. `schemaVersion` stays 1 and there is no migration until
  the first public release of the dashboard model (see Deviations).
- [x] **1.6 Renderer bump** to `odl-renderer` 0.5.13; the bound heuristics
  (`len(value) * size * 0.62`, QR version-1 assumption) are replaced by real
  measurement (`measure.py`: `measure_text` and the rendered ink for text, the
  renderer's own QR parameters for QR codes). The panel's overlay and gesture
  maths take the size of text and QR codes from `itemBounds`.

**Accepted when:** all existing tests pass, a new test proves `itemBounds` of
text equals the ink box of the rendered PNG within 1 px.

---

## Phase 2 — LVGL shell and density

Measured on the reference designer at 1280×800. Colors from HA theme tokens only.

- [x] **2.1 Header.** As high as the header of Home Assistant: brand, breadcrumb
  `Dashboards / <name>` with the name editable inline, the button of the display (16.7), the tabs
  `Design`, `YAML` and `ODL` in the center (19.11), and on the right the file, send, status,
  shortcut and `Save` actions. When Studio is narrow it drops texts first and then uses more rows
  (14.8). The measures of the reference (48 px, buttons of 25 px) gave way to those of Home
  Assistant.
- [x] **2.2 Library (left)** 256 px, collapsible to a rail. Search 30 px, 12 px
  text, 8 px radius. Uppercase section labels 11 px/600 with collapse chevron:
  `CONTAINERS` (Container), `TEXT` (Text, Multiline), `SHAPES` (Line, Rectangle,
  Rectangle pattern, Polygon, Circle, Ellipse, Arc), `ICONS & MEDIA` (Icon, Icon
  sequence, Image, QR code), `DATA` (Progress bar, Plot), `TOOLS` (Debug grid),
  `WIDGETS` (semantic widgets). Two-column tiles, 34 px high, icon + 12 px/500
  label, 8 px radius, 6 px gap, 1 px border. Click adds at the canvas center of
  the current parent; drag adds at the drop point. Sections fold with a chevron (a search opens them
  and hides those with nothing found), in the order above; the primitives are sorted into them by
  their `category` (`primitiveSections`).
- [x] **2.3 Canvas area.** One toolbar: size, `Try another display`, undo and redo, `Pan`, `Grid`,
  `Snap` and the zoom in percent. In a narrow place it drops texts first (16.17). Below it the
  arrange bar, in Advanced only. Zoom bar at the bottom right as in the reference: `−`, `0.5×`,
  `1×`, `2×`, `3×`, `+`, `Reset`, `Fit`. Help is in the header. Left out for good: a tab row (one
  dashboard is open at a time), a floating toolbar, an info button and a list of the undo steps.
- [x] **2.4 Right panel** 320 px (resizable 340–560, collapsible). Top:
  **Elements** header (uppercase 11 px, info tooltip, total count badge,
  collapse chevron), search 27 px (6 px radius). Rows 30 px, 6 px radius,
  11 px name + 9 px secondary caption, selected row in primary color. Bottom:
  **Properties** (independently scrollable).
- [x] **2.5 Properties shell.** Header with type icon, name and type. Sections with a 38 px header
  and an arrow, `Layout` first for every element, with the visibility as its last field. `reset`
  and a dot on the sections of appearance and of widget options that differ from the defaults (one
  undo step). With nothing selected: background, padding, snap and columns; display and colors are in
  Dashboard settings (16.7). Left out for good: icons on the sections, `reset` for the background
  of a container, and a `Hidden` switch, because the tree, the context menu and the keyboard hide
  elements.
- [x] **2.6 Field element `ods-property-field`.** Measurements:
  `docs/design/LVGL_INSPECTOR_FIELDS.md`. Done: short numbers are 28 px boxes with the
  label and the `px` unit inside (`ods-property-field`, `ods-value-field`); 10 px / 8 px grid
  gaps; 38 px section headers; text in a textarea; fonts and long enums in a compact select;
  short enums (up to four short options) as a segmented control; booleans as a switch row;
  flags as chips; the color as a swatch row with a clear button that opens a popover with
  the colors of the display (`ods-color-picker`, `ods-popover`); the anchor as a field that
  opens a popover with the 3 x 3 grid (`ods-anchor-picker`); nested plot settings keep
  `ha-form`. Changing the anchor keeps the element where it is drawn. Also done: the icon
  picker with search, the `Align in Parent` position editor built on the anchor grid, the
  `reset` link and non-default dot on each section, and an `Advanced` disclosure for the
  fields a definition marks `advanced`.
- [x] **2.7 Selection overlay.** Drawn in display pixels on a layer above the canvas. Every measure
  is multiplied by `--ui` (1 / zoom), so it keeps its size on screen. Reference:
  `docs/design/LVGL_CANVAS_BEHAVIOUR.md`.
  - 2 px outline of a selected element, eight square handles of 8 px at the corners and the middles
    of the edges, a dashed hover outline 2 px outside, and a badge with the measured size below the
    element, live during gestures.
  - Only the eight squares resize. Strips along the edges are left out for good, because small
    elements must stay movable (see Deviations).
  - A selected element with squares moves when it is dragged in its middle, whatever its size, also
    in a layout. The points of a line and a polygon keep their whole areas, because there is nothing
    else to press; a small one moves by mouse only where no point is. A handle has an area of
    20 px to press. On a side under 44 px on the screen it reaches less far inside, so that at least
    8 px of the middle stay free. On a side under 20 px the squares move outward, and at 8 px and
    less they stand outside the frame (`handle-areas.ts`). A browser gives the press of a finger to
    a button that is close. On an element it still means the element.
  - The colors come from the theme: frames in the primary color, with a line beside them that is
    black or white, whichever stands out from it. One of the two shows on every color a display has
    (`e2e/overlay-colors.spec.ts`). The guides are pink.
> **Priority.** 2.8–2.10 are important but not first: do them after the
> element split (1.1) and the shell/properties work (2.1–2.7) are green and
> tested. They only plug into seams the split creates (`snapping.ts`,
> `viewport.ts`, the canvas element).

- [x] **2.8 Snapping and guides** (`snapping.ts`, pure, Vitest). Done for moving: edges and
  centres are pulled to those of siblings (5 px) and of the parent (8 px, preferred on a tie),
  pink dashed guides for every shared line, `Ctrl`/`⌘` or the `Snap` toggle turn it off.
  Resizing pulls the dragged edges onto the same lines (`resizeWithSnapping`); a box pulled
  to a line of its parent keeps to it until 12 px away; the box is pulled to the middle of the
  gap between two siblings of its row or column, and both gaps get a size badge when they
  are equal within 3 px (equal to another gap elsewhere is not offered). Spec: While moving,
  in this order: grid rounding to the dashboard snap size; edge magnet 8 px with
  sticky release after 12 px; per-axis candidates — siblings 5 px (edges and
  centres), canvas centre lines 8 px (wins ties by 2 px), equal spacing 8 px —
  smallest distance wins; clamp to the working area. Pink dashed guides for
  every candidate matching the winner; spacing badges when both gaps are equal
  within 3 px. `Ctrl`/`⌘` held, or the `Snap` toggle off, disables all of it.
  Library drops place the **middle** of the element at the drop point (decided by the maintainer,
  see the deviations below).
- [x] **2.9 Resize and nudge rules.** (Done: `Esc` cancels a drag, a resize and a point
  drag without a history step; a burst of nudges is one undo step (300 ms); `Alt`
  turns off rounding and alignment while resizing; the dragged edges snap to siblings and the
  parent, 8 px to the container. The 10 px minimum is a deviation, see below.) West/north handles keep the opposite edge
  fixed; `Shift` keeps the aspect ratio (corners follow the larger relative
  change); minimum 10 px; rounding to the snap size unless `Alt`; edge snap 4 px
  to the container with a guide; only the dragged axis gets an explicit size.
  Arrows nudge 1 px, `Shift` by the snap size (lvgl: 5 px), clamped to −size … 2×size; one burst of
  nudges is one history step (300 ms). `Esc` cancels a drag or resize in
  progress and restores the pre-gesture state.
- [x] **2.10 Viewport** (`viewport.ts`, `touch-view.ts`). Zoom 0.25× to 5×; the wheel pans, or
  zooms with the `Pan` toggle off; `Ctrl`/`⌘` + wheel zooms toward the cursor with exponential
  steps; middle-button panning, `Space` + drag, `Ctrl` + drag on the empty canvas; `+`/`−` by 1.2;
  `Fit` is 95 % of the available size minus 32 px, or 10 % if that is less, and toggles back to
  100 %. Fitting alone can go below 0.25×. Touch:
  - One finger moves the view, also when it begins on an element that is not selected or cannot
    be moved. On the selected element it moves that element. A tap selects, and up to 8 px of
    trembling still count as a tap. A double tap opens a group, and a long press opens the menu
    where the browser offers it.
  - Two fingers zoom around the point between them and move the view. They take back what the
    first finger dragged, as `Esc` does. A finger left over does nothing until it is lifted.
  - In Basic the same holds for a region with an Inklet. The lines between regions move at once.
  - Only one drag runs at a time. A press of another finger, a pen or the mouse takes it back, as
    `Esc` does, and so does leaving the `Design` tab.
  - Mouse, pen and keyboard stay as they are. A selection box needs a mouse or a pen.

**Accepted when:** Playwright visual snapshots of the workspace at 1440×900
have the measures given above, and those of Home Assistant where a step says so (checked by
element box assertions, not only pixels), in HA light and dark themes.

---

## Phase 3 — Expressions

- [x] **3.1 Value model.** An item keeps its literal fields and an `expressions`
  map (`field key → template`, plus `visible` on any item) beside them. The literal
  stays valid, so the item still renders when the template is switched off, and
  the shape checks never see a template. `isExpressionValue` exists once in TS and
  once in Python; templates are validated only for type and length (2048).
  Container geometry cannot be an expression.
- [x] **3.2 Backend resolution** in `expressions.py`: render each expression field
  with `Template(value, hass).async_render(parse_result=True)`, coerce to the
  field shape, skip the element and add a warning (`<name>.<field>: <message>`)
  on failure. Group/container `visible` evaluated once for the subtree. Implemented with
  `RenderInfo` (`async_render_to_info`), so the same call yields the value and
  the entities, domains and clock use the preview depends on.
- [x] **3.3 Live refresh.** Collect referenced entities from rendered expressions;
  re-compose the preview (debounced 500 ms) when they change; refresh every
  minute when an expression uses `now()`. Media Source always renders fresh.
- [x] **3.4 Field UX.** (`ods-expression-field` wraps each stored field; a box or
  line offers its stored corners through *Edit corners*, because left/top/size are
  derived.) Trailing 24 px `{}` button on every field row (tooltip
  "Expression (or type {)", highlighted when active). Typing `{` in a
  literal field switches to expression mode with `{{  }}`. Expression mode shows a
  monospace auto-growing textarea. Commit on blur; clearing the delimiters
  returns to literal; toggling off restores the definition default.
- [x] **3.5 Locks.** Expression-driven position fields lock drag, nudge, align, and
  moving any container above the item; the overlay shows a lock badge with the
  reason. Expression-driven size fields disable only the handles that would write them.
- [x] **3.6 Code view** shows raw expressions; inside containers, expression-driven
  coordinates are emitted as `{{ (<expr>) | float(0) + <offset> }}`.

**Accepted when:** a `text` with `value: "{{ states('sensor.t') }}"` renders the
test entity state; a broken expression produces a named warning and no pixels;
the YAML for an expression-driven `x` inside a container at x=40 is valid and evaluates
to the same absolute position in HA's expression engine.

---

## Phase 4 — All 16 ODL primitives

Each step: definition YAML with every documented field + `visible`, validator
coverage, library tile and icon, correct `itemBounds`, pytest render test with
pixel sampling, e2e add-and-edit test, row in `docs/odl-coverage.md`.

- [x] **4.1 Complete the existing 8.** Done: `text` (+`font`, `anchor`,
  `max_width`, `spacing`, `stroke_width`, `stroke_fill`, `parse_colors`,
  `truncate`, `align`), `line` (+`dash_length`, `space_length`), `rectangle`
  (+`radius`, `corners`), `icon` (free `anchor`, `fill`, stroke),
  `progress_bar` (+`font_name`). Percentages such as `x: "50%"` are not offered: positions on the
  display are whole pixels. For shares of the display, use a Row, Column or Grid as large as the
  display (16.18), whose elements can have a size in percent (L5).
- [x] **4.2 `multiline`** - `value`, `delimiter`, `x`, `y`, `offset_y`
  (required; authoring default `round(1.3 x size)`), `size`, `font`, `color`,
  `anchor`.
- [x] **4.3 `arc`** - centre, `radius`, `start_angle`, `end_angle`, `fill`
  (pie) or `outline` + `width` (arc). Resize handles change the radius.
- [x] **4.4 `polygon`** - `points` edited as rows with `x` and `y` and add/remove
  buttons (`ods-points-field`; three points at least), a round handle on every point of
  the selected polygon moves that point alone (one undo step, `Esc` cancels), move
  translates every point, resize stretches them, group scaling scales them.
- [x] **4.5 `rectangle_pattern`** - `x_start`, `y_start`, `x_size`,
  `y_size`, `x_offset`, `y_offset`, `x_repeat`, `y_repeat`, colors; resize
  changes the cell size.
- [x] **4.6 `icon_sequence`** - Done: `icons` (one per line), `size`,
  `direction`, `spacing` (default `size/4`), `fill`, `anchor`, an icon picker with search
  over the renderer's own icon index, a row editor to add, replace, reorder and remove icons.
- [x] **4.7 `dlimg`** - Done: `url`, `xsize`, `ysize`, `resize_method`,
  `rotate`; the backend resolves `camera.*`/`image.*` entities and `/local`,
  `/media` paths to bytes and passes HA's shared aiohttp session; the picture is chosen in a
  picker with the media browser, the camera and image entities and an address field.
- [x] **4.8 `plot`** - bounds, `duration`, `low`, `high`,
  `round_values`, `font`, `debug`, nested `ylegend`, `yaxis`, `xlegend`,
  `xaxis` and the `data` series (edited with HA's object selector, an entity picker
  per series, and a `value_scale` multiplier that may have a fraction), and a
  `DataProvider` on the recorder, tested against a real recorder database.
- [x] **4.9 `debug_grid`** - canvas-wide, no bounds, not draggable or
  resizable, shown/hidden like any item. At most one per dashboard: the backend
  rejects a second one and adding it again from the Library selects the first.
- [x] **4.10 Fonts.** The backend passes `font_dirs`
  (`<config>/opendisplay_studio/fonts`) to the renderer and to text measuring, and
  `bootstrap` lists the bundled and installed fonts for every font field. Fonts are
  installed and removed from the Settings view (10.4); a font that is gone is drawn
  with `ppb.ttf` and a warning, never a failed render.

Out of scope (decided): `diagram`, `mirror`/`pivot`, percentages as coordinates, the flow
cursor (omitted `y`). Every created element has explicit coordinates. `rotation` was
added afterwards, and Studio sends a `pivot` where that keeps a quarter turn sharp (19.7a).

**Accepted when:** all 16 types can be added from the Library, every documented
field is editable and expression-capable, and each renders in preview and Media Source
identically.

---

## Phase 5 — Structure tree, containers, groups

Reference behaviour observed on the reference designer (Sept 2026), adapted to ODL.

**The concept.** A dashboard is a tree. An **object** (our *container*) holds other
elements and any element can be nested in it to any depth; children are positioned
relative to it, so moving the container moves everything in it. A container can be marked
as a **group**: it then has no background, is selected as one element on the canvas, is
opened with `Enter` / double-click to reach its children, and — the point of a group —
**resizing it scales everything inside** (positions, sizes, fonts, outline widths). A
group is therefore how a set of elements becomes one reusable, movable, duplicable,
scalable block.

### 5.1 Tree panel

- [x] **5.1.1 Tree rendering.** First row `Root (N widgets)` (N = direct
  children) represents the canvas; selecting it shows Canvas properties.
  Container rows: collapse chevron, type icon, name, id-style caption, child
  count `(n)`, `Group` badge when grouped. Children are indented one level
  (≈ 16 px) with a vertical guide line. Leaf rows: type icon, name, caption.
  The header badge shows the total element count including nested ones.
- [x] **5.1.2 Row actions** (visible on hover and on the selected row):
  containers — `Make group` (link icon), `Hide`, `Delete`; groups —
  `Enter group`, `Ungroup`, `Hide`, `Delete`; leaves — `Hide`, `Delete`.
  Delete asks for confirmation.
- [x] **5.1.3 Search** filters rows by name/type, keeping ancestors of matches
  visible.
- [x] **5.1.4 Selection sync.** Tree ↔ canvas selection is bidirectional;
  selecting a row scrolls it into view and expands its ancestors.
- [x] **5.1.5 Keyboard.** Arrow Up/Down move selection, Left/Right
  collapse/expand, Enter enters a group (see 5.2.12), F2 renames.

### 5.2 Containers and groups (one concept)

A **container** is the only editor-side parent (LVGL's "Object"). A **group** is
not a second kind of item: it is a container with `grouped: true`. The flag
changes behaviour, not structure, and the same commands and code paths serve
both.

| | Plain container | Group |
|---|---|---|
| Background | optional rectangle | none |
| Click on a child (canvas) | selects the child | selects the whole group |
| Move | moves the subtree | moves the subtree |
| Resize (phase 7) | children unchanged | children scale |
| Edit its children | directly | `Enter` / double-click first |
| Created by | Library › `Container` | `Make group` on a selection, or on a container |

- [x] **5.2.1 Container item.** Added from the Library (`CONTAINERS ›
  Container`), default 100 × 100 with white fill and black 1 px outline (the
  optional background compiles to one ODL `rectangle` drawn before its
  children; `fill`, `outline`, `width`, `radius` editable, `none` allowed).
  Properties: `Layout` (X, Y, W, H), `Background`, `Visibility`.
- [x] **5.2.2 Children are directly selectable** on the canvas; the parent
  container gets a thin outline while a child is selected.
- [x] **5.2.3 Drop from Library onto a container** makes the new element its
  last child; the drop point becomes its relative position; the container stays
  highlighted as drop target while hovering.
- [x] **5.2.4 Drag an existing element onto a container** (canvas) re-parents it
  into the deepest container under the pointer on drop; visual position is
  preserved (absolute → relative conversion).
- [x] **5.2.5 Drag a child outside its container** (canvas) re-parents it to the
  nearest ancestor that contains the drop point (Root if none); visual position
  preserved; it is inserted directly after its former parent.
- [x] **5.2.6 Tree drag-and-drop.** Row drop zones: upper quarter = before,
  lower quarter = after, middle half of a container row = inside (appended as
  last child). Markers: line for before/after, outlined row for inside.
  Re-parenting via the tree preserves the visual position (LVGL resets to 0,0 —
  deliberate deviation).
- [x] **5.2.7 Moving a container** moves the whole subtree (only its own X/Y
  change); resizing a plain container does not change children.
- [x] **5.2.8 Delete container** deletes the subtree after confirmation;
  `Ungroup` (5.2.10) is the way to keep children.
- [x] **5.2.9 Multi-selection.** `Shift`+click adds or removes an element
  (canvas and tree); dragging a marquee on empty canvas selects every element of
  the current level it touches. The selection is a set: dragging any selected
  element, the arrow keys, alignment, hide, lock, delete, copy and duplicate all
  act on every element of it at once, as one undo step. The overlay draws one
  bounding box; resize handles are hidden for a multi-selection. Properties show
  `N elements` with the X/Y of the bounding box. *(Arrow keys, alignment, copy and
  duplicate on a selection arrive with the commands of phase 6.)*
- [x] **5.2.10 Make group / Ungroup** (`Ctrl+G` / `Ctrl+Shift+G`). `Make group`
  on a multi-selection (elements of one parent) wraps them in a new container
  with `grouped: true`, no background, the size of their bounding box, placed
  where the topmost of them was; every child keeps its visual position. On a
  single plain container it removes the background and sets the flag. `Ungroup`
  on a group moves its children to the group's parent at the group's index with
  visual positions preserved and removes the group. Groups show a `Group` badge
  in the tree and a `Grouped` chip in the Properties header. Each is one undo
  step.
- [x] **5.2.11 Group selection.** Clicking any child of a group on the canvas
  selects the **group**; its box shows handles and the hint
  "Enter / double-click to edit".
- [x] **5.2.12 Enter / exit group.** Enter or double-click enters the selected
  group: the tree shows a breadcrumb bar `Root › <group>` with an `Exit` button,
  the group row is outlined, the group box is dashed, and its children become
  individually selectable. Escape (or `Exit`, or clicking outside the group)
  exits and re-selects the group.
- [x] **5.2.13 Group resize scales children** — phase 7.

**Accepted when:** e2e covers each 5.x behaviour with real pointer sequences;
pytest proves container offsets and group flattening produce the same PNG as the
equivalent flat absolute ODL list.

---

## Phase 6 — Context menus, clipboard, keyboard shortcuts

All actions are commands in the registry (phase 1.3); menus and shortcuts only
reference command ids. Menus: 8 px radius, 36 px rows, icon + label + shortcut
hint right-aligned, separators between groups, disabled items dimmed. Opening a
menu on an element first selects it.

- [x] **6.1 Canvas element menu:** Copy `Ctrl+C` · Cut `Ctrl+X` · Paste
  `Ctrl+V` · Duplicate `Ctrl+D` | Delete `Del` | Bring to Front · Send to Back |
  Make group / Ungroup `Ctrl+G` / `Ctrl+Shift+G` (containers and groups only).
- [x] **6.2 Tree row menu:** Copy · Cut · Paste | Move Up · Move Down | Hide /
  Show · Lock / Unlock | Delete | Make group / Ungroup | Rename `F2`.
- [x] **6.3 Empty canvas menu:** Paste · Paste Here (at pointer position).
- [x] **6.4 Clipboard semantics.** Copy/cut store a deep copy of the selected
  subtree in the panel (in memory, also `localStorage` for cross-dashboard
  paste). Paste inserts into the selected container (or the selected item's
  parent, or Root), after the selection, offset +8/+8 px, with new ids and names;
  the pasted item becomes selected. Paste Here places its top-left at the
  pointer. Cut = copy + delete as one undo step.
- [x] **6.5 Duplicate** inserts a copy right after the source in the same
  parent, offset +8/+8 px, and selects it.
- [x] **6.6 Order.** Bring to Front / Send to Back move to the last / first
  position among siblings; Move Up / Down swap with the next / previous sibling.
- [x] **6.7 Keyboard shortcuts** (Ctrl = ⌘ on macOS; ignored while typing in a
  field and while a popover, menu or dialog is open, except Escape):

  | Action | Keys |
  |---|---|
  | Enter selected group | `Enter` |
  | Exit group / deselect / close menu or dialog | `Esc` |
  | Nudge 1 px | `←` `→` `↑` `↓` |
  | Nudge by snap size | `Shift` + arrows |
  | Delete | `Del` / `Backspace` |
  | Copy / Cut / Paste | `Ctrl+C` / `Ctrl+X` / `Ctrl+V` |
  | Duplicate | `Ctrl+D` |
  | Make group (toggle) / Ungroup | `Ctrl+G` / `Ctrl+Shift+G` |
  | Undo / Redo | `Ctrl+Z` / `Ctrl+Shift+Z`, `Ctrl+Y` |
  | Save dashboard | `Ctrl+S` |
  | Switch to the ODL tab (copy ODL) | `Ctrl+E` |
  | Zoom in / out / reset | `Ctrl+=` / `Ctrl+-` / `Ctrl+0` |
  | Zoom toward cursor | `Ctrl` + wheel |
  | Pan | `Ctrl` + drag, or `Space` + drag |

  Every shortcut is shown in the menus and in a `Keyboard shortcuts` dialog
  opened from the Help button (generated from the registry).

**Accepted when:** e2e triggers every registry command both from its menu and
its shortcut and asserts the resulting document and PNG.

---

## Phase 7 — Group scaling and responsive layout

- [x] **7.1 Group resize scales children:** geometry fields (coordinates,
  sizes, `radius`, `size`, stroke widths rounded to ≥ 1) scale proportionally
  about the group's fixed edge; `Shift` keeps aspect ratio. Blocked (with a lock
  reason) if any descendant has an expression-driven geometry field.
- [x] **7.2 Responsive.** When Studio itself is narrower than 900 px, whatever the width of the
  window, both side panels give way to one bar with tabs at the bottom. The canvas has the full
  width. From 900 px up nothing changes.
  - [x] **7.2a** The bar has `Add`, `Elements` and `Properties`, in Basic `Layout`, `Widgets` and
    `Properties`. A tab opens a sheet above the bar with the same panel as in the wide editor.
    Selecting an element never opens the sheet or moves the canvas.
  - [x] **7.2b** A handle sets the height of the sheet: half, high or closed. While the sheet is
    closed, a floating bar for the selection (`× · <name> · Edit · Delete`) appears at the bottom of
    the canvas, in Basic on `Widgets`. Library and tree scroll by finger; there a finger drags
    nothing. No hint covers the header or the toolbars.

---

## Phase 8 — Widget platform

A **widget** is a semantic building block: the user picks *what* to show
(entities, devices, calendars …) and a few options, and the widget decides
*how* to lay it out inside its frame. Widgets compile to ordinary ODL elements,
so preview, Media Source and Code view work exactly as for primitives.

### Current state

- Only `widgets/temperature` is loaded (pure ODL renderer + own
  `entity-state` provider).
- Older widgets exist only in git history (release 0.9.5, commit `8d445f5`):
  `calendar`, `weather`, `hero_weather`, `sensor`, `section_title`, `text`.
  They were rendered through Liquid/TRMNL. **Liquid is dropped for good** — no
  `.liquid` file is ported, read at runtime, or re-created. Only their data
  logic (`provider.py`: calendar events, weather forecast, sensor state) and
  `translations/` are reused, rewritten into the shared providers of 8.2 and
  pure Python ODL renderers.
- `WidgetRegistry.from_directories` already scans the built-in folder and
  `/config/opendisplay_studio/widgets`, but only at setup, and one broken
  package raises and stops the whole integration.
- A dashboard referencing an unknown widget type fails validation and is
  silently dropped on load.
- Providers are keyed per widget, so two different widgets reading the same
  entity fetch it twice.

### 8.1 Package format (widget API v1)

```
<widget_id>/                     # folder name = id with "-" → "_"
├── widget.yml                   # manifest (required)
├── renderer.py                  # pure ODL renderer (required)
├── provider.py                  # optional widget-specific data provider
├── migrations.py                # optional config migrations between versions
├── translations/
│   ├── en.json                  # labels + runtime strings (required: en)
│   └── pl.json
├── preview.png                  # optional Library thumbnail
└── tests/                       # optional fixtures used by the widget test harness
```

`widget.yml`:

```yaml
api: 1                              # widget API version; loader rejects unknown majors
id: agenda                          # kebab-case, unique across all packages
name: Agenda                        # default label (translations may override)
version: 1.0.0                      # semver of the package
description: Upcoming events from one or more calendars on one list.
icon: mdi:calendar-text
category: Calendar                  # Library section inside WIDGETS
author: OpenDisplay Studio

layout:
  defaultSize: { width: 360, height: 240 }
  minSize: { width: 180, height: 90 }

sources:                            # WHAT the user picks — rendered first in Properties
  - key: calendars
    label: Calendars
    selector:                       # any Home Assistant selector
      entity: { filter: { domain: calendar }, multiple: true }
    required: true
    max: 10
    data: calendar_events           # data provider that resolves these sources
    perSource:                      # optional options stored per picked item
      - key: label
        label: Label
        selector: { text: {} }
      - key: color
        label: Color
        selector: { opendisplay_color: {} }

options:                            # HOW — grouped into Properties sections
  - section: Content
    fields:
      - key: maxEvents
        label: Number of events
        default: 5
        selector: { number: { min: 1, max: 20, mode: box } }
      - key: days
        label: Look ahead (days)
        default: 14
        selector: { number: { min: 1, max: 60, mode: box } }
  - section: Presentation
    fields:
      - key: groupByDay
        label: Group by day
        default: true
        selector: { boolean: {} }
      - key: showLocation
        label: Show location
        default: false
        selector: { boolean: {} }

data:                               # provider parameters, may reference options
  calendar_events:
    days: "@options.days"
```

- [x] **8.1.1 Manifest schema** (voluptuous) with precise error messages
  (`agenda/widget.yml: sources[0].selector: …`). Required: `api`, `id`, `name`,
  `version`, `description`, `icon`, `layout`, `renderer.py`, `translations/en.json`.
- [x] **8.1.2 Sources.** Selectors support `entity` (single/multiple, domain /
  device_class filters), `device` (single/multiple, integration/manufacturer
  filters), and `area`. `perSource` fields are stored per picked item
  (`{ id: "calendar.kid_1", label: "Ola", color: "red" }`), so a widget can tell
  the items apart on screen.
- [x] **8.1.3 Options.** Any HA selector; `default` per field; sections map to
  Properties accordions. Colors use `opendisplay_color` (our palette dropdown).
- [x] **8.1.4 Stored item shape.**
  `{ kind: "widget", widget: { type, version, sources: { <key>: [ {id, …perSource} ] }, options: { … } }, frame, name, hidden, locked, visible }`.
  `visible` accepts an expression like any primitive field.

### 8.2 Data providers

- [x] **8.2.1 Shared built-in providers** in
  `custom_components/opendisplay_studio/data_providers/`, one per data kind,
  deduplicated across **all** widget instances of a render:

  | Provider | Input | Normalized output (per source) |
  |---|---|---|
  | `entity_state` | entity ids | `id, name, state, display_state, unit, icon, device_class, attributes, last_changed` |
  | `entity_status` | entity ids | `entity_state` with Home Assistant’s words and icons |
  | `calendar_events` | calendar ids, `days` | events `summary, start, end, all_day, location, description, source` |
  | `weather_forecast` | weather ids, `type` (daily/hourly) | current conditions + forecast list |
  | `todo_items` | todo ids, `completed` | items `summary, completed, due, due_has_time, source` |
  | `entity_history` | entity ids, `hours`, optional `runs` | current state, averaged points and optional runs separated by gaps |
  | `device_entities` | device ids | device `name, model, area` and states with domain and device class, sorted by entity id |

  Values are already localized (`display_state` uses HA translations for the
  dashboard language; timestamps in HA's time zone).
- [x] **8.2.2 Widget-specific providers.** A package may ship `provider.py`
  exporting `PROVIDER` (same protocol as today); its name is namespaced as
  `<widget_id>:<name>` so packages cannot collide.
- [x] **8.2.3 Refresh.** Entities read by providers are registered with the
  preview refresh mechanism from phase 3.3; the preview re-composes when they
  change.

### 8.3 Renderer SDK

```python
from opendisplay_studio.sdk import WidgetContext


def render(ctx: WidgetContext) -> list[dict]:
    events = merge_sorted(ctx.data["calendars"], key="start")[
        : ctx.options["maxEvents"]
    ]
    ...


RENDERER = render
```

- [x] **8.3.1 `WidgetContext`**: `box` (content box after padding), `display`
  (size, palette, accent), `language`, `t(key, **values)` (package
  translations), `options`, `sources` (with `perSource` values), `data` (keyed
  by source key; always a list, one entry per picked item, in pick order),
  `now` (aware datetime, fixed per render).
- [x] **8.3.2 SDK helpers**, imported from `opendisplay_studio.sdk`: `text` (also with several
  lines), `icon`, `rectangle`, `line`, `progress_bar`; layout helpers `rows`, `columns`, `grid`,
  `inset`; `fit_text` using the renderer's real `measure_text`; `truncate`; localized dates and
  times such as `format_time` and `format_relative_day` ("Today", "Tomorrow", weekday);
  `condition_icon` for weather states; `entity_icon` for domain/device_class defaults. There is no
  helper for the ODL types `multiline` and `plot`: `text` draws several lines, and a chart is drawn
  from `entity_history` with `sdk.charts`, as in 9.10. Both types can still be returned as plain ODL.
- [x] **8.3.3 Renderer contract** (update `WIDGET_CONTRACT.md`): pure and
  deterministic; no HA access, I/O, or network; must stay inside `ctx.box`
  (compiler drops elements outside the frame and warns); adapts to the box
  (compact / regular / large); renders a readable placeholder when a required
  source is missing ("Choose calendars"); may return warnings. Time budget per
  render: 200 ms (measured, warning above).
- [x] **8.3.4 Config migrations.** When the stored `version` is older than the package, `migrations.py` upgrades the stored options and sources before rendering
  and on save. `MIGRATIONS = {"2.0.0": fn}` names each function by the version it leads to.
  `fn(config)` gets copies of `options` and `sources` and returns them. All that are newer than the
  stored version run, the oldest first. Loading and rendering never change the stored dashboard. A
  save keeps the original as an earlier version. A migration that fails leaves its dashboard
  broken and unchanged. After a reload from the panel, the editor converts the open dashboard, its
  undo steps and the clipboard with the same migrations, without an undo step or an unsaved change.
  See [the specification](docs/inklet-spec.md#migrations).

### 8.4 Dynamic loading and reload

- [x] **8.4.1 Two roots.** Built-in: `custom_components/opendisplay_studio/widgets/`.
  User packages: `/config/opendisplay_studio/widgets/<widget_id>/` (created on
  setup). A user package with an id that already exists is rejected with an
  error (to customise a built-in, copy it under a new id).
- [x] **8.4.2 Isolation.** Each package loads independently; a broken package
  is skipped and reported (`widgetErrors: [{ folder, message }]`), never
  stopping setup or other widgets.
- [x] **8.4.3 Reload without restart.** Three triggers, one code path:
  a **Reload widgets** button in the Library `WIDGETS` header, the WebSocket
  command `opendisplay_studio/reload_widgets`, and the HA action
  `opendisplay_studio.reload_widgets` (usable in automations; also run on
  integration reload). The registry is rebuilt in the executor and swapped
  atomically; modules get a fresh name per content hash so changed code is
  really re-imported. The panel re-bootstraps the catalog and shows a toast:
  "Widgets reloaded — 9 loaded, 1 failed (details)".
  *Not yet:* the reload on an integration reload; the panel and the service are done.
- [x] **8.4.4 Missing widgets never lose data.** A dashboard item whose widget
  type is not installed is kept as-is, drawn as a hatched placeholder frame with
  the type name, and reported as a warning; it renders again once the package
  returns.
- [x] **8.4.5 Library.** `WIDGETS` groups tiles by `category`; user packages
  get a small "user" badge; the Library header shows a warning icon when some
  packages failed, opening the error list.
- [x] **8.4.6 Security note.** Packages are Python code executed inside HA.
  Only files placed by an HA administrator in the config folder are loaded; no
  upload or download from the panel in this phase. The docs say so plainly.

### 8.5 Editor integration

- [x] **8.5.1 Adding a widget** from the Library creates it at `defaultSize`.
  Properties order: header, `Layout` with the visibility as in 2.5 (Advanced only), **Data
  sources** (one picker per `sources` entry, multi-select as chips, drag to reorder, per-source
  fields in an expandable row under each chip), then option sections.
  *Done with:* Home Assistant's selectors for the pickers (chips, reorder), one expandable row of per-source fields under each pick.
- [x] **8.5.2 Resize** is limited by `minSize`; the live size badge shows it.
- [x] **8.5.3 Widgets are leaves** in the structure tree and can live inside containers and groups
  like primitives.
- [x] **8.5.4 Convert to elements.** The context menu of an Inklet in an Advanced dashboard replaces
  it with a group of the elements it draws now. They have fixed values and look the same to the
  pixel at the dashboard's own size. Studio asks first and names the number of elements; one undo
  brings the Inklet back. It refuses, with the reason, when a source is missing or gone, when the
  dashboard would have over 256 elements, when an element cannot be stored or when it takes too
  long. Example data is never converted.
  - [x] **a) Backend.** The command `opendisplay_studio/convert_widget` returns the group, or the
    reason why it cannot look the same. *Done:* the pictures of all built-in Inklets are compared in
    every state and with every value of every option. On a display with margins the elements are
    scaled, and a text that got another anchor can then be a pixel off. An arc keeps angles with a
    fraction, also when typed in its properties. An arc or a level or upright line that is wider
    than an element can be becomes several beside each other. In a container that arranges its
    elements, the group stores the size or the rules with which every place stays, or the Inklet is
    not converted.
  - [x] **b) Editor.** The menu entry, the question and the undo step. *Done:* "Convert to elements…"
    is dimmed while a source is missing, the package is not installed or the Inklet is hidden. The
    question also says that a curve becomes many short lines, that an image from an address can still
    change and that a template on "Visible" stays. Every reason names the element and the field as
    the properties do. While the elements take longer than a second, the bar above the canvas says
    so. A change made meanwhile is kept, and nothing is converted. The question never opens over
    something else that the user does by then; a hint says that it was stopped. The angles of an arc
    are shown in degrees.

### 8.6 Tooling

- [x] **8.6.1 Test harness** `tests/widgets/`: render every built-in widget at
  `minSize`, `defaultSize`, and a large size with fixture data (and with
  missing sources); assert no element leaves the box, no exception, and compare
  against golden PNGs.
- [x] **8.6.2 `docs/widget-sdk.md`**: how to write, test, install, and reload a
  package, with the Agenda widget as the worked example.
- [x] **8.6.3 Example user package** in `examples/widgets/hello_world/` used by
  an e2e test: copy into the user folder → reload → tile appears → drop → renders.
  *Done as a backend test* (`tests/test_example_widget.py`) that copies the package into a user folder, reloads and renders it; the panel side is covered by `e2e/widgets.spec.ts` with a simulated install.

**Accepted when:** dropping a new package folder into
`/config/opendisplay_studio/widgets/` and pressing **Reload widgets** shows it
in the Library without restarting HA; a syntax error in one package shows a
clear error and every other widget keeps working.

---

## Phase 9 — Widget catalog

Built-in widgets, each a package following phase 8, with translations `en` and
`pl`, golden-image tests at three sizes, and a Library preview image. Every
renderer is pure Python producing ODL — **no Liquid, no HTML, no browser
rendering**. The 0.9.5 widgets are reference for data handling only.

- [x] **9.1 Sensor card** (replaces `temperature`). Source: one entity of any
  domain, with a `label` and `icon` of its own. Options: show icon/name/unit,
  decimals, value size, a color for values out of the thresholds. The tile
  follows the shape of its frame. Several entities are a Sensor list, or
  several cards in a group or a layout.
  Migration: stored `temperature` items become `sensor-card` with
  `sources.entities = [entity]` and matching options; the `temperature` package
  is removed.
  *Deviation:* no migration from `temperature`; the package was removed with the model reset (Deviations, schemaVersion). Thresholds are text options.
- [x] **9.2 Agenda.** Sources: one or more calendars with per-source `label`
  and `color`. Options: number of events (default 5), look-ahead days, group by
  day, show time / location / calendar label, 24 h clock, empty-state text.
  Behaviour: events from all picked calendars are merged into **one list**
  sorted by start (all-day events first within a day), the first *N* shown;
  each row carries the source's label/color, so with calendars for two children
  the widget shows the next 5 events of both together, each marked with the
  child's label. Long titles are truncated to the row width.
- [x] **9.3 Weather.** Source: one weather entity. Options: forecast daily or
  hourly, number of forecast items, show humidity / feels like / wind. Current
  condition icon + temperature, then a forecast row or column depending on the
  frame's aspect ratio.
- [x] **9.4 Hero weather.** Source: one weather entity. Large current
  temperature, condition icon and text, today's min/max; primary and accent
  colors.
  *Done as `hero-weather`.* The primary color is the shared `color` option, and the accent color is
  for the weather icon. It tries four arrangements and takes the one with the largest temperature.
  A frame without room leaves out the words, then the min/max, then the icon. An entity without a
  daily forecast shows everything but the min/max.
- [x] **9.5 Section title.** No sources. Options: text (plain text), icon, alignment,
  divider line, size. For headings on dashboards. Templates in Inklet options may become a
  step of their own.
  *Done as `section-title`.* Without a text it shows the word "Title" in the dashboard's language.
  Unlike other Inklets it has no frame by default, because a heading belongs to what is under it.
  A long title gets smaller, down to 12 px, and is then cut. An icon that cannot be drawn is left
  out. The words for alignment and size are now shared by all Inklets. Text with square brackets is
  measured as it is drawn, in every Inklet.
- [x] **9.6 Clock & date.** No sources. Options: format (time, date, both),
  24 h, show weekday, size. Shows the render time — the device shows what was
  true at its last refresh; the Properties panel says so.
  *(Done as `clock`. The heading of its options says "Shows the last refresh, not live time". A
  small frame uses short names of days and months, and one that is smaller still shows only the
  time, or nothing rather than a time that is cut off. With nothing to pick, its `missing-sources`
  state draws the time and date like any other.)*
- [x] **9.7 Status list.** Sources: multiple entities (doors, windows, lights,
  locks …) with per-source label. Options: show only "active" states, columns,
  icon on/off per state. Each row: state-aware icon, name, localized state.
  *Done as `status-list`.* A new shared provider, `entity_status`, gives the words and icons
  of Home Assistant for a state. What counts as active is one table in `activity.py`, explained
  on the widgets page. An entity that cannot be read is never hidden and never looks closed.
- [x] **9.8 To-do.** Sources: one or more todo lists (per-source label).
  Options: number of items, hide completed, show due date. Merged list like
  Agenda, sorted by due date then list order.
  *Done as `todo-list`.* A new shared provider, `todo_items`, reads the lists and never changes one.
  "Hide completed" is the option `showCompleted`, which is off. An overdue item has a warning sign
  as well as a color, and gets a place before the others. A clock marks reused data (13.10).
  Overdue items still reflect the current time. Without saved data, the last line or the whole
  Inklet says the list is unavailable.
- [x] **9.9 Battery overview.** Sources: multiple devices or battery sensors.
  Options: warn below X %, sort lowest first, max rows. Each row: name,
  percentage, small progress bar (accent below threshold).
  *Done as `battery-overview`.* There is one source, for battery entities: Home Assistant's picker
  shows each with its device, so a device needs no source of its own. A battery that cannot be read,
  or reports a negative number or text, never looks empty or full. More than 100 % is shown as
  100 %. The counter says when some of what has no place is low or unavailable.
  *Deviation:* it warns at or below X %, like `battery`, so both say the same about one battery.
- [x] **9.10 History chart.** Sources: 1–4 numeric entities (per-source color).
  Options: hours, min/max or auto, legend. *Done as `history-chart`.* The Inklet draws
  steps, scales and a legend with ODL lines and text so the labels fit the available room.
  The first unit goes on the left and the second on the right. Further units appear only in
  the legend. A missing value leaves a gap. Limits extend both scales without hiding data.
  Tested with layout `3f29cf8` and renderer `b045241`. The catalog checks passed for all three
  charts, with 33 new History chart images and unchanged Sensor chart and Hourly weather chart
  images. Four simulated sources with 60,000 records each took 91 ms to reduce off the event
  loop on the development machine, excluding database reads.
  With layout `15a6d46`, Taffy `c99ac12` and renderer `b045241`, the three chart catalogs
  still passed and `widget_devkit check --widget history-chart` found no problems.
  With 13.10 the History chart shows the shared warning below cached curves. The three
  cached-history images include the warning. Fresh chart images are unchanged.
- [x] **9.11 Device card.** Source: one device. Shows the device name and its
  most useful entities (battery, temperature, humidity, power, state) chosen by
  device class, via `device_entities`.
  *Done as `device-card`.* The card picks automatically. Its help points to Sensor list and
  Status list for manual choices. Preview watches the states on the device. A clock marks
  reused readings until the next successful update (13.10). Focused checks on Home Assistant
  2026.7.0, 2026.8.2 and 2026.10.4 with layout `15a6d46`, Taffy `c99ac12` and renderer
  `b045241` passed, including a device with 200 readings and recovery after a failed read.
  Device card passed the full Inklet check with and without
  FriBidi. The live Home Assistant device picker remains untested.

- [x] **9.12 School timetable**, ported from the
  *OpenDisplay – Weekly school timetable* blueprint (Misiu) — its Jinja payload
  logic becomes a Python renderer; the automation parts (refresh interval,
  quiet hours, `drawcustom` push) are not the widget's job, the dashboard is
  consumed through its Media Source. Source: one calendar (add a second widget
  for a second child). Options: days `Mon–Fri` (or `Mon–Sun`), subject
  aliases (key/value list: full name → short name), text to strip from titles
  (default `[ZASTĘPSTWO]`), highlight color for the lesson in progress (default
  `accent`), show footer, week start behaviour on weekends (keep current week /
  show next week). Behaviour, kept from the blueprint:
  - Fetch the current week's events (`calendar_events`, Monday 00:00 +
    5/7 days); on a weekend keep the current week (or next, per option).
  - Header row: weekday name + localized date; today's column header inverted
    (black fill, white text).
  - Rows = every **distinct start–end pair** of the whole week, sorted, equal
    height; no fixed lesson count; breaks create no gaps. First column shows
    start and end time.
  - A cell lists the lessons of that day and slot; several are joined with
    ` / `; empty cells stay empty.
  - Titles: strip the configured markers, apply aliases (exact,
    case-sensitive), wrap by words, split over-long words, ellipsis on the last
    visible line. Font size steps down with row height.
  - Lesson in progress (`start ≤ now < end`) gets the highlight fill.
  - All-day, multi-day, and invalid events are excluded and counted in the
    footer (`Timetable · 29.09–03.10.2026 · Skipped entries: 2`), render time
    at the right.
  - No lessons → centered "No lessons this week" (translated).
  *(Done as `school-timetable`. Differences: aliases and removed texts are
  multi-line text options, one entry per line; the lesson in progress text turns
  white on a black highlight.)*
  Improvements over the blueprint: text measured with the real font
  (`sdk.fit_text` / `measure_text`) instead of a hard-coded width table; layout
  scales to any frame instead of fixed 800 × 480 coordinates; palette-aware
  colors.

- [x] **9.13 Community compositions** (reference: `docs/design/community/`, eight
  mockups from the community). We realise them over time and as far as they fit.
  The rule is **isolate the widgets that let people build, and do not make every
  block a widget**: a block that is only a layout of other blocks is a *group*.

  *Done by other steps:* Gauge and Thermometer, Hero weather (9.4), Sensor chart with
  minimum and maximum, groups and copying (5.2, 6), rows and grids (L5), backgrounds
  (4.7).

  - [x] **9.13a** Agenda says how many events it leaves out.
  - [x] **9.13b** Table: rows with a name and up to four entities, column titles, a
    total.
  - [x] **9.13c** Sensor card: a second line and colors by state.
  - [x] **9.13d** Bars: a style of Gauge and an option of Sensor list.
  - [x] **9.13e** Column grid with margin and gap that snapping can use
    (`column-grid.ts`). It is kept with the dashboard as `display.columnGrid`, and no
    picture has it. Fields differ by one pixel at most, so that all margins and gaps are
    the same.
  - [x] **9.13f** Export a group as a file and insert it in another dashboard, with the
    review of an import. The format is `opendisplay-studio-group`, version 1: one container,
    the size, padding and palette of its display, and named source slots. "Export as file"
    writes JSON without asking for a format; "Insert from file…" reads JSON and YAML. A group
    for a larger display is scaled down as a whole, also inside a container that arranges its
    elements, and one is never made larger. Templates stay as they are. The review names the
    elements that did not get as small as the rest.
  - [x] **9.13g** Save a group as a template and drop it from the Library. The templates are
    stored in Home Assistant, at most 100, each as the file of a group (9.13f). An insertion
    is a copy: a click or a tap puts it where the group was, or into the selected container
    that arranges its elements, and a drag with a mouse where it is let go. Entities and web addresses are not
    asked for again. A template that cannot be used is kept and says why. "Insert from file…"
    can save the group as a template too, when it shows its review.
  - [x] **9.13h** *Acceptance:* the main dashboard of mockup 02 is rebuilt at 800 × 480
    from catalog Inklets, groups and one background, with no Inklet created just for it.
    It is a test dashboard (`tests/test_community_dashboard.py`) with a picture of its own.
    The four status cards have the structure of one group template. The landscape is drawn
    by `scripts/community_landscape.py`, because that of the mockup is not ours.

    *What Studio cannot do as in the mockup:* the highest temperature of the day in red,
    because Hero weather has one color for it and templates have no forecast; in an Agenda,
    colored times, an icon for each event, and dotted lines between the events; and a Sensor
    card lower than 80 pixels, so the strip of metrics is higher. The name and the second line
    of a low Sensor card have no option for their size and are only 10 to 13 pixels, so they
    are text elements in the groups.

    Text and icon elements can also do the red date and an icon in another color than its
    value, so the black date and the red "412" are choices of this test and not limits of
    Studio.

- [x] **9.14 Small sizes.** Battery, Calendar, Sensor card, Sensor chart, Sensor list,
  Waste collection and Weather lose nothing between their minimum and default size. Only
  pictures that lost something change. Agenda draws a title with line breaks on one line.
  - Battery leaves out a percentage or word that is wider than the frame and keeps the name.
    Infinite levels show "Unknown" in the dashboard language. Other invalid states show "--".
  - Sensor card lies down when its lines are too high for the frame. Sensor chart leaves out
    the entity id when only the time of the update fits. Sensor list writes a row smaller,
    and only that row, when no letter of the name would show or the value is higher than
    the row.
  - Calendar, view `weeks`: when there is no room below the bars, the count of hidden
    events goes beside the day number. In a week too low for bars the count includes all
    events. The month name is left out if the count needs its space. Times wider than a
    day are left out.
  - The message of an Inklet without a source is written smaller before it is cut.
  - Weather writes nothing for a condition without words, and no temperature is "-0°".

**Accepted when:** every catalog widget renders correctly at its minimum,
default, and a large size with fixture data, in `bw` and `spectra6` palettes,
and the Temperature → Sensor card migration is covered by a stored-dashboard
fixture.

---

## Phase 10 — Finishing

- [x] **10.1 Dashboard thumbnails.** Each card of the gallery shows the picture of its saved
  dashboard, drawn by the backend with real data. Studio draws a missing picture when its card is
  seen, one at a time, and keeps it in memory only. It draws a picture again after a save or a
  reload of the widgets, and when the gallery is opened and the picture is older than 5 minutes.
- [x] **10.2 Keep documentation current (G23, option A).** `docs/design/DESIGN_SPECS.md`,
  `ARCHITECTURE.md`, `WIDGET_CONTRACT.md` and `README.md` were brought up to date once at the end of
  phases 0 to 12. From then on it is a rule for every change (`CLAUDE.md`, "Priority of
  documents"): remove outdated descriptions and link to the owning repository for reusable APIs.
  L6.2 checks it before the release. New pictures for the README follow in a change of their own.
- [x] **10.3 Widget development environment.** People must be able to write a
  widget outside Home Assistant and see exactly what `odl-renderer` draws for it,
  the way TRMNL's tooling lets its developers do. Nothing here needs a running
  Home Assistant.
  - *(done)* A command, `python -m scripts.widget_devkit serve [--root <folder>]`,
    that loads packages with the same loader as the integration (from source, so
    every request sees the current code) and renders them through the real
    `odl-renderer`; `render --out <folder>` writes the pictures instead.
  - *(done)* **States as YAML.** `<widget_folder>/states.yml` holds named
    scenarios: language, `now`, `options`, `sources`, and the data each source would
    resolve to (the provider's normalized output), so a calendar is seen with ten
    entries, with two and with none. `<widget_folder>/preview.yml` lists the sizes
    (by default the full, half and quadrant sizes of an 800x480 display and a small
    one) and the palette.
  - *(done)* A local preview page with a watch (it refreshes when a `.py`, `.yml` or
    `.json` file changes): every size of the chosen state, an options form built
    from `widget.yml`, a palette switch, the state editable as JSON and the error a
    renderer raised. Each picture shows its own layout warnings and lets the author
    expand the generated ODL YAML.
  - *(done)* `docs/widgets/README.md` is generated by `python -m scripts.widget_docs`
    from the manifests, translations and the `docs` list of `preview.yml`; a test
    fails when it is out of date.
  - *(done)* A VS Code setup shipped in `examples/widgets/hello_world/`: `.vscode/tasks.json`
    (start the preview), `launch.json` (debug a renderer against one state),
    `settings.json` (YAML schema for `widget.yml` and `states.yml`), and a
    `widget.schema.json` published from the manifest schema of 8.1.1.
  - `docs/widget-sdk.md` has the *Preview it with simulated states* chapter.
  - The test harness of 8.6.1 runs on the same states, so a state is at once a
    preview, a regression test and documentation.
  - A widget written this way imports into any editor install unchanged: the
    package folder is the only artefact.

- [x] **10.4 Settings.** A view opened from the list of dashboards, for what belongs
  to the whole studio and not to one dashboard.
  - *(done)* **Fonts:** install `.ttf` / `.otf` files (picker or drop), see each in its own
    letters as the renderer draws it, which dashboards use it, and remove it after a
    confirmation that names those dashboards. Every font field of a primitive or a widget
    picks from the same list.
  - *(done)* **Widgets:** every installed widget with a picture of it (the first showcase of
    its `preview.yml`, written to `preview.png` in the widget's own folder by
    `scripts.widget_docs`; a package of the user's brings its own), its description,
    size and origin, the packages that did not load, and the reload button. Adding and removing a
    package came with 20.1.
  - *(done)* **Overview:** dashboards, elements, widgets and fonts, which widgets the dashboards
    use, and whether AI assistants may use Studio, with a link to the page where that is changed.
  - *(open)* Turning widgets on and off, adding a widget to a dashboard straight from the list
    and more statistics.

Dashboard YAML files are in 19.10 and editing them in the panel is in 19.11. Several
screens per dashboard remain out of scope.

---

## Phase 11 — Import and export of dashboards

Moves the design of a dashboard from one dashboard or installation to another, and into
and out of backups. Deliberately simple: export writes a file, import reads a file.

- [x] **11.1 Dashboard file format.** One JSON object, which can also be written as YAML (19.10):
  `{ "format": "opendisplay-studio-dashboard", "version": 2, "exportedAt": …,
  "dashboard": { name, mode, language, display, layout, items } }`, with `layout` only for a
  basic dashboard. A file made for others can also have `slots` (16.4). Version 1 had `name`, `display` and `items` alone; it is still read, as 16.2
  says. No store id, no `createdAt`/`updatedAt`, no
  device id (a device belongs to an installation). Item ids are kept. Written by one
  function in the backend (`dashboard_files.py`) and read by one, both tested with a stored
  fixture per `version`; a file with a newer `version` is refused with a message that says
  to update the integration.
- [x] **11.2 Export.** An `Export` button in the header, next to `Save`, asks for JSON
  or YAML (19.10) and downloads the dashboard as `<dashboard name as a slug>.json` or `.yaml`
  (`dashboard.json` when the name is empty). There is no preview and no clipboard. Exporting
  does not save or change the dashboard.
- [x] **11.3 Import.** An `Import` button in the header opens a file chooser for a `.json`,
  `.yaml` or `.yml` file; there is no paste area. The file is validated by the backend
  (`opendisplay_studio/prepare_import`, which runs the same `validate_dashboard` as
  saving); an invalid file shows the error that names the item and field, and nothing
  changes. A valid file opens a confirmation dialog:
  - A notice: "Importing replaces the elements of this dashboard." The dashboard keeps its
    **name, id, status and display settings** (size, palette, background, padding, snap,
    rotation, device); the items come from the file, and the language when the file has one.
    With an empty advanced dashboard the notice is left out. A basic dashboard gets the grid
    and the widgets of the file together, and its own display decides their frames.
  - A file replaces only a dashboard of the same mode (16.2). Any other is refused with a
    message that points to `Import` in the list of dashboards.
  - The dialog lists what is missing here: widgets and fonts (16.2). It does not list a font
    that an expression chooses, and of a user's widget it knows only the option named `font`.
    The import in the list of dashboards (16.1) shows the same dialog, but only when there is
    something to tell. Both list the web addresses of the file (16.3).
  - **Color mapping.** When the file uses colors the dashboard's palette does not have, the
    dialog warns ("The display lacks these colors") and lists one row for each
    such color the file really uses, from its items, containers and widgets: the **source
    color** from the file (a swatch and its name) and a **target color** chosen in
    `ods-color-picker` of the dashboard's palette. Colors both palettes have are matched by
    themselves and are not listed; for the others the picker starts on `Keep` (17.2b), or on the
    nearest color of the palette without OpenDisplay from HACS. So the dialog can always be
    confirmed and the user changes what they want.
    A file made for a palette with more colors than the dashboard (six colors into three) is
    the common case, but the reverse needs no other rule. Mapping applies to every color
    field, nested ones (plot series, axes) and widget options included.
  - `Import` applies the mapping and replaces the content in **one undo step**; it does not
    save by itself. `Cancel` and `Esc` leave everything as it was.
- [x] **11.4 Tests.** Backend: a round trip (export → import) renders the same PNG; every
  version fixture imports; an invalid or too new file is refused with a stable error code.
  Frontend unit: the file name, finding the colors a file uses, matching and nearest-color
  suggestion, applying a mapping to nested fields. E2E: download, import by file, the
  replace notice, an invalid file, the mapping rows for a six-color file into a three-color
  dashboard, undo after import.

---

## Phase 12 — Basic editor

A second editor beside the full one. A dashboard is created in one of two **modes** and
keeps it: `advanced` (everything above, the default, and what a stored dashboard without a
`mode` is) or `basic`. A basic one can be copied as an advanced one (12.7), never the other
way. A basic dashboard is a grid cut into **regions**, with at most one widget in each.
The region sets the widget's frame. Phase 16 adds moving widgets and resizing and splitting regions.
It renders through the same pipeline as an advanced one, and everything that reaches a
display is still ODL drawn by `odl-renderer`.

- [x] **12.1 Model and validation.** `mode` (`basic` | `advanced`) and, for a basic
  dashboard, `layout: { columns, rows, gap, regions }`; a widget item carries `region`. A
  region is a rectangle of cells (`row`, `column`, `rowSpan`, `columnSpan`, any size up to
  the whole grid), and the regions cover every cell exactly once. The backend derives each
  widget's `frame` from its region (`basic_layout.py`, through the SDK's `grid()`), so the
  layout is the one place that says where a widget is; `schemaVersion` stays 1 and the new
  fields are optional. An advanced dashboard may not have a `layout` or a `region`; a basic
  one holds widgets only, at most one to a region. `bootstrap` sends the limits of a grid
  (`layoutLimits`) and `opendisplay_studio/layout_frames` returns where the cells and
  regions of a layout are on a display, so the panel never lays a grid out itself.
- [x] **12.2 Choosing the editor.** The new-dashboard dialog starts with the editor
  (Advanced by default), then where the display comes from (a device, a predefined display
  or a custom size), the display and the name, a preview of the display with arrows that
  turn it, and the advanced display options (advanced mode only). The list of dashboards
  marks each card Basic or Advanced and opens it in its own editor.
- [x] **12.3 Display preview.** One drawing of a display (`ods-display-preview`) for the
  cards and the dialog: the proportions of the resolution, the housing turned as the display
  is set up, its light and button where they are on the device. In the dialog a change of
  rotation is animated: a lean back, a swing past and a settle (`rotation-motion.ts`). The housing
  turns against the rotation, because a picture that is turned clockwise is upright on a display
  that hangs turned to the left.
- [x] **12.4 Layout tab.** The left panel has the grid (columns, rows, gap, outer padding).
  One click on a cell and one on another make a region of the cells between them; a region
  that would cut another in two is refused. A double click removes a region. Regions are
  lettered A, B, C … in the order they were made, with their size in cells. Resizing the
  grid keeps the regions that still fit.
- [x] **12.5 Widgets tab.** The left panel is the library with widgets only. A widget goes
  into a region by dragging, or into the selected one (or the first empty one) by a click.
  Properties are on the right; there is no structure tree and no arrange bar, and the
  canvas keeps its zoom bar. Only an empty region is drawn with a border; a click beside
  the regions lets go of the selection, so what is left is the rendered picture.
- [x] **12.6 Tests.** Backend: validation (any rectangles, a region as wide as the grid,
  gaps in the tiling refused), frames of a layout, compile and render of a basic dashboard.
  Frontend unit: region operations and lettering, placing a widget, hit testing, display
  shape and rotation motion. E2E: choosing the editor, the grid, joining and removing
  regions, filling them, saving, the gallery marks, selection and borders, the preview.
- [x] **12.7 Copy as Advanced.** A Basic dashboard in the list has the action `Copy as Advanced`.
  It makes a new Advanced dashboard, as a Draft with its own id and address, and leaves the Basic
  one as it is. Each Inklet keeps its content, options and the frame its region had; the grid and
  the regions are gone. The copy must give exactly the same picture as the original, and a test
  compares them, also for moved lines and split regions (16.15, 16.16). There is no way from
  Advanced to Basic: overlapping, turned and freely placed items do not fit a grid.

---

## Milestone 0 — Lean Taffy

Start here. Studio owns [coordination and integration](LAYOUT.md#repository-ownership).
Use `studio_v2` in the Studio fork and all three upstream libraries. Follow the
[frozen layout plan](LAYOUT.md#steps) in the order below. The reusable API and engine
work live in the [odl-layout specification][engine]. Test the matching library builds
in Studio before marking their integration steps complete.
Keep Absolute as the default. Basic and legacy dashboards keep their existing algorithms.

[engine]: https://github.com/OpenDisplay/odl-layout/blob/studio_v2/LAYOUT.md
[split-run]: https://github.com/davelee98/OpenDisplay-Studio-Integration/actions/runs/51633216371
[renderer-release]: https://github.com/OpenDisplay/odl-renderer/pull/67

Follow YAML-first delivery (G11, option B). No separate public release is required.

**Effort and contingency (G24, option A).** Keep the [stage estimates](LAYOUT.md#steps)
and target 75 developer days across all four repositories, with contingency up to
100 developer days total. At each of the five checkpoints, record acceptance evidence
and actual developer days spent to date in Studio. Reestimate remaining work and add
it to actual effort to forecast the total. If the forecast exceeds 100 developer days,
review scope. Keep backlog items outside milestone 0 and obtain explicit approval
before reducing committed functionality.

Apply 10.2 throughout milestone 0. Keep coordination and integration setup in Studio.
Document dashboard YAML and Apply in Stage 3 and the visual controls and their limits
in Stage 4. Update `docs/inklet-spec.md` and `docs/widget-sdk.md` for Inklet sizing and
placement. In `odl-layout`, document layout properties, Python APIs and wheel
installation. In `odl-renderer`, document how text measurement matches drawing.

### Lean Taffy review status

Decisions G01–G33 are recorded. Implementation progress is tracked by the checkboxes
below. No question is open. The maintainer decided the last two on 2026-12-24:

| Gap | Decision | Relevant steps |
|---|---|---|
| G31 | An element without a frame on the canvas, because it is hidden or not placed, can be selected in the tree. Its settings can be changed, and it can be shown again, renamed, copied and deleted. It cannot be moved or resized on the canvas, because it has no position there, and the properties panel says why | L3.5, L5.2 |
| G32 | When the content of an Inklet does not fit its box, Studio shows a hint in the editor automatically. The author of the Inklet does nothing for it | L2, L3.4 |

### Stage 1 — Foundation

- [x] **L0.1 Local development (G01, option A).** Studio owns the setup script and
  instructions. In an isolated development environment, install the sibling `odl-layout`
  and `odl-renderer` checkouts in editable mode. Use the remaining Studio test requirements
  without reinstalling the two released pins over the local libraries. Keep the production
  manifest and released test configuration unchanged.
  - Verify both imports resolve to the sibling source trees and a fresh test run sees
    local Python edits without reinstalling. Document how to rebuild the native binding
    when Rust changes. Record the three tested revisions and any uncommitted changes.
  - Use matching development revisions for routine Studio tests. Keep the one-time
    L0.2a comparison and L6 release verification in clean, isolated environments.
  - Built as `python -m scripts.dev_environment`, described in the README. First tested
    with this step's changes on top of Studio `8123df1`, and with clean `odl-layout`
    `5780405` and `odl-renderer` `c420672` (0.5.19). Only golden images of widgets
    differ, all caused by the renderer. L0.2a reviews them.
- [x] **L0.2 Mandatory Studio dependency (G02 and G13, option C).** Ship the native
  engine inside `odl-layout`. Prove wheel availability before raising Studio's pin.
  L0.2c supersedes the packaging choice; the wheel requirement still applies.
  - **Home Assistant versions (G33).** Test the oldest version in `hacs.json` (2026.7.0
    then) and the latest stable release here, in L0.3 and in L6.1.
    - **Changed by the maintainer on 2026-12-26:** test on one version only, the current
      one. For the test suite, `mypy` and Ruff that is the newest stable version that
      `pytest-homeassistant-custom-component` supports. What needs no plugin runs on the
      latest stable release. This also holds for L0.3 and L6.1.
    - **Also decided on 2026-12-26:** the oldest supported version is 2026.10.0, and
      `hacs.json` names it. Code that only older versions need is gone.
  - Require wheels for supported Home Assistant Python versions on Linux amd64 and
    aarch64, both glibc and musl. Target Windows x64 and Apple Silicon macOS for
    development. Use the stable ABI where supported.
  - Keep the production manifest unchanged until L6.1. Capture legacy fixtures and
    baseline measurements before introducing the prototype.
  - **Done on `studio_v2`.** L0.2b has the results for every platform and what is left
    before `main` and a release. `LAYOUT.md` has the
    [baseline measurements](LAYOUT.md#baseline-before-the-native-engine), taken before
    Studio used the native engine.
- [x] **L0.2a Review the legacy rendering baseline (G16, option A).** Before L0.3,
  render the existing dashboard and Inklet fixtures with `odl-renderer` 0.5.13 and
  candidate 0.5.19 on Linux and Windows. Hold the layout version, fonts, data, clock
  and other inputs fixed per platform. Record versions and publish comparison images
  and pixel differences for review, including icons and icon sequences.
  - Investigate every difference. Obtain explicit approval for intentional renderer
    changes and resolve unexpected ones. Keep production pins unchanged.
  - **Approved on 2026-12-23** by the maintainer. Between 0.5.13 and 0.5.19, 178 of 665
    fixtures differ, the same ones on Linux and Windows, and all only in their icons.
    Approved changes:
    - Icon names that stood for another icon now draw their own.
    - Some icons have a new drawing, and some that were blank now show.
    - Icons have no grey edges, and may shift by up to 1 px. Icons with a stroke keep
      grey edges.
    - Six icon names are gone: `invoice-add`, `invoice-receive`, `invoice-receive-outline`,
      `invoice-schedule`, `invoice-schedule-outline` and `receipt-text-pending`.
  - **The approved baseline is drawn, not stored.** An approved Studio revision with the
    released renderer 0.5.19 and layout 0.1.1 draws its own fixtures again beside the
    candidate, on the same platform. `scripts/render_comparison` names the three and
    compares with `--exact`, so a change in Studio shows as well as one in a library. The
    Studio revision changes only with a reviewed, intended change of legacy pictures.
    L0.3 updated the golden images in `tests/widgets/` to the same look.
  - The `solid` grid of a history plot was missing in both versions, because Studio
    passed on a name the renderer does not know. This is fixed: Studio now passes on
    `lines`, so the fixture `fields/plots` changed on purpose. The approved Studio
    revision has this fix.
  - **Step 9.14 (PR #47).** The maintainer approved changes to 12 of 665 legacy fixtures.
    Calendar `weeks-min` and Sensor list `polish-list-default` changed pixels in both
    `bw` and `spectra6`. Eight Calendar fixtures changed only the order of ODL elements
    (documentation 8, 9, 10 and 18, and default and large weeks in both palettes).
    Studio now requires a newer layout API, so `936fa59` ports just the reviewed drawing
    changes to `856776e`. It keeps all fixtures and the released libraries. On Linux with
    Home Assistant 2026.10.4, all 665 matched Studio `a290b2c` exactly with layout
    `15a6d46`, Taffy `c99ac12` and renderer `b045241`.
  - **Step 16.5.** The maintainer approved decimal commas in 29 legacy fixtures.
    Seven each changed for Gauge, Sensor chart and Thermometer, and eight for Weather.
    Baseline `76e9089` applies the changes to `936fa59` with released libraries, including
    the approved adjustment to keep the Polish Weather comma above the next line.
    On Linux with Home Assistant 2026.10.4 all 665 fixtures matched Studio `566d811`
    exactly with layout `15a6d46`, Taffy `c99ac12` and renderer `b045241`.
  - **Step 9.13a (PR #112).** The maintainer approved changes to 23 legacy fixtures on
    2026-12-25, all of Agenda and all because it now counts the events it leaves out:
    documentation 1 to 7 and 10 to 13, and `ten-events` and `two-children` at three sizes
    in both palettes. Documentation 10 also shows another example, with up to ten events.
    Baseline `f0c69bf` applies the count and that example to `76e9089` with released
    libraries. On Linux with Home Assistant 2026.12.3 all 665 fixtures matched Studio
    `157fdc4` exactly with layout `619cd17`, Taffy `01e4f08` and renderer `b045241`.
  - **Step 19.7a, part a.** The maintainer approved changes to two legacy fixtures on
    2026-12-27, both because elements at a quarter turn are sharp now: `icons/turned` and
    `fields/lines-and-curves`. Baseline `743384c` makes them sharp in `f0c69bf` with released
    libraries. On Linux with Home Assistant 2026.10.4 all 665 fixtures matched Studio
    `8b41260` exactly with layout `619cd17`, Taffy `01e4f08` and renderer `b045241`.
  - **Text on the colors of two Inklets.** The maintainer approved changes to 23 legacy
    fixtures on 2026-12-27, all because this text can be read now. School timetable:
    `school-week`, `school-week-english` and `substitution` at three sizes in `bw`, and
    documentation 4. Waste collection: `due-soon` at three sizes in both palettes, and
    documentation 1, 3 to 5, 8, 11 and 12. Baseline `b257031` changes only that text in
    `743384c` with released libraries. On Linux with Home Assistant 2026.10.4 all 665
    fixtures matched Studio `9b46ee0` exactly with layout `619cd17`, Taffy `01e4f08` and
    renderer `b045241`.
  - Thereafter require exact legacy geometry, ODL element lists, image dimensions and
    decoded pixels per platform. Ignore PNG compression and metadata. Require review
    and approval for later intentional changes. Keep new Taffy fixtures separate.
- [x] **L0.2b One package (G17, revised).** Build the Taffy binding into `odl-layout` as a
  private extension module. Replace Hatchling with Maturin and PyO3 and add the Cargo
  manifest, lockfile and Rust sources. Keep one version, one changelog and the public
  Python API. Start with a minimal binding.
  The maintainer agreed on 2026-12-24 to merge it (pull request 5 of `odl-layout`) into
  the experimental branch `studio_v2`. The other maintainers of `odl-layout` have to agree
  to a compiled package before it goes to `main`.
  The owner superseded the one-package decision with L0.2c; the results below describe
  the original combined package and do not establish wheel coverage for the split.
  - Publish one stable-ABI wheel per platform and a source distribution. Keep `test.yml`
    and `release.yml` and extend them to build and test the wheels. Keep the existing
    Release Please setup and PyPI project. Gate publishing by L6.0.
  - **Build once (G26, option A).** Split candidate builds from publication in both
    libraries' `release.yml` workflows.
    Each owning repository stores its final-version distributions as GitHub Actions
    artifacts with the source revision, workflow run, filenames and SHA-256 hashes.
    Keep publishing permissions in the owning repository. Studio reads the artifacts
    and coordinates verification. A release trigger alone must never publish them.
  - Install and import prototype wheels in clean environments without Rust across the
    L0.2 matrix. Record filenames, platforms, Python versions and results. Resolve
    missing coverage before proceeding. Prototype success proves feasibility only.
  - Test standard HA installation with a missing required wheel and again after
    restoring it. Verify setup recovers and stored dashboards remain untouched.
  - **Built and tested in `odl-layout`** (pull requests 5 and 8, merged as `3aaf089` and
    `c0967d2`, runs 51536838610 and 51542977083). There is one `cp311-abi3` wheel for each
    of six platforms. Each was installed without Rust and passed the library's tests on
    Python 3.11 and 3.14:

    | Platform | Wheel | Tested in |
    |---|---|---|
    | Linux glibc, x86_64 and aarch64 | `manylinux` | clean Debian containers |
    | Linux musl, x86_64 and aarch64 | `musllinux_1_2` | clean Alpine containers |
    | Windows x64 | `win_amd64` | GitHub's runner |
    | macOS Apple Silicon | `macosx_arm64` | GitHub's runner |

    The source distribution was built and tested too, and the sources on Python 3.11–3.14.
  - **Missing wheel, tested with the real Home Assistant** 2026.7.0 and 2026.12.3 on Linux
    x86_64. `integration.yml` repeats it with the latest one
    (`scripts/integration/missing_wheel.py`).
    - Home Assistant tries three times and gives up after 1 to 3 seconds with a local
      package index. No Rust is downloaded and nothing is compiled. An installer does
      download the build tool Maturin first, so a slow connection takes longer.
    - The log says that there is no prebuilt wheel and that a build needs Rust. The
      notification of Home Assistant only names Studio and links to the log.
    - Home Assistant keeps running, and the stored dashboards stay the same byte for byte.
      After a failed upgrade the older library stays installed, but Studio does not start.
    - Once the wheel is there, **Home Assistant has to be restarted**. A reload does
      nothing, also after "Check configuration". Only someone who adds Studio for the first
      time can choose "Check configuration" and add it again (tested once by hand).
  - **Changed on 2026-12-26: `odl-renderer` keeps its usual release.** Somebody else releases
    it, and merging its release pull request publishes it. Its pull request 66 undid the
    candidate workflow (62) and the tests on pushes to `studio_v2` (64). The rule that only
    the tested files are published holds for `odl-layout` and `odl-taffy`.
  - **Left for later.** The candidate and publishing workflows of `odl-layout` have never run,
    because GitHub starts them only from `main`. A maintainer first has to create the
    protected environment `pypi` and name it in PyPI's trusted publisher. The other maintainers of
    `odl-layout` also have to agree to the compiled package before `main`. L6.0 tests the
    workflows and publishes `odl-renderer` before `odl-layout`. The missing wheel was not
    tested in Home Assistant's own Alpine container, on musl or on aarch64; L6.1 does that.
- [x] **L0.3 Studio-owned integration CI (G09, option A).** Keep each repository's
  pull request checks and run its own tests on pushes to `studio_v2`. Include Python
  3.14 in the layout library tests. Studio owns the combined GitHub Actions workflow.
  - **Development testing only (G25, option B).** Run combined checks on Studio
    `studio_v2` pushes and pull requests targeting that branch, and on request.
    Use matching development wheels for all Studio checks that need the libraries,
    including existing validation jobs. Until L6.1, keep the full validation suite on
    `main` and pin its CI to the layout and renderer commits in `validate.yml`. Release
    tags still test published dependencies. Remove the CI override at L6.1. Do not add
    a second job testing developing Studio against old release pins. Leave production
    pins unchanged until L6.1.
    Use `studio_v2` of all four repositories after L0.2c. Library pushes require no
    cross-repository write access.
  - [x] Skip automatic runs for [documentation-only changes](README.md#checks-of-studio_v2).
    Keep generated widget docs under test and share one frontend install across checks.
  - [x] Parallelize pull request checks to reduce elapsed CI time. Split Playwright across
    four jobs and run the full suite with four workers per Home Assistant version. Keep
    all checks and failure artifacts. Run Ruff and the TypeScript compiler once each.
  - [x] Divide the backend tests between two jobs with one overall result, `Checks`. Read the
    states of the built-in widgets once in the slow tests, and count colors without room for 16
    million. Measure the coverage only on GitHub. No test was removed. The aim is half of the
    584 seconds that pytest took in Integration 52023827872; the first run has to confirm it.
  - [x] Sample layout warnings at nine of the 16 frame sizes for each built-in state
    in English, German and Polish. Keep the four corners, the four inner points and
    the first intermediate width at minimum height, where Room status can lose its
    details. Keep all 16 sizes for states with known defects and all eight explicit
    warning cases. Draw identical inputs once and check each state's expected warnings.
    This reduced the size and language matrix from 6,720 to 4,071 renders with the
    same line and branch coverage in the warning tests.
  - [x] Measure from the first workflow's creation to the last workflow's completion.
    PR #58 at `2f4b657` took 479 seconds (19:18:10–19:26:09 UTC, Validate 51651432911
    and Integration 51651432903). That cut elapsed time by 39.06% against PR #44
    (786 seconds) and 38.03% against PR #37 (773 seconds).
    Before merging [PR #58](https://github.com/davelee98/OpenDisplay-Studio-Integration/pull/58),
    verify that the final run with parsed widget states reused across layout warning tests
    cuts elapsed time by at least 39% against **both** baselines. Record the final results
    on the pull request to avoid triggering another build.
  - Update the golden images on Linux and Windows in the same change that switches the
    checks on `studio_v2` to the development libraries. L6.1 changes only the production
    pins. Until those change, `requirements_test.txt` keeps 0.5.13, so run the golden
    tests locally in the environment of `scripts.dev_environment` (L0.1).
  - Resolve each revision once per run. On Linux amd64, build wheels
    from the selected revisions and install them into a clean environment. Compare
    legacy dashboards against the approved L0.2a baseline on every combined run.
    Reuse the suite with candidate artifacts in L6.0 and published pins in L6.1–L6.2.
  - **Record the integration environment (G22, option C).** Keep each repository's
    existing dependency management and L6.1 production pins. Save all four commit
    SHAs, runner image and architecture, Python and Rust versions, `pip freeze` output,
    wheel hashes and test results as Studio CI artifacts, including on failed runs.
    For rendering failures, retain expected and actual images and pixel differences.
    Reconsider a separate integration lockfile only if dependency drift causes
    recurring failures.
  - Extend every combined run as features land. Cover text metrics in L1, actual wheel
    installation, Flexbox, Grid and Masonry in L3, YAML round trips and Apply in
    19.10–19.11, then visual editing in L5.
  - **Built and run.** `integration.yml` does the combined run, and the README describes
    it. The first run on GitHub (51491546318) passed with this step on Studio `856776e`,
    `odl-layout` `551dc81` and `odl-renderer` `c5f1d86`: 2762 tests on each of Home
    Assistant 2026.7.0 and 2026.10.4, none skipped, and 665 legacy fixtures the same on
    2026.12.3. That run drew both sides with the same Studio. The second run (51494811189)
    passed with Studio `1e558be`, and with the approved Studio `856776e` on the expected
    side: 2996 tests on each version, none skipped, and 665 legacy fixtures the same.
    - **Not tested on the latest Home Assistant.** `pytest-homeassistant-custom-component`
      stops at 2026.10.4. On 2026.12.3 the legacy comparison runs, and the test of L0.2b
      sets Studio up, stores a dashboard and draws it. WebSocket commands and the Media
      Source are untested there. The workflow warns about the gap and closes it by itself
      once a newer plugin is out.
    - **One Home Assistant since 2026-12-26 (G33).** The suite no longer runs on the version
      in `hacs.json`. The workflow chooses the one version, and `requirements_test.txt` has
      the same one for developers.
    - The 50 golden images that changed are the ones L0.2a lists, all only in icons. There
      is one set of golden images, drawn on Linux. It never matched the text Windows draws,
      so there is no Windows set to update. L0.2a compared Windows.
    - **No nightly run.** The maintainer decided on 2026-12-23 not to add it. Pushes and
      pull requests of `studio_v2` start the checks. GitHub offers a run on request only once
      `integration.yml` is on `main`.
    - The layout library's tests include Python 3.14 since its pull request 5.
  - **Startup compatibility (G27, option A).** Extend Studio's `compat.py` as each
    dependency becomes necessary. Once per setup, before reading dashboards, check
    the loaded renderer's measurement API and extended metrics (L1), the compatible
    layout schema and `resolve_layout()` (L3), and that the native binding loads.
    Test with an incompatible module already loaded even when installed versions match.
    Stop Studio setup with an error naming the package, missing capability and recovery
    steps. Leave OpenDisplay and stored dashboards untouched.
    - *Done in L3.3b:* `compat.py` checks this when Studio is imported, so before it reads the
      dashboards. It asks the loaded libraries and not their version numbers, and lays out one
      item in each mode. Without the capabilities the setup stops, also with the versions that
      `manifest.json` pins now. L6.1 raises those.
- [x] **13.1 Preserve stored dashboards (G03, option A).** Before L1, protect stored
  records across restarts, package reloads and saves of other dashboards. Keep the
  original record intact until a user explicitly deletes it or saves a valid edit.
  - Keep dashboard validation separate from dependency installation. A failed Studio
    setup must never mark saved dashboards as broken or change Draft or Ready status.
  - Show invalid dashboards as broken in the gallery with the validation error. Allow
    export of the original record or deletion. Block editing and sending. Revalidate
    at startup and after package reloads. Option migrations remain in 8.3.4.
  - Test a removed Inklet option through restart and a save of another dashboard.
    Verify unchanged storage and export, then restore the option and check recovery.
    Repeat the L0.2b dependency failure and recovery test with a real `box`
    dashboard in L3. *(Still open; it belongs to L3.)*

**Checkpoint 1** — All repositories work together in CI. Stored dashboards survive
validation failures. Prototype wheels load on all required Linux targets.

### Stage 2 — Layout engine

- [x] **L1.1 Shared text metrics (G06, option A).** Extend `odl_renderer.measure_text()`
  as the common API for measurement and drawing. Use the same font selection, line breaks,
  wrapping, spacing, baselines, line limits, truncation and existing color markup handling.
  Preserve explicit breaks even with a maximum width. Opt into changed behavior so legacy
  output stays unchanged. Rich text remains deferred.
  - **Targeted renderer improvements (G12, option A).** Extend `TextMetrics` compatibly
    with ascent, descent and the first baseline offset from the top of the measured
    block, in pixels. Keep width, height and final lines available to existing callers.
  - In `odl-renderer`, compare measured line breaks and baseline positions with actual
    drawing on Linux and Windows. Cover explicit breaks with a width constraint,
    spacing, line limits, truncation, long labels, changing digits, accents, existing
    color markup and different fonts and sizes. Require unchanged legacy snapshots.
    Verify preview and Media Source pixels in Studio under L1.2.
  - Merged in `odl-renderer` as `b47951b`. Its CI compared measured and drawn text on Linux,
    and on Windows in the job "Text Measurement (Windows)". `tests/test_exact_text.py` in
    Studio compares preview, Media Source and bounds.
- [x] **L1.2 Text fitting and integration.** In `odl-layout`, use the renderer API at the
  available width for fitting, readable minimums and bounded measurement caching. In
  Studio, pass the selected font and text settings, validate inputs and display fit
  warnings. Check legacy pixels and preview and Media Source parity.
  - In Studio, `exact_text.py` fits text with `odl_layout.TextMeasurer`, once per render and
    in the executor. A `text` with several lines at a top or bottom anchor uses it. That text
    used to make the whole picture fail. All other text keeps its element, pixels and box.
  - The pinned libraries cannot do this yet. Since the startup check of L3.3b, Studio does not
    start with them.
  - Tested on Studio `a2fbd8d` with `odl-layout` `fd26e99` and `odl-renderer` `7285bc4`. All
    665 fixtures of the render comparison are identical before and after the change.
  - Moved: structured and translated warnings to L2, the startup check and text in automatic
    layouts to L3.3b, SDK text measurements to L3.4, shrinking text to 19.8.
- [x] **L2 Visible overflow and structured warnings (G10, option A).** Map layout
  diagnostics to stable dashboard item ids and names. Include a warning code, affected
  axis and, when measurable, available, required and excess pixels. Show translated
  messages in the existing warning UI. Keep warnings out of the rendered picture.
  - Warn about Inklet content that does not fit, Inklets below their `layout.minSize`
    and text that still cannot fit after configured fitting. These warnings allow
    delivery. Invalid layout settings block delivery of the affected dashboard.
  - **Clarification of G10 (2026-12-24; the maintainer may still object).** An element
    that the user places over an edge of the display or of an absolute container gives
    no warning: the user chose that place, and the editor shows it in the margin. In
    automatic containers (L3) overflow does give one, because there Studio decides the
    place.
  - Preserve existing Inklet filtering and legacy layout behavior. In L3, keep placed
    children visible beyond automatic container edges. Show overhang in the editor
    margin and crop at the display edge. Defer configurable clipping and ink detection.
  - Test the warning mapping in L2. In L3, verify overflow on both axes across Flexbox,
    Grid and Masonry, including an item crossing the display edge. Compare the cropped
    preview with Media Source output and check that warnings do not block sends.
  - **Built (G32).** `sdk.compose()` notes the `frame_overflows` of `odl_layout.layout_report()`
    for the render that is running, with the same signature, result and pixels. Only
    layouts that the renderer returns count, so an Inklet may try several. All warnings
    are a code with values (`render_warnings.py`); the panel writes the text in English,
    German and Polish. Each axis of an Inklet has at most one size warning, the one with
    the larger shortage. More than 3 px has to be missing. The hint of a selected element
    is at the top of the properties panel. The closed panel shows a mark, and a phone,
    which has no such panel, shows it over the canvas until the user closes it. If parts
    are not drawn, the hint says so.
  - All built-in Inklets were drawn at their minimum and default size, in every state and
    in all three languages, and a test checks sizes in between. A hint appears only where
    something is really cut off or overlaps, all below the default size: battery,
    calendar, sensor-card, sensor-chart, sensor-list and weather. Repairing those changed
    their pictures, so step 9.14 did it.
  - Needs the `odl-layout` that lists `frame_overflows`. It reports what is drawn, on both
    axes, also for a single text or icon. All fixtures of the render comparison are
    identical to `b33462d`.
    That comparison no longer compares warnings, which are not part of what a display
    shows.
- [x] **L3.1 Shared layout schema (G04, option A).** Define reusable properties once in
  YAML in `odl-layout`. Generate JSON Schema for external tools. Derive Studio's Python
  validation and TypeScript types from the same definitions.
  - **Package and version the layout schema (G20, option A).** Ship the YAML definitions
    and generated JSON Schema as resources in the `odl-layout` wheel. Version
    the layout schema independently of package releases, dashboard `schemaVersion` and
    file format versions. Test resource access from a clean wheel install without Rust
    or a source checkout. Require no runtime schema downloads.
  - At build time, generate Studio's TypeScript types and validation metadata from the
    selected layout package. Commit the generated files with their schema version.
    Regenerate in L0.3 CI using the selected branch wheel and fail on stale output,
    mismatched versions or unsupported schema changes. Run the same checks against
    candidates in L6.0 and published pins in L6.1.
  - Studio owns the dashboard document, placement rules and visual control subset.
    Document how container and child settings map to engine fields. Keep calculated
    frames separate from authored rules. Preserve existing absolute and Basic formats.
  - **Direct primitive placement (G29, option B).** Record the 14 supported types
    and sizing rules in [Studio's layout plan](LAYOUT.md#automatic-primitive-placement).
    Define placement support once per type in `primitives/<type>.yml`. Use it for
    Python validation, TypeScript, YAML Apply and Design insertion and reparenting.
    Reject incompatible direct placement with an item and field error. Allow an
    absolute container as a wrapper and preserve all 16 types in absolute layouts.
  - Test defaults, units, allowed modes and invalid combinations across both repositories.
    Reject unknown properties with item and field errors. Check that supported YAML-only
    settings survive unrelated visual edits in L5 and file round trips in 19.10.
  - *Done:* the schema in the wheel, the generated files and their check, the validation of
    rules and direct placement, and the [mapping](LAYOUT.md#layout-rules-in-the-dashboard).
    An outermost automatic container cannot have rules for its size. It has its `width` and
    `height`.
    `integration.yml` runs the check and the agreement tests with the wheel of the branch, and
    fails when a test is skipped.
    YAML Apply uses the same validation (19.11).
    *Still open:* apply the placement rules in Design (L5) and check the YAML-only
    settings there.
- [x] **L3.2 Geometry API (G05, option A).** Add `resolve_layout()` in `odl-layout`
  with the completed private native binding. Automate standalone tests and clean
  wheel installation and import checks across the L0.2 matrix on native changes.
  Return rectangles by stable id, overflow diagnostics,
  unplaced ids and measurement warnings without emitting ODL. Test compatibility with
  `layout()` and `layout_report()` and compare geometry on equivalent inputs.
  - **Absolute integer geometry (G19, option A).** Follow the [engine contract][engine].
    Return integer `Box(x, y, w, h)` rectangles from the request root, including nested
    offsets and padding. Keep fractional values internally and round shared edges once.
    Test the typed measurement callback with constrained, intrinsic and zero sizes.
    Return a reason code and no rectangle for each unplaced id.
  - Merged in `odl-layout` as `b4c706d`, with Flexbox. Its CI builds and tests the wheels.
- [x] **L3.3a Automatic layout.** Implement `box` in `odl-layout` for Flexbox, Grid and
  vertical Masonry. Verify nested frames, overflow, rounding and repeatable placement.
  - Merged in `odl-layout` as `c4cd424`. Its tests compare all three modes with Chromium and
    with random trees.

**Checkpoint 2** — All three modes pass standalone geometry and compatibility tests.
Legacy layout payloads still produce identical ODL.

### Stage 3 — Dashboard compiler, YAML and portability

- [x] **L0.2c Separate the Taffy distribution.** Before integrating automatic layouts
  in Studio, move the native binding to `OpenDisplay/odl-taffy` and publish it as the
  separate `odl-taffy` project when release approval is given. Keep `odl-layout`'s
  public API and behavior and make it depend on the compatible binding. Define and test
  their interface, preserve the source license and attribution, and keep the existing
  native work limits and error behavior. Give each package its own build, tests, version,
  release workflow and artifacts; do not publish or bump an existing version without
  approval.
  - Update Studio's editable development environment and integration CI to use matching
    revisions of `odl-taffy`, `odl-layout` and `odl-renderer`. Keep the production pins
    unchanged until L6.1. Record the revisions and the effect on active work.
  - Repeat clean wheel installation and tests without Rust for the L0.2 platform matrix,
    including the missing-wheel Home Assistant recovery test. Run the layout geometry
    fixtures and Studio's approved L0.2a baseline with the split packages. The L0.2b
    combined-wheel results do not substitute for these checks.
  - Update the package documentation, notices and release candidate verification.
    Test and publish candidates in dependency order under L6.0; a missing compatible
    `odl-taffy` wheel blocks the Studio dependency update.
  - Tested together on Studio branch `codex/separate-odl-taffy` with
    [odl-taffy 21e46cb](https://github.com/OpenDisplay/odl-taffy/pull/1),
    [odl-layout 058b317](https://github.com/OpenDisplay/odl-layout/pull/15)
    and renderer `b045241`. The binding passed 84 Python tests, two Rust tests and
    clean wheel installs on all six L0.2 platforms with Python 3.11 and 3.14.
    Layout passed 1,572 tests with the matching renderer. The compiler still calls
    `resolve_layout()`. Existing worktrees can keep their combined package until
    switching to the split branches and rebuilding the development environment.
  - [Studio integration run 51633216371][split-run] tested the merge of `750eb9d`
    as `1f882e4` with those library revisions. On Home Assistant 2026.12.3 all 665
    approved fixtures matched exactly. All five starts passed, including a missing
    transitive binding wheel and recovery after a restart for upgrades and new installs.
    Binding PR 1 merged into `main` as `6767c68`. Layout PR 15 merged as `15a6d46`
    and binding PR 2 synced `main` to `studio_v2` as `c99ac12`. Studio CI now tracks
    `studio_v2` for all three libraries again.
    The published [Taffy 0.1.0](LAYOUT.md#taffy-010) has since replaced the development
    binding pin and Git source.

- [x] **L3.3b Dashboard compiler.** In Studio, resolve data before calling
  `resolve_layout()` for Flexbox, Grid and Masonry. Keep measurement
  synchronous and bounded, with no network or Home Assistant access. Validate the
  dashboard in Python and TypeScript and return backend bounds.
  Include layout in the shared two-job limit for existing callers.
  Test that an automatic container renders after an import left out all its Images (16.3).
  - Measure and draw direct text with `TextFitter` from `exact_text.py` (L1.2). From this
    step on, `compat.py` stops the setup when the libraries cannot measure exact text (G27,
    done).
  - Verify all 14 direct primitives in Flexbox, Grid and Masonry against renderer
    output (G29). Compare frames, absolute ODL and pixels. Include diagonal lines,
    offset polygons, circular shapes in nonsquare frames and integer QR module sizes.
    Test rejected placements, absolute wrappers and YAML round trips. In L5, check
    Design enforces the same rules without silently rewriting incompatible items.
  - **Use resolved frames (G19).** Add the request root's dashboard offset once for
    absolute ODL and `itemBounds`. Keep authored coordinates parent-relative. Surface
    unplaced diagnostics by item name and omit drawing and canvas bounds for those ids.
    Compare ODL positions, Inklet frames and selection overlays for nested containers
    with padding, odd widths and a nonzero root offset in all three modes.
  - **ODL geometry snapshot (G30, option A).** Generate read-only ODL from the same
    resolved frames as the current preview. Refresh both together after each reflow.
    Preserve supported raw expressions and R 3.6 offsets. Omit collapsed and unplaced
    automatic items until placed again. Keep all authored rules in dashboard YAML.
    Test hiding and restoring a child, checking sibling coordinates and preserved
    expressions against each preview. Keep legacy absolute output unchanged.
  - **Zero-sized placements (G28, option A).** If a placed automatic item rounds to
    zero width or height, preserve its rectangle in `itemBounds`. Skip its own drawing
    before padding, Inklet rendering or placeholder creation. Keep placed descendants
    subject to the existing visible overflow rules. Warn by item name and affected
    axis, allow delivery and keep the item selectable in the tree. Exclude it from
    canvas hit testing and handles. Resume drawing and clear the warning when both
    dimensions are positive. Leave absolute and Basic behavior unchanged.
  - Test zero width, zero height and both, including fractional rounding, installed
    and missing Inklets, and recovery after resize. Verify no stray pixels or stale
    canvas targets. Distinguish these placements from hidden and unplaced items.
  - **Collapse hidden children (G18, option A).** Check the `hidden` flag and evaluate
    `visible` expressions in the backend before measurement. Exclude hidden children and their
    subtrees from automatic placement. A false result hides the item silently. A failed
    or non-boolean expression also hides it and reports the item and field.
  - Reflow Flexbox, Grid and Masonry whenever visibility changes. Keep collapsed items
    in the dashboard and editor tree. Omit their `itemBounds` and clear stale canvas
    targets and selection outlines. Preserve R 1.5 bounds for legacy absolute layouts
    and leave Basic regions unchanged.
  - Keep visible Inklets in the layout with their existing missing-package placeholders
    or missing-source messages. To reserve space, use a visible, explicitly sized
    container around the conditional item. No new YAML setting is needed.
  - In all three modes, test hiding and restoring a child and a nested container,
    including expression errors. Check sibling positions, tree selection, bounds and
    matching preview and Media Source pixels at each state.
  - *Done* in four parts: the startup check, the 14 primitives, the canvas of the editor and the
    [compiler](LAYOUT.md#from-rules-to-frames). `tests/test_automatic_layout.py` has the checks
    above for all three modes.
  - **Files with automatic layouts** (decided 2026-12-24). Studio draws, saves and sends
    these dashboards. L3.5 protects their placement and sizing in Design.
- [x] **L3.4 Inklet sizing (G07, option A).** For each axis in an automatic layout,
  use an explicit dashboard size first, then the parent allocation, then the Inklet's
  `layout.defaultSize` for any unresolved dimension. Apply dashboard size constraints
  and aspect ratio. If the resulting frame falls below `layout.minSize` on either axis,
  warn by item name and keep the assigned frame. Let the Inklet adapt inside it.
  - **Missing Inklet sizing (G21, option A).** When adding an installed Inklet to an
    automatic layout, copy its package defaults into the dashboard item's optional
    `widget.fallbackSize`. Validate `width` and `height` as integers from 1 to 4096 in
    Python and TypeScript, including when the package is absent. Keep the package
    format unchanged. Never overwrite the saved size during rendering or package reload.
  - For a missing package, preserve explicit dimensions and parent allocations. Use the
    saved size only for unresolved axes, defaulting to 100 px per unresolved axis if
    the field is absent. Apply the same constraints and aspect ratio. Show the existing
    placeholder and warning. Resume using installed defaults when the package returns.
    Missing source data alone never triggers fallback sizing.
  - Test package removal and restoration in all three modes with one and both axes
    unresolved. Check placeholder bounds and sibling positions with and without saved
    defaults. Include a fixed-width Masonry column and an older dashboard.
  - Keep existing packages, Basic regions, absolute placement and manual resize limits
    (8.5.2) unchanged. Content-dependent Inklet measurement stays in B22.
  - Offer Inklets the exact text measurement of L1.2 through the SDK. Keep the results of
    the existing `sdk/fitting.py` helpers and the golden images of built-in Inklets.
  - Test both axes, explicit overrides and undersized frames in Flexbox, Grid and Masonry.
    With sizing inputs and visibility unchanged, new readings or appointment counts must leave
    Inklet frames and sibling positions unchanged.
- [x] **L3.5 Protect automatic geometry in Design (G15, option A).** Before enabling
  YAML editing, add one shared check for each operation, selection
  and destination. Use it in the inspector, canvas, keyboard shortcuts, context menus,
  tree and clipboard commands. Enforce it when executing commands as well as showing them.
  - In Stage 3, show the backend preview and allow selection. Keep automatic placement,
    sizing and child order read-only in Design. Explain in the inspector that these
    settings are edited in YAML. Prevent moves, resizing, reordering and structural
    edits that would change automatic layout, including through a mixed selection.
  - Allow edits to Inklet sources, options and appearance that preserve layout rules.
    Keep unrelated absolute items and Basic dashboards editable. Preserve undo and redo.
  - **Elements without a frame (G31).** A hidden or unplaced element can be selected in
    the tree. Allow changing its settings, showing it again, renaming, copying and
    deleting it. Block moving and resizing it on the canvas, where it has no position,
    and say why in the properties panel.
  - Test nested containers and mixed selections. Blocked commands must leave the
    dashboard and history unchanged. Verify that safe edits preserve authored rules
    through undo, redo, save and reload.
  - **Built.** The editor shares `design-policy.ts` across commands and direct edits.
    The browser tests in `automatic-layout.spec.ts` cover JSON import, a nested Inklet
    edit and YAML export after undo, redo, save and reopening. `dashboard-yaml.spec.ts`
    repeats them after Apply (19.11).

- [x] **16.1 Import makes a new dashboard.** `Import` is in the list of dashboards and creates one
  from the file, as a Draft, and opens it. It takes the name, display settings and items of the
  file, without a device. A name that is in use gets "copy", as Duplicate does. Replacing content
  (11.3) stays a second choice in the editor.
- [x] **16.2 A file is complete and checked.** File version 2 adds mode, language, time format
  (when set) and the entire Basic layout, including empty regions. Keep `schemaVersion`
  at 1. Name missing Inklets and fonts before import.
  - Version 1 omitted mode and layout. Read files without region references as Advanced, including
    empty files whose mode is unknowable. For Inklets with region references, explain that the
    grid is lost. With confirmation, recover only as a new Advanced Draft using valid saved
    frames and removing region references. Never guess a grid. Refuse invalid frames or mixed
    content without changing anything.
  - Replace only within the same mode. Keep the open dashboard's identity, status and display
    settings (11.3). Import language and time format when present. In Basic, replace the layout
    and items together and derive frames for the destination (12.1). Validate the whole result
    before applying it in one undo step. Cancel or failure leaves the editor unchanged.
  - Test version 1 Advanced, empty, recoverable and invalid files. Round-trip both modes in
    version 2 and compare settings and pixels. Replace a different Basic grid, undo and check
    both grids and their Inklets. Reject both directions of mixed-mode replacement.
- [x] **16.3 Web addresses are named.** Before importing, Studio lists every web address the
  dashboard would load, templates included, and each can be removed. Nothing is loaded before the
  user agrees.
  - Counted are the addresses of Image elements, every template in such an address as it is
    written, and every text with a web address in the options or sources of an Inklet. An address
    that the code of an Inklet puts together itself cannot be found.
  - Addresses are kept unless the user leaves them out. Leaving one out removes the Images that
    use it. Of an Inklet only the setting goes, and it takes its default. If the default is a web
    address as well, the import is refused.
  - Each address is shown with the server it contacts, as the parser of `aiohttp` reads it and in
    ASCII. A server that cannot be told for certain, such as one a template fills in, is called
    not known. Of an Inklet's text, every server it could mean is named, up to ten.
  - The backend applies the choices to the file and validates the result again. A choice that does
    not match the file imports nothing. A file with more than 100 addresses is refused.
- [x] **16.4 Choosing your own entities.** After importing, one dialog lists every entity, calendar
  and other source the dashboard uses, with a picker for your own. An entity used in several places
  is asked for once. Templates that name an entity are listed too. Skipping keeps imported ids.
  Starters (16.12) use the same pickers for named slots without ids. Each slot identifies its
  Inklets and source keys. Check each choice against all their manifest selectors, including
  type, filters and number of choices. Ask once per slot, fill all its uses and leave skipped
  slots empty. Save only normal source bindings.
  - The entities are the second step of the import dialog, before the dashboard is made, so its
    first picture and the undo step already have the user's entities. Missing ones come first. A
    file without entities, slots or templates to look at has no second step.
  - The manifest says what is an entity in an Inklet, and the definition of a primitive says it for
    a plot and an Image. An Inklet that is not installed has no manifest and keeps its ids.
  - In a template, an id is replaced when it is a whole quoted text or `states.domain.object`. In
    doubt the template is listed to be checked by hand, also when an id in it is replaced: any other
    use of `states`, a function, filter or test for entities that gets anything but whole quoted
    ids, any for areas, devices, floors, labels or integrations, a template from another file, and a
    template that cannot be read. A test compares the names of the functions with those of the
    installed Home Assistant. No template is evaluated.
  - An Inklet with a source or option whose selector names something else of a home, such as
    `device`, `area`, `floor`, `label`, `statistic` or `target`, is named to be checked by hand, like
    one that is not installed. There is no picker for these.
  - The backend finds what fits, offers only that and checks each choice again. A choice that does
    not match imports nothing. When a selector has a filter Studio or Home Assistant does not
    know, the dialog says so, offers nothing and keeps the id.
  - A file with more than 200 entities, or with more than 512 KB of templates, is imported with its
    ids. The dialog says that there are too many to ask for, and its slots stay empty. A dashboard's
    own export is never refused for its entities.
  - Home Assistant loads `ha-form` only with a page that needs it, so a panel opened first has none.
    Studio loads the code of a dashboard page when it opens, for this dialog and all others.
  - A version 2 file can have `slots` beside `dashboard`, as
    [the file format](docs/studio-functionality.md#the-dashboard-file) says. No dashboard stores
    them and no export writes them.
- [x] **19.10 Dashboard YAML import and export.** Offer YAML alongside JSON for the same
  versioned dashboard document. Use the same validation and import rules (16.1–16.4).
  Keep Home Assistant Store for persistence. Reject duplicate keys and unsupported types.
  Test both modes through YAML and JSON, including empty regions, Inklet options, raw
  templates and all supported layout settings. Round-trip `widget.fallbackSize` with
  the package absent and verify older files without it. Compare the document and rendered
  pixels. Test new visual layout controls against these fixtures in L5.
  - *Done:* `Export` asks for JSON or YAML, and both imports read both. The panel turns YAML into
    the same values as JSON, so everything after that is the one path of 16.1–16.4. The name of
    the file (`.yaml`, `.yml`) tells the format, or its type when the name does not.
  - A file is YAML 1.2: `on`, `no` and dates are text. Export puts quotes around what a reader of
    YAML 1.1 would take for something else. Text of several lines, such as a template, is
    written as a block when every reader gives it back exactly, and otherwise with escapes.
  - Refused, with the line where it can be named: a repeated key, a key that is not text, a tag
    (also `!!str`), a reference (`*name`), YAML 1.1 and several documents. A template without
    quotes gets a message of its own.
  - The limits on size and depth are those of JSON. A file with more than two million parts
    (names, values, signs, line ends) is refused before it is parsed, because the page stands
    still while it is. The most points a dashboard can have take less than half of that.
  - A number that is not finite is refused in both formats. A repeated key in a JSON file is
    not noticed: the last one counts, as before.
  - **References are refused altogether**, not only those that expand without limit. No export has
    one, and a limit on what they expand to would be a rule that JSON does not have.
  - The exact copy of a broken dashboard stays JSON.
  - The fixtures are pairs, `<name>.json` and `<name>.yaml` in `tests/fixtures/dashboard_files/`.
    A new case is a new pair and its name in the list of `test_dashboard_file_versions.py`.
  - Automatic layouts are read, written and drawn the same in both formats (L3.3b). The pair
    `automatic-layouts` has every layout setting.
  - The `missing-inklet` pair keeps `widget.fallbackSize` without the package. The
    `automatic-layouts` pair checks an older file without that field (L3.4).
- [x] **19.11 Editable dashboard YAML tab.** After 19.10, add YAML alongside Design and
  read-only ODL (3.6). Open the current dashboard including unsaved edits. Keep typing
  local to the draft. Apply uses the backend validation and source checks from 19.10.
  Preserve identity and mode. A valid change updates Design and the preview in one undo
  step. Save remains manual. On error, show the location or field and keep the draft,
  dashboard, preview and history intact. Cancel discards only the draft. Protect pending
  edits on tab changes. Test both modes, failed validation, recovery, Cancel, undo, redo
  and reload against the [tab behaviour](LAYOUT.md#dashboard-yaml-and-rendered-odl).
  - Show the G30 notice beside read-only ODL for dashboards with automatic layouts.
    Keep the notice out of copied ODL. Verify that typing, Cancel and failed Apply
    leave the current geometry snapshot unchanged.
  - *Done:* the tabs are Design, YAML and ODL, the name of the former Code view. The text is
    a YAML export without its date. Comments are not kept.
  - Apply and Cancel both lead to Design. Leaving with changes asks to apply, discard or keep
    editing, also for the list of dashboards and Import. A YAML mistake selects its line.
  - Status, identity and device are not in the text and stay as they are. A display of another
    size lets go of its device, as in Dashboard settings, and a notice says so. A name changed in the header
    meanwhile stays, unless the text changes the name too.
  - A refusal names the element and the field. Apply also refuses a setting that Studio does
    not know, `status` included. Importing a file still ignores those.
  - Web addresses that the open dashboard does not have yet, or uses in another way or
    setting, are reviewed before anything loads them. Entities are not asked about, because
    they are the user's own.
  - Reloading or closing the page with changes shows the warning of the browser.
    *Still open:* leaving through the Home Assistant sidebar does not ask, neither here nor
    for unsaved changes in Design.
  - *Checked:* `test_dashboard_yaml.py` and `dashboard-yaml.spec.ts` run Checkpoint 3 with the
    fixed pair `three-layouts`, whose frames are worked out by hand.

**Checkpoint 3** — Create Flexbox, Grid and Masonry layouts in Advanced dashboard YAML
and verify the backend preview after Apply. Round-trip both modes through JSON and YAML.
Compare settings and pixels with fixed inputs. Test Cancel, undo and invalid YAML recovery.
Verify L3.5 after both import and Apply, including an Inklet edit followed by YAML export.

### Stage 4 — Visual layout editing

Extend the L3.5 checks as each visual control lands. Keep unsupported operations and
YAML-only rules protected across all editing paths.

- [x] **L5.1 Inspector (G08, option A).** Add the [common controls](LAYOUT.md#step-5-studio-editor).
  For automatically placed children, show resolved X and Y as read-only. Offer Reset to
  Auto per editable dimension. Preserve YAML-only rules on unrelated edits and require
  explicit replacement before discarding a custom rule.
  - [x] **L5.1a** The layout, spacing and alignment of a container that is already automatic,
    its custom rules, and the place and size of the outermost one.
  - [x] **L5.1b** The size and spans of its elements, and the switch "Fill the rest" (`grow: 1`).
  - [x] **L5.1c** Making an absolute container automatic, and back. The elements keep the order,
    the sizes and then the places they have on the display.
- [x] **L5.2 Layout-aware canvas and tree.** Keep existing Absolute and Basic behavior.
  Use backend `itemBounds` for selection, insertion targets and resolved frames.
  - In Flexbox, Grid and Masonry, drag to reorder siblings or insert new children in
    document order. Show an insertion marker without snap guides or continuous layout
    requests. On drop, let the backend place the items. Support the same reorder by
    keyboard and in the tree. When moving to an absolute parent, convert the resolved
    frame to that parent's coordinates. Respect locks and template-driven geometry.
  - An element without a frame has no outline or handles on the canvas and cannot be
    moved or resized there. Everything else works from the tree, as in L3.5 (G31).
  - Show handles only on controllable axes. Resize the preferred dimension in Flexbox,
    a supported dimension in Grid and height in vertical Masonry. Set only the dragged
    axis to pixels. Reflow automatic containers on resize. Keep proportional scaling
    for absolute groups.
  - Test all three layouts, keyboard parity, reparenting, Reset to Auto and custom
    settings. Each completed gesture is one undo step. Cancellation changes nothing.
    Verify a visual gap edit preserves YAML-only Grid tracks through save and export.
  - [x] **L5.2a** Commands, tree and keyboard: delete, cut, copy, paste, duplicate, add from
    the library and change the order in an automatic container, and move elements into and out
    of it in the tree. An element that a layout cannot arrange is refused with the reason.
    Taking one out keeps the frame it had. A move or a paste asks before a setting from YAML
    is lost.
  - [x] **L5.2b** Dragging on the canvas with an insertion marker, within, into, out of and
    between automatic containers, and from the library. Until the drop only the outline follows
    the pointer. The marker is at the nearest place that the element can get, and there is none
    where it would stay. The outermost automatic container moves like any other element.
  - [x] **L5.2c** Handles on the axes that can be controlled: on the right and at the bottom, in
    Masonry only at the bottom, and none on a side that `grow` fills or for an element that a
    handle would not make larger or smaller, such as a text, which wraps. A drag writes one side
    in whole pixels when it ends. Along a row or a column, pixels set by hand hold exactly
    (`shrink: 0`), with the handle and in the properties, and the others make room. The
    outermost automatic container, and what is around it, is resized like any other. A group
    scales the box of a layout in it, and its rules stay as they are.

**Checkpoint 4** — In Design, create and edit all three automatic layouts with Inklets.
Verify backend previews, selection bounds and undo without requiring hand-written YAML.
*Checked* in Playwright, from an empty dashboard for a Row, a Grid and a Masonry
(`resizing-in-layouts.spec.ts`), with a stand-in for the backend. *Still open:* once by hand in
a real Home Assistant.

### Stage 5 — Release verification

- [ ] **L6.0 Verify candidates before publication (G17 and G26).** Request one build
  per changed package from its owning repository using L0.2c. Use published versions
  for unchanged dependencies. Verify downloaded artifacts against the recorded hashes.
  Run standalone library tests, then install the candidate set in clean environments
  across the L0.2 matrix without source builds. Run the L0.3 Studio suite against
  that set, including the G27 startup tests in L6.1. Record revisions, artifact hashes
  and results in Studio. Repeat verification for any changed artifact.
  - **In progress.** [Taffy 0.1.0](LAYOUT.md#taffy-010) passed standalone checks and a
    Linux Studio run with a test build of the layout library. The maintainer then chose to
    publish it before the joint test of the complete set. That test and the releases of
    `odl-renderer` and `odl-layout` are still open. Verify the final layout candidate with
    the published binding before completing this step.
  - After all checks pass, obtain explicit release approval for the tested revisions,
    workflow runs and hashes. Each owning repository retrieves the approved files,
    verifies their hashes again and publishes them without rebuilding. Publish in
    dependency order (`odl-renderer` and `odl-taffy` before `odl-layout`), skipping
    unchanged packages.
  - **`odl-renderer` is the exception** (L0.2b): test a package built from its release pull
    request with the complete set before the release. Afterwards compare the published files
    with it. [Its pull request 67][renderer-release] asks for the release, which must stay
    below 0.6 for Home Assistant's OpenDisplay integration.
  - Verify that missing approval, expired artifacts or mismatched files block publication.
    Any replacement build must repeat candidate verification and approval.
- [ ] **L6.1 Exact release pins (G14, option A).** Keep editable installs for local
  development and exact commit revisions for branch CI. For production, select exact
  published versions of `odl-renderer` and `odl-layout`.
  Record and verify the resolved compatible `odl-taffy` version as part of that set.
  Verify published artifacts against the approved hashes before updating pins.
  - Repeat the L0.2c installation checks with published wheels, also in Home Assistant's own
    Alpine container on amd64 and aarch64. Require a compatible wheel from the
    intended package source for every supported production target before raising
    the `odl-layout` pin in Studio's manifest. Missing coverage blocks the dependency change
    and release.
  - Check the proposed pins against the libraries' requirements and the OpenDisplay
    integration's renderer constraint and extras. Resolve conflicts before changing
    pins. Use identical `==` versions in Studio's manifest and release test requirements.
    Fail CI if the two pins differ between them.
  - On each `odl-layout` upgrade, repeat L3.1 generation with the pinned wheel and
    include any changed artifacts with the pin update. Verify existing dashboard
    fixtures still validate and round-trip through YAML and JSON.
  - Before each Studio release, install from the final manifest in clean Home Assistant
    environments. Test Studio alone, Studio loading first and OpenDisplay loading first
    in separate processes. Verify loaded capabilities, installed versions and rendering
    without source builds. Repeat after dependency upgrades and a Home Assistant restart.
    Use the one version of Home Assistant that G33 names since 2026-12-26.
    Confirm recovery from an incompatible module with dashboard contents and statuses
    unchanged. Record startup order, integration versions, package versions, source
    revisions, platforms and results in Studio.
- [ ] **L6.2 Verify and document.** Publish the [acceptance dashboards](LAYOUT.md#acceptance-dashboards)
  and run the [regression tests](LAYOUT.md#testing). Record all three tested revisions
  and their results together in Studio.
  - Verify the documentation and cross-repository links from 10.2. Use the same
    Flexbox, Grid and Masonry acceptance files as the published YAML examples.
    Import each example, Apply it in Studio and compare the rendered result with
    its fixture using the same inputs.
  - Run the L0.3 suite against the final published pins. Verify clean installation
    on Linux amd64 and aarch64 with glibc and musl, Windows x64 and Apple Silicon macOS.
    Check the layout memory budget and concurrent rendering on available hardware.
    Green compatibility remains advisory at the end of the roadmap.

**Checkpoint 5** — The release candidate passes platform, memory and concurrency checks.
All three layouts render through the backend. Legacy pixels match the approved L0.2a baseline.
Both editors preserve supported settings through YAML and JSON.
Apply is one undo step. Cancel and failed validation leave the dashboard unchanged.

---

## Milestone 1 — Dependable

Continue with 13.2 after dashboard preservation in milestone 0. Protect saved work
and keep a useful picture on the display when a source or an Inklet fails.

### Phase 13 — Reliability

A display is often far from anyone who could fix it, so one faulty part must not leave it
without a picture. A failure stays in the Inklet it happens in, and the rest is drawn.

- [x] **13.2 A failing Inklet is contained.** When a renderer raises any exception or returns
  something that is not a list of ODL elements, its frame shows a readable placeholder and
  the render returns a warning `<name>: <message>`. The full error goes to the log. An
  element that the ODL renderer cannot draw is contained too: the placeholder replaces the
  whole Inklet, because a part that is silently missing on the wall can mislead. A primitive
  is left out with a warning. The placeholder says "Weather could not be drawn" in the
  language of the dashboard; the error is only in the editor and the log.
- [x] **13.3 A failing data source is contained.** Any exception of a provider is caught, not
  only the expected ones. The Inklet gets the last data that source returned for the same
  request, marked as old, and the warning says how old it is. With no earlier data it gets
  the provider's placeholder, as today. The last data is kept in memory with a size limit,
  so it is gone after a restart. It is shown for at most 24 hours, then the placeholder
  takes its place. Only what could not be read is old: a value that Home Assistant knows now
  is always shown as it is now. The SDK tells a renderer that its data is old, so it can show
  that.
- [x] **13.4 A time limit for data.** Each source has 10 s; after that it counts as failed
  (13.3). Sources are read at the same time, so one that hangs cannot hold the picture up
  for longer than that. The same limit covers the history of a plot and images.
- [x] **13.5 Tests.** With one good and one failing Inklet, verify that the good one
  is drawn pixel for pixel as it is alone, for `ValueError`, `IndexError` and a wrong
  return value. Test a provider that raises, one that hangs and one that works then fails.
  [The acceptance tests for 13.2–13.6](tests/test_reliability.py) compare the preview,
  Media Source and device upload with all four failures on one dashboard. They also check
  that the next preview recovers after repairs.
- [x] **13.6 A failing picture is contained.** A picture that cannot be loaded is left out with a
  warning, wherever it comes from. Studio loads and checks every picture itself, all at the same
  time and each for at most 10 s. A picture smaller than its frame is enlarged for `cover` and
  `crop`, and a line break in the time format of a plot becomes a space: both stopped the whole
  dashboard.
- [x] **13.7 Two people, one dashboard.** Saving sends the `updatedAt` the editor opened. If the
  stored dashboard is newer, nothing is saved, and the editor offers to open the newer one, to save
  this one as a copy, or to overwrite.
- [x] **13.8 Earlier versions.** Studio keeps the last 10 saved versions of each dashboard in a
  store of their own, which is read only when someone asks for it. The list of dashboards shows them
  with their time and picture. Going back makes a new version, so nothing is lost by it. When the
  version before cannot be stored, a save goes on and says so, but overwriting and going back stop.
  Studio reads each dashboard save back before reporting success. If it cannot confirm the save,
  the edits stay open for another try. Deleting a dashboard deletes its versions.
- [x] **13.9 Problem report.** Home Assistant's diagnostics for Studio: versions, installed Inklets
  with their load errors, displays, and the structure of the dashboards. Names, texts, templates,
  entity ids and addresses are left out. The report is built from a list of what is known to be
  safe (`diagnostics.py`, `dashboard_outline.py`, `safe_values.py`), so a new field stays out
  until it is added there.
- [x] **13.10 Old data on the display.** Built-in Inklets that use data opt in with
  `@show_old_data`. When any part of a source is reused, reserve one strip at the bottom
  for a clock with an exclamation mark and “Some data is old” in the dashboard language.
  Show just the symbol in tight spaces. Keep the age in the editor because a picture
  can stay on the display for hours and a current reading can sit beside an old forecast.
  The [source tests](tests/test_failing_sources.py) verify recovery and matching display
  and preview pixels. The [Inklet tests](tests/widgets/test_old_data.py) check the strip
  at minimum and default sizes, including inverse colors and frameless Inklets.
- [x] **13.11 An Inklet that never finishes.** It counts as failed after 30 s and loses its render
  place, so everything else is drawn. Its code is not started again until that run ends, a reload
  brings changed code or Home Assistant restarts. While four different Inklets hang, no Inklet is
  started, so at most eight threads are lost. Python cannot stop a thread: a loop still uses
  processor time, and a stop of Home Assistant can take about 20 s.
  [The tests](tests/test_hanging_inklets.py) cover every output, a reload and a stop.

**Accepted when:** no update of a package can erase a stored dashboard. With one failing
Inklet, one failing source, one hanging source and one web picture that does not load on a
dashboard, the Media Source still returns a picture in which everything else is right, and the
editor names all four. Of two people who save the same dashboard, neither loses work unnoticed.

---

## Milestone 2 — Everyday use

A beginner picks a display and a starter, chooses their own entities and sends a dashboard.
It stays current without a handwritten automation. Use the existing Basic grid and manual
send for the guided start, then connect it to the shared delivery action in 14.2.

### Phase 16 — First dashboard

A beginner gets from an installed Studio to a filled dashboard on the wall in a few clicks, without
writing anything (`VISION.md`, V2).

- [x] **16.5 Language, time and numbers.** The language of a dashboard can be changed at any time,
  and 12 or 24 hours is chosen once for all its Inklets. The switches of single Inklets keep
  working until a step of their own removes them. A migration (8.3.4) sees one Inklet and not the
  dashboard, so that step first decides what a dashboard without a time format gets. Numbers are
  written the way of that language, such as 21,5 in German and Polish. New dashboards use the Home
  Assistant profile clock. Older dashboards keep their individual switches until someone chooses a
  time format in Dashboard settings. The dashboard choice hides the switches and leaves the stored options intact.
- [x] **16.6 Example data.** An Inklet without a source shows example data in the editor, clearly
  marked. It comes from its `states.yml`. A display and the Media Source never get example data, but
  the message as today. The editors overlay an Example data label. Sending needs no extra
  confirmation and names Inklets that still need sources. Example names and events prefer
  English. The dashboard language controls the Inklet's own words, dates and numbers.
- [x] **16.7 Changing the display.** The display of a dashboard can be chosen or changed at any
  time. Colors that the new one lacks go through the color step of the import. In a Basic dashboard
  the regions adapt. In an Advanced one, elements keep their place, except a container with a full
  side (16.18), and Studio names those outside.
  - [x] Choosing the display (16.7a). Dashboard settings of the open dashboard, from its header or
    its card, change the display, name, language and time format as one undo step. A dashboard
    whose linked display has another size says so and offers the settings.
  - [x] Colors the new display lacks, and the names of elements left outside (16.7b). Apply asks
    about both in a second step of the dialog, only when there is something to tell. One undo step
    brings the colors back too.
- [x] **16.8 Which way up.** Studio sends a card with a number in each corner to the display, asks
  which one is at the top left, and sets the rotation. The card stays on the display until the user
  sends a dashboard, and the dialog says so.
- [x] **16.9 Ready-made Basic layouts.** When a Basic dashboard is made, and later in the `Layout`
  tab, layouts to pick from: one large area on top, two columns, three rows and others.
  - Ten layouts, listed once in `ready-made-layouts.json`, as the grid and regions the user could
    make by hand. 2 × 2 stays the default. Only those that suit the display are offered: every
    region has room for a readable Inklet and is not a narrow column. A display too small for
    2 × 2 starts with one region.
  - The number of cells is part of a layout. A finer grid that only looks like a ready-made one,
    such as 4 × 2 joined into two halves, is the user's own and is not marked.
  - Picking one in the `Layout` tab is one undo step. 16.11 says where the Inklets go.

Finish **10.1** (gallery thumbnails) before the starter dashboards.

- [x] **16.12 Starter dashboards.** At least five, Basic and Advanced, made only with built-in
  Inklets. Use version 2 files with named source slots (16.4) and no installation ids. Label
  gallery examples and editor samples (16.6). Test each offered size, one weather slot shared
  by two Inklets, a rejected sensor of the wrong type and a skipped calendar.
- [x] **16.13 A guided start.** With no dashboards yet, Studio leads through three steps: pick a
  display, pick a starter, send it. Each step can be skipped, and the guide can be opened again.
  Pick sources within the starter step. Before sending, show the backend display picture with
  real data and missing-source messages. Name the destination and explain automatic refreshing.
  One confirmation saves the dashboard as Ready, links it to the display and sends it once.
  In 15.1 this same confirmation selects it as the normal dashboard and enables refreshing.
  Show any existing schedule changes before confirmation. Skipping send keeps a Draft without
  scheduling it. Without a display, explain how to add one and offer a size and Draft instead.
  Test both skips and compare the final preview with the sent PNG for a skipped source.
  - *(completed in 15.1)* The confirmation saves, links, selects the dashboard for the display,
    turns refreshing on and sends. The last step names the normal dashboard that is replaced. If
    only the selecting fails, the picture still goes out, and **Try again** repeats what failed.
  - The guide opens by itself once. After it was closed it stays closed in that browser, and the
    empty list has a large button for it. New dashboard has one too.

**Accepted when:** on a new installation with one OpenDisplay display, a filled dashboard with the
user's own entities is on that display without typing, and someone who has never seen Studio can do
it without help.

### Phase 14 — Delivery to displays

Studio makes sending a dashboard simple and cheap for the battery. **When** to send is phase 15,
or a Home Assistant automation of the user's own.

- [x] **14.1 Dithering and refresh mode.** Two optional display settings of a dashboard, with
  the choices of `opendisplay.upload_image`. Left unset, the defaults of that action apply,
  as today. Sending passes them on. Once Studio dithers itself
  ([color spec](docs/color-spec.md)), it applies the dithering method and passes on `none`
  with the refresh mode.
- [x] **14.2 An action that sends a dashboard.** `opendisplay_studio.send_dashboard` renders a
  Ready dashboard and sends it to its own device, or to one or more others that are chosen in the
  action and have the same size. Only saved Ready dashboards qualify for automations and
  schedules. The editor uses the shared delivery path but can send the current working copy
  once, even a Draft, without saving, publishing or changing the schedule. Test unsaved pixels,
  unchanged stored status and schedule, and refusal of a Draft by the action.
  The picture still travels as a Media Source to Home Assistant's own action
  `opendisplay.upload_image`, and the address of the dashboard stays as it is.
  - Apply the [Studio send rules](FEATURES.md#studio-refresh-and-pause) independently per
    destination as 15.1 and 15.9 land. An automation calling this action goes through Studio.
    Never intercept, delay or block direct OpenDisplay uploads or other external senders.
    Reading a Studio Media Source alone is never a Studio send.
- [x] **14.3 Unchanged pictures are not sent.** Studio remembers a digest of the last picture
  each device accepted, with its settings, and 14.2 skips a send that would repeat it. It is
  stored only after a successful send. `force: true` bypasses this check alone, for a display
  written to by something else. The button in the editor always sends. An automation that
  calls `opendisplay.upload_image` itself is not affected.
  - A picture counts as accepted when its upload ended without an error and no newer one
    replaced it, also when OpenDisplay does not confirm deliveries. If it does answer, only
    `delivered` counts, and only while its image entity can tell of later pictures. The
    response says `unchanged` for a skip.
  - The card of 16.8 replaces the picture, so the next send of a dashboard always goes out.
  - The digest is kept in memory only. After a restart each display gets its next picture once.
  - If Studio observes that another sender changed the display, stop using the previous
    digest to skip sends until the display accepts a new Studio picture. Keep delivery history.
    The outside update never resets the interval, changes the pause or triggers a corrective
    send by itself. When the change cannot be observed, a manual send or `force` can restore
    the picture. Neither requires Studio to manage OpenDisplay's queue.
- [x] **14.4 When the content goes out of date.** Providers and renderers may give the time at
  which what they show changes, for example when the next event starts or ends. The earliest
  one is returned by 14.2 as `next_change_at`, or nothing when no Inklet knows.
- **14.5** was an automation blueprint. Phase 15 replaces it; the number is not used again.
- [x] **14.7 Waiting for a display.** `opendisplay.upload_image` answers whether a picture was
  delivered or only queued for a display that is asleep, and events report later whether it arrived
  or was dropped. The editor shows this instead of always saying "Sent to the device". A queued
  picture counts as accepted for 14.3 only when it has arrived. If the integration gives no
  delivery status, keep the existing upload behaviour and show delivery as unconfirmed.
  - Track pending uploads separately for each destination. A match with the last confirmed
    picture cannot suppress a correction while a different picture could still arrive.
    Match each delivery or drop to its upload, even if events arrive out of order.

**Accepted when:** an automation that uses 14.2 sends a dashboard, sends nothing while the
picture stays the same, and the display receives exactly the pixels the editor shows.

### Phase 15 — Scheduling

Studio keeps each display up to date and can switch what it shows, without an automation
(`VISION.md`, D1). A **display** can follow its own schedule or share one with a group (15.14).
Schedules are stored beside the dashboards in the HA `Store`. Each display has one
**normal dashboard**, shown when no rule applies. Only a Ready dashboard made for the size of
that display can be chosen. Studio uses Home Assistant's own triggers.

- [x] **15.1 Automatic refreshing.** A switch per display, on when a dashboard is first chosen
  for it. Connect the confirmation in 16.13 here. Test that after one initial send and a
  restart the linked Ready dashboard is still selected and a changed entity updates the display
  without further setup. Studio refreshes when an entity it uses changes, at `next_change_at`
  (14.4), and after a longest interval. Quiet hours hold only automatic content refresh.
  - The settings have a tab Displays with the details of each display: the normal dashboard (called
    "usual dashboard" in the panel), the switch, the last update, what waits and why, and under
    "More" the intervals and quiet hours. After a send of a saved Ready dashboard the editor offers
    one button that keeps the display up to date with it. Nothing turns on by itself.
  - Still to do when hardware is at hand: the trial of the intervals below.
  - The longest interval is one hour, or 5 minutes to 7 days as the user chooses per display. There
    are no quiet hours until the user sets them. The normal dashboard returns after another one at
    the next refresh: after the minimum interval if something changed, at the latest after the
    longest one.
  - Entities of OpenDisplay and Studio that a send itself can change never cause a refresh. Of
    OpenDisplay only its SHT40 sensors, buttons and touch do. Battery and chip temperature are shown
    at the next refresh. This does not cover a template sensor or another integration that follows
    the battery, "Last seen" or "Last update". Such an entity can cause refreshes at the pace of the
    minimum interval.
  - **Minimum refresh interval.** Set it per physical display, even within groups. Trial
    defaults are 15 minutes on battery or unknown power and one minute on external power.
    Validate them on hardware. Warn about frequent battery refreshes. Explain that both
    this setting and Pause Studio updates apply only to Studio.
  - Use one scheduling decision per display before rendering. Follow the
    [send table](FEATURES.md#studio-refresh-and-pause). Check again before handing off to
    OpenDisplay. Keep one pending update per display, replace superseded requests and
    render with current data when eligible. Report a deferred action and its earliest
    eligible time per destination. Show the pending reason and time in 15.5.
  - Restart the interval on successful Studio delivery, including manual and urgent sends.
    A skipped, failed, dropped or queued attempt does not restart it. While an upload is
    pending, avoid duplicate submissions. On arrival use its delivery time (14.7). If HA
    provides no delivery status, use successful handoff time for pacing alone and keep the
    delivery unconfirmed. Retry failures with backoff and recheck eligibility each time.
  - Test a 15-minute interval with Studio delivery at 10:00 and an observed direct
    OpenDisplay upload at 10:05. Request the original picture through Studio at 10:06.
    It must go out at 10:15. Repeat with a manual Studio delivery at 10:10. Several
    changes and a forced automation must wait until 10:25 and send only the latest
    request. Cover skipped, queued, confirmed, unconfirmed and failed attempts.
  - Before enabling automatic refresh by default, include scheduled work in the shared
    two-job limit for layout, drawing and encoding. Release slots during provider
    I/O. Test ten rapid edits during a scheduled refresh and a Media Source request.
    Verify that the latest preview, scheduled refresh and Media Source request all
    finish and that no more than two CPU jobs run at once.
- [x] **15.4 Entities.** On the device of each display: a `select` for the dashboard, a button to
  send now, a switch for automatic refreshing and a sensor with the time of the last update, so
  that dashboards, automations and voice can use them. Choosing a dashboard with the `select`
  changes the normal dashboard.
  - It sends that dashboard too. A person sends at once and an automation waits for its interval.
    An action with a user and without a parent context is by a person. Programs with their own
    token and scripts that a person started count as a person, and a voice satellite, which has no
    user, as an automation. A request that waits is dropped when another dashboard is chosen.
  - They are on the device of OpenDisplay, also while that is not loaded, and go with the display.
    A dashboard has the same name on every display, with a number if another one has that name.
  - They never make a display due themselves, but an entity that follows them can, see 15.1. A
    Device card leaves them out.
- [x] **15.5 Why it changed.** For each display Studio shows the last sends: when, which
  dashboard, what caused it, and whether it was sent, skipped or failed, with the reason.
  - The last 20 sends of each display, which survive a restart, a command for the panel, and their
    numbers in the problem report.
  - The details of the display list five, and all on request, each with one sentence. An entity has
    its name, or its ID if it is gone.
  - One entry for each send of Studio, from the drawing on, whoever asked for it. Waiting is no
    entry but the state of the display (15.1). Sends in a row that changed nothing, for the same
    reason, are one entry with a count. Other senders are not in the list.
- [x] **15.10 A display that cannot be updated.** When sends to a display have failed for 24 hours,
  a repair issue in Home Assistant names the display and the reason. It goes away after the next
  send that works. Test both transitions with simulated time.
  - The 24 hours begin with the first send that failed since a picture last got there. Only the time
    counts in which Studio ran, on a clock that never jumps. The issue comes with a failure after
    that time, never with a timer.
  - A failure is also a picture that a sleeping display never came for, an upload that never ends,
    and a picture that is due while the display is not loaded or its dashboard is broken, deleted or
    of another size. A Draft, quiet hours, waiting and a stop of Home Assistant are none.
  - A single send that fails on a display without refreshing never makes an issue.
  - A failure counts on only if the next attempt begins within 24 hours after it, or within 8 days
    without refreshing, and time in which Home Assistant was off is not part of that either. Later
    the count begins again. An issue that is there already stays, but without refreshing it ends
    after those 8 days too.
  - A sleeping display: only the time counts in which a picture really waited, also with several
    that replaced each other. 24 hours of that are a failure. The time between a picture that
    OpenDisplay forgot in a restart and the next one does not count.
  - Another dashboard, or turning the refreshing on or off, removes it and begins the count again.

**Milestone complete when** a first-time user can send a starter with their own data and
see whether delivery is confirmed, queued or unconfirmed. With simulated time, check that a
burst of changes produces one automatic update, quiet hours hold, unchanged pictures are
skipped and a failed send retries with the latest data.

---

## Milestone 3 — Advanced capabilities

Finish the layout and scheduling steps below. Then add color and photos, more
Inklets, editing tools, package support, touch and optional AI assistance.

### Phase 16 continued — Basic layout and display previews

- [x] **16.10 Moving Inklets in Basic.** An Inklet can be dragged to another region, also with the
  keyboard. If that region is taken, the two swap. It is one undo step.
  - On the `Widgets` tab only. The region under the pointer is marked and says whether the Inklet
    moves there or swaps. Escape, or a drop beside the regions, changes nothing. What moves the view
    (Space, the middle button, Ctrl) still does.
  - The arrow keys move the selected Inklet to the neighbouring region: the one past its edge, in
    its first row for left and right and in its first column for up and down. At the edge of the
    display nothing happens. A key that is held moves it once.
  - The Inklet stays selected and keeps its settings. Only its region changes.
- [x] **16.11 Changing a layout keeps Inklets.** They move to the regions of the new layout in
  reading order. If there are too few regions, Studio names the ones that will not fit before it
  changes anything.
  - One rule for every change (`changeLayout` in `basic-ops.ts`). An Inklet stays where its region
    is still there. The others fill the free regions in reading order, from top to bottom and left
    to right. A ready-made layout has only new regions, so there every Inklet is placed in order.
  - If some do not fit, a dialog names them with the letter of their region. Cancel changes
    nothing, and a confirmed change is one undo step.
- [x] **16.14 Display margins.** In display settings, set the number of pixels hidden by the
  physical frame on the top, right, bottom and left. Each starts at zero. Show the visible area
  as the values change and refuse values that leave no room for a picture. The margins belong to
  the display and stay with its physical edges when the dashboard turns. They apply to every
  dashboard shown there and stay out of dashboard exports. Fit the dashboard inside that area
  without stretching it or changing its saved positions, padding or the size of the output PNG.
  Test unequal margins at all four rotations. Preview, Media Source and send must agree for the
  same display. With zero margins the pixels stay exactly as before.
  - [x] **16.14a** Keep the margins of each display, and fit every picture beside them.
  - [x] **16.14b** Set and show them in the panel.
- [x] **16.15 Adjustable boundaries in Basic.** In `Layout`, drag the divider between regions
  or focus it and use the arrow keys. Show the resulting sizes and offer easy stops at quarters,
  thirds and halfway. Only regions along the moved divider change size. Keep them rectangular,
  keep the gap and leave each Inklet in its region. Stop before a region would collapse.
  Save the proportions so they carry over to another display size. The backend supplies the
  frames as in 12.1. One drag is one undo step. Test that old grids still give the same pixels.
  - A line of the grid moves as a whole, also where a merged region interrupts it. That region keeps
    its size. A region that was split (16.16) has a line of its own.
  - Dragging stops at the smallest size of an Inklet, or at 24 px, and says why. What is smaller
    already can grow, but not shrink.
  - An arrow key moves the line by 1 px, and with Shift to the next stop, or after the last one to
    the limit. The place in an equal grid is a stop too. The picture is drawn again when the line is
    let go.
- [x] **16.16 Split any Basic region.** In `Layout`, select a region, even a single cell,
  and choose `Side by side` or `One above the other`. Start with two equal parts separated by
  the usual gap. The left or top part keeps the original region's id and Inklet. The other starts
  empty. Its divider can be moved as in 16.15 without cutting through neighbouring regions.
  Keep the existing way to break a merged region back into cells. If there is too little space
  for a split, explain why and leave the layout alone. One undo restores the original region.
  Test both directions on single and merged regions, including a filled one.
  - Each part needs 24 px beside the gap. An Inklet may get less room than it needs. It then has
    the usual warning, and its line or Undo gives it more.
  - Clicking a part stands for its whole region: two parts of one region join it again. A double
    click takes back the last split of a part.
- [x] **16.17 Preview on another display.** In either editor, choose a display or a profile
  to preview the current dashboard, including unsaved edits. Show which display is being tried.
  Use its size, colors and margins (16.14) and let the user try each orientation. Apply the
  same layout rules as changing displays (16.7) to the preview alone. One click returns to
  the original view. Neither saving nor sending uses the temporary settings. Test both editors
  with a smaller monochrome display and a larger color one. On return the original pixels,
  unsaved edits, undo history and linked display must all be unchanged.
  - It is a dialog that only shows. It draws a copy with the user's own data, not with examples, as
    the display would get it. Colors the display lacks are kept without a question (17.2b), or
    become the nearest ones without OpenDisplay from HACS. To keep a display, the user chooses it in
    Dashboard settings.
- [x] **16.18 Containers as large as the display.** A container directly on the display gets the
  switches `Full width` and `Full height`. A full side takes the display inside its outer padding
  and follows when the dashboard gets another display, is turned or gets another padding, also in
  the preview of 16.17. Elements in it with a size in percent or `Fill the rest` follow through the
  layout (L5).
  - The document keeps the switches (`fillsWidth`, `fillsHeight`) beside the size in pixels, and
    the backend sets that size, as it does for the regions of a Basic dashboard. Positions of
    elements stay whole pixels (4.1).
  - A full side has no handles and cannot be moved or typed until its switch is off. In another
    container or as a group the switches go off and the size stays. A drag never turns one off.
  - Studio does not name a full container as moved or cut when the display changes, but still names
    an element in it that is.
- [x] **16.19 Media sources are named too.** Before importing, Studio also names the media sources
  that the dashboard would ask and that may contact the internet, such as internet radio, and each
  can be left out as in 16.3. Nothing is asked before the user agrees.

**12.7** (copy as Advanced) covers moved lines and split regions too.

**Accepted when:** split one region, move its divider and check that the other regions stay put.
Saving and reopening, exporting and importing, and copying as Advanced preserve the picture on
the same display.

### Phase 14 continued — Display output and multiple destinations (done)

- **14.6** was drawing a picture without the editor's margin when nothing hangs out of the display
  or is turned. *Dropped after measuring:* the median gain is below 2 ms, 0 to 4 %. The check
  whether the margin is needed would cost time too, and a wrong answer would give the display
  another picture than the preview. The number is not used again. Medians of 200 drawings of each
  dashboard on a PC with 20 threads, for a dashboard with a photo, calendar, weather, chart, list
  and cards, and for the one with the largest gain:

  | Dashboard | With the margin | Without it | Gain |
  |---|---|---|---|
  | 800x480, full | 56.4 ms | 55.9 ms | 0.5 ms (1 %) |
  | 1600x1200, full | 94.6 ms | 93.1 ms | 1.6 ms (2 %) |
  | 1600x1200, climate | 44.9 ms | 43.1 ms | 1.8 ms (4 %) |

- [x] **14.8 Choosing where to send.** The button in the editor sends to the dashboard's own
  display, and its menu to any others of the same size, one or several. It reports the result for
  each.
  - The dashboard is turned the same way for all displays, and the menu says so. One that hangs
    another way round gets a dashboard of its own.
  - A dashboard that is linked to no display can be sent from the same menu.

### Phase 15 continued — Rules, lists and display management

- [x] **15.2 Rules for times and events.** A rule is: when this happens, show this dashboard on
  this display, for a duration or until a time if wanted. The trigger is picked with Home
  Assistant's trigger selector and runs through its trigger helpers, so every trigger works,
  a time included. There are no conditions, delays or other actions: those belong in a Home
  Assistant automation that uses 14.2. Timed rules start and end when due, even within the
  shortest interval of 15.1. Untimed rules respect it unless marked urgent. Buttons and touch
  are always urgent. Quiet hours hold only automatic refreshing. Pause (15.9) takes precedence.
  - [x] **15.2a** The rules of each display are stored and checked, with two commands for the panel.
    One that is damaged is kept and does nothing, and the others work. The problem report says how
    many rules there are and what kinds of triggers they have. No rule starts anything yet.
  - [x] **15.2b** Home Assistant's triggers start the rules. A rule that is shown and fires again
    only lasts longer, a press draws anew, unless that was done less than 10 seconds ago. After 12
    changes in an hour, not counting presses, a rule is ignored until the hour is over. If it has no
    end, its last start is made up for then. Fixed times that Home Assistant missed are made up for.
  - [x] **15.2c** The details of a display list its rules, what is wrong with them and which one
    runs. A rule can be turned off or deleted, and a running one ended.
  - [x] **15.2d** Rules are made and edited on a page of the tab `Displays`, with Home Assistant's
    trigger picker. Nothing typed is lost, and an unanswered save never makes a second rule.
    - [x] **15.2d1** A rule opens on a page of its own, where its dashboard and its name are
      changed. What starts it and how long it lasts stay as they are. A refusal stands at the
      dashboard, and leaving with changes asks. What somebody else changed is kept once the page
      knows it, or the page says that saving replaces it.
    - [x] **15.2d2** How long a rule lasts and whether it shows at once, with refusals at their
      fields. A rule that was deleted meanwhile can be saved as a new one. A save that began from an
      older rule is refused by the backend, and the switch has a command of its own.
    - [x] **15.2d3** Rules are made: the trigger picker, `Add a rule`, the empty state and the limits.
      An unanswered save never makes a second rule. The real picker is tried in Home Assistant.
  - [x] **15.2e** Shortcuts for a time and a button of the display. The overview, `Next update` and
    the texts after a send name the running rule and its end, but do not promise what comes next.
    Different than planned: in a pause they name no rule, because the display keeps its picture.
- [x] **15.3 Overlaps and restarts.** The newest rule wins. When a timed one ends, the display
  goes back to its normal dashboard, or to an earlier rule that still runs. After a restart of
  Home Assistant the display shows what it should show at that moment. Count duration from the
  trigger. At expiry or retry, recompute what is due and discard any expired request in Studio.
  - [x] **15.3a** What runs, which dashboard follows from it, the end and the restart, with the
    tests of 15.6 and 15.9 for that. A command ends what runs. Decided there: a picture that a
    person or an automation sent after the start of a rule stays at its end and after a restart.
    After a restart, changes that are in no hurry wait for two minutes.
- [x] **15.6 Tests.** With simulated time: a burst of changes gives one send, the shortest time
  and quiet hours hold, a rule runs during quiet hours, a timed rule ends, two rules overlap, a
  restart in the middle of a timed rule, a failed send, and a trigger that fires all the time.
  With a 15-minute minimum, refresh just before quiet hours start. During quiet hours trigger
  Laundry one minute later and verify immediate dispatch and return exactly ten minutes later.
  Repeat with a failed dispatch and verify no retry sends Laundry after expiry.
  - Start with the normal dashboard confirmed. Queue Laundry on a sleeping display and
    let the rule expire. Test both late delivery and a drop, including after pause and
    resume. When an obsolete upload settles, recheck the latest intended picture and
    correct it if needed. While paused, record the result and defer automatic correction
    until resume. Never retry the expired rule or overwrite a newer manual send on arrival.
- [x] **15.7 Lists of dashboards.** The normal dashboard of a display can be a list. Each dashboard
  in it can have its own time, after which the next one is shown. A rule can also go to the next or
  the previous one, for example with the buttons of the display. A dashboard without a time stays
  until a rule moves on. Automatic turns respect the minimum interval, even during quiet hours.
  Explain when a turn is too short and offer to lower the minimum before saving. Test a
  10-minute turn with a 10-minute minimum and an immediate button press during that turn.
  - [x] **15.7a** The list is stored and checked, and its dashboards take turns. The time of each
    counts from the arrival of its first picture. Under a rule, in a pause and while Home Assistant
    is off the list goes on unseen, and nothing is made up for. The `select` shows the dashboard of
    now. Choosing one of the list there shows it now, and the turns go on. Any other one takes the
    place of the list, which is kept. Lists cannot be made in the panel before 15.7d.
  - [x] **15.7b** A rule goes to the next or the previous dashboard. A button or a touch does so at
    once, other triggers after the shortest interval unless the rule is urgent. Each press counts
    once, and in a pause none does. The step ends all rules that run, so such a rule has no end of
    its own. Dashboards that cannot be shown are passed over. Nothing that was missed moves the
    list. It counts from the dashboard whose turn it is, also if its picture has not arrived yet: if
    the display still shows A while it is the turn of B, "next" goes to C. Such rules cannot be made
    in the panel before 15.7f.
  - [x] **15.7c** The panel understands a list: the details and the overview say what takes turns
    and until when. One dashboard can take its place and the list can come back. The offer after a
    send and the guide never stop a list by accident.
  - [x] **15.7d** A list is made and edited on a page of the tab `Displays`. A turn that is too
    short is named before saving.
  - [x] **15.7e** A turn that is too short is solved with one of two buttons: a shorter shortest
    interval, stored together with the list, or a longer time. The same choice comes up when the
    shortest interval gets longer than a turn.
  - [x] **15.7f** On battery the panel says about how many pictures a day a list costs. A rule for
    the next or the previous dashboard can be made, and every dashboard of a list can stay until a
    rule moves on. This ticks 15.7.
- [x] **15.8 What comes next.** For each display, the changes until midnight that are already known:
  time rules, the end of a running rule, and turns of a list.
  - [x] **15.8a** Studio works out which changes by rules and by a pause are still to come today, and
    proves it against a simulated day. Nothing shows it yet.
  - [x] **15.8b** The same for the turns of a list and for rules that move it.
  - [x] **15.8c** The details of a display list what comes later today, and the overview says what
    comes next.
- [x] **15.9 Pause.** A display can be paused for a set time or until it is resumed, in Studio and
  with a switch in Home Assistant. Block automated and triggered Studio sends, including
  refreshes, list turns, automations calling Studio (even with `force`), urgent button and
  touch rules, triggered messages and automatic retries. Manual sends, including history
  resends, work without lifting the pause.
  Report the pause per destination and discard pending automatic sends in Studio. Warn that
  uploads already handed to OpenDisplay may still arrive and direct uploads outside Studio
  are beyond its control.
  - Decide by the origin of the request. A person choosing Send now directly is a manual
    send. An automation invoking the same control respects both the interval and the pause.
    If HA cannot establish direct user intent, apply both controls and offer the explicit
    send in Studio. Test both origins and an unknown origin during pause and during the
    interval alone. No send changes the pause deadline.
  - Keep schedule time running. On resume, evaluate once and apply 15.1 and 14.3 to what
    is due now. Resume alone never bypasses the interval. Never replay missed sends.
    Test timed and manual resume across a restart, a rule expiring during pause, blocked
    forced automations and urgent rules, a manual send followed by a still-blocked refresh,
    and a queued upload arriving during pause.
  - Run the same automation once through Studio and once directly through OpenDisplay using
    the Studio Media Source. During pause only the direct upload proceeds. Check that the
    pause deadline and next eligible Studio send time stay unchanged by the outside upload.
  - [x] **15.9a** The backend and the switch "Pause Studio updates", which pauses until it is turned
    off. Two commands for the panel pause for 1 minute to 30 days or without an end, and resume. A
    pause survives a restart. An automation gets `paused`, and nothing of it is sent later. A
    display that is not loaded or has another size is still an error. Time in a pause does not count
    for the 24 hours of 15.10.
  - [x] **15.9b** Pause and resume in the panel. The details of the display pause it for 1 hour, 4
    hours, 1 day, 1 week or until resumed, say until when, and have a button to resume. During a
    pause neither the details nor the editor after a send nor the guide promises an update before
    its end. What they say about a running rule comes with the rules (15.2).
  - [x] The tests with rules came with 15.3a and 15.2b, those with lists with 15.7a and those with
    the buttons of a list with 15.7b.
- [x] **15.11 Low battery.** A small mark in a corner when the battery sensor of the display is at
  15 % or less. It goes away from 20 % on. It can be turned off for each display. It is ODL like
  everything else, and the editor and the Media Source show it for the linked display, so all
  pictures stay the same. A send to other displays shows the battery of each.
  - [x] **15.11a** The mark in every picture, and a command for the panel that turns it off for a
    display. Crossing 15 % or 20 % sends nothing by itself. The next update brings it.
  - [x] **15.11b** The switch in the details of the display, which also say that the battery is low,
    and a note in the editor.
- [x] **15.12 Short messages.** `opendisplay_studio.show_message` shows a text on one or more
  displays for a set time, as large as it fits. It works like an urgent rule, so the display then
  goes back to what it should show.
  - [x] **15.12a** The picture of a message. Nothing uses it yet.
  - [x] **15.12b1** A message can run and end like a rule, is known after a restart if it is still
    on the display, and is part of what comes later today. Nothing starts one yet.
  - [x] **15.12b2** A message that runs is drawn with the mark of a low battery, sent and tried
    again.
  - [x] **15.12c** The panel says "a message" wherever one can appear.
  - [x] **15.12d** The action `show_message`.

- [x] **15.13 Display health dashboard.** The tab `Displays` of the settings lists all displays
  known to Studio, even those without a schedule. Flag low batteries (15.11) and failed deliveries.
  Show battery, signal, availability and last contact where Home Assistant reports them. Mark
  missing readings as unknown. Show firmware and capabilities in the display details when available.
  - Show the scheduled dashboard, any active rule or pause and the next known change (15.8).
    Link to the schedule and send history (15.5).
  - Show the last confirmed delivery time and dashboard, with the actual picture if available.
    Show queued, dropped or failed sends separately with their reason (14.7). Never substitute
    a fresh render or claim delivery when the integration cannot confirm it.
  - Test two displays together. Queue a new picture on one, then drop it. Its last confirmed
    picture must stay in place. Pause the other and check that missing battery data raises
    no low-battery warning.
  - [x] **15.13a** What Home Assistant knows about each display, for the panel: battery and
    whether it is low (from 15 % down, until 20 %), whether it can be reached, signal and last
    contact by Bluetooth, firmware and what the display has. Unknown is told as unknown.
  - [x] **15.13b** What was confirmed, what waits and what failed, for the panel. The last send
    that is known to have arrived stays until the next one does. After a restart it is still known,
    without its picture. The overview can ask for a small copy of a sent picture. A display with a
    damaged configuration does not keep the others away.
  - [x] **15.13c** The tab in two levels: a list with one row for each display, and the details of
    one with everything about it. A single display is open at once. Studio asks before input that is
    not saved is lost. A running pause can be changed without ending it. That older pictures are
    gone is said once for the last sends.
  - [x] **15.13d** The condition in both, and a way in from the list of dashboards. Those that need
    attention come first, with the reasons. The details begin with the last confirmed picture and
    show what waits or failed apart from it.

- [ ] **15.14 Display groups and mirroring.** On the tab `Displays`, name a group of displays
  of the same size and choose one member's schedule to share. Show which displays will change
  before confirming. Each display can follow one group at a time. Leaving restores its own
  schedule. Removing a group restores every member's schedule.
  A display can join later, and a group can be renamed. Comes after phases 17, 21 and 22
  (decided by the maintainer).
  - Edit the shared schedule once for the group. A rule or a move to the next dashboard
    advances the group once. Each member uses its own rotation, margins and colors.
  - Track delivery, retries and pauses per display. A sleeping, paused or unavailable member
    never holds up the others. When it returns, send what is due now and skip missed turns.
  - Test a shared list across a restart, a paused member, a failed send and leaving the group.
    Check that a size mismatch leaves the group unchanged.
- [ ] **15.15 Copy a schedule.** Choose another display and review the changes before replacing
  its schedule. Copy the normal dashboard or list, timings, rules, refresh settings and quiet
  hours. Keep the destination's display settings, pause and delivery history. Leave the source
  untouched. The two schedules can then be edited independently.
  - Check every referenced dashboard against the destination as in 14.2. Explain any mismatch
    before changing anything. If the destination follows a group, offer to leave it as part of
    the confirmed copy. Never replace the group's schedule through a member.
  - Test cancellation, an incompatible dashboard in a rule and a successful copy. Edit the
    copy and check after a restart that only the destination follows the new times.
  - [x] **15.15a** Studio can review and make a copy, in one save. The review names every dashboard
    that does not fit, also in a rule that is off, and nothing is copied then. The destination keeps
    its shortest interval, and a copied rule uses the button of the destination.
  - [x] **15.15b** The panel shows the review and copies a schedule from the details of a display.

- [x] **15.16 Resend a picture from delivery history.** In a display's history (15.5), show
  the original picture, its time and the destination. `Resend` sends the same PNG with the
  original delivery settings, even if the dashboard or its data has changed. Never draw it
  again. Keep recent pictures in memory with a total byte limit. If a picture has expired or
  Home Assistant has restarted, explain why it cannot be resent wherever its entry remains.
  - Treat this as a manual send (14.3) to that display alone. Leave its schedule and group
    unchanged. Record a new entry with the result (14.7) and keep the original entry intact.
  - Test that changing a sensor and editing the dashboard still gives a byte-for-byte match
    on resend. Check a repeated send, a queued send, a failed send and an evicted picture.
  - [x] **15.16a** The backend: the pictures of the last 20 sends of each display, 16 MiB together.
    The last one of each display that is known to have arrived goes last. Two commands for the panel
    show a picture and send it again. A display that needs another size now is refused.
  - [x] **15.16b** Picture and "Send again" in the last sends of the panel. The dialog shows the
    picture upright and says of when it is, what became of it and what the display shows after it.

Steps 15.7–15.9 and 15.11–15.16 each bring their own tests with simulated time.

**Accepted when:** a new user chooses a display and a dashboard and the display stays up to date
with nothing else to set up; "Morning" is shown from 6:00 to 9:00; and "Laundry" is shown for
10 minutes when the washing machine finishes. Two dashboards take turns, a button of the display
goes to the next one, and only manual sends get through a pause in Studio.

---

### Phase 17 — Color and photos

How color works is in the [color spec](docs/color-spec.md). Read it before any of 17.1–17.5.

- [ ] **17.1 Prepare.** `py-opendisplay` offers `get_palette_for_display` publicly. Dithering is
  timed on available hardware, alone and together with drawing.
- [x] **17.2 Studio dithers.** One module talks to `epaper-dithering`. Each dashboard has `Use only
  native colors`, on by default. Preview, Media Source and send have the same pixels. Unless
  OpenDisplay has loaded a library from 7.1 on, below 8, Studio sends full color, as today, and
  says so.
  - [x] **17.2a-1** The module that turns a picture into native colors, and finds a fitting library.
  - [x] **17.2a-2** The renderer can do it in the same job as drawing, with dots only in photos.
  - [x] **17.2a-3** Every picture of a dashboard has native colors: preview, Media Source and send.
  - [x] **17.2a-3b** A color that the display lacks: text, icons and lines stay solid and readable,
    fills become dots, or black if they are dark.
  - [x] **17.2a-4** Messages and the card for hanging a display have them too. The time is measured.
  - [x] **17.2b** The option in the dashboard settings, free colors, and what the panel says. Another
    display keeps the colors of a dashboard.
- [x] **17.3 Dithering parts.** On, off, or the same as what it is in, for each element, Inklet and
  container. The closest setting wins, and Image elements start with it on, also with an SVG
  drawing. "Off" is the normal look: text, icons and lines are solid, light areas can have dots. The
  properties show the setting only in Advanced; the YAML tab takes it in both.
  - [x] **17.3-1** The setting in the backend and in the YAML tab.
  - [x] **17.3-2** The setting in the properties.
- [x] **17.4 Comparing.** The editor shows the picture as it is sent. A switch shows it before color
  handling and changes only the view.
- [x] **17.5 Shades made of dots.** The color picker offers them for fills, for the display of the
  dashboard.
  - [x] **17.5-1** A fill in the color of a shade has the same even dots everywhere.
  - [x] **17.5-2** The color picker offers them for the fills of elements and containers.
  - [x] **17.5-3** Also for Inklet and dashboard backgrounds and rules that set a fill.
- [x] **17.6 Uploading a photo.** From the Image element, by picker or by dropping a file. It is
  saved in Home Assistant's media folder through Home Assistant's own upload.
  - [x] **17.6a** Photos stand upright, whichever way the camera was held (EXIF), from every source
    and in dashboards that already exist.
  - [x] **17.6b** Uploading, by button and by dropping.
- [x] **17.7 Cropping.** For a photo that fills its frame, the user drags to choose which part
  stays. The choice holds when the frame changes size.
  - [x] **17.7a** The chosen part is stored and drawn, and the backend gives the dialog a small
    picture. Without a choice every picture stays as it is.
  - [x] **17.7b** The dialog in which the user chooses the part.
- [x] **17.8 Adjusting.** Brightness, contrast and color strength for each Image element.
- [x] **17.9 Pictures inside a dashboard.** A bitmap can be embedded. Studio shrinks it to the size
  it is shown at and stores it with the dashboard. It travels in the file, and is a `data:` address
  in the Code view. There is a limit for one dashboard, set after measuring how it affects saving.
  - [x] **17.9a** Stored, drawn and limited, and the backend gives the shrunk picture.
  - [x] **17.9b** The button in the editor, with what is left of the limit.
- [x] **17.10 SVG drawings.** Pasted as an element and drawn in the backend, within the
  [SVG limits](FEATURES.md#svg-limits). Compare the libraries against those limits. If none
  keeps the limits, ask the maintainers before going on.
  - [x] **17.10a** A pasted text is checked and cleaned with a list of what is allowed.
  - [x] **17.10b** A drawing becomes a picture in a short helper process.
  - [x] **17.10c** Such a drawing is shown in a dashboard, or a placeholder if it fails.
  - [x] **17.10d** The panel can ask what is wrong with a drawing and what was left out.
  - [x] **17.10e** The dialog to paste one, and the entry in the library.
- [x] **17.11 Photo frame.** An Inklet that shows a picture from a media folder and changes it daily
  or at another interval, in order or mixed. It tells 14.4 when the next one is due.
- [x] **17.12 Low contrast warnings.** Check text and icons against their backgrounds after
  color conversion for the display being previewed, including a temporary one (16.17).
  Name the element or Inklet and explain when its colors are too close or become identical.
  Let the user select it from the warning. Keep warnings out of the picture and leave the
  colors alone. Test a pair that becomes identical on monochrome, a low-contrast pair that
  stays distinct, and clear black on white. Changing displays must refresh the warnings.
  - [x] **17.12-1** The check in the backend.
  - [x] **17.12-2** The warnings in the editor and the trial of a display, with a button to select.
- [x] **17.13 Display calibration pictures.** From display settings, preview native color
  swatches, a gray ramp, solid fills, text at several sizes and an alignment grid with
  numbered edge marks. Let the user compare the grid with and without the margins (16.14)
  to see how many pixels the frame hides. Show the destination and send only on request,
  without creating or changing a dashboard. Use the same backend ODL rendering, color and
  delivery path as dashboards. Compare preview and sent pixels on monochrome and color
  displays at all four rotations, including a display with unequal margins.

**Accepted when:** a photo and a chart are on one dashboard, the photo is dithered and the chart is
not, and the display gets exactly the pixels the editor shows, in `bwr` and `spectra6`.

---

### Phase 18 — More Inklets

Finish the open steps of 9.4–9.13 here. Each Inklet follows phase 8 and the
acceptance of phase 9.

- [x] **18.1 Options that hide.** An option in `widget.yml` can name the option and the value it
  needs, and shows only then. A hidden option keeps its value.
  *Done as `showWhen`.* It names one option, with one or several values, and an option goes along
  with the one it needs. Only the panel hides. A generated test proves that no hidden option of a
  built-in changes the picture. Therefore these stay visible, because they act in other cases too:
  the place of the percentage in Battery, the unit and the decimals in Thermometer, the separator
  in Sensor card, which a tall frame draws below the name, the corners in Room status, and the
  background in Battery, Calendar, History chart, School timetable, Sun and moon and Waste
  collection.
- [x] **18.2 Attributes.** Sensor Inklets can show an attribute of an entity instead of its state,
  such as the target temperature of a thermostat.
  *Done* for the four with one value per entity: Sensor card, Sensor list, Gauge and Thermometer.
  The words are those of Home Assistant, and a number has the usual unit where Studio knows it. Web
  addresses and secrets are not shown. In `widget.yml` a parameter of a provider can now be a field
  of the pick, `"@pick.<key>"`, for every package. The charts still show only states, because Home
  Assistant keeps no statistics of attributes. An entity can be picked once in a Sensor list, so two
  of its attributes need two Inklets.
- [x] **18.3 Status strip.** The time of the last update, and the battery and signal of the
  dashboard's own display, without any setup. Values the display does not report are left out.
  *Done:* the Inklet `status-strip`, and `displayData` in `widget.yml` for every package that
  needs data about the display itself. A picture for several displays is drawn for each of them
  then, with its own battery and signal.
  A new time or signal alone sends no picture, and a new battery level does. Each picture that goes
  out has the new time and signal. A provider says with `settled` what alone is no reason to send.
- [x] **18.4 Room or person status.** Free or busy, until when, and what is next, from a calendar.
  Titles are hidden by default.
  *Done as `room-status`.* "Busy" is a filled block and "Free" an outline, so they differ without
  color. Events without a gap between them are one busy time. An event of the whole day means busy,
  as in the state of the calendar in Home Assistant. It looks at today and the next 13 days. A
  calendar that cannot be read is said to be so and never looks free.
- [x] **18.5 Day and week against the hours.** A view of the Calendar Inklet for one day or a week:
  events as blocks at their time, overlapping ones side by side, all-day events on top. The user
  sets the first and last hour. A line for the current time is off by default.
  *Done as the views `day` and `week` of `calendar`.* What lies before or after the hours is named
  or counted above and below them. Events of 24 hours or more are bars like all-day events. The
  color of a calendar is a stripe and never the ground of a text, so blocks can be read on a black
  and white display. A frame too small for the hours shows the agenda of the same days.
- [x] **18.6 Hourly weather chart.** A temperature curve with rain, from the hourly forecast.
  *Done as the Inklet `hourly-weather-chart`.* It is an Inklet of its own because a beginner sees its
  picture in the library, while a view of Weather would hide it behind an option. The rain is below
  the curve and not behind it, so both are told apart in black and white. The bars show the amount,
  or the chance of rain when the forecast has no amount, or only 0 although it may rain. An hour
  without data never looks dry.
- [x] **18.7 Long-term statistics.** The history provider also reads Home Assistant's long-term
  statistics, for charts over weeks, months and years.
  *Done as "Time shown" in the History chart:* hours as before, or the last 4 weeks, 3 months,
  12 months or 5 years. A long time has one value per day, per week for 12 months and per month for
  5 years. It is the average, or for a meter its reading at the end of the period. Amounts used come
  as bars with 18.8. An entity without statistics is named in the legend, and its recorded states
  never stand in for them. The answers are kept for 5 minutes, because Home Assistant works them out
  from every hour.
- [x] **18.8 Bar charts.** The History chart Inklet (9.10) can draw bars, such as rain or energy per
  day.
  *Done as the option "Amounts as bars".* A meter shows what it counted, and any other sensor stays
  a line over the bars, because a bar from zero says nothing about a temperature. The time of one bar
  follows "Time shown": an hour up to 48 hours, a day up to 4 weeks, a week for 3 months, a month for
  12 months and a year for 5 years. So there are never more than 48 bars per meter. The amounts are
  those of Home Assistant's statistics, for hours too, because only they count a replaced meter
  correctly. The legend says what a bar means, such as "Electricity kWh per day". The bars of up to
  four meters differ in black and white. A time without numbers has dots at zero instead of a line.
- [x] **18.9 Energy overview.** Solar, grid, battery and home, now and today. It starts with the
  sources of Home Assistant's energy dashboard.
  *Done as `energy-overview`.* It always shows the sources of the energy dashboard, so there is
  nothing to pick, and it says so when that is not set up. Its provider `home_energy` is shared, so
  other Inklets can use it. Words tell the direction of the power. The home is worked out as in
  Home Assistant, and only when everything else is known. "Today" ends with the last full hour, as
  there. The Inklet asks to be drawn again once an hour and not with each change of the power. A
  small frame leaves out today first, then the icons.
- [x] **18.10 Countdown.** Days until a date, or until the next event of a calendar.
  *Done as `countdown`.* The date is entered with Home Assistant's date picker and can repeat
  every year. A picked calendar goes before the date. Days are calendar days, so the number
  changes only at midnight. An event that is over makes room for another one of today.
- [x] **18.11 Sun and moon.** Sunrise, sunset, day length and moon phase, calculated without a web
  service.
  *(Done as `sun-and-moon`. Its provider uses the location and time zone of Home Assistant, which a
  package asks for with `homeData` in `widget.yml`. The place itself is never passed on. A day
  without a sunrise or sunset is said in words. The moon is drawn as seen from the home, so its lit
  side is mirrored in the south. Its `missing-sources` state is a home without a location.)*

**Accepted when:** the acceptance of phase 9 holds for each, and a status strip works on a new
dashboard without any setting.

---

### Phase 19 — Easier editing

Finish the open steps in phases 2, 7 and 8.5 here. Steps 19.10–19.11 are part of
[Lean Taffy](#milestone-0--lean-taffy). Step 19.9 depends on the [layout backlog](LAYOUT_BACKLOG.md).

- [x] **19.1 Select all and same size** (`match-size.ts`). `Ctrl+A` selects all, and several elements
  can get the same width or height as the first one.
- [x] **19.2 Shared settings** (`shared-fields.ts`). With several elements selected, the properties show the settings
  they share, such as color or font. Different values show as mixed. A change is one undo step.
- [x] **19.3 The value of an entity in a text.** In a Text element the user picks an entity, its
  decimals and its unit, with text before and after, and writes no template.
  - [x] **19.3a** Store, draw, export and import it. A Text element keeps it in `bindings`, beside
    its text, and has a template or a binding there, never both. A missing entity shows "—" and
    gives a warning; one without a value shows "—". The ODL tab shows the text of this moment.
  - [x] **19.3b** Choose it in the properties of a Text element (`ods-entity-field.ts`). "Show an
    entity" opens the picker, and "Write text instead" goes back to the text. `{}` starts a template
    from the entity.
- [x] **19.4 Suggestions in templates.** Entities, by name and id, are suggested while typing
  (`ods-expression-field.ts`). The field is the template editor of Home Assistant, which brings the
  suggestions. A plain text box stays where that does not load.
- [x] **19.5 The result of a template** is shown next to its field while editing, or its error. The
  backend evaluates it, as always (`evaluate_template` in `expressions.py`). It is asked for only
  while the field has the focus, before anything is stored.
- [x] **19.6 Simple rules.** Without a template: a color or the visibility depends on the state of
  an entity, such as red above 25, or shown only when the door is open. The backend evaluates a rule
  the same way as a template, and the Code view shows its result.
  - [x] **19.6a** Store, evaluate, export and import it, in `bindings`. A color has up to four
    rules and takes the first that fits. An element can be shown only in some states. Without a
    state nothing fits: the color stays the normal one, and the element is hidden. The properties
    say that a field depends on an entity, and can remove it.
  - [x] **19.6b** Choose the entity and the rules in the properties, for each color and for the
    visibility (`ods-rules-field.ts`). Nothing is stored before a rule has a value. The editor sorts
    neighboring limits when one of them changes. Basic can only show and remove a condition.
- [x] **19.7 Turning Inklets and containers.** With everything in them, in the Advanced editor, by
  90, 180 or 270 degrees. A button turns by 90 degrees and dragging stops at quarter turns. The
  renderer turns each element about the center of its own ink, or about a `pivot` that it is given.
  Other angles are not built (decided by the maintainer).
  - [x] **19.7a** Quarter turns in the backend, in seven parts. With the last one, `rotation` can be
    set in the YAML tab.
    - [x] **a** Elements at a quarter turn are sharp, also in existing dashboards and in Inklets.
    - [x] **b** The arithmetic of a quarter turn.
    - [x] **c** Draw what is in a turned Inklet or container.
    - [x] **d** Elements with an angle of their own inside something turned.
    - [x] **e** The Code view of turned things.
    - [x] **f** Converting an Inklet, and groups on a smaller display, keep the turn.
    - [x] **g** Check and store `rotation`, once the editor shows turned things right (19.7b).
  - [x] **19.7b** Button, handle and snapping.
    - [x] **b1** The arithmetic of turned places in the panel.
    - [x] **b2** Show turned things where they are.
    - [x] **b3** Rules that stay: placement, sizes, scaling, grouping and numbers.
    - [x] **b4** Move and align a turned thing as it is seen.
    - [x] **b5** Lock what is not ready, and say why.
    - [x] **b6** The button, and "Rotation" in the properties.
    - [x] **b7** The round handle, with quarter turns to snap to.
  - [x] **19.7c** Resizing and editing inside.
    - [x] **c1** Resize what is turned by its squares.
    - [x] **c2** Move, align and resize inside something turned.
    - [x] **c3** The calculation for another container.
    - [x] **c4** Take elements out of something turned, and put them into it. What was there before
      keeps its look. A new element is turned with the container (decided by the maintainer).
    - [x] **c5** Copy, paste, ungroup, templates and files there.
- [x] **19.8 Text that shrinks to fit a box.** Use the text fitting from L1
  (`TextFitter.fit` with `min_size`).
  - [x] **a** Fit, draw and export it. `fit_height` in the YAML tab gives a Text a box, as wide as
    its `max_width`. `size` is then the largest size and `min_size` the smallest.
  - [x] **b** In automatic layouts: the box is the size it asks for, and it shrinks to its frame.
  - [x] **c** Show and resize the box in the editor.
  - [x] **d** The switch and its fields in the properties.
- [ ] **19.9 Your own look.** Colors, font and spacing saved under a name and used on other
  dashboards. Waits for [styles and presets](LAYOUT_BACKLOG.md#step-4-styles-and-responsive-variants).

**Accepted when:** a text with a sensor value that turns red above 25 is made without writing a
template, and an Inklet turned by 90 degrees has the same pixels in the preview and on the display.

---

### Phase 20 — Everyone's Inklets

In Studio, choose a ready-made Inklet, place it and configure its sources and options.
Authors create packages outside the visual editor with the SDK and devkit. Anyone can
make Inklets, and every package uses the same contract (`VISION.md`, V3). Finish 8.3.4,
10.3 and 10.4 first.

- [x] **20.1 Upload and confirm installation.** In Settings, read the uploaded manifest as
  data only. Show the name, version and declared author, or “Author not provided” if absent.
  Identify any package it would replace and explain that its Python code runs with
  Home Assistant's permissions.
  Require explicit administrator confirmation for that exact upload before installation,
  replacement, import or execution. A changed upload requires fresh confirmation.
  Refuse an upload that needs a newer Studio (20.2) before it replaces the installed package.
  - Test a new package without an author and an update. Both require confirmation.
    Cancel, dismiss or submit an invalid manifest and
    verify that the installed catalog stays unchanged and no uploaded code runs. Confirm
    a valid upload and check that it becomes available through the normal loader.
  - [x] **20.1a** One catalog: reloads wait for each other, every open panel hears of them, and the
    code of a package stays in its folder.
  - [x] **20.1b** Read an upload as data and report on it. It runs, writes and installs nothing.
  - [x] **20.1c** Install, replace and remove, after a trial beside the installed packages.
  - [x] **20.1d** Add, confirm and remove in Settings.
- [x] **20.2 The Studio version an Inklet needs.** `widget.yml` can name the oldest one. If Studio
  is older, the package is reported and skipped, with the version it needs.
  *Done* as `minStudioVersion`. It is checked before the rest of the manifest and before any code
  runs.
- [x] **20.3 One command to check an Inklet.** `widget_devkit check` draws every state at every size
  and reports errors, cut-off text, drawing outside the frame and missing translations.
  *Done.* The command checks all 16 sizes from minimum to default, the large size and every
  size in `preview.yml`. Each problem names the affected states, sizes and languages.
  The built-in tests sample nine grid sizes as in milestone 0 and keep all extra sizes.
  They check the full grid for states in `scripts/widget_devkit/known_defects.py` and states
  with identical inputs. Step 9.14 cleared the list of defects.
- [x] **20.4 Inklets from other integrations.** An integration can offer a folder of packages
  through Home Assistant's integration platforms. They have the same format and loader, appear in
  the library by themselves, are updated with that integration, and go away with it; their items
  then show the placeholder of a missing package.
  - [x] **20.4a** The hook for integrations: their packages come, go and win an ID by fixed rules, and
    one that does not load is reported and skipped.
  - [x] **20.4b** Settings says where an Inklet comes from; an example integration and a guide for
    authors.
  - [x] **20.4c** Before a release: a mistake in one Inklet cannot stop the others. A migration that
    hangs, a text that cannot be sent and a file that is no regular file stay the problem of that
    package.
- [ ] **20.5 More languages for Inklets.** People who speak them add them. The list is agreed when
  this step starts.

**Accepted when:** an example integration outside this repository supplies an Inklet that no one can
tell from a built-in one, and `widget_devkit check` finds a text that is cut off.

---

### Phase 21 — Touch and slideshow

Touch needs an OpenDisplay integration that reports it; the one from HACS does.

- [x] **21.1 Touch areas.** An element, Inklet or container can be marked as a touch area with a
  name. A tap on it can start a rule (15.2), and is an event for Home Assistant automations. Areas
  are at least as large as a fingertip on that display.
  - [x] **21.1a** The mark is stored, and each picture knows where its areas are seen, also in
    something turned, and how far a finger reaches around them.
  - [x] **21.1b** The section "Touch" in the inspector marks an element, Inklet or container and
    names it. The canvas shows the areas while one is selected or the pointer is on the section, and
    with "Show touch areas" at all times. The debug grid is not offered: it only helps to place
    other elements.
- [x] **21.2 Taps on an outdated picture do nothing.** Studio knows which picture a display shows,
  and uses the areas of that one. While a new picture is on its way, taps are ignored. 21.1 is not
  released without this.
  - [x] **21.2a** From a point on the glass to the touch area there, at every rotation and with
    margins, and only if it is certain which picture the display shows.
  - [x] **21.2b** The touch areas of the picture on each display are stored, so that taps also count
    after a restart of Home Assistant.
- [x] **21.3 Swipes.** Studio recognizes left, right, up and down from touch down, move and up. A
  swipe can start a rule, such as the next dashboard.
  - [x] **21.3a** Each display with touch has an event entity in Home Assistant. It tells once of
    each tap on a touch area, by its name, and of each swipe. Both can start a
    rule through a trigger of Home Assistant.
  - [x] **21.3b** "A touch area" and "A swipe" stand beside "A button on this display" when a rule
    is made. "Make a rule for it" at a touch area in the editor opens a new rule with it. With a
    list, a swipe to the left proposes the next dashboard, and to the right the previous one. A
    rule names a touch area that no dashboard for its display has any more.
- [ ] **21.4 Slideshow.** Several pictures, dashboards or photos, are loaded into the flash memory
  of a display in one go, in the order the user chooses. The display then moves through them by
  itself, with a button or on a timer. Starts when released firmware and OpenDisplay actions for it
  exist.

**Accepted when:** a tap on an area and a swipe each change the dashboard of a real display, and a
tap during a refresh does nothing.

---

### Phase 22 — AI assistants

Optional and off by default. Studio has no AI, keys or cloud service of its own, and everything
works without it.

- [x] **22.1 Proposing dashboards.** Through Home Assistant's AI tools, list and read
  dashboards, list Inklets and displays, find the entities that are shared with
  assistants, and propose a new dashboard or changes to an existing one. Check proposals
  with the editor's validation and report warnings and element positions. Apply the
  address review in 16.3 before fetching external content, including during checks and
  previews. Only the user can approve those requests.
  - A proposal stays separate from the working copy and saved dashboard. The tools cannot
    approve proposals, save, delete, send, change Ready status or modify schedules.
  - *Done (22.1a):* the backend can draw a dashboard without loading its web addresses, for
    the review of a proposal, and without anything of the home, for the check that an assistant is
    told about. In the review, a camera or image entity of Home Assistant may still fetch its
    picture from the web by itself.
  - *Done (22.1b):* the switch for AI assistants under "Configure" of the integration, off by
    default. While it is on, signed-in administrators can ask an assistant which displays and
    dashboards there are. The overview of Studio's settings says whether it is on, with a link to
    the page of the integration.
  - *Done (22.1c):* an assistant can read a dashboard as it is saved, with its texts, its
    templates and the ids of the entities in it, shared with assistants or not. Studio leaves out
    live values and pictures, and hides addresses, passwords and tokens that it recognizes. It can
    also ask which Inklets and primitives there are and what each can be set to, and find the
    entities that are shared with assistants, without their values. It is told how a dashboard is
    written, with the limits of the validators.
  - *Done (22.1d):* an assistant can propose a new dashboard, or changes to a saved one as small
    operations. It writes YAML, which is read as in the editor. Entities that are new in it have to
    be shared with assistants, and the assistant hears of errors, warnings and positions. Proposals
    wait in memory for the user, apart from the dashboards, for 7 days or until
    a restart, and are forgotten when the switch goes off.
- [x] **22.2 Reviewing changes.** Show the proposed changes in Studio with Apply and Discard.
  Applying edits the working copy in one undo step and saves nothing. If the working copy or
  saved version changed since the proposal, preserve both and require a fresh review against
  the latest edits. Offer a separate Draft to avoid overwriting work. A separate Draft and a
  new dashboard are stored as a Draft at once, like an import.
  - Only an explicit user save publishes edits to a Ready dashboard. Before saving, name
    affected schedules and explain that the Media Source will change. Check for conflicts
    (13.7) and mark saved assistant changes in version history (13.8).

**Accepted when:** an assistant proposes a dashboard from one sentence and the user can
review it as a Draft. With a scheduled Ready dashboard and fixed data, trigger a refresh
and fetch the Media Source while changes are pending, discarded or applied but unsaved.
Both still show the saved picture. Test undo, concurrent edits and a user save that makes
the approved version visible on the next refresh.

**Milestone complete when** the remaining phases meet their acceptance criteria and the
milestone 2 workflow still works with advanced options left at their defaults. Record any
steps waiting on upstream support or a layout decision separately and leave them unchecked.

---

## Deviations from LVGL (deliberate)

| LVGL behaviour | Ours | Why |
|---|---|---|
| Dark hard-coded theme | HA theme tokens | Panel lives inside HA and follows the user's theme |
| Widgets cannot be rotated | Inklets and containers turn by 90, 180 and 270 degrees with everything in them (19.7) | A display often hangs upright, and a turned column or sign is common there |
| Children clipped to parent | Not clipped; warning badge | ODL has no clipping |
| Tree re-parent resets position to 0,0 | Preserve the resolved frame in an absolute parent. Insert in document order in an automatic parent (L5.2). The angle on the display stays the same too, so an element gets another angle of its own when it goes into or out of something turned (19.7c). | Automatic layout determines final coordinates. |
| The last sibling is on top of the tree | In an automatic container the first element is on top of the tree. Up and Left move an element earlier, Down and Right later (L5.2a). Everywhere else the last sibling stays on top. | There the order is the place, and the tree reads like the picture |
| Reparent to Root inserts at index 0 | Inserted after former parent | Keeps z-order predictable |
| Import and export YAML (`Ctrl+I`, `Ctrl+E`) | Header buttons for dashboard JSON (phase 11) and YAML (19.10). `Ctrl+E` opens read-only ODL | The YAML tab applies dashboard edits explicitly (19.11). Flat ODL loses layout instructions. |
| Preview mode (`Ctrl+P`) | — | The canvas already is the rendered preview |
| Styles/states, Tabview, Tileview, several screens | — | No ODL equivalent |
| Size badge says `auto` for an intrinsic size | Always the measured pixel size (`W × H`) | The backend measures every element; the real size is more useful than `auto` |
| Elements are at least 10 px | The smallest size depends on the type (a rectangle may be 1 px, a QR code a module) | ODL drawings use 1 px dividers and the renderer sizes text and codes itself |
| Header of 48 px with buttons of 25 px | The height and buttons of Home Assistant (2.1) | Studio lines up with the sidebar, and larger buttons are easier to press |
| Tab row, floating toolbar, info button and list of undo steps at the canvas | One toolbar, and none of the others (2.3) | One dashboard is open at a time. Undo has its buttons, and earlier versions are kept (13.10) |
| Properties have icons on the sections, a `Hidden` switch and `Visibility` as the last section | No icons and no switch. The visibility is the last field of `Layout` (2.5) | The tree, the context menu and the keyboard hide elements |
| Strips along the edges resize too | Only the eight squares (2.7). On a small element they reach less far inside or stand outside its frame | Small elements must stay movable. The size can also be typed |
| One finger pans | It moves an element only when that is selected, and the view everywhere else (2.10) | A finger has to do both, and a full display has no empty place to move the view from |
| Side panels become rails in a small window | One bar with tabs at the bottom opens them (7.2) | The canvas keeps the full width, and all panels open in the same way |
| Shift+arrow nudges 10 px | Nudges by the dashboard snap size | Consistent with snap setting |
| A drop from the library puts the top-left corner at the drop point | The middle of the element | The user points at the space to fill and need not know the size of the element first |
| Fixed 5 px grid | Grid step is the dashboard `snapSize`; all other thresholds as measured | Displays differ in resolution; user already sets snap size |
| No columns to snap to | Edges go to the columns and rows of a dashboard from 8 px away. `Shift` + arrow goes to the next one and stops at the last (9.13e) | Things line up without calculating, as in the mockups of the community |
| — (not an LVGL matter) | Document `schemaVersion` stays 1 and shape changes ship without migrations until the first public release of the dashboard model | Pre-release; the model changes shape every phase (flat list → tree → containers) |
| One field holds either a literal or an expression | Item `expressions` map beside the literals | Literals keep their shape (typed TS/Python, `ha-form`), switching the `{}` toggle off restores the value without loss |
| — (not an LVGL matter) | A dashboard has a `mode`; a basic one is a grid of regions with a widget in each, edited in its own editor | A simpler way to make a screen for those who do not need free placement; a basic dashboard can only be copied as an advanced one |
