# Studio features: current and target

Last changed 25 December 2026. This file ranks below the [vision](VISION.md) and above the
[roadmap](ROADMAP.md). "Current" describes the `studio_v2` branch after Studio 0.3.0; the
[functionality inventory](docs/studio-functionality.md) has the details. "Target" is what we want
Studio to do, not a promise or a date.

Each target says where it comes from:

- **R** and a number: an open step in the [roadmap](ROADMAP.md).
- **L** numbers refer to the [frozen Lean Taffy release](LAYOUT.md#steps), the
  [first milestone](ROADMAP.md#milestone-0--lean-taffy) in the remaining work.
- **B** numbers refer to the [layout backlog](LAYOUT_BACKLOG.md). Its priorities and
  estimates are provisional. Only a roadmap step authorises implementation.

"Keep" means the feature already does what we want.

**Inklet** is the working name for a Studio widget, always written with a capital I so that it
is easy to find and replace. Code, file names and `widget.yml` keep the word `widget`.

| Feature | Current | Target |
|---|---|---|
| **Dashboards** | | |
| Gallery | Create, rename, duplicate and delete. Dashboard settings in the menu of a card opens the dashboard with them. Each card shows the display with the picture of the saved dashboard. Studio draws a missing one when its card is seen, one at a time, and again after a save, a reload of the Inklets or five minutes. The pictures are kept in memory only | As today |
| Starting points | A device, a display profile or a custom size, then an empty dashboard or one of eight starters. Studio offers the starters that fit the display, Basic and Advanced in one list, each with a picture marked as example data. A starter asks once for each named source, such as an outdoor temperature sensor, and any can stay empty. The result is a Draft linked to the chosen device | As today |
| First dashboard | A guide leads through three steps: pick a display, pick a starter and its sources, send it. It opens by itself once while there are no dashboards, and again from the empty list or from New dashboard. Each step can be skipped. The last one shows the picture as the display would get it, with missing-source messages. One confirmation saves the dashboard as Ready, linked to its display, makes it the normal dashboard of the display, turns on automatic refreshing and sends it once. The guide names the normal dashboard that this replaces. Skipping the send keeps a Draft and changes nothing for the display. Without a display the guide says how to add one, names those that cannot be reached and goes on with a size | Keep |
| Editors | Basic (grid of regions) and Advanced (free placement), chosen at creation. A Basic dashboard can be copied as an Advanced one that looks the same; there is no way back from Advanced to Basic | Keep both |
| Import and export | JSON or YAML file with the mode, grid, language, optional time format, display settings and elements, and with color mapping. An old Basic file, which has no grid, becomes a new Advanced Draft with its Inklets where they were | Files will also carry styles ([starter dashboards](LAYOUT_BACKLOG.md#make-inklets-work-together)) |
| Importing a file | From the gallery, a file makes a new Draft with its own name and display. In the editor, a file replaces the content of the open dashboard if both are Basic or both Advanced. In Basic the grid and Inklets change together. It is one undo step | As today |
| Checking a file | Before importing, Studio names missing Inklets and fonts and says when an old file has lost its grid. It lists web addresses. The editor also asks about missing colors. Then the same dialog asks for entities | As today |
| Entities in a file | Before importing, Studio lists each entity of the file once, with the Inklets, plots, images and templates that use it, and a picker with what fits all of them. Missing ones come first, and skipping keeps those of the file. What Studio cannot change is named, to be checked by hand: a template that may use a home in another way than by whole ids, an Inklet with a device, an area or the like, one that is not installed, and an entity with a filter Studio does not know. A file with more than 200 entities or 512 KB of templates keeps all of them, and the dialog says so. A file can also have named slots, which are asked for once and fill several Inklets. Starter dashboards use the same step | As today |
| Web addresses in a file | Before importing, Studio lists every web address the dashboard can load, templates included, with the server each one contacts, and the user can leave out any of them. Nothing is loaded before that. An address that the code of an Inklet puts together itself is not listed | As today |
| Display of a dashboard | A device, a display profile or a custom size, chosen or changed at any time with the button in the header that shows it. The change is one undo step with the name, language, time format, dithering and refresh mode, and Save stores it. In Basic the regions adapt. In Advanced, elements keep their place, except that a container with full width or height follows the display, and only one that is too far outside moves nearer. Before the change, Studio asks about colors the new display lacks and names elements it cuts, leaves outside or has to move. When a linked display was turned or has another size now, the dashboard says that it no longer fits and offers the settings | Keep |
| Which way up a display hangs | The user picks 0, 90, 180 or 270 degrees, with a drawing as help. For a display that Home Assistant knows, Studio can also send a card with a number in each corner, also from the guide. The user says which number is at the top left, and Studio sets the rotation (R 16.8). The card stays until the user sends a dashboard | As today |
| Display margins | Set how many pixels the frame covers on each edge of a display, in the settings under Displays. All dashboards on that display fit inside the visible area, and the editor shows the covered edges | Keep |
| Preview on another display | `Try another display` in both editors shows the open dashboard, unsaved edits included, on a device, a display profile or a custom size, in each orientation. The picture is the one that display would get, with its margins and the user's data. Studio names elements it cuts, leaves outside or has to move and shows missing colors as the nearest ones. Nothing is changed, saved or sent (R 16.17) | Keep |
| Editing in two places | Saving never replaces a version the user has not seen. When the dashboard was saved in another tab or by another person, the editor offers to open the newer version, to save this one as a copy, or to overwrite. When it was deleted, it offers the copy | As today |
| Undo and saving | Up to 100 undo steps in memory; saving is manual | Keep |
| Earlier versions | Studio confirms each save by reading it back. If confirmation fails, edits stay open for another try. Studio keeps the last 10 saved versions of each dashboard. The list of dashboards shows them with their time, name and a picture drawn with today's data. Going back is a save of its own, so it can be undone the same way. It also works for a dashboard that is broken. When the version before cannot be stored, a save goes on and says so, but overwriting and going back stop and change nothing. Deleting a dashboard deletes its versions, and exports do not hold them | As today |
| **Layout** | | |
| Advanced containers | Absolute positions by default; groups scale their content. The properties panel lets any other container arrange its elements in a row, column, grid or masonry, and makes it absolute again with every element where it is. It changes the spacing and alignment of such a container, keeps custom settings from YAML and asks before dropping one. The size of its elements is changed there too, in pixels or percent or automatically, with limits, the columns and rows they cover, and a switch to fill the rest. Commands, the arrow keys and the tree add, remove, copy and reorder its elements, and move them in and out. Dragging on the canvas does the same, one element at a time, with a marker at the place it will get. Handles on the canvas change the width and the height that an element asks for, where the layout leaves them to it. One directly on the display can have the full width, the full height or both, and then follows another display (R 16.18) | Keep Absolute as the default. Offer Row, Column, Grid and Masonry with [common controls](LAYOUT.md#step-5-studio-editor). Preserve additional settings in dashboard YAML (L 3, 5) |
| Basic grid | Starts with equal cells, up to 12 × 12, merged into rectangles. In `Layout`, drag the line between regions or move it with the arrow keys to give them other sizes. It stops at easy parts such as a third, and where an Inklet has just enough room. The proportions carry over to another display | As today. Moving to the shared layout engine remains a [separate decision](LAYOUT_BACKLOG.md#basic-regions) |
| Splitting a Basic region | In `Layout`, split the selected region into two equal parts, side by side or one above the other. The left or top part keeps the Inklet, and the line between the parts can be moved. A double click takes back a split, or breaks a merged region into its cells | As today |
| Basic layouts | Ten ready-made layouts to pick from when a dashboard is made and in the `Layout` tab, such as one large area on top, two columns or three rows. Only those that suit the display are offered. 2 × 2 is the default, and cells can still be joined by hand | As today |
| Moving Inklets in Basic | Drag an Inklet to another region, or select it and press an arrow key. If that region is taken, the two swap | As today |
| Changing a Basic layout | Inklets are kept. Those whose region goes away move to the free regions in reading order. Studio names the ones that will not fit before it changes anything | As today |
| Different display sizes | One dashboard fits one size | Variants by screen size and orientation (B12) |
| Clipping | None; content can stick out of a container or Inklet | Keep overhang visible in Lean Taffy. Later add per-axis Hidden and Clip with nested and rounded clips (B10, B23, B24) |
| Overflow warnings | A hint in the editor names an Inklet whose content does not fit or that is smaller than its minimum, with the axis and the missing pixels, in English, German and Polish. The same hint names a container that arranges its elements, or a text in one, when something does not fit, and an element without any space. Elements placed over an edge on purpose give none | Later add ink measurements and interactive guides (B47, B48) |
| **Text and style** | | |
| Text | One font and size per element; colors can change within the text | Mixed sizes, fonts and colors on one baseline, with line height and line limits (B25) |
| Text that fits | A Text element has a fixed size; only text inside Inklets can shrink | A Text element can shrink its text to fit a box (R 19.8) |
| Numbers | Inklets write decimals as 21.5 in English and 21,5 in German and Polish | Keep |
| Fonts | Bundled and uploaded TTF or OTF files, picked by file | Family, weight and style, with fallback for missing characters (B26, B27) |
| Borders and dividers | Same border on all sides of a container or card | Single-side borders and dividers between children (B30, B31) |
| Shared look | Colors, frame, corners and font are set on each Inklet | Dashboard presets: colors separate from density and type, with overrides per Inklet (B11, B32, B34) |
| Your own look | Not possible | Save colors, font and spacing as your own look and use it on other dashboards. Builds on the presets above (R 19.9) |
| Shades made of dots | Only the display's own colors can be picked | Extra fill colors made of dots of the display's own colors, such as light gray or pink ([color spec](docs/color-spec.md), R 17.5) |
| **Primitives and data** | | |
| ODL primitives | All 16 types | Keep |
| Value of an entity in a text | The user writes a template | Pick the entity, its decimals and its unit in a Text element (R 19.3) |
| Pictures inside a dashboard | Pictures come from Home Assistant or a web address. A picture written into the address field itself must fit in 2,048 characters | A bitmap can be embedded in an Image element. It is stored with the dashboard, travels in its file and appears as text in the ODL tab. Studio shrinks it to the size it is shown at, and there is a cap on the total (R 17.9) |
| Cropping a photo | A photo cropped to fill its frame gives no choice of which part stays | The user chooses which part of the photo stays (R 17.7) |
| Adjusting a photo | Not possible | Brightness, contrast and color strength, set for each picture (R 17.8) |
| Photos taken upright | A photo stands upright, whichever way the camera was held, from every source (R 17.6) | Keep |
| Uploading a photo | The photo must already be in Home Assistant, or have a web address | Upload it from Studio. It is saved in Home Assistant's media folder (R 17.6) |
| SVG drawings | Not possible | Paste an SVG drawing as an element, drawn in the backend without a browser, within the [SVG limits](#svg-limits) (R 17.10) |
| Bar charts | History chart shows the amounts of up to four meters as bars, such as rain or energy per hour, day, week, month or year, also beside the line of a temperature | Keep |
| Expressions | HA templates in primitive fields and in the visibility of any item; not in Inklet options | Keep. Templates in Inklet options, first of all in the text of Section title, may become a step of their own |
| Writing a template | A plain text box | Entities are suggested while typing (R 19.4) |
| Result of a template | Only the drawn picture, or a warning | The result is shown next to the field while editing (R 19.5) |
| Rules instead of templates | Only alert colors in some Inklets, and colors for up to four states in Sensor card; anything else needs a template | Simple rules, such as "red above 25" or "show only when the door is open" (R 19.6) |
| Data for Inklets | Entity state, entity history, devices and their entities, calendars, to-do lists, weather and the energy of the home | Keep |
| Attributes | Sensor card, Sensor list, Gauge and Thermometer can show an attribute instead of the main value of an entity, such as the target temperature of a thermostat. A number has the usual unit, where Studio knows it. Web addresses and secrets, such as the token of a camera, are not shown (R 18.2) | Keep |
| Long-term charts | History chart also shows 4 weeks, 3 months, 12 months or 5 years from Home Assistant's long-term statistics, for sensors with a state class. Sensor chart and plots use recorded history, which Home Assistant deletes after 10 days by default | Keep |
| Example data | Both editors label examples until a source is chosen. The display shows a prompt. After sending, Studio names the Inklets that need sources | Keep |
| **Inklets** | | |
| Sensors | Sensor card, list, status list, chart, gauge, thermometer, battery, battery overview, device card, a table with up to four values in each row and a history chart for up to four entities with two scales. A Gauge is a half dial or a bar, lying or standing, and a Sensor list can show a bar beside each value, all on one scale. A Sensor card can have a second line: a text, another entity or both | Keep |
| Calendar and tasks | Agenda, calendar, to-do list, school timetable and waste collection. The first three count what has no place, as "+N more" | Keep |
| Day and week against the hours | Two views of Calendar show one day or a week, with events as blocks at their time, overlapping ones side by side and all-day events on top. The user sets the first and last hour, and what lies outside them is named or counted. A line for the time of the last refresh is off by default | Keep |
| Room or person status | Free or busy, until when, and what is next, from a calendar. Titles are hidden by default. Also for a home office door | Keep |
| Weather | One Inklet with current conditions and a forecast, and a large one with the temperature, the condition and today's lowest and highest | Place conditions and forecast separately ([reusable parts](LAYOUT_BACKLOG.md#make-inklets-work-together)) |
| Hourly weather chart | The temperature of the next 6 to 48 hours as a curve, with the amount or the chance of rain as bars below it | Keep |
| Energy overview | Solar, grid, battery and home, now and today, from the sources of Home Assistant's energy dashboard, without anything to pick | Keep |
| Photo frame | An Image element shows one fixed picture | A picture from a media folder, changed daily or at another interval (R 17.11) |
| Headings and time | Section title, with plain text. Clock and date, with the time of the last refresh | Keep |
| Countdown | Days until a date the user enters, which can repeat every year, or until the next event of a calendar | Keep |
| Sun and moon | Sunrise, sunset, day length and moon phase, calculated for the location of Home Assistant without a web service | Keep |
| Status strip | The time of the last update, and the battery and signal of the display that shows it, without any setup. Each display has its own values, also when they share a dashboard. Unknown values are left out. The time is always new, so such a display gets a picture at every check | The time alone sends nothing (R 18.3) |
| Inklet size in an automatic layout | The layout uses the package default for dimensions left open. If the package is removed, its placeholder uses the saved default, or 100 px per open dimension in older files | Keep |
| Fitting the frame | Each Inklet decides for itself | Main value first, then whole rows; never a cut-off number ([content that fits](LAYOUT_BACKLOG.md#make-inklets-work-together)) |
| Text size | A text size option in some Inklets | A text scale for every Inklet, separate from canvas zoom (B34) |
| Reusable compositions | Copy and paste, or duplicate a group. In an Advanced dashboard, "Export as file" in the menu of a group or a container saves it as a JSON file, and "Insert from file…" in the Library puts it in another dashboard, after the same questions as an import. A group made for a larger display is scaled down to fit; none is made larger. "Save as template…" in the same menu keeps up to 100 groups in the Library, for every Advanced dashboard. A click or a tap, or a drag with the mouse, adds a copy, and each template can be renamed, exported and deleted | Keep |
| Editing beyond the options | "Convert to elements…" in the menu of an Inklet in an Advanced dashboard turns it into a group of elements that look the same, with the values of that moment. Studio asks first, and one undo brings the Inklet back. Its package stays unchanged | Keep this for every new kind of output of the SDK ([backlog](LAYOUT_BACKLOG.md#convert-an-inklet-to-elements)) |
| **Inklet packages** | | |
| Installing | Add a package in the settings, under Widgets, from one ZIP file. Remove it there too: Studio first names the dashboards, templates and other Inklets that use it. Copying a folder to `/config` and reloading works as before. No restart is needed, and every open window of Studio gets the new Inklets | Keep. Turning Inklets on and off is open (R 10.4) |
| Notice before installing | Studio shows what the file says about itself: name, version, author, or "Author not provided", description and picture. It names the installed version, who uses it and an author that changed, and warns each time that a package is a program which can change everything in Home Assistant and which Studio cannot check. Nothing runs before an administrator confirms exactly that file, also for an update. If dashboards would break, Studio names them and asks once more | Keep |
| Inklets from other integrations | An integration can bring Inklets. They are in the Library as soon as it is loaded, and go when it is disabled or removed. Settings names the integration on the card. The guide for authors is missing | Another Home Assistant integration can supply Inklets. They appear in the library by themselves, equal to the built-in ones, and are updated with that integration (V3 in the [vision](VISION.md), R 20.4) |
| Updates | A package can convert the options and sources of older dashboards itself. The stored dashboard changes only when the user saves it, and the original is kept as an earlier version. If a conversion fails, the dashboard is kept and shown as broken with the reason. A dashboard that is open while the packages are reloaded, in any window or by an action, is converted too, with its undo steps and what was copied | Keep |
| Studio version an Inklet needs | An Inklet can name the oldest Studio version it needs. An older Studio skips it and says which version it needs. Its dashboards are kept | Keep |
| Options of an Inklet | An option shows only when it matters: Calendar has only the settings of the chosen view, and Corner radius needs the frame in most Inklets. A hidden option keeps its value. The dashboard clock hides individual time switches (R 18.1) | Keep |
| Development tools | Local preview with simulated states, generated ODL YAML and layout warnings for each size, golden-image tests and a [VS Code example](docs/widget-sdk.md#use-vs-code) with YAML schemas and single-state debugging | Keep |
| Checking an Inklet | One command checks an Inklet at every size for errors, cut-off text, drawing outside the frame and missing translations | Keep |
| **Reliability** | | |
| A saved dashboard no longer passes validation | Kept unchanged, shown as broken with the reason, and never overwritten. It can be exported or deleted, and comes back by itself once it validates again | Keep |
| An Inklet fails while drawing | Only that Inklet shows a placeholder with its name. The editor and the log say why | Keep |
| An Inklet never finishes drawing | It counts as failed after 30 s and is not started again until it ends, its updated code is loaded or Home Assistant restarts. Everything else is drawn. While four different Inklets hang, no Inklet is drawn | Keep |
| A data source fails | A warning and the last data of the source, at most 24 hours old. Without that, a placeholder. What Home Assistant knows now, such as the value of a sensor, is never old. Built-in Inklets mark reused data with a clock and, where space permits, “Some data is old” in the dashboard language | Keep |
| A data source hangs | It counts as failed after 10 s. Sources are read at the same time | Keep |
| Reporting a problem | A report to download through Home Assistant's own diagnostics, with versions, Inklets, displays and the structure of the dashboards, without private data | Keep |
| A picture fails to load | Only that picture is left out, with a warning, wherever it comes from. Each has 10 s to load | Keep |
| **Rendering** | | |
| Preview | Drawn by the backend, with the same pixels the display is sent except for labeled example data | Keep |
| Photos in the preview | Shown in full color, so they can look very different on the display | The editor shows the picture as it is sent, already dithered. A switch shows it without that, for comparison ([color spec](docs/color-spec.md), R 17.4) |
| Low contrast | No warning when colors are hard to tell apart | Warn when text or icons are hard to distinguish from their background in the colors of the display being previewed (R 17.12) |
| Display calibration | No built-in calibration pictures | Preview and send test pictures for colors, shades, text, alignment and the visible edges of a display (R 17.13) |
| Dithering only parts | The OpenDisplay integration dithers the whole picture with one method | Dithering can be turned on or off for each element, Inklet or container, such as on for a photo and off for a chart. Parts without it use the nearest colors of the display. Photos start with it on ([color spec](docs/color-spec.md), R 17.3) |
| Native colors of the display | Studio knows them and its color picker offers only those. Photos keep their full color, and saving accepts a color that only another display has | An option for each dashboard to use only native colors, on by default. Any other color, such as one from an SVG drawing, a template or another display, then snaps to the nearest native one. A part with dithering turned on is made of dots in native colors instead. With the option off, any color can be picked, and it is dithered ([color spec](docs/color-spec.md), R 17.2) |
| Who dithers | The OpenDisplay integration | Studio, with the same library, so the preview and the display have the same pixels. Needs OpenDisplay from HACS; without it Studio sends full color as today ([color spec](docs/color-spec.md), R 17.2) |
| Home Assistant Green | Compatibility untested | Aim to support Green and [check compatibility](#home-assistant-green) at the end of the roadmap when hardware is available. |
| Display output | Draws the preview margin, then cuts it off | Keep |
| **Delivery** | | |
| Media Source | Fixed address, rendered on every request | Keep |
| Send to device | From the editor, also a Draft or unsaved edits. Automations send saved Ready dashboards with the action `opendisplay_studio.send_dashboard` and pick them by name. Dithering and refresh mode are those of the dashboard, or the defaults of OpenDisplay. A send from the editor never changes what the display shows by itself. After one of a saved Ready dashboard, one button offers to keep the display up to date with it, and the editor says when another dashboard returns | Keep |
| Choosing where to send | The button in the editor sends to the display the dashboard is linked to. A menu beside it sends to one or more others of the same size, also when the dashboard is linked to none, and tells the result for each. The dashboard is turned the same way for all of them. The action sends to the linked display too, or to others of the same size, and names each display whose failure was reported | Keep |
| Waiting for a display | With OpenDisplay from HACS, the answer of the action says whether the picture was delivered or waits for a sleeping display. The editor says so too, and later whether a waiting picture arrived, or why it was dropped. It names a waiting picture of another dashboard. Home Assistant's own OpenDisplay integration reports nothing, so there the editor says that nobody can tell | Keep |
| Refreshing | The settings have a tab Displays: a list of all displays, and the details of each one with its normal dashboard and a switch that keeps it up to date. Studio combines changes and renders the latest data when due. Each display has a [minimum refresh interval](#studio-refresh-and-pause), which is 15 minutes or one minute on USB at first, and a longest one, which is one hour at first and goes from 5 minutes to 7 days. Quiet hours hold only automatic content refresh, and there are none until the user sets them. The details say when the last picture arrived, what waits and why. Studio never replaces a picture that a person sent and that still waits for a sleeping display | Keep. Trial the intervals on hardware (R 15.1) |
| Switching dashboards | The user writes an HA automation | Rules by time or HA trigger work during quiet hours. Timed switches and returns happen when due, even inside the refresh interval (R 15.2, 15.3) |
| Response to a button or touch | Not possible | A button or touch rule runs immediately unless the display is paused (R 15.2, 15.9) |
| Next and previous dashboard | Not possible | A rule can move through a list of dashboards the user chooses, for example with the left and right buttons of the display (R 15.7) |
| Dashboards that take turns | Not possible | A display moves through a list of dashboards by itself, each shown for its own time, such as weather for 30 minutes and then the calendar for 10 (R 15.7) |
| Touch areas | Not possible | An Inklet or element can be marked as a touch area. A tap on it can start a rule in Studio or a Home Assistant automation. Needs OpenDisplay from HACS, 4.3.0 or newer (R 21.1) |
| Swipes | Not possible | A swipe on the display can start a rule, such as left and right for the next and previous dashboard. OpenDisplay reports only touch down, move and up, so Studio recognizes the swipe (R 21.3) |
| Taps on an outdated picture | Not possible, as there are no touch areas yet | A tap counts only for the picture the display is showing, so it never starts something that is no longer there. Touch areas are not released without this (R 21.2) |
| Slideshow | Not possible. One picture is sent at a time | Load several images into the flash memory of a display in one go: dashboards, photos or both, in the order the user chooses. The display then moves through them by itself, by button or on a timer. Needs firmware with image storage, and actions for it in the OpenDisplay integration (R 21.4) |
| Controls in HA | Entities on the device of each display: a list to choose its normal dashboard, which also sends it, a button to send now, a switch for automatic refreshing, one that pauses the display and the time of the last update. What a person does goes out at once, and an automation waits for the interval | Keep |
| Short messages | Not possible | An action shows a short text on a display for a set time. Then the display goes back to what it should show (R 15.12) |
| Low battery | From 15 % on, every picture for a display has a small battery in its top right corner, over the dashboard, until the battery has 20 % again. Each display shows its own battery. It comes and goes with the next update. The tab Displays says that its battery is low and has a switch that turns the mark off, and the editor says what the mark is | Keep |
| Display health dashboard | The tab Displays lists all displays with their dashboard, the last update, a pause, a low battery, and whether one cannot be reached or has settings that cannot be used | The tab Displays shows which displays need attention, their battery and signal, whether they can be reached and when they were last heard, their firmware and what they have, the last confirmed picture, pending or failed sends and the next scheduled change (R 15.13) |
| Display groups and mirroring | Displays cannot share a schedule | Name a group of compatible displays and keep them on the same dashboard or sequence with one shared schedule. Each display can pause and catch up independently (R 15.14) |
| Copying schedules | No schedules in Studio | Copy a schedule to another compatible display. Review what will change first. Afterwards each schedule can be edited independently (R 15.15) |
| Why a display changed | The details of each display show the last 20 sends of Studio, also after a restart, and always the last one that is known to have arrived: when, which dashboard, and in one sentence why it was updated or why not | Keep |
| Resend a picture | Studio keeps the pictures of the last sends in memory, 16 MB for all displays, until Home Assistant restarts. The last sends of a display show each of them and send exactly that picture to the same display again. If pictures are gone, the list says why | Keep |
| What comes next | Not possible | For each display, the timed changes for the rest of the day (R 15.8) |
| Pause Studio updates | The details of a display pause it for 1 hour, 4 hours, 1 day, 1 week or until resumed, say until when, and change or end the pause. A switch in Home Assistant pauses it until it is turned off. A pause survives a restart. Studio then sends nothing by itself, and automations that use Studio get the answer `paused`. What a person sends goes out at once and does not end the pause, and the editor and the guide say so. Other senders are not held back | Pause also blocks rules, turns of a list and timed messages (R 15.9) |
| A display that cannot be updated | After 24 hours without a picture that gets there, a repair issue in Home Assistant names the display, the time and the reason. It goes away after the next send that works, or when the user chooses another dashboard or turns the refreshing on or off (R 15.10) | The same |
| Unchanged pictures | The action skips a display that already accepted exactly this picture, also when OpenDisplay does not confirm deliveries. An outside update that Home Assistant sees ends the comparison. Repeats go out for five minutes after it, with either OpenDisplay integration. Sends from the editor and `force` bypass it. After a restart of Home Assistant each display gets its picture once more. OpenDisplay from HACS needs its image entity enabled for this. There a picture for a sleeping display counts once it has arrived. While it waits, the same one is not sent again. Changes that Home Assistant cannot see, such as an upload from a phone, need `force`. A dashboard with a Status strip is never unchanged, because its time is always new | A new time in a Status strip alone sends nothing (R 18.3) |
| When to update next | The answer of the action `opendisplay_studio.send_dashboard` has `next_change_at`, the earliest time at which an Inklet goes out of date, or nothing when none knows. Every built-in whose content depends on the time reports it, such as when an event ends or a day is over. The time in Clock and date does not count | Keep |
| **AI assistants** | | |
| Building dashboards with AI | Not possible | An assistant can propose a new dashboard or edits through Home Assistant's AI tools. Optional and off by default. Studio has no AI, keys or cloud service of its own (R 22.1). |
| Staying in control | Not possible | Review changes in Studio. Only a user can apply them. New dashboards start as Drafts. Existing dashboards keep their saved content until the user saves. Applying edits is one undo step (R 22.2). |
| **Editor** | | |
| Canvas | Snap to pixels or to columns and rows, guides, align, distribute, rotate, zoom and keyboard shortcuts. In a container that arranges its elements, the arrow keys change their order. On a touch screen one finger moves the view or the selected element, and two fingers zoom | Done |
| Rotating | Primitives only | Also Inklets and containers with everything in them, in Advanced. Quarter turns come first: one click turns by 90 degrees, and dragging snaps to them. Any other angle is possible too (R 19.7) |
| Selecting and sizing | Shift or Ctrl and click, a selection box, or `Ctrl+A` for all. Several elements can get the width or the height of the one selected first. Texts, turned and locked elements and those driven by a template keep theirs | Keep |
| Editing several elements at once | Only their position and size | Also the settings they share, such as color or font (R 19.2) |
| Narrow screens | When Studio is narrower than 900 px, a bar at the bottom has a tab for each panel, which opens from there, in both editors. A handle sets the height of an open panel. A bar over the canvas edits, deletes or lets go of the selection. The lists scroll by finger. A button opens the Home Assistant menu | Keep |
| ODL tab | Read-only ODL YAML with absolute coordinates. With an automatic layout, a notice says that the positions reflect the current layout | Keep read-only. Clipping needs a decision on nested output (B10, B24) |
| Dashboard YAML | Dashboard files can be exported and imported as YAML. The YAML tab edits the complete dashboard, unsaved changes included. Apply validates it, asks about new web addresses and updates Design in one undo step. Cancel discards the draft, and leaving with changes asks first. Reloading the page asks too, but the Home Assistant sidebar does not. A mistake is shown with its line, or its element and field, and an unknown setting is refused | Keep. Preserve settings the inspector does not show in visual layout editing (L 5) |
| Languages | Panel in English, German and Polish. A text without a Polish translation is shown in English. Dashboard settings let you change the language of the Inklets at any time | Keep |
| Time format | Choose 12 or 24 hours once for all Inklets. A new dashboard follows the Home Assistant profile. An older one keeps its individual switches until you choose | Keep |
| Languages of Inklets | English, German and Polish. A text without a Polish translation is shown in English | More languages (R 20.5) |

## Studio refresh and pause

Both controls apply only to sends through Studio. An HA automation that calls
`opendisplay_studio.send_dashboard` uses Studio. One that calls `opendisplay.upload_image`
directly stays independent, even if it reads a Studio Media Source. External updates never
reset Studio's timer or change its pause. OpenDisplay still manages its own queue and hardware.

| Send origin | Minimum interval | During a Studio pause |
|---|---|---|
| Automatic content refresh or list rotation | Wait | Blocked |
| Ordinary untimed Studio rule | Wait | Blocked |
| HA automation using Studio's dashboard action (even with `force`) or Send now | Wait | Blocked |
| Timed rule start or return, urgent rule, button or touch rule, timed message | Bypass | Blocked |
| Direct manual send or history resend | Bypass | Allowed |
| Direct OpenDisplay upload or other outside sender | Unaffected | Unaffected |

**Minimum refresh interval** sets how long Studio waits after a successful Studio delivery,
including a manual or urgent one. Skipped, failed and dropped sends do not restart it.
A queued upload counts only on delivery, which can occur during a pause. If OpenDisplay
cannot report delivery status, start the timer at successful handoff and show delivery as
unconfirmed. On resume, Studio checks what is due now and respects the remaining interval.
It never replays missed sends.

While a picture that a person sent waits for a sleeping display, no automation replaces it, not even
with `force`. After its arrival the interval runs, and then the latest request goes out. Automatic
refreshing never replaces the picture of a person or of the Studio action there, and lets the
request of an automation go first. A picture of another sender stays until the next refresh.

After a person or an automation sent another dashboard, the normal one returns with the next
refresh: after the minimum interval if something changed, at the latest after the longest one.

**Pause Studio updates** leaves manual control available. A person choosing Send now is
different from a button that triggers a rule. An automation cannot override pause by invoking
Send now or setting `force`. Force only bypasses the unchanged-picture check.

## Home Assistant Green

Green compatibility is a goal. At the end of the roadmap, use the
[Green test procedure](LAYOUT.md#how-to-test-on-a-green) when a device is available.
Report the results and any limitations. Missing hardware or missed targets do not block
development, automatic refresh or release.

On all hardware, limit layout, drawing and encoding to two concurrent CPU jobs in total.
Check that the latest preview, Media Source request and scheduled refresh all finish
under concurrent load (R 15.1).

## SVG limits

A pasted SVG drawing comes from outside, so these limits always apply:

- **Drawing only.** Scripts, animation and embedded HTML are ignored.
- **Nothing is loaded.** Links to web addresses, files, fonts or other pictures are ignored.
- **Limited in size.** There is a cap on the size of the pasted text, on the number of shapes and on
  the time to draw. The numbers are set using measurements on available hardware.
- **Checked when pasted.** A drawing that is broken or too large is refused with a message that says
  why. If something was ignored, Studio says so.
- **Never breaks a dashboard.** A drawing that fails later shows a placeholder, and the rest is
  drawn.
- **Light to install.** The library that draws it must be small and work without a browser.

## Not targets

- HTML, CSS, Liquid or browser rendering
- Creating Inklet packages in the visual editor. Users arrange ready-made Inklets and configure
  their sources and options. Authors use the [SDK](docs/widget-sdk.md) and devkit.
- Several screens in one dashboard
- An Inklet marketplace
- Switches and sliders drawn on the display. E-paper refreshes too slowly for them to feel right
- A full automation editor; anything longer than a simple rule belongs in a Home Assistant
  automation
