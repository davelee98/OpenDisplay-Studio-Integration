# Studio features: current and target

Last changed 23 December 2026. This file ranks below the [vision](../VISION.md) and above the
[roadmap](../ROADMAP.md). "Current" describes Studio 0.3.0 at `6b03815`; the
[functionality inventory](studio-functionality.md) has the details. "Target" is what we want
Studio to do, not a promise or a date.

Each target says where it comes from:

- **R** and a number: an open step in the [roadmap](../ROADMAP.md).
- **L** and a number: a step in the [layout plan](layout-plan.md), which is itself a proposal, so
  these targets are not agreed yet.

"Keep" means the feature already does what we want.

**Inklet** is the working name for a Studio widget, always written with a capital I so that it
is easy to find and replace. Code, file names and `widget.yml` keep the word `widget`.

| Feature | Current | Target |
|---|---|---|
| **Dashboards** | | |
| Gallery | Create, rename, duplicate, configure and delete. Cards draw the display, not its content | Cards show the last rendered picture (R 10.1) |
| Starting points | A device, a display profile or a custom size, always empty | Example dashboards to start from, with entities left to pick (L, starter dashboards) |
| Editors | Basic (grid of regions) and Advanced (free placement), chosen at creation, with no conversion | Keep both. A Basic dashboard can be copied as an Advanced one; there is no way back from Advanced to Basic (R 12.7) |
| Import and export | JSON file with color mapping. Leaves out the mode and the grid, so Basic dashboards do not carry over | Every dashboard survives a round trip, including mode, regions and styles (L, starter dashboards) |
| Undo and saving | Up to 100 undo steps in memory; saving is manual | Keep |
| **Layout** | | |
| Advanced containers | Absolute positions only; groups scale their content | Optional flex and grid layout for a container. Absolute stays the default (L 3, 5) |
| Basic grid | Equal cells, up to 12 × 12, merged into rectangles | The same, on the shared layout engine (L 5, needs its own decision) |
| Different display sizes | One dashboard fits one size | Variants by screen size and orientation (L 4) |
| Clipping | None; content can stick out of a container or Inklet | Optional clipping with rounded corners (L 2) |
| Overflow warnings | Only when an element's anchor point is outside its Inklet | A warning whenever content does not fit (L 2) |
| **Text and style** | | |
| Text | One font and size per element; colors can change within the text | Mixed sizes, fonts and colors on one baseline, with line height and line limits (L 1) |
| Fonts | Bundled and uploaded TTF or OTF files, picked by file | Family, weight and style, with fallback for missing characters (L 1) |
| Borders and dividers | Same border on all sides of a container or card | Single-side borders and dividers between children (L 2) |
| Shared look | Colors, frame, corners and font are set on each Inklet | Dashboard presets: colors separate from density and type, with overrides per Inklet (L 4, 5) |
| **Primitives and data** | | |
| ODL primitives | All 16 types | Keep |
| Expressions | HA templates in primitive fields and in the visibility of any item; not in Inklet options | Also in the text of the Section title Inklet (R 9.5) |
| Data for Inklets | Entity state, entity history, calendars and weather | Add to-do lists and the entities of a device (R 8.2.1) |
| **Inklets** | | |
| Sensors | Sensor card, list, chart, gauge, thermometer and battery | Add status list, battery overview, history chart for up to four entities, device card and table (R 9.7, 9.9–9.11, 9.13) |
| Calendar and tasks | Agenda, calendar, school timetable and waste collection | Add to-do; show "+N more" in Agenda as Calendar already does (R 9.8, 9.13) |
| Weather | One Inklet with current conditions and a forecast | Add a large hero view, and place conditions and forecast separately (R 9.4; L, reusable parts) |
| Headings and time | Built by hand from primitives | Section title, and clock and date (R 9.5, 9.6) |
| Fitting the frame | Each Inklet decides for itself | Main value first, then whole rows; never a cut-off number (L, content that fits) |
| Text size | A text size option in some Inklets | A text scale for every Inklet, separate from canvas zoom (L, content size) |
| Reusable compositions | Copy and paste, or duplicate a group | Save a group as a template, drop it from the library and share it as a file (R 9.13) |
| Editing beyond the options | Not possible | Convert an Inklet to editable elements (R 8.5.4) |
| **Inklet packages** | | |
| Installing | Copy a folder to `/config`, then reload without a restart | Upload, remove, and turn on or off in Settings (R 10.4) |
| Updates | The version is stored, but old options are not converted | Packages convert old options themselves (R 8.3.4) |
| Development tools | Local preview with simulated states, and golden-image tests | Add generated YAML and layout warnings to the preview, and a VS Code setup (R 10.3) |
| **Reliability** | | |
| A saved dashboard no longer passes validation | Skipped at startup without a message, then erased by the next save | Kept unchanged, shown as broken with the reason, and never overwritten (R 13.1) |
| An Inklet fails while drawing | The whole dashboard fails | Only that Inklet shows a placeholder, with a warning (R 13.2) |
| A data source fails | Common errors give a warning and a placeholder; other errors stop the render | Any error gives a warning and the last good data, marked as old (R 13.3) |
| A data source hangs | The render waits; there is no time limit of our own | A time limit per source, then the same fallback (R 13.4) |
| **Rendering** | | |
| Preview | Drawn by the backend, with the same pixels the display is sent | Keep |
| Home Assistant Green | Never measured. Layout runs outside the limit of two jobs at a time | 800×480 in under 0.5 s and 1200×1600 in under 1.5 s, with layout under the same limit (L, requirements) |
| Display output | Draws the preview margin, then cuts it off | No margin when nothing hangs out or is turned, if that saves enough time (R 14.6) |
| **Delivery** | | |
| Media Source | Fixed address, rendered on every request | Keep |
| Send to device | Manual, from the editor; no action for automations. Dithering and refresh mode use HA defaults | Also an action for automations, with dithering and refresh mode set per dashboard (R 14.1, 14.2) |
| Refreshing | The user writes an HA automation | Studio sends the dashboard again when its content changes, with a shortest time between sends and quiet hours (R 15.1) |
| Switching dashboards | The user writes an HA automation | Simple rules in Studio, by time or by any HA trigger, for a set time if wanted (R 15.2, 15.3) |
| Controls in HA | None | Entities for each display: dashboard, send now, automatic refreshing and last update (R 15.4) |
| Why a display changed | Not shown | The last sends, with their cause and result (R 15.5) |
| Unchanged pictures | Sent again | Skipped, to save battery and refreshes (R 14.3) |
| When to update next | Unknown | The dashboard reports when its content goes out of date, such as when the next event starts (R 14.4) |
| **Editor** | | |
| Canvas | Snap, guides, align, distribute, rotate, zoom and keyboard shortcuts | Add touch panning and zooming, and a column grid to snap to (R 2.10, 9.13) |
| Narrow screens | Below 900 px the library and properties panels are hidden | Side panels fold away and properties open from the bottom (R 7.2) |
| Code view | Read-only ODL YAML with absolute coordinates | Keep read-only. Clipping needs a decision on nested output (L 5) |
| Languages | Panel in English, German and Polish; content language per dashboard | Keep |

## Not targets

- HTML, CSS, Liquid or browser rendering
- Editable Code view or YAML import
- Several screens in one dashboard
- An Inklet marketplace
- Touch control on the display
- A full automation editor; anything longer than a simple rule belongs in a Home Assistant
  automation

## To decide

1. Does reliability (phase 13) come before the layout plan? Recommended: yes. Those changes are
   small, and today one faulty Inklet can leave a display without a picture.
2. Which Inklets come first? Recommended: section title, to-do and status list, because none of
   them needs the new layout engine.
