# Lean Taffy integration and coordination

**Scope frozen on 23 December 2026.** The [steps](#steps) define the first release.
New requests go in the [layout backlog](LAYOUT_BACKLOG.md). Only a [roadmap](ROADMAP.md)
step authorises implementation. Lean Taffy comes first in
[milestone 0](ROADMAP.md#milestone-0--lean-taffy), including R 13.1 after L0.3.
The first dashboard and automatic refresh must work with today’s layout.

See the [roadmap review status](ROADMAP.md#lean-taffy-review-status) for pending decisions.

## Release scope

Give dashboard authors three automatic layouts in Advanced. Arrange ready-made Inklets
in a row or column, align them in a Grid or pack different heights into Masonry. Keep
the visual controls small and round-trip the complete supported dashboard in YAML and
JSON. Basic, existing absolute layouts and older Inklet packages keep working unchanged.

Media Source must preserve legacy dashboard output with the required Studio dependency.

## Repository ownership

Coordinate work here on `studio_v2`. Keep the release order, effort estimates, integration
checks and [cross-repository backlog](LAYOUT_BACKLOG.md) in Studio.

| Repository | Responsibility |
|---|---|
| [Studio fork](https://github.com/davelee98/OpenDisplay-Studio-Integration/tree/studio_v2) | Dashboard schema, editor, Inklet frames, Home Assistant and end-to-end tests |
| [odl-layout](https://github.com/OpenDisplay/odl-layout/tree/studio_v2) | Layout properties, measurement, geometry and diagnostics |
| [odl-taffy](https://github.com/OpenDisplay/odl-taffy) | Taffy binding, native wheels and their independent release |
| [odl-renderer](https://github.com/OpenDisplay/odl-renderer/tree/studio_v2) | Text metrics, ODL primitives and drawing |

Use the [engine specification][engine] for reusable behavior. Studio validates dashboard
fields and maps supported properties into that API. The [engine backlog][future] describes
deferred behavior. Only the [Studio roadmap](ROADMAP.md#milestone-0--lean-taffy) sets
the order for this integration.

For each change that crosses repositories, record the tested revisions together.
Check renderer metrics against drawn text, run the layout fixtures with those metrics,
then test Studio with the matching packages. Use published package versions for release.
The shared branch name does not change installed dependencies.

[engine]: https://github.com/OpenDisplay/odl-layout/blob/studio_v2/LAYOUT.md
[future]: https://github.com/OpenDisplay/odl-layout/blob/studio_v2/LAYOUT_BACKLOG.md

- [Requirements](#requirements)
- [Where we start](#where-we-start)
- [Inklet design](#inklet-design)
- [Steps and effort](#steps)
- [Visual editor subset](#step-5-studio-editor)
- [Design](#design)
- [Binding contract](https://github.com/OpenDisplay/odl-layout/blob/studio_v2/LAYOUT.md#binding-contract)
- [Packaging, testing and performance](#packaging-testing-and-performance)
- [Risks](#risks)

## Requirements

### Architecture

```
dashboard → validation → expressions and data → layout → absolute ODL
          → odl-renderer → crop editor margin → display colors → rotate → PNG → Media Source
```

The image source is Studio's existing Media Source,
`media-source://opendisplay_studio/<dashboard-id>`. Everything runs inside the Home Assistant
process. There is no browser, app, extra service or cloud step, and no firmware change.
Preview, Media Source and sends share this path. Only `box` uses Taffy for layout. Color conversion
follows phase 17 when available. The editor keeps the extra undithered margin for editing.

### Resource limits

- Provide ready-made wheels for supported Home Assistant platforms, including aarch64.
- Run layout, drawing, color conversion and PNG encoding in workers under the shared
  two-job limit (L3). Add scheduled work in R 15.1. Release slots during provider I/O.
- Keep the layout engine and its text cache below 32 MB of additional memory.
  Measure whole-process memory separately.

Test on available hardware. The [Green compatibility check](#how-to-test-on-a-green)
is advisory and comes at the end of the roadmap.

## Where we start

Versions read: Studio 0.3.0, `odl-layout` 0.1.2 (Studio pins 0.1.1), `odl-renderer` 0.5.19
(Studio requires `>=0.5.13`).

The [Studio inventory](docs/studio-functionality.md) covers the current editors and delivery path.
Studio has three layout systems. Containers in the advanced editor are absolute only. A basic
dashboard is a grid of equal cells (`sdk/layout.py`). `odl-layout` is the only engine that
sizes things to their content, and only Inklet code reaches it, through `sdk.compose`.

The existing implementation has the following limitations. Some need later work.

1. `sdk/typeface.py` sets the Inklet's font on `children` but skips the `items` of a `list`.
2. Studio pins `odl-layout` 0.1.1, so it has no overflow report, row spans or readable-text
   floor.
3. Studio reports overflow only for what `sdk.compose` places. For other elements,
   `widget_fit.py` checks only the anchor point.
4. `sdk/layout.py` and `odl-layout` compute the same grid with different rounding.
5. Text is measured in three places. In a test render, three lines at 20 px drew 7 px higher
   with `parse_colors` than without.
6. With `max_width` set, the renderer removes the line breaks the user typed.
7. ODL has no clipping.

## Inklet design

Most dashboards use ready-made Inklets. Pick one from the library, connect its sources,
set the options its package exposes and place or resize it. An Inklet stays a single item.
Its package owns the internal layout, data providers and drawing. The same rules apply to
built-in, user and third-party packages. Authors use the [SDK](docs/widget-sdk.md) and
devkit outside the visual editor. Dashboard YAML references an Inklet and its settings.
It cannot define a new package.

In an automatic layout, resolve each dimension from an explicit dashboard rule,
then the parent allocation, then the package's `layout.defaultSize`. Apply the dashboard
constraints and aspect ratio. The package's `layout.minSize` is advisory. Warn by
item name and let the Inklet adapt inside its assigned frame.
No new package fields or measurement callbacks are required. For example, a Weather
Inklet in a 396 px Masonry column with automatic height uses its default height of
200 px. Changing the forecast alone leaves the frame at 396 × 200 px.

When adding an Inklet to an automatic layout, save its package defaults in the dashboard
as `widget.fallbackSize` (G21). If the package disappears, its placeholder uses those
defaults only on unresolved axes. Without saved defaults, use 100 px per unresolved
axis. The example keeps its 396 px column width in either case. Reinstalling the
package restores its own sizing rules.

L3.4 checks with `odl-layout` `3f29cf8` and `odl-renderer` `b045241` passed for
package removal and return in all three modes, JSON and YAML round trips, and
the pixels of `sdk.fit_exact_text` in two fonts.

Converting an Inklet to elements (R 8.5.4, in its context menu) makes a static dashboard snapshot.
It leaves the package untouched. The group takes the place of the Inklet in its layout. A layout asks an Inklet
for the default size of its package and a group for its stored size, and only an Inklet shrinks
below that without a rule. So the group stores the size or the rules with which the layout gives
every element the same frame as before. If there are none, the Inklet is not converted.

## Steps

Keep step numbers stable. After the engine, integrate the dashboard compiler and Inklet
frames so YAML Apply can show a real backend preview. Deliver files and the YAML tab
before the new visual controls in L5. R 19.8 still depends on L1.

Follow the five checkpoints in [milestone 0](ROADMAP.md#milestone-0--lean-taffy).
The estimates cover work across all four repositories, including dashboard preservation
and file import prerequisites.

| Stage | Roadmap steps | Developer days |
|---|---|---:|
| 1. Foundation | L0.1–L0.3, R 13.1 | 7–12 |
| 2. Layout engine | L1.1–L1.2, L2, L3.1–L3.3a | 21–30 |
| 3. Compiler, YAML and portability | L3.3b, L3.4–L3.5, R 16.1–16.4, R 19.10–19.11 | 19–31 |
| 4. Visual layout editing | L5.1–L5.2 | 7–10 |
| 5. Release verification | L6.0–L6.2 | 6–9 |
| **Total** | **Milestone 0** | **60–92** |

Plan for **75 developer days**, with contingency up to **100 days total**.
The range excludes upstream review delays and deferred enhancements. Follow the
[G24 checkpoint review](ROADMAP.md#milestone-0--lean-taffy) to record actual effort,
update the forecast and review scope if the total exceeds 100 developer days.
Test each change as it lands.

### Step 0: agree and prepare

- [ ] Set up local development and Studio-owned integration CI following L0.1–L0.3.
      Use matching development revisions on `studio_v2` and check legacy dashboards
      on every combined run (G25). Keep normal validation on `main`. Isolate the
      L0.2a baseline comparison and L6 release checks from development testing.
- [ ] Confirm maintainer acceptance of the [packaging decision](#packaging).
- [x] Follow L0.2b to build and test prototype wheels on the L0.2 platform matrix.
- [x] Record cold and warm [baseline results](#baseline-before-the-native-engine).
- [ ] Verify text metrics in L1 and the full [layout memory budget](#resource-limits)
      with the completed binding and cache in L6.
- [ ] Freeze inputs for the three [acceptance dashboards](#acceptance-dashboards).
      Test new layouts separately in L3.
- [x] Compare renderer 0.5.13 with 0.5.19 on Linux and Windows and approve the baseline
      before integration CI (L0.2a).

### Step 1: text

- [x] Follow L1.1–L1.2 in the [roadmap](ROADMAP.md#milestone-0--lean-taffy).
      `TextFitter` in `exact_text.py` measures and fits text with the fonts and settings it
      is drawn with. `odl-layout` fits and caches the measurements. It is used for text with
      several lines at a top or bottom anchor, which could not be drawn before. All other
      text keeps its legacy pixels and box. Fit warnings name the item.
      Automatic layouts use it in L3.3b and Inklets in L3.4. R 19.8 adds the standalone
      Text control later.

### Step 2: warnings

- [x] Follow [L2](ROADMAP.md#milestone-0--lean-taffy) for structured warnings and
      delivery rules. Preserve existing Inklet filtering and legacy layout output.
      For example, when Calendar needs 184 px of height in a 160 px frame, report
      24 px of vertical overflow by name. Omit unavailable measurements.
- [x] With automatic containers in L3, warn about their overflow in the same way. Keep
      overflowing children visible. Only the display edge crops the delivered picture.
      Show overhang in the editor margin.

### Step 3: layout

- [x] For L3.1, use the [versioned schema resources][engine] from the selected
      `odl-layout` wheel. Generate and commit Studio's TypeScript types and validation
      metadata at build time. Check for stale output in CI. Studio owns the visual
      subset and versions its dashboard format independently.
- [x] Integrate the [engine specification][engine] through `odl-layout`. Map opt-in
      `box` containers to Flexbox, Grid and vertical Masonry. Validate the supported
      properties in Python and TypeScript. Keep the original rules in the dashboard.
- [x] Resolve nested frames before drawing. Preserve template-driven geometry.
      Reject incompatible placement changes with an item and field error.
- [x] Resolve visibility before measuring automatic layouts (L3.3b, G18). Reflow
      visible siblings when a child hides or returns. Keep collapsed subtrees in the
      editor tree without canvas bounds. To reserve space, keep an explicitly sized
      wrapper visible and hide its contents.
- [x] Preserve zero-area automatic placements in `itemBounds` and the tree (L3.3b, G28).
      Skip their own drawing and canvas interaction, warn by name and allow delivery.
      Restore normal behavior when the frame regains positive width and height.
- [x] Return stable ids, resolved frames in `itemBounds` and warnings through the existing
      backend path. Preserve the tree limits and hidden subtrees from R 1.5.
      Use the allocated frame for Inklets. Keep unsupported primitives in absolute mode.
      Preserve Basic grid rounding and the existing algorithms for legacy dashboards.

### Layout rules in the dashboard

An item keeps its authored rules in one optional object, `layoutRules`. Every property in
it has the name, values and default of the [engine property][engine] and is passed on
unchanged. The document stores the rules as written, without adding defaults, and never
stores a frame the engine calculated. The YAML below shows the same document that Studio
stores as JSON.

```yaml
- kind: container
  name: Sensors
  x: 0
  y: 0
  width: 400
  height: 200
  layoutRules: { display: grid, columns: 3, gap: 8 }
  children:
    - kind: container
      name: Outside
      layoutRules: { display: flex, direction: column, span: 2 }
      # position, size and children as in any container
```

| Studio item | `layoutRules` | Engine |
|---|---|---|
| Container that arranges its children | `display` and the container properties | `box` |
| Any item directly inside one | The child properties of that container's `display` | Child of the `box` |
| Automatic container inside another | Both together | Nested `box` |
| Absolute container inside an automatic one | Child properties, no `display` | Child. Its contents keep their coordinates relative to it |
| Any item of an absolute layout | None, and rules without a `display` are an error | Not passed on |

- `x`, `y`, `width` and `height` of the outermost automatic container place it on the display.
  Its `width` and `height` are the size passed to `resolve_layout()`. It cannot have `w`,
  `h`, `min_w`, `min_h`, `max_w`, `max_h` or `aspect_ratio`, because two sizes would
  contradict each other. An automatic container inside an absolute one is an outermost one
  too, also when that absolute container is itself in an automatic one.
- A container directly on the display that is no group can have `fillsWidth` and `fillsHeight`
  (R 16.18). Validation then sets `x` and `width`, or `y` and `height`, to the display inside its
  outer padding, before anything is arranged. The engine gets plain numbers.
- The stored position of an item inside an automatic container (`frame`, `x`, `x_start` and
  so on) is kept, but places nothing. Set a size with `w` and `h`. Without them, an absolute
  container uses its stored `width` and `height`, an Image its `xsize` and `ysize`, and a
  Circle or Arc its radius. An Inklet uses its [package or saved size](#inklet-design)
  and can shrink to any size.
- `widget.layout.padding` stays the space inside an Inklet's frame. `layoutRules.padding` is
  only for containers that arrange. The `layout` of a Basic dashboard is unrelated.
- Rules hold literal values. Templates in them are rejected.
- A group (`grouped: true`) cannot have a `display`. It is the bounding box of its members, so
  it has no space to arrange them in. Like any item, it can be placed in an automatic container.

An error names the item and field, such as `Sensors.layoutRules.columns is required with
display: grid`. The checks are in [`layout_rules.py`][rules].

**Generated files.** `python -m scripts.layout_schema` reads the schema of the installed
`odl-layout`. It writes `layout_schema.json` for the Python validation and
`frontend-src/src/layout-schema.ts` with the types, both with the layout schema version.
Studio needs only these files at runtime. With `--check` the command writes nothing and fails
on stale files, another schema version or a schema change it does not support. A test runs
the check when the installed library has the schema and is skipped otherwise. The released
0.1.1 has none.

**In the editor.** The properties panel changes how an automatic container arranges its
elements (L5.1a), the place and size of the outermost one, and the size of the elements
(L5.1b), and makes an absolute container automatic and back (L5.1c). The commands, the keyboard
and the tree change which elements an automatic container has, and their order (L5.2a,
`automatic-children.ts`). The first element is on top in the tree there, because the order is
the place. An element that comes in keeps its rules if it was in an automatic container, except
those that the new layout does not have. Otherwise it gets the size it was drawn with, and a
new Inklet the size of its package. An element that goes out to an absolute parent keeps the
frame that the backend gave it, as far as a stored place may be from the display. That frame is
relative to the new parent, which can shift itself if it is in the same layout and the gap
closes. A move and a paste ask first if they would drop a rule that only YAML can write.
The canvas makes the same moves as the tree, with one element at a time (L5.2b,
`drop-place.ts`). An element that a layout has placed stays there during the drag. Its outline
follows the pointer, and a marker shows the place it would get. `insertion-slot.ts` works the
places out from the frames of the last picture and the rules of the container. A test compares
them with the frames of the engine. While a new picture is on its way, there is no marker, and a
drag that is still held gets it with the picture. A drop on the layout or out of it changes
nothing then and says that the picture is late, or that it could not be drawn, which asks for it
again. One from the library goes to the end, and screen readers hear its place. The 8 screen pixels
at the sides of a nested container belong to the layout around it. An element dragged out keeps
its frame, moved by as much as the pointer. The outermost automatic container, and an absolute
one around it, move live with everything in them. Everything that a drag does with the place of an
element, the keyboard can do too, with the keys of L5.2a and cut and paste. The size is a field in
the properties. Inklet settings, visibility and names stay editable. An element without a frame can
still be selected, moved, copied and deleted in the tree. A zero-sized placement has a frame and
keeps the same protections as any other placed element.

An element of a layout has a handle on the right for its `w` and one at the bottom for its `h`
(L5.2c, `layout-resize.ts`). In Masonry, where the columns decide the width, there is only the one
at the bottom. There is none along a row or column for an element with `grow`. A text, an icon, a QR
code, a line and a polygon have none, because another frame does not make them larger or smaller:
a text wraps in it, and the others are drawn as before. During the drag only the outline and the
size on it change, without snapping, and no farther than the `min_*` and `max_*` of the element
allow. Only a percentage for the height in a Grid does not stop the drag, because nobody knows there
what it is a share of. Then the size is written in whole pixels, also in place of a percentage. It
starts from the frame of the last picture. While a new picture is on its way, the outline waits for
it; an element that is let go before that keeps its size, and Studio says why, as after a drop. The
edge does not stay under the pointer after the drag if the layout centers the element or puts it at
the end.

A size in pixels that is set by hand along a row or a column, with the handle or in the properties,
holds in one that is too full. For that, `shrink: 0` is written beside it, which YAML and an export
show, and an authored `shrink` is replaced. The others give way, and if none can, the elements run
past the edge. Auto and a percentage remove the `shrink: 0`. So does another direction or layout
of the container, and a move or a paste into a container with another one, because it would hold the
other side there. The properties list it as set in YAML only without such a size
(`setRuleByHand` in `layout-controls.ts`).

The outermost automatic container has all handles, and its elements are arranged again after the
drag. One with the full width or height has none on that side, and is moved only along the other.
Another exception is one in an absolute container that a layout has placed: it has no handles, and
its size is changed in the properties. A group scales the box of an automatic container in it, but
not its rules and elements. The handles of a group that a layout has placed change only its box, and
what is in it stays as it is.

The panel sets one rule at a time and leaves the others as they were written. Choosing the
value that applies anyway, or emptying a field, removes the rule. Only Columns, which a Grid
and a Masonry need, goes back to 2 instead. Two things are named as custom: a value that a
control cannot show, such as `columns: [2fr, 1fr]` or a `padding` per side, and a rule without
a control, such as `rows`, `aspect_ratio` or a `grow` other than 0 and 1. A button beside each
replaces or removes it. Another layout keeps the gaps, the padding and the sizes, and asks
first if it would drop a custom setting of the container or of an element in it
(`layout-controls.ts`).

An element directly in an automatic container shows its place inside it, which cannot be typed.
Its width, height and their limits are Auto, pixels or a percentage. Auto shows the size of the
last preview, and there is a button back to it. Another unit starts from about the size the
element asks for, or has with Auto. 100 % is the inside of a row or column, the cells in a Grid
and the column in Masonry. Where that is not known, as in columns of unequal width and for a
height in a Grid, another unit starts from 100 %. An Inklet and an image can get at most twice
the display in pixels; a larger size from YAML stays until it is edited. The switch "Fill the
rest" is `grow: 1`, and off is no `grow` or 0. The panel keeps the fields that still matter,
such as a font size, an anchor or the inner padding of an Inklet, and hides coordinates, points
and `rotation`. Elements in an absolute container inside an automatic one are read-only except
for their looks (`size-rules.ts`).

Every container except a group has the choice Layout. A new row, column, grid or masonry starts
with a gap and a padding of 8. Its elements are sorted as they lie on the display, from left to
right in a row, from top to bottom in a column and line by line otherwise. Inklets, rectangles,
ellipses, progress bars, plots and containers with a layout get their drawn size as `w` and `h`,
in a Grid or Masonry only `h`; everything else is Auto (`becoming-automatic.ts`). The places
come from a picture of the dashboard as it is, which is drawn first if needed. If an element
cannot be arranged, nothing changes and the panel names it and the reason.

Back to Absolute, the command `free_container` returns the container with its elements stored
where they are, as far as that is possible (`absolute_layout.py`). It never saves. A text gets a
`max_width` only if its frame wraps or cuts it. The backend finds that width, the position and if
needed another anchor by drawing the text and comparing the pixels (`stored_look.py`). It looks
up to 40 pixels around the width of the frame, for all texts together at most 500 times. After
that it only tries the text's own width, none and that of the frame. The value beside an
expression stays as it is, because the expression still decides. A percentage in a progress bar
is turned off if the renderer would fail on it in the bar that is stored. The settings of a plot
always stay.

At the end the whole dashboard is arranged again with the stored result. Every element whose
frame, content or pixels are not the same is named in a note, which stays until the user closes
it, makes another layout change, undoes this one or leaves the dashboard. These are mostly texts
with several colors, some multiline texts, elements in a frame of a few pixels, and containers
that share an odd number of pixels in another way. A plot is named when its frame had no room for
its labels, axes or borders, because its history is not loaded for this. A primitive without room was not drawn; it
keeps its stored size, goes to its frame and is named. An Inklet and a container take the frame,
with at least one pixel for each side. A hidden element keeps its stored place.

The L3.5 editor tests use the Studio preview harness. They check that JSON import,
editing an Inklet, undo, redo, saving and reopening preserve the layout rules and
the Inklet's saved size in exported YAML. The backend and library pins are unchanged.

### From rules to frames

[`automatic_layout.py`](custom_components/opendisplay_studio/automatic_layout.py) runs after
the templates are evaluated and the data is loaded, and before anything is drawn. Every
outermost automatic container is one call of `resolve_layout()`. The result is a copy of the
item tree in which each item has a position and a size, so the rest of the compiler, the
Media Source and sending treat it like an absolute layout. A dashboard without automatic
containers skips this step.

- **Hidden items** take no space, whether by their switch or by `visible`. They and what is
  in them have no `itemBounds` and are not in the ODL tab. This also goes for the items of an
  absolute container inside an automatic one. A hidden outermost container keeps its own
  bounds, as in an absolute layout (R 1.5).
- **Empty frames**, with a width or height of 0, are in `itemBounds` and give a warning for
  each side. The item draws nothing, not even a placeholder. The elements in an empty
  container are still drawn.
- **Warnings** name the item, the side and the missing pixels: `text_overflow` for text and
  `content_overflow` for any other item, also for a container whose children do not fit.
  Nothing is cut or left out. The edge of the display gives no warning.
- **A failing Inklet** or one that is not installed keeps its frame and shows its
  placeholder there. An Image that cannot be loaded leaves its frame empty. The other
  elements stay where they are.
- **Images and Inklets** wider than twice the display width or taller than twice its
  height leave their frames empty. This keeps a layout rule from allocating a huge
  picture. A primitive that fails while fitting its frame also leaves it empty.
  In both cases a warning names the item and the frame stays selectable.
- **The ODL tab** shows the elements in the same frames. Templates stay, except for a field
  that the frame decides: the position, `anchor`, `max_width`, `radius`, `xsize`, `ysize`,
  the labels and axes of a plot, and in a small frame an outline or a percentage.
- **Limits:** the calculation takes one of the two places for renders. It gives the place
  back before the picture waits for one. Measured on a desktop computer: up to 50 ms for a
  dashboard with the most items allowed (256), and up to 0.5 s once, while the fonts are
  still being read.
- An error of the engine, such as a grid with too many rows, names the item and stops the
  preview or the delivery of this dashboard.

[rules]: custom_components/opendisplay_studio/layout_rules.py

### Automatic primitive placement

Flexbox, Grid and Masonry accept these 14 direct primitive types (G29). Inklets
and nested containers remain supported. Use the resolved frame for placement.

| Primitive | Sizing and placement |
|---|---|
| `text`, `multiline` | Measure with renderer metrics at the allocated width. Honor wrapping and explicit breaks. In a larger frame the anchor decides where the text sits. |
| `icon`, `icon_sequence` | Use configured icon size, sequence direction, spacing and stroke. In a larger frame the anchor decides where the square of the icon sits. |
| `dlimg` | Want the stored `xsize` and `ysize`, and fill the allocated frame. Natural image sizing stays in B35. |
| `qrcode` | Preserve a square with the configured module size and border. Center it in a larger frame. |
| `rectangle`, `ellipse`, `progress_bar`, `plot` | Fill the allocated frame. They want no size of their own. A progress bar leaves out a percentage that has no room, and a plot its labels and axes. |
| `line` | Translate both endpoints together, preserving direction and relative offsets. Its size includes the line width. Center it in a larger frame. |
| `circle`, `arc` | Want the stored diameter. Center in the frame and fit the diameter to its shorter side. |
| `polygon` | Translate local points together to preserve shape. Center it in a larger frame. |

Images, circles, arcs and the types without a size of their own can shrink to any frame. In
less space, an image or circle wants both sides smaller by the same factor. The other types
keep their size, and start at the top left corner of a frame that is too small. The rules are
in [`frame_primitives.py`](custom_components/opendisplay_studio/frame_primitives.py).

Keep `rectangle_pattern`, `debug_grid`, individually rotated primitives and items with
coordinate expressions that conflict with automatic placement in absolute containers.
Each `primitives/<type>.yml` says with `automaticPlacement` whether its type is accepted, and
an error names the item and the field that needs the absolute container. Some
templates are refused in every container, so there an absolute container does not help: one for
the `points` of a polygon, and one for a coordinate or for `visible` that is not a single
`{{ … }}` expression. The rule for `visible` also covers Inklets and containers.
The editor says so and leaves such an element where it is when it is dragged, moved in the
tree or pasted into a container, or grouped.
Preserve their authored fields. For Studio lines, preserve diagonal endpoints when
compiling absolute ODL. The existing library line adapter draws horizontal or vertical
dividers. Keep that legacy behavior unchanged.

### Dashboard files

- [x] Implement dashboard YAML file import and export alongside JSON (R 19.10). Include
      automatic layouts and the saved size of an Inklet that is missing (L3.4).
      Reuse the versioned document and all import checks in R 16.1–16.4. Reject duplicate keys
      and unsupported types. Offer a new Draft or same-mode replacement. Keep Home
      Assistant Store for persistence.
- [x] Add the [editable YAML tab](#dashboard-yaml-and-rendered-odl) with Apply and Cancel
      (R 19.11). Share the dashboard format and backend validation with R 19.10.
- [ ] A failed import leaves the dashboard unchanged. Round-trip both modes through
      both formats. Compare documents and pixels, including empty Basic regions.
      They cover the sizes and splits of Basic layouts (R 16.15a).

### Dashboard YAML and rendered ODL

The editor has three tabs. **Design** edits common settings visually. **YAML** edits all supported
dashboard settings, including rules the inspector cannot represent. **ODL** is the
former Code view. It is read-only and shows flat ODL with absolute coordinates. Preserve
raw expressions and apply container offsets to coordinate expressions as in R 3.6.
Never reconstruct the dashboard from ODL.

For automatic layouts, the ODL tab captures the geometry of the current backend
preview (G30). Studio regenerates it after each reflow. Copied ODL retains supported
expressions, but cannot reposition siblings when visibility or content changes.
Show this notice beside the ODL only when the dashboard uses automatic layout.

> Positions reflect the current layout. Use dashboard YAML or Media Source to retain
> automatic reflow.

Stage 4 enables the visual controls of an automatic layout step by step. Until a setting
has one, [L3.5](ROADMAP.md#milestone-0--lean-taffy) keeps it read-only in Design. Use YAML
and Apply to change it.

Open YAML from the current dashboard, including unsaved Design changes. Typing changes
only a temporary draft. If a user tries to leave with pending changes, let them apply,
discard or keep editing. Never silently discard the draft. Reloading or closing the page
shows the leave warning of the browser. The one exception is leaving through the Home
Assistant sidebar, which does not ask yet. A follow-up will cover it together with unsaved
Design changes.

- **Apply** uses the same backend validation and source checks as R 19.10. Review web
  addresses that the dashboard does not have yet or that it uses in a new way, including
  templates, before loading anything from them (R 16.3). Refuse a setting that Studio does
  not know, which a file import ignores. Preserve dashboard identity, status and mode, and the
  device unless the display gets another size, and say so when the device goes. On success, update Design, refresh the
  preview as one undoable change and return to Design.
  Save remains a separate action. On failure, keep the draft and identify the location
  or the element and field, and the problem. Leave the dashboard, preview and undo history unchanged.
- **Cancel** discards only the YAML draft and returns to Design. Earlier unsaved changes
  remain intact.

Test both dashboard modes, incomplete YAML, correction and reapplication, Cancel,
switching tabs with pending edits, undo and redo, and saving and reopening. Verify that
typing alone never changes the picture. Test safe visual edits in L3.5 and repeat with
the new layout controls in L5.

### Step 5: Studio editor

Keep Basic's region grid and Advanced's existing absolute placement. Absolute stays the
default. Reuse the inspector, tree, undo history, selection overlays and backend preview.
The table defines the visual subset for new Advanced containers. Track and
area designers, drag-to-span and interactive gap resizing are outside this scope.

Follow [L5.1 and L5.2](ROADMAP.md#milestone-0--lean-taffy) for inspector and canvas
behavior. The controls of L5.1, the commands, keys and tree of L5.2a and dragging and resizing on
the canvas (L5.2b, L5.2c) are there. In automatic containers, edit child order and supported sizing
rules.
Use the backend's resolved positions for the overlay. An insertion marker shows
the place during a drag. The backend computes the new frames on drop.

| Control | Visual editor |
|---|---|
| Layout | Absolute, Row, Column, Grid or Masonry |
| Size | Auto, pixels or percentage, with minimum and maximum sizes |
| Spacing | Padding and row and column gaps |
| Arrangement | Common alignment and distribution, child order, normal wrapping, "Fill the rest" (`grow: 1`) |
| Grid | Equal column count and numeric row and column spans |
| Masonry | Column count |
| Inklet | Library selection, frame, sources and package options |

- [x] Keep fractional track lists, aspect ratio, shrink and grow values other than 0 and 1 in
      dashboard YAML. Show the resolved preview for supported file settings. When a
      simple control cannot represent a value, identify it as custom. Preserve it on
      unrelated edits. Require explicit replacement before discarding a custom rule.
- [x] Test that changing a gap visually preserves a custom Grid track list, templates
      and Inklet options through undo, save, reload and export.

### Step 6: release

- [ ] Each library repository builds and retains its own release artifacts (G26).
      Test them together in Studio before publication (L6.0). After approval, each
      owner verifies the hashes and publishes those same files without rebuilding.
      Verify published installs before updating pins and rerunning Studio checks.
      [Taffy 0.1.0](#taffy-010) was published before this joint test. The test of the
      complete set and the layout and renderer releases are still open.

- [ ] Publish the acceptance dashboards as tested YAML examples and verify the
      documentation links across all four repositories (R 10.2 and L6.2). Compare
      old dashboards against the approved L0.2a baseline. Require unchanged legacy pixels and
      matching preview, Media Source and send pixels for the same data, destination
      and output settings after cropping and rotation.

Extend these tests as later features land. Keep example data in the editor only (R 16.6).
Check unequal physical margins at all four rotations (R 16.14). Verify that temporary
display previews (R 16.17) and color comparisons (R 17.4) leave delivery unchanged.

### Acceptance dashboards

Use a Flexbox sensor strip on a 296×128 display, an 800×480 Grid with a spanning header and a
1200×1600 Masonry dashboard of ready-made Inklets. Test a missing source, an overflowing
label, resizing and YAML round trips. Freeze time and provider data for pixel comparisons.

## Design

Studio evaluates templates and resolves provider data before calling
`odl_layout.resolve_layout(tree, width, height, measure=measure_item)`. The callback
uses prepared data and typed sizing constraints. The engine rounds shared edges and
returns integer rectangles relative to the request root. Studio adds the root offset
once for drawing and selection (L3.2 and L3.3b). Keep authored coordinates relative
to the parent. Map unplaced ids to named diagnostics without inventing frames. The compiler
emits absolute ODL. Studio uses the public Python interface and keeps native types out
of the dashboard and editor. Reject arithmetic in layout dimensions with a field error.
Continue to evaluate Home Assistant templates only in supported fields.

## Packaging, testing and performance

### Packaging

L0.2c moves the native engine from `odl-layout` to the separate `odl-taffy` distribution
and repository. Raise the `odl-layout` pin in Studio's manifest once the platform checks in
[L0.2c and L6.1](ROADMAP.md#milestone-0--lean-taffy) pass. Verify prototype wheels
first and published release wheels before changing the manifest. An installation failure
can prevent Studio setup. A platform without a wheel needs Rust to install the package.

Use matching published versions of all three libraries in release tests. Studio pins its
direct dependencies; verify that the resolved `odl-taffy` version matches the tested set.
Check loaded capabilities once at Studio setup (G27).
Test candidate and published packages with Studio alone, with both OpenDisplay startup
orders and after an upgrade and restart (L6.0–L6.1). Keep the compatibility record in Studio.

### Taffy 0.1.0

The first standalone release of `odl-taffy` was published on [PyPI][taffy-pypi] on 2026-12-25.
The maintainer chose to publish it before the joint test of the release set in L6.0. New versions
of `odl-layout` and `odl-renderer` are not published, and Studio's production requirements
are unchanged. The README shows how to [try the wheel](README.md#trying-the-published-taffy-wheel).

Tested before publication, as the candidate at commit
`eaaa6326aac7a7e39b96945377f5a1883ca19ec3`:

- All 26 jobs in [candidate run 51638581269][taffy-run] passed. The six wheels and
  source archive matched the [recorded SHA-256 hashes](docs/odl-taffy-0.1.0.sha256).
  All 12 clean installs matched the wheel hashes on Python 3.11 and 3.14 across Linux
  x86-64 and arm64 with glibc and musl, Windows x64 and Apple Silicon macOS.
- On Linux x86-64, the candidate wheel passed 1,571 layout tests plus a separate
  installed-resource test pointed at the candidate file. Studio `b3ec4f9` passed all
  8,500 tests in a clean Home Assistant 2026.10.4 environment with renderer `b045241`.
  The temporary layout wheel from `15a6d46` removed the development Git source and
  required `odl-taffy==0.1.0`. Its SHA-256 is
  `387dbaf8fee4a87c39fcb7e7376bbe8e342c98daefcfe5e9d4f27533e90b63fb`.

Publication:

- [Pull request 3][taffy-pr] merged the candidate as
  `c4569a913d94ec0334e971ba4f0d35ab5cbfc8d4` with the same source tree. The tag
  `odl-taffy-v0.1.0` points at that commit.
- [Publish run 51805798379][taffy-publish] uploaded the tested files through Trusted
  Publishing. All seven SHA-256 hashes on PyPI equal the recorded ones.
- On Linux x86-64 with glibc 2.39 and Python 3.14.6, the wheel from PyPI was installed in
  a clean environment and its native module loaded. The other platforms have not been
  tested with the files from PyPI.

Development on `studio_v2`:

- `odl-layout` now requires exactly `odl-taffy==0.1.0` and installs it from PyPI, without
  the earlier Git source. `studio_v2` of `odl-taffy` has the same version. A later version
  has to change in both repositories together, or pip refuses to combine them.
- [Taffy pull request 4][taffy-sync] merged as `01e4f084078f92123b4f9f603a56960b88642910`
  and [layout pull request 16][layout-pin] directly after it as
  `619cd171dd3404a86ab6df8f2156c581572326da`. Their source trees are the ones tested here.
- On Linux x86-64 the layout library passed its tests with the wheel from PyPI on Python
  3.11 to 3.14: 1,310 passed and 262 were skipped, because they need the unpublished
  renderer. With renderer `b045241` all 1,572 passed on Python 3.14.
- Studio `3bd0b0d` was tested with wheels built from both changed libraries. All 13,033
  tests passed on Home Assistant 2026.7.0 and 2026.10.4. On 2026.12.3 all 665 approved
  fixtures matched exactly, and all five starts of the missing wheel test passed.

L6.0 still requires the layout and renderer candidates and the joint verification of the
complete set. L6.1 verifies the published wheels before Studio changes its pins.

[layout-pin]: https://github.com/OpenDisplay/odl-layout/pull/16
[taffy-pypi]: https://pypi.org/project/odl-taffy/0.1.0/
[taffy-pr]: https://github.com/OpenDisplay/odl-taffy/pull/3
[taffy-publish]: https://github.com/OpenDisplay/odl-taffy/actions/runs/51805798379
[taffy-sync]: https://github.com/OpenDisplay/odl-taffy/pull/4
[taffy-run]: https://github.com/OpenDisplay/odl-taffy/actions/runs/51638581269

### Testing

- **Compatibility:** compare legacy geometry, ODL element lists, image dimensions and
  decoded pixels exactly against the approved platform baseline. Ignore PNG compression
  and metadata. Review and approve intentional changes before replacing snapshots.
- **Geometry:** run the [engine tests][engine] in `odl-layout`. In Studio, compare
  returned frames with `itemBounds`, editor overlays and absolute ODL for nested
  containers, odd widths, Grid spans and variable-height Masonry cards.
- **Golden images:** four sizes from 296×128 to 1200×1600, in monochrome, four-color and
  six-color palettes.
- **Reproducibility:** freeze clock, time zone, language, data, image bytes, palette, dithering
  method and bundled fonts. Record font hashes and library versions including Pillow and
  libraqm alongside the CI environment recorded in L0.3 (G22). Keep failed image
  comparisons with the run. Compare ODL, geometry, warnings and pixels on cold and warm
  repeats. Review golden changes on Linux and Windows. Keep legacy fixtures separate
  from opt-in examples.

### Performance testing

Use the actual [delivery path](custom_components/opendisplay_studio/delivery.py)
inside Home Assistant. Record hardware, HA, Python, wheel and font versions, fixtures,
sampling interval and background load.

- With fixed local data, measure first use after restart separately, then run each case
  30 times warm. Report median, p95 and peak process RSS. Time layout through PNG encoding,
  including crop, color conversion, rotation and any enabled dithering. Report queue waits,
  provider I/O and upload separately. Also measure request-to-PNG time with live providers.
- Use legacy fixtures at 800×480 and 1200×1600 and the [acceptance dashboards](#acceptance-dashboards).
  Include photos, history charts, localized text, repeated Inklets and a calendar.
  Compare color conversion on and off when available.
- Measure the layout-only RSS increase over the same loaded baseline before drawing, with
  the binding loaded and cache full. Separately report peak memory for the entire pipeline.
  A 1200×1600 display with Studio's 256 px margin needs a 1712×2112 working image. A single
  RGBA copy is about 13.8 MiB. Clip to the visible intersection, allocate masks only for
  that area and release temporary layers when available. As supported, include nested clips,
  rotated items and large backgrounds in the test.
- During ten rapid edits, request a Media Source image. Verify that the request and
  latest preview finish. Check the shared two-job limit across preview, Media Source
  and manual sends. Add a competing scheduled refresh in R 15.1. Record queue depth,
  peak RSS and p95 event-loop delay.
- Repeat with changing readings and long unique labels. Check that memory plateaus
  after the text cache fills. Keep per-render data sharing and avoid stale dashboard PNGs.

### Baseline before the native engine

Measured on 2026-12-24 with `python -m scripts.performance`, through the delivery path
inside a real Home Assistant. Studio does not call the native engine yet. Times are
medians in milliseconds, memory is in MiB.

| Dashboard | Cold | Warm | Warm p95 | Data / compile / draw / encode / other | Memory before / peak |
|---|---|---|---|---|---|
| `dashboards/kitchen`, 800×480 | 25.7 (20.7 to 32.1) | 10.2 (8.9 to 11.1) | 13.1 | 0.2 / 2.2 / 1.7 / 4.8 / 1.0 | 338 / 370 |
| `primitives/dlimg`, 800×480 | 25.4 (24.0 to 28.6) | 22.1 (19.9 to 25.3) | 27.7 | 0.1 / 0.4 / 5.3 / 13.4 / 2.6 | 339 / 398 |
| `primitives/plot`, 800×480 | 16.5 (14.3 to 21.8) | 13.7 (12.7 to 15.0) | 17.7 | 0.1 / 0.9 / 3.6 / 8.0 / 0.9 | 338 / 366 |
| `full/800x480` | 132.3 (115.5 to 157.8) | 81.7 (73.8 to 90.1) | 96.6 | 1.3 / 13.4 / 27.8 / 12.3 / 26.1 | 337 / 430 |
| `full/1200x1600` | 197.1 (186.9 to 227.0) | 139.6 (129.0 to 145.3) | 160.5 | 1.2 / 11.6 / 39.4 / 54.1 / 31.8 | 338 / 529 |

- **Cold** is the first drawing after a start of Home Assistant, in ten new processes.
  The files were already in the cache of the system. **Warm** is 30 more drawings in each.
  The range in brackets is the lowest and highest process, so it shows the noise.
- **Dashboards:** the first three are legacy fixtures. No fixture has several Inklets or
  1200×1600, so the full ones are new: a calendar, the weather, a history chart, a sensor
  list, four sensor cards, a photo and German text. All data is local and changes with the
  clock, which was not frozen. The peak includes the 1600×1200 photo.
- **Other** is mostly the YAML of the Code view, which Studio wrote for every picture then.
  Since 2026-12-24 it writes it only for the editor. Other is now 0.2 ms or less, which
  saves a fifth to a quarter of the time of the full dashboards. One drawing at a time never
  waits in the queue. Studio does no dithering or color conversion yet.
- **Computer:** Intel Core Ultra 7 265KF, 20 threads, 32 GB, Linux 6.18 in WSL 2. Home
  Assistant 2026.12.3, Python 3.14.6, Pillow 13.0.0, Studio `16082bf`, `odl-layout`
  `c0967d2` (0.1.2) and `odl-renderer` `b045241` (0.5.19) with its fonts. The system counts
  the peak memory, so there is no sampling interval.
- **Noise:** other programs kept 11 to 17 of the 20 threads busy (load average, median 14).
  A complete run just before gave warm medians within 5 % and cold ones within 11 %.
  Take differences below that as noise, and repeat on a quiet computer before a decision.
- **Not measured here:** live providers, ten rapid edits with a Media Source request,
  changing readings, the acceptance dashboards (L3) and the memory of the layout alone (L6).

### How to test on a Green

At the end of the roadmap, repeat the [performance tests](#performance-testing) on a
Home Assistant Green if available. Check wheel installation, text metrics and output
against the same fixtures. Compare warm p95 times with the targets below and report
any limitations. No Green is currently available. Missing results or missed targets
do not block development, automatic refresh or release.

### Performance targets

These Green targets are aspirational. The estimates multiply measured PC times by
15 to 20 and remain unverified.

| Case | PC, measured | Green, estimated | Green target |
|---|---|---|---|
| Layout: nested grid, 14 boxes with text | 1.2 ms | 18–24 ms | under 50 ms |
| Layout: 400 text cells, empty text cache | 37 ms | 0.6–0.7 s | under 1 s |
| Layout: 400 text cells, filled text cache | 22 ms | 0.3–0.4 s | under 0.5 s |
| Layout: 400 cells without text | 0.24 ms | 4–5 ms | under 10 ms |
| Draw and encode: 800×480, 48 elements | 8.6 ms | 0.13–0.17 s | see below |
| Draw and encode: 1200×1600, 96 elements | 29 ms | 0.4–0.6 s | see below |
| Whole picture: 800×480 | 82 ms | 1.2–1.6 s | under 0.5 s |
| Whole picture: 1200×1600 | 140 ms | 2.1–2.8 s | under 1.5 s |

The whole pictures are the full dashboards of the
[baseline](#baseline-before-the-native-engine), warm, on a busy computer and without the
native engine. By this estimate, dashboards as full as these miss both targets on a Green.

The 400-cell cases are standalone engine benchmarks. Studio keeps the 256-item and
eight-level limits from R 1.5. See the [prototype results][engine] for measurement context.

## Risks

| Risk | Response |
|---|---|
| Too slow on a Green | Measure first, then tune text caching and PNG encoding. |
| Two engines | Limit legacy changes to fixes and opt-in drawing. Require parity before merging. |
| Font metrics differ between machines | Compare real text bounds on each target platform. |
| The editor scope grows | Keep the inspector limited to the controls in step 5 |
