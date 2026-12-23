# Lean Taffy integration and coordination

**Scope frozen on 23 December 2026.** The [steps](#steps) define the first release.
New requests go in the [layout backlog](LAYOUT_BACKLOG.md). Only a [roadmap](ROADMAP.md)
step authorises implementation. Lean Taffy comes first in
[milestone 0](ROADMAP.md#milestone-0--lean-taffy), before phase 13.
The first dashboard and automatic refresh must work with today’s layout.

## Release scope

Give dashboard authors three automatic layouts in Advanced. Arrange ready-made Inklets
in a row or column, align them in a Grid or pack different heights into Masonry. Keep
the visual controls small and round-trip the complete supported dashboard in YAML and
JSON. Basic, existing absolute layouts and older Inklet packages keep working unchanged.

The existing Media Source must keep working for legacy dashboards with or without Taffy.

## Repository ownership

Coordinate work here on `studio_v2`. Keep the release order, effort estimates, integration
checks and [cross-repository backlog](LAYOUT_BACKLOG.md) in Studio.

| Repository | Responsibility |
|---|---|
| [Studio fork](https://github.com/davelee98/OpenDisplay-Studio-Integration/tree/studio_v2) | Dashboard schema, editor, Inklet frames, Home Assistant and end-to-end tests |
| [odl-layout](https://github.com/OpenDisplay/odl-layout/tree/studio_v2) | Layout properties, measurement, geometry, diagnostics and optional `odl-taffy` wheels |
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
Preview, Media Source and sends share this path. Only a `box` needs Taffy. Color conversion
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
2. Studio pins `odl-layout` 0.1.1, so it has no `layout_report`, row spans or readable-text
   floor.
3. `sdk.compose` calls `layout()`, so overflow never becomes a warning. `_inside` in
   `compiler.py` checks only an element's anchor point.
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

Reuse the existing frame contract. Give each Inklet its allocated box and let it adapt
inside that box. Use declared minimum and default sizes where available. Keep warnings
associated with the owning item. No new measurement interface is required from packages.
Converting an Inklet to elements (R 8.5.4) makes a static dashboard snapshot. It leaves the
package untouched.

## Steps

Step numbers stay stable for roadmap references. Step 5 follows step 3 directly.
Start with step 0. R 19.8 needs step 1. R 19.10 and R 19.11
cover the file and tab portions of step 5, respectively.

| Step | Deliverable | Depends on | Target developer days |
|---|---|---|---:|
| 0 | Verify the binding, wheels and baseline | Existing Studio | 4 |
| 1 | Reuse text measurement and basic fitting | 0 | 4 |
| 2 | Report layout overflow by item | 0 | 3 |
| 3 | Binding, schema, layout and Inklet frames | 0–2 | 20 |
| 5 | Inspector subset, YAML files and editable YAML tab | 3, R 16.1–16.4 for files | 11 |
| 6 | Regression tests, examples and documentation | 5 | 8 |

The combined planning estimate across repositories is 45–60 developer days,
targeting 50 with contingency up to 70.
Reassess after step 0, including the cost of the YAML tab in step 5. This assumes
existing rendering primitives, reusable editor fields and no major renderer changes.
It excludes upstream review delays, the separate import work in R 16.1–16.4 and later
enhancements. Complete R 16.1–16.4 after the inspector and before R 19.10.
Test each change as it lands. The final step covers verification across components.

### Step 0: agree and prepare

- [ ] Confirm maintainer acceptance of the [packaging decision](#packaging) and agree
      who publishes the wheels.
- [ ] Load the binding in Home Assistant on amd64 and aarch64.
- [ ] Record cold and warm results, verify supported text metrics and check the
      [layout memory budget](#resource-limits) on available hardware.
- [ ] Freeze inputs for the three [acceptance dashboards](#acceptance-dashboards).
      Record baseline PNGs for existing layouts. Test the new automatic layouts once
      step 3 supplies them.

### Step 1: text

- [ ] Connect the layout library’s plain-text fitting and measurements to the existing
      renderer fonts and SDK. Compare wrapped lines and explicit breaks against drawn
      text. Preserve legacy pixels. R 19.8 adds the standalone Text control later.

### Step 2: warnings

- [ ] Report overflowing frames, known text overflow and available Inklet warnings with
      the owning item name. Use the existing warning UI. Keep overhang visible in the
      editor margin and crop only at the display edge. No per-container masks or new
      renderer primitives are required. Do not claim pixel-accurate ink detection.

### Step 3: layout

- [ ] Integrate the [engine specification][engine] through `odl-layout`. Map opt-in
      `box` containers to Flexbox, Grid and vertical Masonry. Validate the supported
      properties in Python and TypeScript. Keep the original rules in the dashboard.
- [ ] Resolve nested frames before drawing. Preserve template-driven geometry.
      Reject incompatible placement changes with an item and field error.
- [ ] Return stable ids, resolved frames in `itemBounds` and warnings through the existing
      backend path. Preserve the tree limits and hidden subtrees from R 1.5.
      Use the allocated frame for Inklets. Keep unsupported primitives in absolute mode.
      Preserve the existing Basic grid and its rounding. Taffy must never be required
      to render a legacy dashboard.

### Step 5: Studio editor

Keep Basic's region grid and Advanced's existing absolute placement. Absolute stays the
default. Reuse the inspector, tree, undo history, selection overlays and backend preview.
The table defines the visual subset for new Advanced containers. Track and
area designers, drag-to-span and interactive gap resizing are outside this scope.

| Control | Visual editor |
|---|---|
| Layout | Absolute, Row, Column, Grid or Masonry |
| Size | Auto, pixels or percentage, with minimum and maximum sizes |
| Spacing | Padding and row and column gaps |
| Arrangement | Common alignment and distribution, child order and normal wrapping |
| Grid | Equal column count and numeric row and column spans |
| Masonry | Column count |
| Inklet | Library selection, frame, sources and package options |

- [ ] Keep fractional track lists, aspect ratio and precise grow and shrink values in
      dashboard YAML. Show the resolved preview for supported file settings. When a
      simple control cannot represent a value, identify it as custom. Preserve it on
      unrelated edits. Require explicit replacement before discarding a custom rule.
- [ ] Implement dashboard YAML file import and export alongside JSON (R 19.10). Reuse
      the versioned document and all import checks in R 16.1–16.4. Reject duplicate keys
      and unsupported types. Offer a new Draft or same-mode replacement. Keep Home
      Assistant Store for persistence.
- [ ] Add the [editable YAML tab](#dashboard-yaml-and-rendered-odl) with Apply and Cancel
      (R 19.11). Share the dashboard format and backend validation with R 19.10.
- [ ] Test that changing a gap visually preserves a custom Grid track list, templates
      and Inklet options through undo, save, reload and export. A failed import must
      leave the dashboard unchanged. Round-trip both modes through both file formats.
      Compare documents and pixels, including empty Basic regions. Extend these tests
      to saved proportions and splits when R 16.15–16.16 land.

### Dashboard YAML and rendered ODL

Offer three tabs. **Design** edits common settings visually. **YAML** edits all supported
dashboard settings, including rules the inspector cannot represent. **ODL** keeps the
existing Code view read-only and shows flat ODL with absolute coordinates. Preserve
raw expressions and apply container offsets to coordinate expressions as in R 3.6.
Never reconstruct the dashboard from ODL.

Open YAML from the current dashboard, including unsaved Design changes. Typing changes
only a temporary draft. If a user tries to leave with pending changes, let them apply,
discard or keep editing. Never silently discard the draft.

- **Apply** uses the same backend validation and source checks as R 19.10. Review web
  addresses, including templates, before loading anything from them (R 16.3). Preserve
  dashboard identity and mode. On success, update Design and refresh the preview as
  one undoable change.
  Save remains a separate action. On failure, keep the draft and identify the location
  or field and the problem. Leave the dashboard, preview and undo history unchanged.
- **Cancel** discards only the YAML draft and returns to Design. Earlier unsaved changes
  remain intact.

Test both dashboard modes, incomplete YAML, correction and reapplication, Cancel,
switching tabs with pending edits, undo and redo, and saving and reopening. Verify that
typing alone never changes the picture and that YAML-only settings survive visual edits.

### Step 6: release

- [ ] Publish examples for all three automatic layouts. Compare
      old dashboards with and without the wheel. Require unchanged legacy pixels and
      matching preview, Media Source and send pixels for the same data, destination
      and output settings after cropping and rotation.

Extend these tests as later features land. Keep example data in the editor only (R 16.6).
Check unequal physical margins at all four rotations (R 16.14). Verify that temporary
display previews (R 16.17) and color comparisons (R 17.4) leave delivery unchanged.

### Acceptance dashboards

Use a sensor strip on a 296×128 display, an 800×480 Grid with a spanning header and a
1200×1600 Masonry dashboard of ready-made Inklets. Test a missing source, an overflowing
label, resizing and YAML round trips. Freeze time and provider data for pixel comparisons.

## Design

Studio evaluates supported templates, passes measured content and constraints to
`odl-layout` and maps geometry and warnings back to dashboard item ids. The compiler
emits absolute ODL. Studio uses the public Python interface and keeps native types out
of the dashboard and editor. Reject arithmetic in layout dimensions with a field error.
Continue to evaluate Home Assistant templates only in supported fields.

## Packaging, testing and performance

### Packaging

Confirm upstream acceptance and wheel publishing responsibility with the
`odl-layout` maintainers. Test installation in Home Assistant on amd64 and aarch64.
Verify that Studio starts and renders Basic and legacy dashboards when the native
wheel is absent. A dashboard requiring `box` should report the missing dependency
clearly and remain intact. Never approximate its layout.

### Testing

- **Compatibility:** byte-identical element lists and PNGs for every existing example.
- **Geometry:** run the [engine tests][engine] in `odl-layout`. In Studio, compare
  returned frames with `itemBounds`, editor overlays and absolute ODL for nested
  containers, odd widths, Grid spans and variable-height Masonry cards.
- **Golden images:** four sizes from 296×128 to 1200×1600, in monochrome, four-color and
  six-color palettes.
- **Reproducibility:** freeze clock, time zone, language, data, image bytes, palette, dithering
  method and bundled fonts. Record font hashes and library versions including Pillow and
  libraqm. Compare ODL, geometry, warnings and pixels on cold and warm repeats. Review any
  golden changes on Linux and Windows. Keep legacy fixtures separate from opt-in examples.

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
| Whole picture: 800×480 | Not run | 0.15–0.2 s | under 0.5 s |
| Whole picture: 1200×1600 | Not run | 0.5–0.6 s | under 1.5 s |

The whole-picture estimates include only the 14-box layout, drawing and encoding.
Measure the full pipeline before reporting compatibility.

The 400-cell cases are standalone engine benchmarks. Studio keeps the 256-item and
eight-level limits from R 1.5. See the [prototype results][engine] for measurement context.

## Risks

| Risk | Response |
|---|---|
| Too slow on a Green | Measure first, then tune text caching and PNG encoding. |
| Two engines | Limit legacy changes to fixes and opt-in drawing. Require parity before merging. |
| Font metrics differ between machines | Compare real text bounds on each target platform. |
| The editor scope grows | Keep the inspector limited to the controls in step 5 |
