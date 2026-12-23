# Layout modernization plan

Status: proposal, 23 December 2026. Nothing here is agreed with the maintainers or
scheduled in [`ROADMAP.md`](../ROADMAP.md) yet.

The goal is to make dashboards easy to compose, easy to restyle and readable at every size,
using ODL on Home Assistant Green. Reading existing HTML or CSS is out of scope. All drawing
stays in the backend. Work starts with text and card finish, which make the most visible
difference and need no new layout engine. Flexbox and Grid follow in a new `box` container,
laid out by Taffy, a Rust layout library. Existing layouts keep today's engine and today's
pixels.

Two things are fixed. `odl-renderer`, `odl-layout` and Taffy together produce an image source in
Home Assistant, and that must run easily on a Home Assistant Green.

- [Requirements](#requirements)
- [Where we start](#where-we-start)
- [Widget design](#widget-design)
- [Steps](#steps)
- [Design](#design)
- [Coverage](#coverage)
- [Why Taffy](#why-taffy)
- [Packaging, testing and performance](#packaging-testing-and-performance)
- [Risks](#risks)
- [Open decisions](#open-decisions)
- [Sources](#sources)

## Requirements

### Architecture

```
dashboard ─▶ odl-layout ─▶ Taffy ─▶ odl-layout ─▶ odl-renderer ─▶ PNG ─▶ image source in HA
             styles, text   boxes    flat ODL      drawing
             measuring
```

The image source is Studio's existing Media Source,
`media-source://opendisplay_studio/<dashboard-id>`. Everything runs inside the Home Assistant
process. There is no browser, app, extra service or cloud step, and no firmware change.

### Home Assistant Green

The [Green](https://www.home-assistant.io/green/) has four Cortex-A55 cores at 1.8 GHz
and 4 GB of memory (aarch64).
Every step must meet these rules on it:

- **Nothing is compiled on the device.** Every package installs from a ready-made wheel for the
  Home Assistant container on aarch64.
- **Home Assistant stays responsive.** Layout, drawing and PNG encoding run in worker threads,
  never on the event loop. Drawing and encoding keep Studio's limit of two pictures at a time,
  and layout, which has no limit today, gets the same one.
- **Speed:** an 800×480 dashboard becomes a PNG in under 0.5 s, and a 1200×1600 one in under
  1.5 s.
- **Memory:** the layout engine, including its text cache, adds less than 10 MB.

The speed and memory limits are proposals. Nothing has run on a Green yet; the
[performance targets](#performance-targets) show the estimates behind them.

## Where we start

Versions read: Studio 0.3.0, `odl-layout` 0.1.2 (Studio pins 0.1.1), `odl-renderer` 0.5.19
(Studio requires `>=0.5.13`).

The [Studio inventory](studio-functionality.md) covers the current editors and delivery path.
Studio has three layout systems. Containers in the advanced editor are absolute only. A basic
dashboard is a grid of equal cells (`sdk/layout.py`). `odl-layout` is the only engine that
sizes things to their content, and only widget code reaches it, through `sdk.compose`.

Known problems this plan has to deal with:

1. `sdk/typeface.py` sets the widget's font on `children` but not on the `items` of a `list`.
2. Studio pins `odl-layout` 0.1.1, so it has no `layout_report`, row spans or readable-text
   floor.
3. `sdk.compose` calls `layout()`, so overflow never becomes a warning. `_inside` in
   `compiler.py` checks only an element's anchor point.
4. `sdk/layout.py` and `odl-layout` compute the same grid with different rounding.
5. Text is measured in three places. In a test render, three lines at 20 px drew 7 px higher
   with `parse_colors` than without.
6. With `max_width` set, the renderer removes the line breaks the user typed.
7. ODL has no clipping.

## Widget design

Studio already gives the editor and the display the same pixels through the backend. Keep that
path. This section is about what an author can build and what stays legible when space runs out.
These are proposed requirements.

### Make widgets work together

1. **Consistent cards.** Keep colour separate from typography, spacing and shape, and share
   layouts for common kinds of content. Extend Studio's
   [Look](../custom_components/opendisplay_studio/sdk/look.py) with optional dashboard
   defaults for paper, ink, accent and rules, resolved against the display palette. Pair
   them with a separate density and type preset. Start with a shared title, a value and
   unit, a list row and a chart with a caption. Use these in Sensor card, Agenda, Weather
   and Sensor chart. Changing density must leave colour choices intact. In monochrome, keep
   warnings distinguishable by an icon, label or inversion.
2. **Content that fits its frame.** Show less detail in a small frame. A wide, short strip
   and a narrow column on the same dashboard need different choices. Use the allocated inner
   width **and** height. Reserve space for the main value and unit first. Then fit whole
   rows, shorten the forecast, or drop a legend before shrinking text below its readable
   minimum. Count any omitted events in a final “+N more” row when it fits. If even the
   primary reading cannot fit, return a size warning and a compact placeholder. Reuse
   [steady digit fitting](../custom_components/opendisplay_studio/sdk/fitting.py) so updates
   from 11.1 to 88.8 keep the same type size. Check the result at the minimum font size
   before drawing. Never truncate a number into a different reading.
3. **Independent content size.** Offer a per-widget text scale, separate from canvas zoom.
   Increasing it reduces the space available for secondary content. At 2×,
   choose detail for half the inner width and height, then draw once at the requested size.
   Keep the shared title and one-pixel rules steady. Measure at the actual output font size.
4. **Reusable parts.** Let people place the parts of a widget separately. Start with a
   manifest option for a full Weather card, current conditions or forecast. Each placement
   has its own frame and options. Reuse the existing [data
   resolver](../custom_components/opendisplay_studio/data_providers/resolver.py) for
   matching provider, source and parameter sets within a render. Different forecast requests
   stay separate. Add a library shortcut only if the option proves useful.
5. **A useful starting point.** Offer starter dashboards. Start with Advanced examples
   through Studio's validated JSON import. For smaller compositions use the group templates
   in [phase 9.13](../ROADMAP.md#phase-9--widget-catalog). Leave sources unbound, show the
   missing-source state and let people pick their own entities. Preserve the destination
   display and mode. Reject incompatible examples before replacing anything. The [v1
   file](../custom_components/opendisplay_studio/dashboard_files.py) omits mode, regions and
   dashboard styles. Require a versioned round trip for those fields before offering Basic
   or styled examples. Generate static thumbnails offline so opening the library costs no
   live renders.

Steps 1 and 2 can deliver the shared components and compact views in today's fixed frames.
In step 3 a widget in a flexible track contributes a declared minimum and preferred size.
Allocate its frame first, then select its content once. Hidden rows cannot change the parent
track size. Step 4 adds dashboard presets and explicit overrides. Step 5 exposes the controls
and warnings in both editors where applicable. Keep Basic's region model and Advanced's
free placement. This scope excludes a CSS editor, theme scripts, a marketplace, device
scheduling and touch control. None is needed to deliver a dashboard image.

### Acceptance dashboards

Use Studio's [community mockups](design/community/README.md) as reproducible design briefs.
Store the dashboard JSON, fixed time, simulated provider responses, fonts and expected PNGs.
Compare the visible information and alignment with the brief. Use exact pixel comparisons
between Studio outputs, including the cropped and rotated preview and Media Source.

- **Home overview (02 and 07, 800×480).** Compose weather over an image, a metric strip,
  agenda and status cards. Swap the background without moving text. Align titles and
  value baselines.
- **Sensor (03 and 08, 296×128 and 400×300).** Show the same sensor in a strip and a column.
  Keep the value and unit together at 1× and 2×. Remove optional history first.
- **Dense dashboard (06, 1200×1600).** Combine charts, tables, weather and events. Show long
  labels, missing data and a full agenda without partial rows or obscured chart values.

Run each brief in monochrome and six colours. Change the preset, override one card, reset it,
save and reopen. Verify that only the intended properties change. In the widget devkit add
wide and shallow, tall and narrow, and one pixel either side of each detail threshold to
`preview.yml`. Generate these previews sequentially, including failure states and layout
warnings. Review the pictures before accepting new golden images.

## Steps

Each step ships on its own and has an exit test. From step 1 on, that includes a timing run on a
Green. Size counts reviewable pull requests: S is
1–2, M is 3–5, L is 6–10.

| Step | What people see | Where | Size | Depends on |
|---|---|---|---|---|
| 0. Agree and prepare | Nothing yet | All | S | Nothing |
| 1. Text | Mixed sizes on one baseline, font families and weights, line height | `odl-renderer`, `odl-layout` | L | 0 |
| 2. Card finish | Clipped rounded cards, borders on single sides, dividers | `odl-renderer`, `odl-layout` | M | 0; can run beside 1 |
| 3. Layout | `box` with flex and grid | `odl-layout`, `odl-taffy` | L | 1 |
| 4. Styles | One "card" or "heading" reused everywhere, variants per screen size | `odl-layout` | M | 1; `box` variants need 3 |
| 5. Studio editor | All of it in the visual editor | Studio | L | 1–4 |
| 6. Release | Benchmarks, documentation, examples | All | M | 5 |

Widgets can use steps 1 and 2 as soon as Studio raises its version pins.

### Step 0: agree and prepare

- [ ] Agree the new names (`rich_text`, `group`, `box`) with the maintainers.
- [ ] Check that the Pillow installed by Home Assistant includes libraqm.
- [ ] Record every current `odl-layout` example as a fixture: element lists and PNGs.
- [ ] Build baseline fixtures for the three [acceptance dashboards](#acceptance-dashboards).
      Record what is missing today and which step should close each gap.
- [ ] Try the throwaway Taffy binding on a Green, inside the Home Assistant container: does the
      wheel load, and how long do layout, drawing and PNG encoding take?
- [ ] Agree with the maintainers that a Rust package is acceptable and where it lives.

**Exit:** names agreed in writing, fixtures committed, designs chosen, and Green timings recorded.
If a target is missed, the plan changes before step 1 starts.

### Step 1: text

- [ ] Shared text measurer in `odl-renderer`: width, narrowest width, height, first baseline,
      lines and a cache. The cache has a size limit and survives between pictures, because
      measuring text is the slowest part of layout.
- [ ] `rich_text` in `odl-layout`: spans with their own size, font and color, line height,
      alignment, ellipsis and line limit. It works inside today's rows, columns, grids and
      lists.
- [ ] Fonts by family, weight and style. Fallback per character, with a warning when no font
      has the character.
- [ ] Letter and word spacing in `odl-renderer`; underline and strikethrough drawn as lines.
- [ ] In Studio, raise the pins and make `with_font` cover list items and spans. Prove the
      shared title, mixed-size reading and content scale in an opt-in Sensor card view.

**Exit:** a property test draws random text in random boxes. The ink never leaves the measured
box, the line count always matches, and existing fixtures are unchanged.

### Step 2: card finish

Every new field is opt-in.

- [ ] The `group` element in `odl-renderer`: clip rectangle, corner radius, nesting.
- [ ] `overflow: hidden` on containers in `odl-layout`.
- [ ] Borders on single sides, with a color and width for each.
- [ ] Dividers between the children of a row, column or list, drawn inside the existing gap so
      nothing moves.
- [ ] Turn on `layout_report` warnings. Test the Agenda row limit, Weather views and chart
      caption in fixed frames before adding a new engine.

**Exit:** nested and rounded clips match golden images, and existing fixtures are unchanged.

### Step 3: layout

- [ ] The `odl-taffy` package, tested in the Home Assistant container on amd64 and aarch64.
- [ ] Box model: four rectangles, borders, percentages, aspect ratio.
- [ ] Flexbox, then grid placement and spans, then track sizing, then named areas. One pull
      request each.
- [ ] Nesting between `box` and the old containers, in both directions.

**Exit:** every supported feature has a Chrome reference fixture that matches within 0.5 px
before rounding. All designs from step 0 can be built and meet the Green targets.

### Step 4: styles

- [ ] Style resolution as a pure function that runs before layout.
- [ ] Inherited text settings and named styles.
- [ ] `when` variants by screen size, including visibility and type size.

**Exit:** one definition reflows correctly on small monochrome, 800×480 and large six-color
panels, in portrait and landscape. The same input always gives the same output.

### Step 5: Studio editor

- [ ] Text spans, font family and weight, clipping and single-side borders in the inspector.
- [ ] A `layout` setting on containers. Missing or `absolute` means today's behaviour, so saved
      dashboards don't change.
- [ ] Validation in Python and TypeScript in the same change. Containers compile through
      `odl-layout` with item ids as node ids, and the returned boxes become `itemBounds`.
- [ ] Controls for layout mode, tracks, spans, spacing and overflow. Dragging reorders
      children; "Convert to absolute" is one undo step.
- [ ] Create, apply, override and reset a dashboard preset. Map its colours on import.
      Include the preset and overrides in the export tests.
- [ ] Move the basic-mode grid onto the same engine. This may shift existing frames by a pixel,
      so it needs a before/after comparison and its own decision.

Keep absolute coordinates in Code view. A clipped `group` would introduce nesting into
today's flat ODL. Resolve that format change with maintainers before exposing clipping in
Studio. Update the roadmap and its clipping deviation if approved.

**Exit:** save, reload and export keep every property, and the preview equals the Media Source
picture pixel for pixel.

### Step 6: release

- [ ] Publish the acceptance pictures, Green measurements, feature matrix and CSS differences.
- [ ] Publish example dashboards: responsive cards, a complex grid, a table and mixed-style
      text.
- [ ] Drop the experimental label from `box`.

## Design

### Who does what

| Part | Responsibility |
|---|---|
| Studio | Stores the layout settings, edits them, shows the boxes the backend returns |
| `odl-layout` (stays pure Python) | Public API, validation, styles, text and image measuring, building the tree, turning boxes into ODL |
| `odl-taffy` (Rust, working name) | One function: styled tree and measure callback in, boxes out. No ODL knowledge |
| `odl-renderer` | Drawing, fonts, the shared text measurer, clipping |
| Firmware and BLE protocol | No change |

`odl-layout` reaches the engine through a small `GeometryEngine` interface. No Taffy name or
type appears in the public API, so a Taffy upgrade or replacement doesn't change people's
layouts.

### Text

- **One measurer**, in `odl-renderer`, returns width, narrowest width, height, first baseline
  and the lines. It is cached by text, font, size and width. `odl-layout` and Studio's
  `measure.py` both use it.
- **Rich text needs no new renderer element.** It becomes one `text` element per run with
  anchor `ls` (left, baseline). A test render put runs of 60, 24 and 16 px on the same
  baseline. Underline and strikethrough become `line` elements.
- **Syntax:** a `rich_text` element in `odl-layout`, usable in every container:

  ```yaml
  - type: rich_text
    spans:
      - {text: "21.5", size: xl}
      - {text: "°C", color: accent}
  ```

- **Shaping:** Pillow's PyPI wheel includes libraqm and HarfBuzz. Step 0 checks the build Home
  Assistant installs.
- **Existing `text` stays as it is.** Fixing problems 5 and 6 there would move content on
  displays already in use. The new path is correct from the start.

### Clipping

`odl-renderer` gets one new element, `group`, with a clip rectangle, corner radius and child
elements. It draws its children on a separate layer, applies a hard-edged mask and pastes the
result back in drawing order. Groups nest. `odl-layout` emits a `group` only when hidden
content really sticks out, so most output still works with older renderers.

### The `box` container

`row`, `column`, `stack`, `grid` and `list` keep their current engine, defaults and output.
They gain only the opt-in drawing fields of step 2. CSS layout is available only in `box`, so
no schema version or migration is needed.

```yaml
- type: box
  display: grid
  columns: [2fr, 1fr, 200]
  rows: [auto, 1fr]
  gap: 12
  padding: 16
  children:
    - type: box
      display: flex
      align: baseline
      column: 1 / span 2
      children:
        - {type: text, value: "21.5", size: xl}
        - {type: text, value: "°C", size: md}
    - type: box
      column: 3
      row: 1 / span 2
      border: {width: 2, color: black}
      overflow: hidden
      children: []
```

- **Defaults:** `display: flex`, `box-sizing: border-box`, `min-width: auto` as in CSS. Size
  tokens (`md`, `lg`) keep working.
- **Nesting works both ways.** An old container inside a `box` is measured as one leaf. A `box`
  inside an old container reports its size to the old engine.
- **`list` stays special.** "Show what fits, then +N more" has no CSS equivalent.
- **`order`** is not a Taffy style property, so `odl-layout` sorts the children first. Drawing
  order follows, as in CSS.
- **No margin collapsing.** `display: block` is not offered, so the question doesn't arise.

### Geometry and rounding

- `layout_report` gains the content, padding, border and margin rectangles of every node with
  an `id`. Today's `boxes` field stays and equals the border box.
- Layout runs in fractions. Edges, not widths, are rounded to whole pixels, so neighbours
  always meet and errors don't add up.
- Text widths are rounded up when measured. Lines are broken once, at the final width, and
  passed on already broken. Rounding can then never add a line.

### Styles and responsive variants

A style is a named set of the fields elements already have, so there is no second property
language. A pure function writes styles into plain fields before layout; the engine and the
renderer never see them.

```yaml
styles:
  card:
    padding: 12
    radius: 8
    border: black
    when:
      - {max_width: 400, set: {padding: 6}}
  alert: {background: red, color: white}
  value: {size: 40}
```

```yaml
- type: column
  style: [card, alert]
  children:
    - {type: text, value: Bath}                  # white, inherited
    - {type: text, value: "21.5", style: value}  # white, 40 px
    - {type: text, value: now, color: yellow}    # its own color wins
```

A 40-line prototype resolved this example into input that today's `odl-layout` accepts, at 800
and at 296 px wide.

- **API:** `layout(payload, width, height, styles={...})`. Payload-only users can put the same
  map in a `{type: styles}` entry, which is removed before drawing.
- **Precedence:** inherited text settings, then named styles in list order, then the element's
  own fields. There are no selectors and no cascade.
- **Inheritance:** only font, size, weight, color, line height and alignment pass from a
  container to the text inside it. Icons inherit color only.
- **Errors:** an unknown style name or field is an error that names the element. A known field
  that doesn't apply to an element is ignored, as in CSS.
- **Variants:** `when` applies overrides by canvas width, height, orientation or size class.
  Conditions on a container's own size come later, and only for containers with a fixed size,
  because otherwise size and condition depend on each other.

Studio needs one extra rule. It saves every field of a new text, including the default size,
color and font, so an element's own fields would always beat its style. An element with a style
must therefore store only the fields the user changed. The inspector shows the rest as
inherited, with a reset button. Styles belong to the dashboard document, and the Code view
shows the resolved values.

## Coverage

Taffy supplies only the geometry. Text, clipping, styles and the editor are ours to
build in any case.

| Requirement | Built in | Step |
|---|---|---|
| Shared text measuring, line height, alignment, ellipsis, line limit | `odl-renderer`, `odl-layout` | 1 |
| Rich text spans, underline, strikethrough | `odl-layout`, existing ODL | 1 |
| Letter and word spacing | `odl-renderer`, new `text` fields | 1 |
| Font family, weight, style and per-character fallback | `odl-renderer` | 1 |
| `overflow: hidden` with nested and rounded clips | `odl-renderer` `group` | 2 |
| Single-side borders and colors, mixed corner radii | `odl-layout`, `odl-renderer` | 2 |
| Margins (auto, negative), padding, `box-sizing`, min/max, percentages, aspect ratio | Taffy | 3 |
| Flexbox: direction, wrap, grow, shrink, basis, alignment, gaps, baseline | Taffy | 3 |
| `order` | `odl-layout` | 3 |
| Grid: spans, explicit and automatic placement, named lines and areas | Taffy | 3 |
| Tracks: px, %, `fr`, `repeat()`, `auto-fill`, `auto-fit` | Taffy | 3 |
| Content-sized tracks: `auto`, `min-content`, `max-content`, content-based `minmax()`, `fit-content()` | Taffy | 3 |
| Named styles, inheritance, responsive variants | `odl-layout` | 4 |
| Editor support | Studio | 5 |

Left out, and documented as such:

- **Subgrid:** Taffy doesn't support it.
- **Margin collapsing, floats, block layout:** little use on a static dashboard.
- **Selectors and the cascade:** named styles are simpler.
- **Element opacity, shadows, gradients, filters:** they dither into noise on most panels.
  Colors with alpha already work.
- **`overflow: clip`:** same result as `hidden` when nothing scrolls.
- **SVG through resvg:** separate, optional work.

## Why Taffy

Taffy already follows the CSS rules for flexbox and grid, and it is fast enough to leave most of
a Green's time for drawing. We use it through a small binding of our own, because Stretchable,
the existing Python binding, doesn't install in Home Assistant.

A throwaway binding over Taffy 0.17.0 matched Chrome 148 within 0.05 px on all five test
layouts. They covered nested grid and flex, row and column spans, `fr`, `minmax()`,
`auto-fill`, `fit-content()`, wrapping, auto margins and measured text.

| | Stretchable 1.1.8 | Taffy 0.17.0, own binding | `odl-layout` today |
|---|---|---|---|
| Installs in Home Assistant 2026.7 | No: needs `attrs<26`, HA pins 26.1.0 | Expected: no Python dependencies; not yet tried | Yes |
| Taffy version | 0.7.7, pinned | 0.17.0 (16 December 2026) | None |
| Match with Chrome | 3 of 4 layouts | 5 of 5 layouts | Not CSS |
| Named grid areas and lines | No | Yes | No |
| Nested grid, 14 boxes | 18.1 ms | 1.2 ms | Not run |
| 400 text cells | 550 ms | 37 ms (22 ms with a text cache) | 86 ms |

Times are medians on one x86-64 PC and include building the tree. The
[performance targets](#performance-targets) cover the Green.

Stretchable placed a footer with `grid-column: 1 / span 2` in columns 2–3 when a sidebar spanned
the rows beside it. Taffy 0.17.0 places it correctly.

The alternatives were rejected:

- **Fix Stretchable upstream.** It would need a jump from Taffy 0.7.7 to 0.17.0 and a looser
  `attrs` pin, on someone else's schedule. Much of its cost is also in its Python style
  objects: building 400 cells took 225 ms before any layout ran.
- **Write a CSS subset in Python.** Content-sized tracks under spanning items are the hard part
  and would be left out.
- **Extend today's engine.** It doesn't follow CSS rules. It stays for existing layouts.

Taffy is widely used in Rust (28 million downloads, 370 dependent packages; Servo, Bevy and Zed
among them) and hardly at all from Python, so the binding would be ours to maintain.

## Packaging, testing and performance

### Packaging

`odl-taffy` is the only new package with compiled code. Steps 1 and 2 stay pure Python.

- **Platforms:** Home Assistant builds only for amd64 and aarch64, so ARMv7 is not required
  there. The build matrix of `epaper-dithering`, which already ships Rust to the same users,
  still covers it.
- **Wheels:** one stable-ABI wheel per platform, for glibc and musl Linux, macOS and Windows.
  Users never need Rust. The proof-of-concept library is 836 KB uncompressed.
- **If the wheel is missing:** `odl-taffy` is loaded only when a payload contains a `box`.
  Existing layouts keep working, and a `box` fails with a clear message. It never falls back to
  an approximation.

### Testing

- **Compatibility:** byte-identical element lists and PNGs for every existing example.
- **Reference:** a script renders equivalent HTML in Chrome and stores the box coordinates as
  JSON. Normal test runs compare numbers and need no browser. Chrome is a developer tool only
  and never draws anything a display shows.
- **Properties:** random trees check that siblings tile without gaps, automatic placement never
  overlaps, and results repeat exactly.
- **Golden images:** four sizes from 296×128 to 1200×1600, in monochrome, four-color and
  six-color palettes.
- **Fonts:** golden images use bundled fonts and record the Pillow and libraqm versions, because
  shaping can differ between builds.

### How to test on a Green

Use the actual [delivery path](../custom_components/opendisplay_studio/delivery.py)
inside Home Assistant on aarch64. A Taffy microbenchmark cannot establish the cost of
the finished picture. Record HA, Python, wheel and font versions and background load.

- Run the same fixtures on the current and proposed builds. Measure first use after restart
  separately, then 30 warm runs per case. Report median, p95 and peak process RSS. Apply the
  whole-picture targets below to warm p95 with fixed local data. Also report wall time from
  request to PNG with live providers, including time in the queue. Keep data, compilation,
  drawing and encoding times separate using Studio's existing timing log.
- Measure the layout-only RSS increase over the same loaded baseline before drawing, with
  the binding loaded and cache full. Separately report peak memory for the entire pipeline.
  A 1200×1600 display with Studio's 256 px margin needs a 1712×2112 working image. A single
  RGBA copy is about 13.8 MiB. Clip to the visible intersection, allocate masks only for
  that area and release temporary layers as each group finishes. Include nested clips,
  rotated items and large backgrounds in the test.
- Limit CPU work to two concurrent jobs across preview and Media Source. Acquire a slot
  for layout or drawing in a worker, release it between stages and never hold it during
  provider I/O. Replace superseded pending previews for the same editor with the newest
  request. Never discard a Media Source request. Burst ten edits while requesting a
  display image. Verify the last preview and the display both finish, and record queue
  depth and event-loop delay against the baseline.
- Bound the text cache by bytes, include font identity and shaping settings in the key,
  and invalidate changed fonts. Repeat with changing readings and long unique labels.
  After the cache fills, memory should plateau. Keep the existing per-render data sharing.
  Avoid a persistent rendered-dashboard cache with stale time or entity values.

If the budget fails, publish which stage exceeded it. Keep the fixed-frame improvements
available independently and defer enabling `box` until it passes. Never silently alter the
requested layout on slower hardware.

### Performance targets

The Green targets decide whether a step is done. The PC times are measured. The Green estimates
are those times multiplied by 15 to 20, a guess at the difference per core that step 0 replaces
with real timings.

| Case | PC, measured | Green, estimated | Green target |
|---|---|---|---|
| Layout: nested grid, 14 boxes with text | 1.2 ms | 18–24 ms | under 50 ms |
| Layout: 400 text cells, empty text cache | 37 ms | 0.6–0.7 s | under 1 s |
| Layout: 400 text cells, filled text cache | 22 ms | 0.3–0.4 s | under 0.5 s |
| Layout: 400 cells without text | 0.24 ms | 4–5 ms | under 10 ms |
| Draw and encode: 800×480, 48 elements | 8.6 ms | 0.13–0.17 s | see below |
| Draw and encode: 1200×1600, 96 elements | 29 ms | 0.4–0.6 s | see below |
| Whole picture: 800×480 | Not run | 0.15–0.2 s | under 0.5 s |
| Whole picture: 1200×1600 | Not run | 0.5–0.6 s | under 1.5 s |

A whole picture is layout, drawing and PNG encoding. Its estimates add the 14-box layout to the
drawing time. Fetching data, dithering and sending to the display come on top and are timed
separately.

On the PC the binding added about 2 MB for 400 boxes and 3.5 MB
for 5,000, and did not grow over 5,000 repeated layouts.

Text measuring dominates layout, so the cache comes before any engine tuning. Today's engine
also slows sharply with depth, from 1.3 ms at 5 nested containers to 23 ms at 14, so the
benchmarks need a deep-nesting case.

## Risks

| Risk | Response |
|---|---|
| Too slow on a Green | Step 0 measures it before anything is built. Then: keep measured text between pictures, and simplify PNG encoding |
| Taffy is pre-1.0 and changes often | Pin the exact version; upgrade only when every Chrome fixture still passes |
| Two layout engines to maintain | Freeze the old one: bug fixes and the opt-in drawing fields only. Consider merging after step 3, if a comparison shows identical pixels |
| A `group` reaches a renderer that doesn't know it | Raise the minimum renderer version in each consumer; emit `group` only when needed |
| Font shaping differs between machines | Check the libraqm version at start-up and warn |
| The editor work outgrows its step | Ship widget-only support first; it is useful without editor changes |

## Open decisions

- [ ] In step 0: do the maintainers accept a Rust package, and where does it live? Recommended:
      inside the `odl-layout` repository, released as its own package.
- [ ] In step 0: are the proposed Green limits right, and who has a Green to test on?
- [ ] Before step 1: do the maintainers accept `rich_text`, `group` and, later, `box`?
      `odl-layout` and `odl-renderer` belong to OpenDisplay, and Studio to Misiu.
- [ ] Before step 1: should existing `text` keep its two known bugs for compatibility?
      Recommended: yes, with an opt-in `white_space` field for the line breaks.
- [ ] Before step 1: add `text-transform` and tabular numbers? Recommended: yes, both are small.
- [ ] Before step 3: is `box` the right name? The alternative is a `css: true` switch on `row`,
      `column` and `grid`, which gives one name two behaviours.
- [ ] Before step 4: add style variables, one place for colors and spacing? Recommended: yes.

## Sources

- [Taffy changelog](https://github.com/DioxusLabs/taffy/blob/main/CHANGELOG.md) and
  [crate page](https://crates.io/crates/taffy)
- [Stretchable repository](https://github.com/mortencombat/stretchable) and
  [PyPI page](https://pypi.org/p/stretchable)
- Source of Home Assistant 2026.7, `odl-layout` 0.1.2, `odl-renderer` 0.5.19 and Studio 0.3.0
