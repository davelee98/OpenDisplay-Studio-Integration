# Layout backlog

These 50 enhancements are outside the [frozen Lean Taffy release](LAYOUT.md#steps).
Priority groups and developer-day estimates are provisional. Some work overlaps.
Only a [roadmap](ROADMAP.md) step authorises implementation. Independent roadmap
features mentioned in the design notes retain their own schedules.

Studio owns the numbered list, priorities, estimates and compatibility matrix. Keep the
reusable [engine design notes][future] in `odl-layout` on `studio_v2`. Use them for B01–B09,
B13–B20 and the geometry and caching portions of later entries.

[future]: https://github.com/OpenDisplay/odl-layout/blob/studio_v2/LAYOUT_BACKLOG.md

- [P1 — Layout enhancements](#p1--layout-enhancements)
- [P2 — Advanced layout](#p2--advanced-layout)
- [P3 — Typography and appearance](#p3--typography-and-appearance)
- [P4 — Images and specialised elements](#p4--images-and-specialised-elements)
- [P5 — Diagnostics and optimisation](#p5--diagnostics-and-optimisation)
- [Future design notes](#future-design-notes)
- [Coverage and exclusions](#coverage)
- [Feature compatibility matrix](#feature-compatibility-matrix)

## P1 — Layout enhancements

| ID | Enhancement | Days |
|---|---|---:|
| B01 | Balanced Flexbox wrapping | 1–2 |
| B02 | Reverse Flexbox directions and wrapping | 1–2 |
| B03 | Safe alignment | 1–2 |
| B04 | Dense Grid packing | 1–2 |
| B05 | Relative and absolute children inside automatic layouts | 3–5 |
| B06 | Horizontal Masonry | 1–3 |
| B07 | Masonry placement tolerance | 1–2 |
| B08 | Minimum, maximum and fit-content sizing | 3–6 |
| B09 | Extended alignment and individual overrides | 2–4 |
| B10 | Rectangular clipping | 4–8 |
| B11 | Named dashboard presets | 4–8 |
| B12 | Responsive display-size variants | 4–8 |

## P2 — Advanced layout

| ID | Enhancement | Days |
|---|---|---:|
| B13 | Named Grid areas | 2–4 |
| B14 | Named Grid lines and spans | 2–4 |
| B15 | Negative Grid references | 1–2 |
| B16 | Implicit Grid track patterns | 2–3 |
| B17 | Auto-fill and auto-fit | 2–4 |
| B18 | Advanced Grid track sizing | 2–4 |
| B19 | Overlapping Grid items | 2–3 |
| B20 | Automatic Masonry direction | 1–2 |
| B21 | Named spacing presets | 2–4 |
| B22 | Advanced intrinsic Inklet measurement | 4–8 |
| B23 | Per-axis overflow settings | 2–4 |
| B24 | Nested and rounded clipping | 6–12 |

## P3 — Typography and appearance

| ID | Enhancement | Days |
|---|---|---:|
| B25 | Rich text and mixed typography | 5–10 |
| B26 | Font family and weight management | 2–4 |
| B27 | Per-character font fallback | 3–6 |
| B28 | Letter and word spacing | 2–4 |
| B29 | Underline and strikethrough | 1–3 |
| B30 | Single-side borders | 2–4 |
| B31 | Automatic dividers | 1–3 |
| B32 | Style inheritance and overrides | 4–8 |
| B33 | Reusable dashboard appearance library | 3–6 |
| B34 | Shared Inklet typography and density presets | 3–6 |

## P4 — Images and specialised elements

| ID | Enhancement | Days |
|---|---|---:|
| B35 | Intrinsic image dimensions | 2–4 |
| B36 | Original-size and scale-down modes | 1–3 |
| B37 | Precise image positioning | 2–4 |
| B38 | Missing-image fallback dimensions | 1–2 |
| B39 | Text-relative icon sizing | 2–4 |
| B40 | Automatic QR module sizing | 2–4 |
| B41 | QR readability diagnostics | 1–3 |
| B42 | SVG intrinsic sizing, subject to R 17.10 | 2–5 |

## P5 — Diagnostics and optimisation

| ID | Enhancement | Days |
|---|---|---:|
| B43 | Visual box model inspection | 2–4 |
| B44 | Detailed Grid guides | 3–6 |
| B45 | Flexbox and Masonry guides | 2–4 |
| B46 | Baseline and spacing overlays | 2–4 |
| B47 | Detailed overflow measurements | 2–5 |
| B48 | Interactive warning navigation | 1–3 |
| B49 | Additional resource caching | 2–5 |
| B50 | Incremental tree caching, conditional on benchmarks | 4–10 |

## Future design notes

The following notes preserve design decisions for later proposals. Before starting
those extensions, resolve the renderer format for clipping, text compatibility and
font support. Decide on named colour variables separately from spacing presets.
Moving Basic to the shared engine also needs a separate decision after proving parity.

Later work includes richer typography, clipping, advanced placement, styles, specialised
measurements, additional diagnostics and optional caching. None is a release gate for
Lean Taffy. Existing roadmap features keep their own schedule. New layout rules can be
available through dashboard YAML and the SDK without a corresponding visual control.
L1–L3 and L5 references below identify the area a future extension would build on.

### Make Inklets work together

1. **Consistent cards.** Keep colour separate from typography, spacing and shape, and share
   layouts for common kinds of content. Extend Studio's
   [Look](custom_components/opendisplay_studio/sdk/look.py) with optional dashboard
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
   [steady digit fitting](custom_components/opendisplay_studio/sdk/fitting.py) so updates
   from 11.1 to 88.8 keep the same type size. Check the result at the minimum font size
   before drawing. Never truncate a number into a different reading.
3. **Independent content size.** Offer a text scale for each Inklet, separate from canvas zoom.
   Increasing it reduces the space available for secondary content. At 2×,
   choose detail for half the inner width and height, then draw once at the requested size.
   Keep the shared title and one-pixel rules steady. Measure at the actual output font size.
4. **Reusable parts.** Let people place the parts of an Inklet separately. Start with a
   manifest option for a full Weather card, current conditions or forecast. Each placement
   has its own frame and options. Reuse the existing [data
   resolver](custom_components/opendisplay_studio/data_providers/resolver.py) for
   matching provider, source and parameter sets within a render. Different forecast requests
   stay separate. Add a library shortcut only if the option proves useful.
5. **A useful starting point.** Use the Basic and Advanced starters and named source slots
   from [phase 16](ROADMAP.md#phase-16--first-dashboard). Generate thumbnails offline
   so opening the library costs no live renders. Show the real delivery preview before
   sending. Require a versioned round trip for dashboard styles before offering styled
   examples. For smaller compositions use the group templates in
   [phase 9.13](ROADMAP.md#phase-9--widget-catalog).

Expose fitting, scale, detail selection, warnings and the shared parts through the public SDK.
Test a user package alongside built-ins with the same fixtures in the devkit and Studio.
Change existing options and defaults only with a migration (R 8.3.4). Renderers stay pure.
Providers supply data, freshness and the next change time independently of placement.

### Future acceptance examples

Use Studio's [community mockups](docs/design/community/README.md) as reproducible design briefs.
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
save and reopen. Verify that only the intended properties change. In the Inklet devkit add
wide and shallow, tall and narrow, and one pixel either side of each detail threshold to
`preview.yml`. Generate these previews sequentially, including failure states and layout
warnings. Review the pictures before accepting new golden images.

### Text

- **One measurer**, in `odl-renderer`, returns width, narrowest width, height, first baseline
  and the lines. Cache by text, font identity, size, width and all shaping, wrapping and
  spacing settings. `odl-layout` and Studio's `measure.py` both use it.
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

- **Shaping:** Pillow's PyPI wheel includes libraqm and HarfBuzz. Verify the build Home
  Assistant installs before extending typography.
- **Existing `text` stays as it is.** Fixing the [measurement issues](LAYOUT.md#where-we-start)
  would move content on displays already in use. Test the new path independently.

### Clipping

Use `overflow: visible` by default for new Absolute, Flexbox, Grid and Masonry containers.
Fixed-size card and photograph presets explicitly set `overflow: hidden`. Preserve existing
dashboards. Store a shared `overflow` or independent `overflow_x` and `overflow_y` values
in dashboard YAML. The display always crops the final picture. No scrolling or scrollbars.

Visible allows overhang. Hidden and Clip both mask overflow on the chosen axis. When added,
pass the exact mode to Taffy. Hidden allows a zero automatic minimum in Flexbox and Grid.
Clip can retain a content-based minimum and move neighbouring items beyond the frame.

Before clipping, report the item, available and required dimensions, overflow in pixels
on each axis and the clipping ancestor or display edge. Distinguish deliberate clipping
from unexpected overhang while retaining both diagnostics. Keep guides out of the PNG.

The proposed renderer `group` clips children with a hard-edged rectangular or rounded mask.
Intersect nested masks and composite in paint order. Studio's `grouped` flag still means
selecting and scaling a container as one. It does not request clipping.

**Before clipping reaches any Studio caller**, settle the Code view question with
maintainers. Current rules require flat absolute ODL. Either agree a flat representation
with identical pixels or approve nested groups with absolute coordinates and update the
rules, feature description and roadmap deviations together. Until then keep clips out of
Studio, including Inklet output. Borders, dividers and overflow warnings can ship separately.
Never discard a required clip to accommodate an older renderer.

Test these contracts before enabling the chosen representation.

- Walk every descendant for validation, font fallback, image resolution, plot history
  prefetch, dependency tracking and warnings. Retain per-render sharing, timeout and
  failure isolation. Test a nested plot and a missing image beside a working sibling.
- Translate each coordinate, point, clip and pivot once, including the editor margin.
  Compare nested output at a nonzero offset with an equivalent reference render.
- Keep Code read-only, free of editor metadata. Preserve raw templates, absolute offsets
  on templated coordinates and combined ancestor visibility (R 3.6). Resolve style fields
  and show the current Inklet output. Test a changed expression and a hidden ancestor.
  If flow would overwrite a driven coordinate or lose a template, refuse that conversion
  with a field-specific explanation. Keep the original expressions verbatim in JSON.

### Convert an Inklet to elements

The backend does it for today's output (R 8.5.4a). `converted_widget.py` compares the whole picture
before it answers, so what an element cannot store yet is refused and never drawn differently.
`tests/widgets/test_converted.py` tries every built-in Inklet in every state. Before enabling
each new SDK output in Studio, prove it can also become an editable snapshot. Map resolved
text runs and decorations to editable text and lines. Map each nested clip to an editable
clipping container preserving the mask, offsets and paint order. If the editor cannot
represent the result yet, defer that output in Studio. Do not flatten it to a bitmap.

Test mixed-size text first, then the same text over a photo inside two rounded clips.
Confirm conversion, compare the pixels, edit one run and check its siblings. Undo that
edit, then undo the conversion in one step and verify that live source bindings return.

### Automatic containers in Studio

Follow the [engine design notes][future] for future placement, track sizing, alignment,
spacing and intrinsic sizing rules. Apply Studio’s release rules to stored model changes.
Keep document order for placement and paint, last sibling on top. Reordering changes
the tree once. Map inspector axes to the layout direction. Preserve the original sizing
rules in dashboard YAML and pass resolved geometry to the renderer.

For a fixed display, put Masonry inside a Grid area with a fixed size. A longer calendar
entry can move later cards within Masonry while the surrounding Grid areas stay put.
The display never scrolls. Report each overflowing item by name before applying any
configured clipping. Keep every item in the dashboard and crop the PNG at the display edge.

- Preserve `repeat()`, `minmax()` and fractional track definitions through visual edits
  and YAML round trips. Show unused tracks for `auto-fill` and collapsed empty tracks
  for `auto-fit` so users can see where the available space went.

For example, a dashboard can define a spacing scale and use it in a card style.

```yaml
spacing: {none: 0, xs: 2, sm: 4, md: 8, lg: 12, xl: 16, xxl: 24}
styles:
  card:
    row_gap: lg
    column_gap: sm
    padding: md
```

### Measuring images, icons, QR codes and Inklets

The backend supplies natural dimensions and aspect ratios to the layout engine. Use
Taffy's replaced element sizing rules where applicable. Fit the content inside the
allocated frame after layout. Keep the source dimensions separate from the frame.

- **Images.** Derive an automatic dimension from the other dimension and the source
  ratio. When both are automatic, start with the natural size and apply layout limits.
  Keep Stretch, Contain, Cover and Crop. Add Original size for unscaled pixels and
  Scale down for proportional fitting without enlargement. Default new images to Contain
  and photograph presets to Cover. Store the chosen position as percentages so the crop
  survives resizing (R 17.7). Allow fallback dimensions or a ratio for automatic sizing.
  On failure, keep the allocated space, show a placeholder and name the missing source.
  Restore the picture when available without moving neighbours in fixed frames.
- **Icons.** Offer fixed size, fit to frame, match text size and match line height.
  Respect maximum size and proportions. Align to the measured text baseline on request.
  Text-relative sizing explicitly uses the surrounding text metrics.
- **QR codes.** Default new codes to automatic sizing. Use the actual encoded matrix
  including the configured quiet zone on all sides. Choose the largest permitted whole
  pixel module size that fits both axes and emit the renderer's `boxsize`. Keep manual
  sizing available. Never stretch or resample a code. Warn if no permitted size fits or
  the result fails readability checks.
- **SVG.** Subject to R 17.10, use intrinsic dimensions and the view box ratio when
  available. Support explicit sizes, proportional scaling, Contain, Cover and maximum
  dimensions. Rasterise at the final output size within the existing SVG limits.
- **Inklets.** Provide the same optional measurement contract in the SDK for built-in
  and third-party packages. Accept minimum and preferred width and height, preferred
  aspect ratio, baseline and height measured at a constrained width. Use already
  supplied data. Keep measurement free of I/O and select content after frame allocation.

### Layout diagnostics

Show the selected element's content, padding, border and margin boxes with their resolved
dimensions. Let users toggle bounds, spacing, Grid lines and areas, Flexbox lines, Masonry
lanes, baselines, overflow, clipping and display edges. Include touch areas when supported.
Use backend geometry from the current preview. Keep diagnostics out of dashboard files,
ODL and display pixels.

Distinguish errors, warnings and information with accessible labels. Show the item and
field where available. Keep the editor focused on measurements and actionable warnings.
Leave out generated layout explanations, suggested fixes, multi-display and simulated
data test panels, and performance counters. Retain the existing single-display preview,
Inklet fixtures and performance benchmarks.

### Geometry and rounding

Use the [engine geometry report][future] for shared edges and box rectangles.

Keep `itemBounds` and its existing semantics for old clients. For each item return the
following backend geometry alongside the picture, keyed by stable id and render revision.

| Geometry | Use |
|---|---|
| Allocated frame in parent coordinates | Placement, resizing and Inklet content space |
| Available, minimum content, maximum content and resolved sizes | Advanced size inspector |
| Source and fitted image sizes, QR matrix and module dimensions | Check fitting and readability |
| Text line count and overflow status where applicable | Explain wrapping and fit warnings |
| Ink bounds before clipping, including strokes and glyph overhang | Overflow checks |
| Visible bounds after transforms, clips and output crop | Candidate hits on the display |
| Local-to-dashboard transform, pivot, clip chain and paint index | Overlay and inverse hits |
| Grid track edges, gaps, line names and numbers | Guides and resolved pixel sizes |
| Explicit, implicit and collapsed tracks | Explain automatic rows and collapsed columns |
| Named areas, resolved cells and spans | Placement, empty cells and selection |
| Flexbox line bounds, Masonry lane edges and measured baselines | Optional alignment guides |

The SDK must propagate reports from `compose` and retain the owning Inklet's id. For
Inklets emitting raw ODL, check the renderer's pre-clip ink against the same frame even
without layout nodes. Test a polygon and rotated text with anchors inside and ink outside.
`widget_devkit check` (R 20.3) already uses the warnings of the preview; keep them the same. Keep pixel masks
inside the worker and send only the geometry the caller needs.

An empty intersection has no display hit. Test candidates front to back in local coordinates
against the actual shape and clips. Editor selection can still reach overhang in its margin.
Use the tree for hidden items. Ignore geometry from superseded previews. For R 21.1–21.2,
map fingertip-sized areas through the same transforms and bind them to the confirmed picture
per destination. Ignore taps during delivery or when the displayed revision is unknown.
An unchanged PNG alone cannot prove that the actions still match.

For R 19.7 start with quarter turns. Test nested asymmetric containers with offset text,
an image and a line at 90° and 37° against a single shared pivot. Use existing primitives
without clipping first. Check pixels, overlay corners and inverse hits for each angle.
If rotating leaves separately drifts, require a shared renderer transform before enabling
that class of rotation. Repeat both tests with nested clips when available. Keep display
rotation a separate final step.

### Basic regions

Keep `basic_layout.py` and `layout_frames` authoritative. Compare every cell edge, gap,
merged frame and pixel on old grids with odd dimensions and nonzero padding. Preserve saved
proportions and local dividers (R 16.15–16.16). Split one filled region in either direction,
keep its id and Inklet at top or left and resize only adjacent regions. Test undo, reload,
another display size and export. Copy as Advanced (R 12.7) must match the original PNG exactly.

### Display geometry and color

Map the four physical margins into design coordinates for each destination and orientation
(R 16.14). Fit uniformly inside the visible rectangle without changing saved positions,
dashboard padding or PNG size. Reject an empty area. Keep margins out of exports. Verify
zero-margin identity and unequal edges at all four rotations with calibration marks. Temporary
previews (R 16.17) use the target's size, margins and palette without affecting saves or sends.

Follow the [color spec](docs/color-spec.md) once per destination. Carry item identity and
effective dithering through layout and paint. Use optional bounded pixel coverage from the
renderer where rectangles are insufficient. Accumulate only the visible intersection in
paint order, respecting transparency, rotation and rounded clips. Avoid a full mask per item.

- In native-only mode, the closest explicit setting wins from element through Inklet and
  container to dashboard. Images start on and the dashboard off. Snap other pixels to the
  nearest native color. With native-only off, dither the whole picture. Keep solid native
  labels over photos and include non-native overlays in the underlying dithered area.
- Anchor fill-only shade patterns to the display so adjacent fills meet. Keep their native
  dots intact. Check text and icon contrast against the actual converted background. Name
  the item and allow selection without changing any pixels (R 17.12).
- Test a chart beside a photo and overlapping labels. Compare preview, Media Source and send
  after cropping and turning, including the full-color fallback without a compatible library.
  Test the view-only comparison switch and a second pass with `tone_compression: 0`.

### Primitives and data inside a frame

Keep all 16 primitives in absolute mode. Before admitting a type to flow, test intrinsic size,
placement, translation, bounds and drawing. Keep `rectangle_pattern` absolute until its adapter
measures the complete repeated extent and shifts only the origin. Keep the single canvas-wide
`debug_grid` outside flow, without a frame or handles. Explain unavailable placements.

- **Images (R 17.6–17.11).** Size to the allocated frame. Preserve the chosen crop across
  resizes and apply brightness, contrast and color strength before palette conversion. Test
  uploaded, embedded and rotating folder photos. Bound embedded bytes and round-trip the
  `data:` address in Code. A missing image must leave adjacent content in place.
- **SVG (R 17.10).** This roadmap target requires a backend library that passes the
  [SVG limits](FEATURES.md#svg-limits). Compare candidates before choosing one.
  Test size, shape and time limits, ignored active content and external references, paste
  feedback and a placeholder on later failure. If none qualifies, ask maintainers.
- **Charts and diagrams.** Reserve measured axes, labels and legends before plotting lines,
  bars or hourly rain. Keep history and statistics in providers. Use SDK geometry and ODL
  primitives for energy diagrams. Test sparse data, negative values and crowded labels.
  The excluded ODL `diagram` primitive stays out of scope.
- **Calendar (R 18.5).** Reserve an all-day row, map the selected hour range to the remaining
  height and place concurrent events side by side. Test boundary crossings, a narrow week
  and the optional time line with a fixed clock. Keep these decisions inside the Inklet.

### Step 4: styles and responsive variants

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

### Coverage

This table maps the full design, including future extensions, to the components and
steps they affect. The [initial scope](LAYOUT.md#steps) takes precedence for Lean Taffy.

Taffy supplies geometry. Studio and its libraries handle text, clipping, styles and editing.

| Requirement | Built in | Step |
|---|---|---|
| Shared metrics, alignment, ellipsis and line limits | `odl-renderer`, `odl-layout` | 1 |
| Rich text spans, underline, strikethrough | `odl-layout`, existing ODL | 1 |
| Letter and word spacing | `odl-renderer`, new `text` fields | 1 |
| Font family, weight, style and per-character fallback | `odl-renderer` | 1 |
| Per-axis Visible, Hidden and Clip with nested and rounded masks | Renderer, layout, Taffy | 2, 3 |
| Single-side borders and colors, mixed corner radii | `odl-layout`, `odl-renderer` | 2 |
| Margins (auto, negative), padding, `box-sizing`, min/max, percentages, aspect ratio | Taffy | 3 |
| Flexbox: direction, wrap, grow, shrink, basis, alignment, gaps, baseline | Taffy | 3 |
| Normal and balanced wrapping, reversed lines and minimum line count | Taffy | 3 |
| Linked and independent gaps and presets | Taffy, layout, Studio | 3, 4, 5 |
| Content distribution, item alignment and child overrides | Taffy, Studio | 3, 5 |
| Safe alignment by axis and child, enabled by default for new layouts | Taffy, `odl-layout` | 3 |
| Relative offsets and absolute children anchored to a container or Grid area | Taffy | 3 |
| `order` | `odl-layout` | 3 |
| Grid: spans, explicit and automatic placement, named lines and areas | Taffy | 3 |
| Negative lines, named spans, implicit track patterns and explicit overlaps | Taffy, Studio | 3, 5 |
| Grid auto placement by row or column, each with optional dense packing | Taffy | 3 |
| Grid geometry, visual guides and YAML track definitions | Taffy, `odl-layout`, Studio | 3, 5 |
| Vertical, horizontal and automatic Masonry, gaps and tolerance | Taffy `grid_lanes` | 3 |
| Tracks: px, %, `fr`, `repeat()`, `auto-fill`, `auto-fit` | Taffy | 3 |
| `auto`, `min-content`, `max-content`, intrinsic `minmax()`, `fit-content()` | Taffy | 3 |
| Named styles, inheritance, responsive variants | `odl-layout` | 4 |
| Editor support | Studio | 5 |

Left out, and documented as such:

- **Subgrid:** Taffy doesn't support it.
- **Masonry** uses automatic placement and a lane count. Dense packing, lane spans,
  explicit lane placement and individual track sizing stay exclusive to Grid.
- **Margins and minimum sizes** keep the controls already described. No additional
  automatic margin controls or minimum-size tooltips are planned.
- **Bottom-up Masonry:** defer custom stacking until the engine supports it.
- **Fixed viewport and sticky positioning** have little use on a static display.
- **Margin collapsing, floats, block layout:** little use on a static dashboard.
- **Selectors and the cascade:** named styles are simpler.
- **Element opacity, shadows, gradients, filters:** they dither into noise on most panels.
  Colors with alpha already work.
- **Choice of SVG library:** phase 17 decides it under the [SVG limits](FEATURES.md#svg-limits).

### Future test cases

- **Flexbox wrapping:** fit five of seven equal cards per line. Check normal (5+2) and
  balanced (4+3) placement, then reverse the lines. Test both axes, a three-line minimum
  with balanced wrapping and the unwrapped default.
- **Fixed frames:** add appointments to a calendar in a fixed Grid area. Verify that its
  frame and neighbouring cards stay put while the visible rows adapt. Repeat with only
  width or height fixed. Check that the automatic axis can grow, Visible allows overhang
  and clipping preserves the original overflow diagnostics.
- **Measured elements:** compare all six image modes on wide and tall frames. Check crop
  position after resize, a missing source and recovery. Test icons beside mixed-size text
  and constrained Inklet measurement. Decode generated QR codes from final PNGs at
  several payload sizes and rotations. Test one pixel below the minimum and preserve
  legacy fixtures. Compare preview and Media Source after a dashboard YAML round trip.
- **Element sizing:** compare a short badge, wrapping text and an unbreakable value with
  each fit limit. Check constraints, aspect ratio locking and Flexbox content basis.
  Compare inspector measurements with backend frames and drawn pixels. Resize and reload
  dashboard YAML to verify the original sizing rules still apply.
- **Overflow:** in a 160 px Flexbox row, give a shrinkable card 160 px of rigid content
  beside a fixed 40 px badge. Expect a 120 px card with Hidden and 160 px with Clip or
  Visible. Test one-axis masks, nested rounded clips, warning selection and dashboard
  YAML round trips. Compare preview and Media Source pixels with guides on and off.
- **Spacing:** compare linked and independent gaps in both wrapped Flexbox directions,
  Grid and Masonry. Test percentage gaps in fixed and content-sized containers and
  verify preset overrides survive unrelated edits and YAML round trips.
- **Alignment:** compare the three space distributions with spare room and fixed gaps.
  Test reversed rows, wrapped columns, Grid cells and supported Masonry axes. Check mixed
  font baselines against drawn ink. Override one axis, reset it, change the parent and
  verify inheritance in the preview and after a dashboard YAML round trip.
- **Safe alignment:** grow a centered card past the frame height. Check that its top stays
  visible, it remains horizontally centered and the overflow warning names it. Shrink it
  and check that it centers again. Repeat for end alignment, horizontal overflow, child
  overrides and Inklets. Verify that disabling safety preserves the requested alignment.
- **Diagnostics:** select each box layer and compare its highlight to the backend rectangle.
  Follow a warning to its field. Verify that a superseded preview cannot replace the guides
  and switching overlays leaves the dashboard, ODL and PNG unchanged.
- **Grid editing:** check guides at odd widths and with collapsed `auto-fit` tracks.
  Set named areas in YAML and change a gap in Design. Check undo, reload and export.
- **Advanced Grid:** add explicit and implicit columns under a full-width header and
  check its last line. Test alternating implicit sizes on both axes, multiple names on
  one line, repeated names, named spans and unresolved references. Overlap two items,
  verify paint order and place a third automatically. Compare auto-fill and auto-fit
  at two sizes and confirm YAML preserves the track rules after a visual edit.
- **Grid packing:** in a three-column Grid, place children spanning two, two and one
  columns. The last child starts in row two by default and fills the first-row gap in
  dense mode. Transpose the case for column placement. Toggle a child's visibility and
  verify explicit cells stay fixed and editor guides match the backend in all four modes.
- **Child positioning:** offset a relative child and verify its neighbours stay put. Switch
  it to Absolute and verify they reclaim its space. Resize a Grid area and check that a
  badge stays anchored to its corner. Compare bounds and pixels after reload.
- **Directions:** combine reversed Flexbox items with normal and reversed wrapping on
  both axes. Test both Masonry axes, automatic track selection and orientation variants.
  Check gaps, percentage tolerance and overflow on each axis. Verify YAML round trips,
  Inklet placement and unchanged document and paint order.
- **Masonry tolerance:** with the cursor at column one and next positions of 105 and
  100 px, expect column two at 0 px tolerance and column one at 5 px. Change 105 to 106
  and verify the switch back. Repeat identical inputs, resize for percentages
  and check cursor order and overflow warnings with infinite tolerance.
- **Fixed displays:** grow one card in a two-column Masonry layout until another crosses
  the bottom edge. Check the column gaps, unchanged neighbouring Grid areas, the named
  overflow warning and matching cropped pixels in preview and Media Source.

### Caching and invalidation

Add each cache alongside the feature it serves. Keep caches automatic, in memory and
disposable. Exclude them from dashboard files, Home Assistant Store and inspector settings.

1. Reuse the bounded text cache from step 1. Benchmark caching loaded fonts.
   Recompute percentages against the current dimensions. In step 4 reuse static style and
   layout definitions. Resolve variants, templates, time and live data for each render.
2. Benchmark decoded static images and parsed or rasterised static SVGs separately. Include
   source identity, requested size and every relevant rendering option in the cache key.
   Enable each only if the measured savings justify its memory use.
3. Compare a fresh tree without optional caches, a fresh tree with the resource
   and definition caches, and a trial that retains trees between renders. Use the same
   [timing procedure](LAYOUT.md#performance-testing) and inputs. Measure static repeats, clock
   ticks, single and multiple sensor changes, calendar growth, Masonry reflow, Grid resizing,
   resolution changes, rapid edits and concurrent requests for different dashboards.
4. Retain trees only if they improve representative end-to-end timings over the cached
   fresh tree and pass memory and correctness checks. Otherwise keep fresh trees.

Keep incremental invalidation in the [engine][future]. Isolate revisions and display
requests. Redraw paint-only changes and recompute uncertain or failed entries.

Bound caches by bytes, evict least recently used entries and release idle trees. Clear
affected entries on resource changes or integration reload. Drop optional caches under
memory pressure. Count retained trees in the [layout memory budget](LAYOUT.md#resource-limits)
and measure total process memory separately. Verify memory plateaus during prolonged use.

Compare cached and fresh runs with identical inputs in regression tests. Require identical
ODL, PNG pixels, geometry, line breaks, clips, warnings and hit areas. Change live inputs
between runs to check freshness. Exercise eviction, reload and fallback through the same
bounded rendering path. Keep preview and Media Source in sync without caching complete
dashboard PNGs across renders.

## Feature compatibility matrix

This matrix covers both Lean Taffy and later targets. Five targets still need a decision
or evidence. Clipping and Code view share one format decision. Rotation needs a shared-pivot
test. SVG needs bounded rendering tests. Slideshow support depends on firmware and HA actions.

Read each row against the target in [FEATURES.md](FEATURES.md). The sections and features
follow that file in order. **R** numbers are [roadmap steps](ROADMAP.md#order-of-the-open-phases).
**L** numbers refer to [layout work areas](LAYOUT.md#steps), including later extensions.
[L4](#step-4-styles-and-responsive-variants) covers deferred styles. A slash separates R and L.
Only an explicit roadmap dependency can delay a roadmap item.

| Fit | Meaning |
|---|---|
| Keep | Preserve current behaviour as a regression test. |
| Plan | The proposed layout or renderer work directly covers the target. |
| Shared | Studio or its SDK must combine rendering capabilities with other work. |
| Other | Studio, HA or a provider owns the feature. No new layout API is required. |
| Open | A design decision, measurement or external dependency still blocks a conclusion. |

These ratings describe design coverage. Only the roadmap authorises implementation.
The last column names the behaviour to verify or the work still needed.

[Dashboards](#dashboards) · [Layout](#layout) · [Text and style](#text-and-style) ·
[Primitives and data](#primitives-and-data) · [Inklets](#inklets) ·
[Inklet packages](#inklet-packages) · [Reliability](#reliability) · [Rendering](#rendering) ·
[Delivery](#delivery) · [AI assistants](#ai-assistants) · [Editor](#editor)

For the [send rules](FEATURES.md#studio-refresh-and-pause), determine eligibility in Studio
before rendering. An external upload never resets Studio's timer. A manual Studio send
overrides pause without ending it. The [SVG limits](FEATURES.md#svg-limits) apply in full. The
[excluded features](FEATURES.md#not-targets) stay out of scope.

### Dashboards

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Gallery | R10.1 | Other | Done. Studio draws missing or old pictures of the gallery one at a time and keeps them in memory. |
| Starting points | R16.4, 16.12 | Shared | Preview the result of skipped source slots. |
| First dashboard | R16.13, 15.1 | Other | The guide confirms saving and sending. Confirm scheduling with 15.1. |
| Editors | R12.7 | Shared | Compare pixels after copying as Advanced. |
| Import and export | R16.2, 16.5, 19.10 / L5 | Shared | Round-trip regions and locale in JSON and YAML. Include styles when supported. |
| Importing a file | R16.1, 16.2 | Other | Replace layout and items in one undo step. |
| Checking a file | R16.2 | Other | Check fonts, packages and mode before replacement. |
| Entities in a file | R16.4 | Other | Studio maps repeated source references once. |
| Web addresses in a file | R16.3 | Shared | Review nested image URLs before any fetch. |
| Display of a dashboard | R16.7 | Shared | Refit Basic and flag off-screen Advanced items. |
| Which way up a display hangs | R16.8 | Other | Studio sends numbered corners to set rotation. |
| Display margins | R16.14 | Shared | Fit inside physical edges at every rotation. |
| Preview on another display | R16.17 | Shared | Apply target geometry to a temporary render only. |
| Editing in two places | R13.7 | Other | Detect conflicting saves before overwriting edits. |
| Undo and saving | — | Keep | Preserve manual save and one undo per edit. |
| Earlier versions | R13.8 | Other | Restore saved versions without changing older ones. |

### Layout

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Advanced containers | L3, 5 | Plan | Test Flexbox, Grid and Masonry. Keep Absolute as default. |
| Basic grid | R16.15 / L5 | Shared | Move local dividers and retain legacy pixel rounding. |
| Splitting a Basic region | R16.16 | Shared | Split one region without moving its neighbours. |
| Basic layouts | R16.9 | Other | Studio supplies preset region definitions. |
| Moving Inklets in Basic | R16.10 | Other | Swap bindings and recompute destination frames. |
| Changing a Basic layout | R16.11 | Other | Warn before reassigning more Inklets than fit. |
| Different display sizes | L4 | Plan | Resolve variants by canvas size and orientation. |
| Clipping | L2, 3, 5 | Open | Settle nested ODL and Code view before clipping. |
| Overflow warnings | L2, 5 | Shared | Measure unclipped ink and select affected items. |

### Text and style

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Text | L1 | Plan | Align mixed runs and preserve explicit newlines. |
| Text that fits | R19.8 / L1 | Shared | Fit both axes and report failure at minimum size. |
| Numbers | R16.5 | Other | Format numbers locally before measuring the string. |
| Fonts | L1 | Plan | Match fallback fonts in measurement and drawing. |
| Borders and dividers | L2 | Plan | Paint individual edges and dividers inside gaps. |
| Shared look | L4, 5 | Plan | Resolve colour and density separately, then overrides. |
| Your own look | R19.9 / L4 | Shared | Studio saves and reuses named presets across dashboards. |
| Shades made of dots | R17.5 | Shared | Align fills across shapes in display coordinates. |

### Primitives and data

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| ODL primitives | R4 / L3 | Shared | Account for all 16 types, including absolute-only cases. |
| Value of an entity in a text | R19.3 | Other | Resolve the entity, value and unit before layout. |
| Pictures inside a dashboard | R17.9 | Shared | Resize, bound and export embedded bitmaps. |
| Cropping a photo | R17.7 | Shared | Preserve the chosen crop as the frame changes. |
| Adjusting a photo | R17.8 | Shared | Apply image adjustments before palette conversion. |
| Uploading a photo | R17.6 | Other | HA stores uploads and Studio references the result. |
| SVG drawings | R17.10 | Open | Prove bounded offline SVG drawing. |
| Bar charts | R18.8 | Shared | Fit ODL bars to time buckets and measured axes. |
| Expressions | None yet | Shared | Resolve templates in Inklet options before measuring. Keep templates. |
| Writing a template | R19.4 | Other | The editor suggests entity names and IDs. |
| Result of a template | R19.5 | Other | The backend reports field values and errors. |
| Rules instead of templates | R19.6 | Shared | Resolve visibility and colour before layout. |
| Data for Inklets | R8.2.1 | Other | Providers supply device entities. To-do lists have one already. |
| Attributes | R18.2 | Other | Providers read selected attributes for display. |
| Long-term charts | R18.7 | Other | HA supplies statistics. Bound data before charting. |
| Example data | R16.6 | Shared | Label editor samples. Never send simulated readings. |

### Inklets

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Sensors | R9.7, 9.9–9.11, 9.13 | Shared | Fit rows, tables and charts. Table is done: it cuts names first and then leaves out columns from the right. |
| Calendar and tasks | R9.8, 9.13 | Shared | Merge sources and reserve room for omitted counts. |
| Day and week against the hours | R18.5 | Shared | Place overlapping events side by side. |
| Room or person status | R18.4 | Other | Done: free or busy from the events of a calendar. Titles are hidden by default. |
| Weather | R9.4 / L2 | Shared | Fit separate views using shared forecast data. |
| Hourly weather chart | R18.6 | Shared | Done: rain bars and temperature share one axis of absolute time. |
| Energy overview | R18.9 | Other | Done: Studio combines HA energy sources and totals. The Inklet picks a table, columns or a list. |
| Photo frame | R17.11 | Other | Studio selects a photo and reports its next change. |
| Headings and time | R9.5, 9.6 | Shared | Fit headings and localised render times. |
| Countdown | R18.10 | Other | Inklet calculates days until the selected event. |
| Sun and moon | R18.11 | Other | Done: its provider computes sun and moon data locally. |
| Status strip | R18.3 | Shared | Fit available display readings and omit missing ones. |
| Fitting the frame | L1, 2 | Shared | Preserve the main reading before fitting whole rows. |
| Text size | L1, 2 | Shared | Scale content without changing zoom or rule thickness. |
| Reusable compositions | R9.13 | Shared | Keep relative geometry and style references on reuse. |
| Editing beyond the options | R8.5.4 | Shared | Preserve clips in editable snapshots. |

### Inklet packages

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Installing | R10.4, 20.1 | Other | Settings controls package installation and removal. |
| Notice before installing | R20.1 | Other | Require consent before executing uploaded code. |
| Inklets from other integrations | R20.4 | Other | Use the same SDK for every package. |
| Updates | R8.3.4 | Other | Migrate options before resolving appearance. |
| Studio version an Inklet needs | R20.2 | Other | Loader skips the package and names the version. |
| Options of an Inklet | R18.1 | Other | Hide controls without clearing stored choices. |
| Development tools | R10.3 | Shared | Show emitted ODL and warnings beside devkit images. |
| Checking an Inklet | R20.3 | Shared | Check ink, clipping and translations in every fixture. |

### Reliability

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| A saved dashboard no longer passes validation | R13.1 | Other | Keep broken records intact. |
| An Inklet fails while drawing | R13.2 | Shared | Confine failures to the affected frame. |
| A data source fails | R13.3 | Other | Provider marks old data or supplies a placeholder. |
| A data source hangs | R13.4 | Other | Studio limits waits outside drawing jobs. |
| Reporting a problem | R13.9 | Other | Omit private content from diagnostics. |
| A picture fails to load | R13.6 | Shared | Skip failed images and name the item. |

### Rendering

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Preview | — | Keep | Compare delivery pixels at all four rotations. |
| Photos in the preview | R17.4 | Shared | Compare before and after colour handling in preview. |
| Low contrast | R17.12 | Shared | Check final contrast and identify affected items. |
| Display calibration | R17.13 | Shared | Test actual edges, colours and orientation. |
| Dithering only parts | R17.3 | Shared | Preserve coverage and paint order through clips. |
| Native colors of the display | R17.2 | Shared | Retain original colours across palettes. |
| Who dithers | R17.2 | Shared | Studio converts once or reports full-colour fallback. |
| Home Assistant Green | [Advisory](FEATURES.md#home-assistant-green) | Shared | Check compatibility at the end if hardware is available. |
| Display output | — | Keep | Draw with the preview margin, then cut it off. |

### Delivery

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Media Source | — | Keep | Render saved Ready data at the stable address. |
| Send to device | R14.1, 14.2 | Other | Studio hands the correct PNG and settings to HA. |
| Choosing where to send | R14.2, 14.8 | Shared | Use target margins, rotation and palette. |
| Waiting for a display | R14.7 | Other | Distinguish queued from confirmed deliveries. |
| Refreshing | R15.1 | Other | Coalesce changes before spending CPU on layout. |
| Switching dashboards | R15.2, 15.3 | Other | Studio selects the active rule and handles expiry. |
| Response to a button or touch | R15.2, 15.9 | Other | Urgent rules respect Studio pause. |
| Next and previous dashboard | R15.7 | Other | Move through a list on a trigger. |
| Dashboards that take turns | R15.7 | Other | Respect minimum intervals on automatic turns. |
| Touch areas | R21.1 | Shared | Map visible transformed regions to touch coordinates. |
| Swipes | R21.3 | Other | Studio interprets touch events as gestures. |
| Taps on an outdated picture | R21.2 | Shared | Use confirmed touch maps or ignore taps. |
| Slideshow | R21.4 | Open | Needs firmware storage and HA upload actions. |
| Controls in HA | R15.4 | Other | HA exposes selection, update time and send controls. |
| Short messages | R15.12 | Shared | Fit temporary text and restore the scheduled view. |
| Low battery | R15.11 | Shared | Place an ODL mark within the visible corner. |
| Display health dashboard | R15.13 | Other | Show actual delivery state and available telemetry. |
| Display groups and mirroring | R15.14 | Shared | Share schedules and render per destination. |
| Copying schedules | R15.15 | Other | Check display compatibility before copying. |
| Why a display changed | R15.5 | Other | Record the reason and outcome per destination. |
| Resend a picture | R15.16 | Other | Reuse the exact stored PNG without re-rendering. |
| What comes next | R15.8 | Other | Studio lists known changes until midnight. |
| Pause Studio updates | R15.9 | Other | Pause only Studio automation and rules. |
| A display that cannot be updated | R15.10 | Other | HA reports persistent delivery failures. |
| Unchanged pictures | R14.3 | Other | Compare the last accepted PNG and settings. |
| When to update next | R14.4 | Other | Sources and Inklets report the earliest change. |

### AI assistants

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Building dashboards with AI | R22.1 | Shared | Return positions and warnings for proposals. |
| Staying in control | R22.2 | Other | Require review and explicit save before publication. |

### Editor

| Feature | Steps | Fit | Compatibility check |
|---|---|---|---|
| Canvas | R2.10, 9.13 | Other | Editor guides and zoom leave output unchanged. |
| Rotating | R19.7 | Open | Verify shared pivots for rotated nested content. |
| Selecting and sizing | R19.1 | Shared | Use authoritative bounds for matching dimensions. |
| Editing several elements at once | R19.2 | Other | Apply shared properties in one undo step. |
| Narrow screens | R7.2 | Other | Adapt the editor shell independently of the display. |
| Code view | R3.6 / L2, 5 | Open | Resolve clips and dynamic positions in read-only ODL. |
| Dashboard YAML | R19.10, 19.11 / L5 | Shared | Apply once, undo once and preserve custom settings. |
| Languages | R16.5 / L1, 3, 5 | Shared | Refit translated text after a language change. |
| Time format | R16.5 | Shared | Measure localised times in both formats. |
| Languages of Inklets | R20.5 | Shared | Verify glyph coverage and wrapping in each locale. |
