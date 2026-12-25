# Color and dithering

Written 23 December 2026. **Nothing here is built yet.** This spec belongs to the color targets in
the [feature targets](../FEATURES.md): photos in the preview, dithering only parts, native
colors, and shades made of dots. It ranks below the [vision](../VISION.md) and the feature targets.
The steps are in phase 17 of the [roadmap](../ROADMAP.md).

**Native colors** are the colors a display can really show, such as black, white and red.
**Dithering** mixes dots of native colors to imitate the ones it cannot show.

## The idea

Studio dithers, with the same library as the OpenDisplay integration, and sends a picture that has
only native colors. The preview, the Media Source and a send then have the same pixels.

```
ODL ─▶ odl-renderer ─▶ cut the margin ─▶ native colors and dithering ─▶ turn ─▶ PNG
```

Color is handled once, on the picture as it is designed and before it is turned for the display.
Turning first would give other dots than the preview shows.

## Rules

### Native colors only

- Each dashboard has the option **Use only native colors**, on by default.
- **On:** each pixel outside a dithered part becomes the nearest native color. That includes the
  soft edges of pictures, icons and SVG drawings.
- **Off:** any color can be picked, and the whole picture is dithered.
- The color a user picked is stored, not the color it became. Moving a dashboard to another display
  and back loses nothing.

### Dithering parts

- Each element, Inklet and container has **Dithering**: on, off, or the same as what it is in.
- The closest setting wins: element, Inklet, container, dashboard.
- Image elements start with dithering on, everything else with the setting of what it is in. The
  dashboard starts with it off.
- The method, such as Burkes or ordered, is set once per dashboard (ROADMAP 14.1).
- Elements on top of a dithered part stay solid when they have native colors. In other colors they
  are dithered together with what is below them.

### Nearest color

- The library chooses it. Studio has no color matching of its own.
- It uses the measured colors of the linked display where OpenDisplay has them, and the ideal colors
  of its color set otherwise.

### Shades made of dots

- Each shade is a fixed pattern of two native colors in steps of a quarter:

| Display has | Shades |
|---|---|
| Black and white | Light gray, gray, dark gray |
| Any other color | That color mixed with white and with black, such as pink and dark red |
| Red and yellow, but no orange | Orange |
| 4 or 16 grays | None are needed |

- Shades are for fills only. Thin lines and text would break up into dots.
- The pattern is fixed to the display and not to the element, so areas next to each other match.
- Shades count as native colors, because every dot is one. Dithering does not change them.
- A shade the display cannot make becomes the nearest shade or color it has.

### Preview

- The editor shows the picture that will be sent.
- A switch shows the picture before color handling, for comparison. It changes only the view.
- The margin around the display shows elements that hang out, without dithering.

### Sending

- Studio sends the picture with `tone_compression: 0`. Otherwise the OpenDisplay integration that
  ships with Home Assistant can change the dots.
- An automation of the user's own that sends the Media Source should do the same. The documentation
  says so.

## The library

Studio uses `epaper-dithering`, the library of the OpenDisplay integration. Home Assistant keeps
only one copy of a package, and the two OpenDisplay integrations need different versions:

| Integration | Needs | Seen in |
|---|---|---|
| From HACS | `epaper-dithering` 7.1 or newer, below 8 | 4.1.0 to 4.3.0 |
| Ships with Home Assistant | `epaper-dithering` 5.0.6 exactly, through `py-opendisplay` 7.2.3 | 2026.7.2 |
| Ships with Home Assistant | `epaper-dithering` 6.0.0 exactly, through `py-opendisplay` 7.15.0 | 2026.8.2 |

- Studio does not ask for the library in its own `manifest.json`. That could replace the copy the
  built-in integration needs.
- With version 7.1 or newer installed, everything in this spec works.
- With an older version or none, Studio sends full color as it does today, and says in the display
  settings that these options need OpenDisplay from HACS.
- Only one module of Studio talks to the library.
- The measured colors come from `py-opendisplay`. The function for them, `get_palette_for_display`,
  is not part of its public interface yet, so that has to change there first.

## What was tested

On 23 December 2026, on a desktop computer:

| Test | Result |
|---|---|
| Dithering a dithered picture again, with 7.1.0: 4 color sets, ideal and measured colors, 3 methods, 18 combinations | No pixel changed |
| The same with 5.0.7, 6 colors, Burkes | No pixel changed |
| The same with 5.0.7 and automatic tone compression, the default of the built-in integration | 24% of the pixels changed |
| Solid red, black and white next to a dithered area, with 7.1.0 | Stayed solid |
| Time to dither 800×480 and 1200×1600, 6 colors | 37 ms and 183 ms |

Not tested: version 5.0.6 itself, a real display, and anything on a Home Assistant Green.

## Speed

- Dithering runs in the same job as drawing, under the same limit of two at a time.
- Measure dithering alone and with drawing on available hardware (R 17.1). If it delays
  editing, dither the preview when editing pauses.

## Tests

- The preview and the picture that is sent have the same pixels, at every rotation.
- With only native colors, a sent picture has no other color, for every color set.
- A second pass by the installed OpenDisplay integration changes nothing.
- A photo is dithered while a chart next to it is not.
- Each of the four levels of the dithering setting overrides the one above it.
- Moving a dashboard to another display and back gives the first picture again.
- Without the library, or with an old one, Studio still sends a picture.
