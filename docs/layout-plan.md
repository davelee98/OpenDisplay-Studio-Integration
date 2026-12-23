# Layout modernization plan

Status: proposal, 23 December 2026. Nothing here is agreed with the maintainers or
scheduled in [`ROADMAP.md`](../ROADMAP.md) yet.

The goal is dashboards that look like well-designed web pages, written in ODL. Reading
existing HTML or CSS is out of scope, and nothing is rendered by a browser. Work starts with
text and card finish, which make the most visible difference and need no new layout engine.
Flexbox and Grid follow in a new `box` container, and the choice between Taffy and pure
Python is made then. Existing layouts keep today's engine and today's pixels.

- [Where we start](#where-we-start)
- [Steps](#steps)
- [Design](#design)
- [Coverage](#coverage)
- [Layout engine options](#layout-engine-options)
- [Packaging, testing and performance](#packaging-testing-and-performance)
- [Risks](#risks)
- [Open decisions](#open-decisions)
- [Sources](#sources)

## Where we start

Versions read: Studio 0.3.0, `odl-layout` 0.1.2 (Studio pins 0.1.1), `odl-renderer` 0.5.19
(Studio requires `>=0.5.13`).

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

## Steps

Each step ships on its own and has an exit test. Size counts reviewable pull requests: S is
1–2, M is 3–5, L is 6–10.

| Step | What people see | Where | Size | Depends on |
|---|---|---|---|---|
| 0. Agree and prepare | Nothing yet | All | S | Nothing |
| 1. Text | Mixed sizes on one baseline, font families and weights, line height | `odl-renderer`, `odl-layout` | L | 0 |
| 2. Card finish | Clipped rounded cards, borders on single sides, dividers | `odl-renderer`, `odl-layout` | M | 0; can run beside 1 |
| 3. Layout | `box` with flex and grid | `odl-layout` | L | 1 |
| 4. Styles | One "card" or "heading" reused everywhere, variants per screen size | `odl-layout` | M | 1; `box` variants need 3 |
| 5. Studio editor | All of it in the visual editor | Studio | L | 1–4 |
| 6. Release | Benchmarks, documentation, examples | All | M | 5 |

Widgets can use steps 1 and 2 as soon as Studio raises its version pins.

### Step 0: agree and prepare

- [ ] Agree the new names (`rich_text`, `group`, `box`) with the maintainers.
- [ ] Check that the Pillow installed by Home Assistant includes libraqm.
- [ ] Record every current `odl-layout` example as a fixture: element lists and PNGs.
- [ ] Collect three or four dashboard designs to match. They guide every later step and settle
      the engine question in step 3.

**Exit:** names agreed in writing, fixtures committed, designs chosen.

### Step 1: text

- [ ] Shared text measurer in `odl-renderer`: width, narrowest width, height, first baseline,
      lines and a cache.
- [ ] `rich_text` in `odl-layout`: spans with their own size, font and color, line height,
      alignment, ellipsis and line limit. It works inside today's rows, columns, grids and
      lists.
- [ ] Fonts by family, weight and style. Fallback per character, with a warning when no font
      has the character.
- [ ] Letter and word spacing in `odl-renderer`; underline and strikethrough drawn as lines.
- [ ] In Studio: raise the pins, make `with_font` cover list items and spans, and move one
      widget to `rich_text` as proof.

**Exit:** a property test draws random text in random boxes. The ink never leaves the measured
box, the line count always matches, and existing fixtures are unchanged.

### Step 2: card finish

Every new field is opt-in.

- [ ] The `group` element in `odl-renderer`: clip rectangle, corner radius, nesting.
- [ ] `overflow: hidden` on containers in `odl-layout`.
- [ ] Borders on single sides, with a color and width for each.
- [ ] Dividers between the children of a row, column or list, drawn inside the existing gap so
      nothing moves.
- [ ] In Studio: turn on `layout_report` warnings, so overflow is visible.

**Exit:** nested and rounded clips match golden images, and existing fixtures are unchanged.

### Step 3: layout

First, choose the engine. Sketch the designs from step 0 as `box` trees.

- If any needs columns or rows sized by their content, above all under spanning items, use
  Taffy.
- If `fr`, pixel and percentage tracks are enough, write `box` in Python. It follows CSS rules,
  and anything unsupported gives an error, never an approximation. Taffy can then replace it
  later without changing people's layouts.

Then build:

- [ ] Taffy only: the `odl-taffy` package, tested in the Home Assistant container on amd64 and
      aarch64 and timed on a Raspberry Pi.
- [ ] Box model: four rectangles, borders, percentages, aspect ratio.
- [ ] Flexbox, then grid placement and spans, then track sizing, then named areas. One pull
      request each.
- [ ] Nesting between `box` and the old containers, in both directions.

**Exit:** every supported feature has a Chrome reference fixture that matches within 0.5 px
before rounding. All designs from step 0 can be built.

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
- [ ] Dashboard styles: create, apply, override and reset.
- [ ] Move the basic-mode grid onto the same engine. This may shift existing frames by a pixel,
      so it needs a before/after comparison and its own decision.

The Code view stays flat, absolute ODL. `ROADMAP.md` gets a new phase, and its "Children
clipped to parent" deviation is updated.

**Exit:** save, reload and export keep every property, and the preview equals the Media Source
picture pixel for pixel.

### Step 6: release

- [ ] Publish benchmarks, the feature matrix and the known differences from CSS.
- [ ] Publish example dashboards: responsive cards, a complex grid, a table and mixed-style
      text.
- [ ] Drop the experimental label from `box`.

## Design

### Who does what

| Part | Responsibility |
|---|---|
| Studio | Stores the layout settings, edits them, shows the boxes the backend returns |
| `odl-layout` (stays pure Python) | Public API, validation, styles, text and image measuring, building the tree, turning boxes into ODL |
| `odl-taffy` (Rust, working name; only if step 3 chooses Taffy) | One function: styled tree and measure callback in, boxes out. No ODL knowledge |
| `odl-renderer` | Drawing, fonts, the shared text measurer, clipping |
| Firmware and BLE protocol | No change |

`odl-layout` reaches the engine through a small `GeometryEngine` interface. No Taffy name or
type appears in the public API, so the engine can be replaced.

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

A layout engine supplies only the geometry. Text, clipping, styles and the editor are ours to
build in any case.

| Requirement | Built in | Step |
|---|---|---|
| Shared text measuring, line height, alignment, ellipsis, line limit | `odl-renderer`, `odl-layout` | 1 |
| Rich text spans, underline, strikethrough | `odl-layout`, existing ODL | 1 |
| Letter and word spacing | `odl-renderer`, new `text` fields | 1 |
| Font family, weight, style and per-character fallback | `odl-renderer` | 1 |
| `overflow: hidden` with nested and rounded clips | `odl-renderer` `group` | 2 |
| Single-side borders and colors, mixed corner radii | `odl-layout`, `odl-renderer` | 2 |
| Margins (auto, negative), padding, `box-sizing`, min/max, percentages, aspect ratio | Layout engine | 3 |
| Flexbox: direction, wrap, grow, shrink, basis, alignment, gaps, baseline | Layout engine | 3 |
| `order` | `odl-layout` | 3 |
| Grid: spans, explicit and automatic placement, named lines and areas | Layout engine | 3 |
| Tracks: px, %, `fr`, `repeat()`, `auto-fill`, `auto-fit` | Layout engine | 3 |
| Content-sized tracks: `auto`, `min-content`, `max-content`, content-based `minmax()`, `fit-content()` | Taffy only | 3 |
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

## Layout engine options

This is the evidence for the choice in step 3. Taffy, a Rust layout library, is the leading
candidate, through a small binding of our own. Pure Python is enough if the chosen designs need
only fixed and proportional tracks. Stretchable, the existing Python binding for Taffy, is
ruled out.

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

Times are medians on one x86-64 PC and include building the tree. A Raspberry Pi will be
slower, and step 3 measures that.

Stretchable placed a footer with `grid-column: 1 / span 2` in columns 2–3 when a sidebar spanned
the rows beside it. Taffy 0.17.0 places it correctly.

- **Fix Stretchable upstream.** It would need a jump from Taffy 0.7.7 to 0.17.0 and a looser
  `attrs` pin, on someone else's schedule. Much of its cost is also in its Python style
  objects: building 400 cells took 225 ms before any layout ran.
- **Write a CSS subset in Python.** Still open. It covers `fr`, pixel and percentage tracks,
  spans, named areas, flex with min/max sizes, and wrapping. Content-sized tracks under
  spanning items are the hard part, and would be left out.
- **Extend today's engine.** Rejected for CSS layout, but it stays for existing layouts.

Taffy is widely used in Rust (28 million downloads, 370 dependent packages; Servo, Bevy and Zed
among them) and hardly at all from Python, so the binding would be ours to maintain.

## Packaging, testing and performance

### Packaging

This applies only if step 3 chooses Taffy. Steps 1 and 2 stay pure Python.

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

### Performance targets

Proposed for x86-64, to be adjusted after the Raspberry Pi run. Layout, text measuring, drawing
and dithering are timed separately.

| Case | Target | Proof of concept |
|---|---|---|
| Typical dashboard, about 15 boxes | under 5 ms | 1.2 ms |
| 400 text cells | under 50 ms | 37 ms |
| 400 cells without text | under 5 ms | 0.24 ms |

Text measuring dominates, so the cache comes before any engine tuning. Today's engine also slows
sharply with depth, from 1.3 ms at 5 nested containers to 23 ms at 14, so the benchmarks need a
deep-nesting case.

## Risks

| Risk | Response |
|---|---|
| If chosen: Taffy is pre-1.0 and changes often | Pin the exact version; upgrade only when every Chrome fixture still passes |
| Two layout engines to maintain | Freeze the old one: bug fixes and the opt-in drawing fields only. Consider merging after step 3, if a comparison shows identical pixels |
| A `group` reaches a renderer that doesn't know it | Raise the minimum renderer version in each consumer; emit `group` only when needed |
| Font shaping differs between machines | Check the libraqm version at start-up and warn |
| The editor work outgrows its step | Ship widget-only support first; it is useful without editor changes |

## Open decisions

- [ ] Before step 1: do the maintainers accept `rich_text`, `group` and, later, `box`?
      `odl-layout` and `odl-renderer` belong to OpenDisplay, and Studio to Misiu.
- [ ] Before step 1: should existing `text` keep its two known bugs for compatibility?
      Recommended: yes, with an opt-in `white_space` field for the line breaks.
- [ ] Before step 1: add `text-transform` and tabular numbers? Recommended: yes, both are small.
- [ ] Before step 3: Taffy or pure Python? Decided by the designs collected in step 0.
- [ ] Before step 3: is `box` the right name? The alternative is a `css: true` switch on `row`,
      `column` and `grid`, which gives one name two behaviours.
- [ ] Before step 4: add style variables, one place for colors and spacing? Recommended: yes.
- [ ] Only with Taffy: is a Rust package accepted, and where does it live? Recommended: inside
      the `odl-layout` repository, released as its own package.

## Sources

- [Taffy changelog](https://github.com/DioxusLabs/taffy/blob/main/CHANGELOG.md) and
  [crate page](https://crates.io/crates/taffy)
- [Stretchable repository](https://github.com/mortencombat/stretchable) and
  [PyPI page](https://pypi.org/p/stretchable)
- Source of Home Assistant 2026.7, `odl-layout` 0.1.2, `odl-renderer` 0.5.19 and Studio 0.3.0

Four reference renderers (hass-eink-dashboard, tesserae, trmnl-framework, satori) have not been
examined, and nothing above relies on them.
