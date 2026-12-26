# ODL coverage and renderer deltas

Which ODL draw types the editor offers, and where the editor deliberately
differs from `odl-renderer`. Studio's manifest allows `>=0.5.13`. The test requirements
pin 0.5.13. The [baseline review](../ROADMAP.md#milestone-0--lean-taffy) compared that
version with 0.5.19: only icons differ, and the maintainer approved the changes. The
renderer is the truth: when its behaviour and the ODL documentation disagree,
this file records the difference.

## Primitives in the editor

The editor offers every ODL draw type except `diagram` (see the gaps below).
Each is one file in `custom_components/opendisplay_studio/primitives/<type>.yml`;
the panel builds its library, fields and new-item defaults from these files and
the backend validates from the same data.

| Type | Geometry | Position and size | Other fields |
|---|---|---|---|
| `text` | point | x, y, size | value, color, anchor, max_width, truncate, font, align, spacing, stroke_width, stroke_fill, parse_colors |
| `multiline` | point | x, y, size, offset_y | value, delimiter, color, anchor, font, align, spacing, stroke_width, stroke_fill, parse_colors |
| `rectangle` | box | x_start, y_start, x_end, y_end | fill, outline, width, radius, corners |
| `rectangle_pattern` | pattern | x_start, y_start, x_size, y_size, x_offset, y_offset, x_repeat, y_repeat | fill, outline, width, radius, corners |
| `line` | line | x_start, y_start, x_end, y_end | fill, width, dashed, dash_length, space_length |
| `polygon` | points | points | fill, outline |
| `circle` | point | x, y, radius | fill, outline, width |
| `arc` | radial | x, y, radius, start_angle, end_angle (degrees, also with a fraction) | fill (pie slice), outline, width |
| `ellipse` | box | x_start, y_start, x_end, y_end | fill, outline, width |
| `icon` | point | x, y, size | value, fill, anchor, stroke_width, stroke_fill |
| `icon_sequence` | point | x, y, size | icons, direction, spacing, fill, anchor, stroke_width, stroke_fill |
| `qrcode` | point | x, y, boxsize | data, border, color, bgcolor |
| `dlimg` | image | x, y, xsize, ysize | url, resize_method, rotate |
| `progress_bar` | box | x_start, y_start, x_end, y_end | progress, direction, background, fill, outline, width, show_percentage, font_name |
| `plot` | box | x_start, y_start, x_end, y_end | data (1-4 series), duration, low, high, round_values, font, debug, ylegend, yaxis, xlegend, xaxis |
| `debug_grid` | canvas | none | spacing, line_color, dashed, dash_length, space_length, show_labels, label_step, label_color, label_font_size, font |

### In an automatic container

A container that arranges its elements decides the position of a primitive, and often its
size. LAYOUT.md has the [rules for each type](../LAYOUT.md#automatic-primitive-placement).
Studio then sends absolute ODL as always, with these differences from the stored fields:

- `text` and `multiline` get `exact_layout: true`, a `max_width` from their frame (`text`
  only) and an anchor that starts at the top.
- `icon` and `icon_sequence` get the anchor `la`.
- A `rectangle` too small for its outline is filled with the color of the outline, and one with
  single round corners gets a radius that fits.
- A `progress_bar` or `plot` leaves out its percentage, labels or axes when they have no room.

### Rotation

Every type but `debug_grid` has an optional `rotation` (degrees clockwise, -360 to 360,
in the Layout section). Left empty, it is not sent to the renderer, so a dashboard made
before the field existed is drawn exactly as it was.

The renderer draws the element upright on a transparent layer the size of the canvas and
turns that layer about the middle of what was drawn, so the pivot is the middle of the ink,
not of the box the editor measures: a line of text has room above and below its letters,
and an arc has empty room in the quarter it does not cover. The backend therefore draws
each turned primitive upright, finds its ink, and reports that point as `itemPivots` in
`compose_preview` for the editor's frame to turn about. `dlimg` and `plot` are not measured
this way (their ink depends on a download or on recorded history), so their frame turns
about the middle of the box. `dlimg` also keeps its own `rotate`, which turns the picture
inside its frame, not the element.

A turned element is drawn clipped by the display like any other, so one that is turned
partly out of the picture shows only what is in view.

### Not in the editor

- `diagram`, `mirror` and `pivot`: out of scope (ROADMAP phase 4).
- Percentage coordinates (`"50%"`): positions and sizes of an element are whole pixels, and the
  validator rejects percentages, also from a template or an Inklet. The ODL tab always shows pixels.
  For shares of the display, put the elements in a Row, Column or Grid as large as the display
  (ROADMAP 16.18) and give them a size in percent.
  In the renderer `100%` is one pixel past the last one.
- Expressions inside a plot's series and axes: they are edited as literals. A
  template can drive any top-level field.
- The `points` of a polygon cannot be an expression inside a container: the
  container's offset would have to be added to every point of the result.

## Deltas

### Defaults differ from the renderer's

A new element starts from the definition's default, which the editor chose for
a useful first result. The renderer's own defaults apply only to fields an ODL
document leaves out.

| Field | Editor default | Renderer default |
|---|---|---|
| `text.size` | 32 | 20 |
| `qrcode.boxsize` | 3 | 2 |
| `multiline.offset_y` | 42 (1.3 x the default size) | required, no default |

### Item bounds are measured, not computed

The outline the panel draws comes from the backend (`compose_preview` ->
`itemBounds`). `measure.py` measures every type; most have a size that follows from
their fields. Text and QR codes do not, so the backend measures them with the
renderer's own code paths:

- **Text.** Its height is the font's ascent plus descent for every line
  (`odl_renderer.measure_text`), so it always contains the glyphs. Its width ends
  exactly where the widest line's ink ends: the renderer draws text without
  anti-aliasing, and outline metrics (even for that mode) include spacing after
  the last glyph, so the bitmap is drawn and its ink measured. Colour markup
  (`[red]...[/red]`) is not counted when `parse_colors` is on. The box sits where
  the anchor puts it: the first letter of a Pillow anchor is horizontal (left,
  middle, right), the second vertical (ascender or top, middle, baseline, bottom
  or descender). A multiline box is the union of its lines, `offset_y` apart.
- **Text with several lines at a top or bottom anchor** (`lt`, `mt`, `rt`, `lb`, `mb` or
  `rb`), typed or wrapped and without color markup. The renderer fails on these unless
  the element has `exact_layout: true`, so the backend adds it (`exact_text.py`) and the
  ODL tab shows it. Typed line breaks then stay when the text also wraps. The box is
  the one the renderer places the text by: as wide as the widest line, spacing after its
  last glyph included. Studio does not start with an `odl-renderer` that has no `exact_layout`,
  such as the pinned 0.5.13 (`compat.py`).

  The ODL tab shows `exact_layout` when the text has several lines at that moment. If a
  template sets `value`, `size` or `max_width`, a text with one line now is shown without
  it. ODL copied from there fails in the renderer once the text gets a second line. Add
  `exact_layout: true` to such a copy, or use the anchor `lm`, `mm` or `rm`. Studio itself
  checks the text at every render.
- **QR code.** The renderer builds the code with `version=1` and `fit=True`, so
  the number of modules grows with the data (21 modules for a few bytes, 37 for a
  36-byte address, ...). The side in pixels is
  `(modules + 2 x border) x boxsize`. The measurement uses the same `qrcode`
  parameters. Data beyond what a code can hold at the renderer's error correction
  (1273 bytes) is rejected by validation instead of failing at render time.

The other shapes follow from their fields: an icon sequence covers
`size + spacing` per icon (spacing defaults to a quarter of the size), a pattern
draws each cell one pixel larger than its size, and a debug grid covers the whole
display.

`tests/test_measure.py` renders the elements through the real renderer and
compares the boxes with the ink in the PNG: exact for QR codes, within 1 px on
the right edge for text, and glyph ink always inside the text box.

The panel keeps a local estimate for these two types only until the first preview
arrives, and to move an element smoothly during a drag.

### Images, history and fonts are resolved before the renderer

- **`dlimg`.** The renderer loads absolute file paths and web addresses itself,
  which would read any file the process can and block the event loop. The
  backend (`images.py`) resolves `camera.*` and `image.*` entities, `/local/...`
  and `/media/<source>/...` to bytes (read in the executor, only inside the folders
  Home Assistant serves, at most 16 MB), reads `http(s)://` addresses (at most 32 MB)
  and base64 data URIs, and gives the renderer the image data. All images load at
  the same time, each for at most 10 s. An image that cannot be loaded or decoded is left
  out and reported as a warning; the renderer would fail the whole picture. It also fails
  for `cover` and `crop` when the image is smaller than its frame on both axes, so the
  backend enlarges the middle of such an image to fill the frame. The renderer ignores the EXIF
  mark that says how a camera was held. The backend adds the turn it asks for to `rotate`, and
  mirrors the picture itself for the four marks that need it. The ODL tab shows the `rotate` of
  the element, so another program that draws this ODL can show such a photo on its side.
- **`plot`.** The renderer asks a `DataProvider` for history while it draws.
  The backend (`history.py`) reads the recorder once per compile, for the longest
  span any plot asks for, and hands the renderer that history. A plot without
  numeric history, or without a running recorder, is left out with a warning
  instead of failing the picture. When the recorder fails or takes longer than 10 s,
  all plots are left out with one warning. The renderer cannot draw a time label with
  several lines, so a line break in `xlegend.format` is drawn as a space.
  The grid styles of `yaxis` and `xaxis` are `dotted`, `dashed` and `lines`, which the
  inspector calls Solid. The renderer draws no grid for any other style. Studio used to
  offer `solid`; a stored or imported `solid` is read as `lines`.
- **Fonts.** A font is a file name, never a path. The renderer searches
  `<config>/opendisplay_studio/fonts` (passed as `font_dirs`, and used for measuring too)
  before the fonts that come with it: `ppb.ttf` and `rbm.ttf` of the renderer, and Carlito,
  Atkinson Hyperlegible, Inter, IBM Plex Mono and Barlow Condensed from `bundled_fonts/` of this integration (SIL
  Open Font License, see the README there). `bootstrap` and `opendisplay_studio/list_fonts`
  list both with the family and style each file says it has and the dashboards that use it.
  The panel shows each font in its own letters by loading the file itself
  (`/api/opendisplay_studio/fonts/<name>`, administrators only) as a browser font, so
  samples take the colors of the theme; the icon picker does the same with the icon font
  the renderer draws icons with (`/api/opendisplay_studio/icon-font`). `install_font` takes a `.ttf` or `.otf` of up
  to 2 MB (checked by loading it, never over another font) and `delete_font` refuses a
  font that dashboards use unless it is forced. A font that is gone is not an error: the
  compiler draws that text with `ppb.ttf` and warns `<name>: font X is not installed`, and
  the dashboard keeps its choice, so installing the font again brings it back. A font an
  expression picks is checked when it is drawn, not when a font is removed.

### Palettes

The palettes are the color schemes of the `opendisplay` library (`epaper_dithering.ColorScheme`),
in `palettes.json`: `MONO` (`bw`), `BWR`, `BWY`, `BWRY`, `BWGBRY` and `BWGBRY_SPLIT`
(`spectra6`), `SEVEN_COLOR`, `GRAYSCALE_4` and `GRAYSCALE_16`: every scheme a device can be configured with (firmware values
0-8). The library's `GRAYSCALE_8` is not offered, because no firmware has it. The renderer
names black, white, red, yellow, blue and green; the gray levels (`#555555`, ...) and orange
(`#ff8000`) are stored as hex, because the renderer would draw an unknown name white.
`tests/test_palettes.py` renders every color through the real renderer and compares it with
the hex the panel draws. The accent is the one the `opendisplay` integration passes to the renderer for the scheme
(`ColorScheme.accent_color`): yellow for `BWY`, black for `MONO` and the grays, red otherwise;
the renderer draws any accent but yellow as red.
