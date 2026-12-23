# Studio features: current and target

Last changed 23 December 2026. This file ranks below the [vision](../VISION.md) and above the
[roadmap](../ROADMAP.md). "Current" describes Studio 0.3.0 at `6b03815`; the
[functionality inventory](studio-functionality.md) has the details. "Target" is what we want
Studio to do, not a promise or a date.

Each target says where it comes from:

- **R** and a number: an open step in the [roadmap](../ROADMAP.md).
- **L** and a number: a step in the [layout plan](layout-plan.md), which is itself a proposal, so
  these targets are not agreed yet.
- **G**: agreed while going through all features one by one. It has no roadmap step
  yet, so it cannot be built yet.

"Keep" means the feature already does what we want.

**Inklet** is the working name for a Studio widget, always written with a capital I so that it
is easy to find and replace. Code, file names and `widget.yml` keep the word `widget`.

| Feature | Current | Target |
|---|---|---|
| **Dashboards** | | |
| Gallery | Create, rename, duplicate, configure and delete. Cards draw the display, not its content | Cards show the last rendered picture (R 10.1) |
| Starting points | A device, a display profile or a custom size, always empty | Example dashboards to start from, with entities left to pick (L, starter dashboards) |
| First dashboard | An empty list, then a dialog that makes an empty dashboard | With no dashboards yet, Studio leads through three steps: pick a display, pick a starter dashboard, send it (G) |
| Editors | Basic (grid of regions) and Advanced (free placement), chosen at creation, with no conversion | Keep both. A Basic dashboard can be copied as an Advanced one; there is no way back from Advanced to Basic (R 12.7) |
| Import and export | JSON file with color mapping. Leaves out the mode and the grid, so Basic dashboards do not carry over | Every dashboard survives a round trip, including mode, regions and styles (L, starter dashboards) |
| Importing a file | Replaces the elements of the open dashboard | Creates a new dashboard. Replacing the open one stays as a second choice (G) |
| Checking a file | Asks about missing colors only. A file from the other editor is accepted, and the dashboard is then invalid | Before importing, Studio names missing Inklets and fonts, and refuses to mix Basic and Advanced (G) |
| Entities in a file | The file keeps the entities of whoever made it; each Inklet is fixed by hand | After importing, Studio asks which of your entities to use. Starter dashboards use the same step (G) |
| Web addresses in a file | Loaded without a question. A template in an address could send the state of an entity to someone else's server | Before importing, Studio lists every web address the dashboard would load, and the user can remove them (G) |
| Display of a dashboard | Linked to a device only when it is created from one | Chosen or changed at any time (G) |
| Which way up a display hangs | The user picks 0, 90, 180 or 270 degrees, with a drawing as help | Studio can send a card with numbers to the display. The user says which number is at the top left, and Studio sets the rotation (G) |
| Editing in two places | The last save wins, without a message | A warning before saving over changes made in another tab or by another person (G) |
| Undo and saving | Up to 100 undo steps in memory; saving is manual | Keep |
| Earlier versions | Undo works only until the editor is closed | Studio keeps the last few saved versions of each dashboard, and the user can go back to one (G) |
| **Layout** | | |
| Advanced containers | Absolute positions only; groups scale their content | Optional flex and grid layout for a container. Absolute stays the default (L 3, 5) |
| Basic grid | Equal cells, up to 12 × 12, merged into rectangles | The same, on the shared layout engine (L 5, needs its own decision) |
| Basic layouts | Every dashboard starts at 2 × 2; the user joins cells | Ready-made layouts to pick from, such as one large area on top, two columns or three rows (G) |
| Moving Inklets in Basic | Not possible | Drag an Inklet to another region; if that region is taken, the two swap (G) |
| Changing a Basic layout | Inklets in removed regions are taken away | Inklets are kept. Studio says first which ones will not fit (G) |
| Different display sizes | One dashboard fits one size | Variants by screen size and orientation (L 4) |
| Clipping | None; content can stick out of a container or Inklet | Optional clipping with rounded corners (L 2) |
| Overflow warnings | Only when an element's anchor point is outside its Inklet | A warning whenever content does not fit (L 2) |
| **Text and style** | | |
| Text | One font and size per element; colors can change within the text | Mixed sizes, fonts and colors on one baseline, with line height and line limits (L 1) |
| Text that fits | A Text element has a fixed size; only text inside Inklets can shrink | A Text element can shrink its text to fit a box (G) |
| Numbers | A sensor value with a set number of decimals always gets a point: 21.5 | Written the local way, such as 21,5 in German and Polish (G) |
| Fonts | Bundled and uploaded TTF or OTF files, picked by file | Family, weight and style, with fallback for missing characters (L 1) |
| Borders and dividers | Same border on all sides of a container or card | Single-side borders and dividers between children (L 2) |
| Shared look | Colors, frame, corners and font are set on each Inklet | Dashboard presets: colors separate from density and type, with overrides per Inklet (L 4, 5) |
| Your own look | Not possible | Save colors, font and spacing as your own look and use it on other dashboards. Builds on the presets above (G) |
| Shades made of dots | Only the display's own colors can be picked | Extra fill colors made of dots of the display's own colors, such as light gray or pink (G) |
| **Primitives and data** | | |
| ODL primitives | All 16 types | Keep |
| Value of an entity in a text | The user writes a template | Pick the entity, its decimals and its unit in a Text element (G) |
| Pictures inside a dashboard | Pictures come from Home Assistant or a web address. A picture written into the address field itself must fit in 2,048 characters | A bitmap can be embedded in an Image element. It is stored with the dashboard, travels in its file and appears as text in the YAML of the Code view. Studio shrinks it to the size it is shown at, and there is a cap on the total (G) |
| Cropping a photo | A photo cropped to fill its frame gives no choice of which part stays | The user chooses which part of the photo stays (G) |
| Adjusting a photo | Not possible | Brightness, contrast and color strength, set for each picture (G) |
| Uploading a photo | The photo must already be in Home Assistant, or have a web address | Upload it from Studio. It is saved in Home Assistant's media folder (G) |
| SVG drawings | Not possible | Paste an SVG drawing as an element, drawn in the backend without a browser, within the [SVG limits](#svg-limits) (G) |
| Bar charts | Charts draw lines only | Bars too, such as rain or energy per day (G) |
| Expressions | HA templates in primitive fields and in the visibility of any item; not in Inklet options | Also in the text of the Section title Inklet (R 9.5) |
| Writing a template | A plain text box | Entities are suggested while typing (G) |
| Result of a template | Only the drawn picture, or a warning | The result is shown next to the field while editing (G) |
| Rules instead of templates | Only alert colors in some Inklets; anything else needs a template | Simple rules, such as "red above 25" or "show only when the door is open" (G) |
| Data for Inklets | Entity state, entity history, calendars and weather | Add to-do lists and the entities of a device (R 8.2.1) |
| Attributes | Sensor Inklets show only the main value of an entity | They can also show an attribute, such as the target temperature of a thermostat (G) |
| Long-term charts | Recorded history only, which Home Assistant deletes after 10 days by default | Also Home Assistant's long-term statistics (G) |
| Example data | An Inklet without an entity shows a message | The editor shows example data, clearly marked. The display never gets example data (G) |
| **Inklets** | | |
| Sensors | Sensor card, list, chart, gauge, thermometer and battery | Add status list, battery overview, history chart for up to four entities, device card and table (R 9.7, 9.9–9.11, 9.13) |
| Calendar and tasks | Agenda, calendar, school timetable and waste collection | Add to-do; show "+N more" in Agenda as Calendar already does (R 9.8, 9.13) |
| Day and week against the hours | Calendar shows days as lists of events only | A view in the Calendar Inklet for one day or a week, with events as blocks at their time, overlapping ones side by side and all-day events on top. The user sets the first and last hour. A line for the current time is optional and off by default (G) |
| Room or person status | Only Agenda and Calendar, which show the titles of events | An Inklet that shows free or busy, until when, and what is next, from a calendar. Titles are hidden by default. Also for a home office door (G) |
| Weather | One Inklet with current conditions and a forecast | Add a large hero view, and place conditions and forecast separately (R 9.4; L, reusable parts) |
| Hourly weather chart | An hourly forecast as text and icons, without rain | A temperature curve with rain (G) |
| Energy overview | Single values only | Solar, grid, battery and home, now and today (G) |
| Photo frame | An Image element shows one fixed picture | A picture from a media folder, changed daily or at another interval (G) |
| Headings and time | Built by hand from primitives | Section title, and clock and date (R 9.5, 9.6) |
| Countdown | Only with a template | Days until a date the user enters, or until the next event of a calendar (G) |
| Sun and moon | Only with templates | Sunrise, sunset, day length and moon phase (G) |
| Status strip | Only by picking each sensor by hand | An Inklet with the time of the last update and the battery and signal of the dashboard's own display, without any setup (G) |
| Fitting the frame | Each Inklet decides for itself | Main value first, then whole rows; never a cut-off number (L, content that fits) |
| Text size | A text size option in some Inklets | A text scale for every Inklet, separate from canvas zoom (L, content size) |
| Reusable compositions | Copy and paste, or duplicate a group | Save a group as a template, drop it from the library and share it as a file (R 9.13) |
| Editing beyond the options | Not possible | Convert an Inklet to editable elements (R 8.5.4) |
| **Inklet packages** | | |
| Installing | Copy a folder to `/config`, then reload without a restart | Upload, remove, and turn on or off in Settings (R 10.4) |
| Notice before installing | Uploading is not possible yet | Before an uploaded Inklet is installed, Studio says who made it and that its code can do anything in Home Assistant (G) |
| Inklets from other integrations | Not possible | Another Home Assistant integration can supply Inklets. They appear in the library by themselves, equal to the built-in ones, and are updated with that integration (V3 in the [vision](../VISION.md), G) |
| Updates | The version is stored, but old options are not converted | Packages convert old options themselves (R 8.3.4) |
| Studio version an Inklet needs | Only a fixed format number is checked | An Inklet can name the Studio version it needs, and Studio says so when it is too old (G) |
| Options of an Inklet | All options always show | An option can appear only when it matters, such as chart settings only when the chart is on (G) |
| Development tools | Local preview with simulated states, and golden-image tests | Add generated YAML and layout warnings to the preview, and a VS Code setup (R 10.3) |
| Checking an Inklet | Only the manifest is checked | One command checks an Inklet at every size for errors, cut-off text and missing translations (G) |
| **Reliability** | | |
| A saved dashboard no longer passes validation | Skipped at startup without a message, then erased by the next save | Kept unchanged, shown as broken with the reason, and never overwritten (R 13.1) |
| An Inklet fails while drawing | The whole dashboard fails | Only that Inklet shows a placeholder, with a warning (R 13.2) |
| A data source fails | Common errors give a warning and a placeholder; other errors stop the render | Any error gives a warning and the last good data, marked as old (R 13.3) |
| A data source hangs | The render waits; there is no time limit of our own | A time limit per source, then the same fallback (R 13.4) |
| Reporting a problem | Only Home Assistant's log | A report to download through Home Assistant's own diagnostics, without private data (G) |
| A picture fails to load | A web address that fails stops the whole dashboard. Other pictures are left out with a warning | Only that picture is left out, with a warning, wherever it comes from (G) |
| **Rendering** | | |
| Preview | Drawn by the backend, with the same pixels the display is sent | Keep |
| Photos in the preview | Shown in full color, so they can look very different on the display | A switch in the editor shows the picture dithered, as the display will show it. It uses the same dithering and settings as the OpenDisplay integration (G) |
| Dithering only parts | The OpenDisplay integration dithers the whole picture with one method | Dithering can be turned on or off for each element, Inklet or container, such as on for a photo and off for a chart. Parts without it use the nearest colors of the display (G) |
| Native colors of the display | Studio knows them and its color picker offers only those. Photos keep their full color, and saving accepts a color that only another display has | An option for each dashboard to use only native colors, on by default. Any other color, such as one from an SVG drawing, a template or another display, then snaps to the nearest native one. A part with dithering turned on is made of dots in native colors instead. With the option off, any color can be picked, and it is dithered (G) |
| Spec for color and dithering | None | One spec that says how native colors, shades made of dots, dithering of parts and the dithered preview work together. It is written and agreed before any of them is built; see [what it must answer](#color-and-dithering-spec) (G) |
| Home Assistant Green | Never measured. Layout runs outside the limit of two jobs at a time | 800×480 in under 0.5 s and 1200×1600 in under 1.5 s, with layout under the same limit (L, requirements) |
| Display output | Draws the preview margin, then cuts it off | No margin when nothing hangs out or is turned, if that saves enough time (R 14.6) |
| **Delivery** | | |
| Media Source | Fixed address, rendered on every request | Keep |
| Send to device | Manual, from the editor; no action for automations. Dithering and refresh mode use HA defaults | Also an action for automations, with dithering and refresh mode set per dashboard (R 14.1, 14.2) |
| Choosing where to send | Only to the one display the dashboard is linked to | To any display of the right size, or to several at once, from the editor or an automation (R 14.2 for the action, G for the editor) |
| Waiting for a display | Studio says "Sent to the device" even when the display is asleep and the picture is only queued | Studio says that the picture is waiting, and later whether it arrived or was dropped (G) |
| Refreshing | The user writes an HA automation | Studio sends the dashboard again when its content changes, with a shortest time between sends. Quiet hours pause only this automatic refreshing (R 15.1) |
| Switching dashboards | The user writes an HA automation | Simple rules in Studio, by time or by any HA trigger, for a set time if wanted. They also work during quiet hours (R 15.2, 15.3) |
| Response to a button or touch | Not possible | Instant: a rule started by a button or touch is sent at once and never waits for the shortest time between sends (R 15.2) |
| Next and previous dashboard | Not possible | A rule can move through a list of dashboards the user chooses, for example with the left and right buttons of the display (G) |
| Dashboards that take turns | Not possible | A display moves through a list of dashboards by itself, each shown for its own time, such as weather for 30 minutes and then the calendar for 10 (G) |
| Touch areas | Not possible | An Inklet or element can be marked as a touch area. A tap on it can start a rule in Studio or a Home Assistant automation. Needs a version of the OpenDisplay integration that reports touch (G) |
| Swipes | Not possible | A swipe on the display can start a rule, such as left and right for the next and previous dashboard. OpenDisplay reports only touch down, move and up, so Studio recognizes the swipe (G) |
| Taps on an outdated picture | Not possible, as there are no touch areas yet | A tap counts only for the picture the display is showing, so it never starts something that is no longer there. Touch areas are not released without this (G) |
| Slideshow | Not possible. One picture is sent at a time | Load several images into the flash memory of a display in one go: dashboards, photos or both, in the order the user chooses. The display then moves through them by itself, by button or on a timer. Needs firmware with image storage, and actions for it in the OpenDisplay integration (G) |
| Controls in HA | None | Entities for each display: dashboard, send now, automatic refreshing and last update (R 15.4) |
| Short messages | Not possible | An action shows a short text on a display for a set time. Then the display goes back to what it should show (G) |
| Low battery | Only with a battery Inklet the user sets up | A small mark is added to the picture when the battery of that display is low. It can be turned off (G) |
| Why a display changed | Not shown | The last sends, with their cause and result (R 15.5) |
| What comes next | Not possible | For each display, the timed changes for the rest of the day (G) |
| Pausing a display | Not possible | Paused for a set time or until resumed. Nothing changes on it, not even by a rule. This goes further than quiet hours, which pause only automatic refreshing (G) |
| A display that cannot be updated | Only an error in the editor, when the user sends by hand | When a display has failed for some time, a message appears in Home Assistant with the reason (G) |
| Unchanged pictures | Sent again | Skipped, to save battery and refreshes (R 14.3) |
| When to update next | Unknown | The dashboard reports when its content goes out of date, such as when the next event starts (R 14.4) |
| **AI assistants** | | |
| Building dashboards with AI | Not possible | An assistant can create and change dashboards, through Home Assistant's own support for AI tools. Optional and off by default. Studio has no AI, keys or cloud service of its own, and everything works without it (G) |
| Staying in control | Not possible | Changes by an assistant show in the open editor, and can be undone in one step (G) |
| **Editor** | | |
| Canvas | Snap, guides, align, distribute, rotate, zoom and keyboard shortcuts | Add touch panning and zooming, and a column grid to snap to (R 2.10, 9.13) |
| Rotating | Primitives only | Also Inklets and containers with everything in them, in Advanced (G) |
| Selecting and sizing | Shift or Ctrl and click, or a selection box | Also select all, and make widths or heights equal (G) |
| Editing several elements at once | Only their position and size | Also the settings they share, such as color or font (G) |
| Narrow screens | Below 900 px the library and properties panels are hidden | Side panels fold away and properties open from the bottom (R 7.2) |
| Code view | Read-only ODL YAML with absolute coordinates | Keep read-only. Clipping needs a decision on nested output (L 5) |
| Languages | Panel in English, German and Polish. The language of a dashboard is set when it is created and cannot be changed | Panel: keep. The language of a dashboard can be changed at any time (G) |
| Time format | Three Inklets have their own 24-hour switch; Weather always uses 24 hours | 12 or 24 hours is chosen once per dashboard, for all Inklets (G) |
| Languages of Inklets | English, German and Polish | More languages (G) |

## SVG limits

A pasted SVG drawing comes from outside, so these limits always apply:

- **Drawing only.** Scripts, animation and embedded HTML are ignored.
- **Nothing is loaded.** Links to web addresses, files, fonts or other pictures are ignored.
- **Limited in size.** There is a cap on the size of the pasted text, on the number of shapes and on
  the time to draw. The numbers are set after measuring on a Home Assistant Green.
- **Checked when pasted.** A drawing that is broken or too large is refused with a message that says
  why. If something was ignored, Studio says so.
- **Never breaks a dashboard.** A drawing that fails later shows a placeholder, and the rest is
  drawn.
- **Light to install.** The library that draws it must be small, need no browser and run on a Green.

## Color and dithering spec

Still to be written. It must answer:

1. **Photos.** Are they dithered by default while a dashboard uses only native colors?
   Recommended: yes, because snapping leaves a photo flat.
2. **Which setting wins** when a dashboard, a container, an Inklet and an element differ?
3. **Nearest color.** How is it chosen, and does it use the ideal colors of the display or the
   measured ones, where OpenDisplay has them?
4. **Who dithers.** Does Studio dither the parts itself, or does the OpenDisplay integration? What
   Studio has already dithered must not be dithered again.
5. **Preview.** How does it get the same result as the display, with the same dithering method,
   settings and measured colors?
6. **Shades made of dots.** Which shades does each kind of display offer, and do they count as
   native colors?
7. **Soft edges.** What happens to the in-between colors at the edges of pictures, icons and SVG
   drawings?
8. **Another display.** What happens to colors when a dashboard is moved to a display with other
   colors?
9. **Speed.** What does it cost on a Home Assistant Green?

## Not targets

- HTML, CSS, Liquid or browser rendering
- Editable Code view or YAML import
- Several screens in one dashboard
- An Inklet marketplace
- Switches and sliders drawn on the display. E-paper refreshes too slowly for them to feel right
- A full automation editor; anything longer than a simple rule belongs in a Home Assistant
  automation

## To decide

1. Does reliability (phase 13) come before the layout plan? Recommended: yes. Those changes are
   small, and today one faulty Inklet can leave a display without a picture.
2. Which Inklets come first? Recommended: section title, to-do and status list, because none of
   them needs the new layout engine.
