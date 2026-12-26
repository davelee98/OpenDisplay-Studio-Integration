# Changelog

## Unreleased

- This version needs Home Assistant 2026.10 or newer. HACS offers it only then.
- Select everything with Ctrl+A or "Select all" in the menu of the canvas. In a group that you
  opened, it selects what is in the group. "Same width" and "Same height" beside the align buttons
  give all selected elements the size of the one you selected first. It has a stronger frame, and
  the tooltip names it. Icons and QR codes keep their proportions. Texts, turned and locked elements
  stay as they are. One undo takes it back.
- Photos stand upright. A phone often stores a photo on its side and notes how it was held. Studio
  now follows that note for every picture, wherever it comes from, also in your existing dashboards.
  If you turned such a photo by hand in Studio, set "Rotate" back once.
- Add widgets that other people made, without copying folders by hand. Open the settings, choose
  Widgets and Add package, or drop the ZIP file there. Studio shows what the file says about itself,
  and what it would replace, and installs it after you confirm. If dashboards would stop working, it
  names them and asks once more. The bin on a card removes a package again. Only install packages
  from people you trust: they are programs, and Studio cannot check what they do.
- Get Inklets with other integrations. An integration for Home Assistant can bring its own, and they
  are in the Library as soon as it is loaded. They go when you disable or remove it; your dashboards
  keep their settings and show a placeholder until it is back.
- Keep a group for later. "Save as template…" in the context menu of a group or a container puts a
  copy under Templates in the Library, for every Advanced dashboard. Click or tap it to add it,
  or drag it to the display with a mouse. It has the entities it had. You can rename, export and
  delete each template, and your dashboards stay as they are. Studio keeps up to 100 of them.
- Line up your elements on columns. With nothing selected, choose "Columns" under "Snap to" in the
  properties. The canvas then shows 12 columns and 8 rows, and what you move or resize is pulled to
  their edges, also with a finger. A new element goes to a column that is close. Change the number of
  columns and rows, the margin and the gap as you like. The spaces begin at 8 pixels, and at 4 on a
  display with a side under 200 pixels. Shift and an arrow key go to the next column and stop at the
  last one. The columns are kept with the dashboard, and no display shows them. Only in Advanced
  dashboards.
- Use a group in another dashboard, or give it to somebody else. "Export as file" in the context menu
  of a group or a container saves it as a file, and "Insert from file…" in the Library puts it in an
  Advanced dashboard. As in an import, Studio first tells what is missing, which web addresses it
  uses and which entities and colors to replace. A group made for a larger display is made smaller to
  fit. One undo removes it.
- Use the canvas with your fingers, on a tablet or a phone. One finger moves the view and two fingers
  zoom it. Tap an element to select it, then drag it with one finger. In Basic, tap a region and then
  drag its widget. A second finger on the canvas takes back a drag that has begun. Mouse, pen and
  keyboard work as before.
- Fix a drag that was left unfinished when you opened the YAML or ODL tab. The element stayed where it
  was dragged and could not be moved back with undo. Now it goes back to where it was.
- Use the whole editor on a phone, on a tablet and beside an open Home Assistant sidebar. When there
  is little room, the picture has the full width, and a bar at the bottom opens Add, Elements and
  Properties, in Basic Layout, Widgets and Properties. Before, the properties could not be opened
  there at all. A new button at the top left opens the menu of Home Assistant where it is hidden.
  Drag the line at the top of an open panel to change its height. While no panel is open, a bar below
  the picture edits, deletes or lets go of what is selected.
- Scroll the list of elements to add and the tree with a finger, also over their entries. A tap adds
  or selects. A finger no longer drags an entry out of a list; a mouse still does.
- Fix the letters of the regions in the Layout step of Basic, which were hard to read in a dark
  theme, and the large text above the properties of an Inklet with example data.
- Change what an Inklet draws, piece by piece. "Convert to elements…" in its context menu turns it
  into a group of texts, icons and shapes that look the same, with the values of that moment. They
  no longer get new values. Studio asks first, and one undo brings the Inklet back. If it cannot be
  done, Studio tells the reason. Only in Advanced dashboards.
- Move small elements on the canvas. Drag a selected icon, a short text or a thin rectangle by its
  middle and it moves, at every zoom and also with a finger. Before, it often became larger instead.
  The squares that change the size now stand further out on a small element. A short line and a small
  polygon keep their points, so with a mouse drag them beside the points.
- The frame, the handles and the guides on the canvas have the colors of your Home Assistant theme.
  Beside the main color is a black or white line, so that the frame shows on every picture.
- Show a value as a bar. The Gauge has the new style "Bar", lying or standing, with its minimum and
  maximum and the colors of its ranges. A Sensor list can show a bar beside each value with "Show
  bars", all on one scale, to compare the temperatures of rooms. Gauges and lists you already have do
  not change.
- Give a Sensor card a second line, such as "Feels like 18.2 °C" under the temperature. Pick a second
  entity, write a text, or do both. Without a text the entity shows its name.
- Color a Sensor card by its state, such as red for "Unlocked" and green for "Locked". Choose how many
  states get a color, up to four, and pick them from Home Assistant's list. "Alert below" and "Alert
  above" still come first. Cards you already have do not change.
- Make a container as large as the display. Turn on "Full width", "Full height" or both in the
  properties of a container that is directly on the display. It then follows when you turn the
  display, choose another one or change the outer padding, also in "Try another display". A row,
  column or grid in which the elements have a size in percent or "Fill the rest" adapts as a whole.
- Compare your rooms in a table. The new widget Table has a row for each room or thing, with a name
  and up to four values, such as the temperature, the humidity and the battery. Name the columns, add
  icons, and let it add up a column, such as the power of all rooms. When space is short, a number is
  never cut: names get shorter first, then the columns on the right go.
- Change an entity of an Inklet and keep its settings. A new entity in the place of another one takes
  over the name, the icon, the color and the other columns of a table. Before, they were lost.
- Show an attribute of an entity, such as the target temperature of a thermostat. Sensor card, Sensor
  list, Gauge and Thermometer have the new field "Attribute" for each entity, with Home Assistant's
  own list. The value has Home Assistant's word for it, or the usual unit, where Studio knows it. Web
  addresses and secrets are not shown. Gauge and Thermometer now also accept thermostats, water
  heaters, humidifiers and the weather.
- The start and end angle of an arc can have a fraction, such as 22.5 degrees, also from a template.
  Their fields say "°" instead of "px", and the repeats of a pattern no longer say "px".
- Keep dashboards clear of the frame around a display. Enter how many pixels the frame hides at each
  edge, in the settings under Displays, and every dashboard on that display gets a little smaller, so
  that nothing is behind the frame. Text stays as sharp as before. The editor shows the hidden edges
  around the dashboard.
- Fix the arrows that turn a display. "Turn 90° to the right" now means a display that hangs turned to
  the right. Before, a display turned a quarter that way showed the dashboard upside down. The light
  and the button in the drawing are now where they are on the display. Dashboards you already have
  and their rotation do not change.
- Send the open dashboard to several displays at once. When other displays have the same size, a
  small arrow beside "Send to device" opens a list of them. Tick those you want, and Studio tells the
  result for each. A dashboard without a display can be sent this way too.
- Find your displays at a glance. The tab Displays of the settings now begins with a short list: what
  each display shows, its last update, and whether it is paused, has a low battery or cannot be
  reached. Choose one to see and change everything about it. With a single display, that is open at
  once.
- Look at the pictures that Studio sent last, and send one again exactly as it was, with the data of
  then. "Show the picture" is in the last sends of each display, in the settings under Displays. The
  pictures stay in the memory of Home Assistant until it restarts, and Studio never writes them to a
  file. "Last sends" also keeps the last update that is known to have reached the display, however
  many failed since.
- Studio can tell the condition of each display: battery, signal, last contact, whether it can be
  reached, firmware and what it has. What Home Assistant does not know is told as unknown, and never
  as a warning. The page that shows it follows in the panel.
- See on the display itself that its battery is low. From 15 % on, a small battery appears in the top
  right corner of the picture, until the battery has 20 % again. It comes with the next update, so it
  costs one more picture when the battery gets low and one after charging. You can turn it off for
  each display, in the settings under Displays, which also says when the battery is low. The
  editor says whose battery it is.
<!-- Do not release this entry before roadmap step 18.3b: until then a display with a Status strip
     gets a new picture at every check. Then remove the bold part, what follows it and this note. -->
- See on the display when its picture was made, with the battery and signal of that display. The new
  widget Status strip needs no setup. When you send one dashboard to several displays, each shows its
  own battery and signal. What a display does not report is left out. **Not ready for a release:** a
  display with this widget is updated at every check, because the time is always new. This costs
  battery.
- One display whose own configuration is damaged no longer stops the others. The list of displays in
  the settings did not load then, and "Send to displays" and automations failed for all of them. Now
  only that display cannot get pictures, and it is shown as not available. The log of Home Assistant
  says so once.
- The buttons at the top of the editor no longer cover the tabs in a window of medium width. Export
  and Import are icons now, and on a phone the buttons no longer run off the screen. There Export is
  not offered.
- Agenda says how many events it leaves out, with "+3 more" as its last line. It counts the events
  that have no room and those after "Number of events", within the days that Agenda looks ahead. An
  Agenda that already leaves out events gets this line too, so its text can become smaller, or the
  last event gives way to it. When there is room for only one event, that event stays. The display
  also refreshes when an event ends that is only counted, so that the number stays right.
- See only the options that matter. An Inklet hides an option while it changes nothing: Calendar
  shows the settings of the view you chose, and History chart asks for hours only when it shows
  hours. A hidden option keeps its value and comes back with it. Your own widgets can do the same
  with `showWhen` in `widget.yml`.
- For authors of Inklets: a field of a pick can hold an entity whose data your Inklet gets too. Give
  the field `data` in `widget.yml`. The docs for authors tell how.
- See the energy of your home at a glance. The new widget Energy overview shows solar, grid, battery
  and home, now and today. It takes the sources of Home Assistant's energy dashboard, so there is
  nothing to pick.
- Let Studio keep your displays up to date. Choose the usual dashboard of a display in the new tab
  Displays of the settings, and Studio sends it again when something in it changes. You need no
  automation. The tab shows the last update, what waits and why, and the last sends to each display,
  with what caused them and why one did not go out. You can set the shortest and the longest interval
  and quiet hours. After you send a saved Ready dashboard, the editor offers the same with one
  button.
- Give the regions of a Basic dashboard the sizes you want. On the Layout tab, drag the line between
  two regions, or select it with the Tab key and use the arrow keys. The regions show their size in
  pixels. The line is pulled to easy parts, such as a third or a half, and stops where a widget
  would become too small. On another display the proportions stay the same.
- Split any region of a Basic dashboard in two. Select it on the Layout tab and choose "Side by side"
  or "One above the other". The widget stays in the left or top part. Double-click a part to undo the
  split. When a region is too small, Studio says how much room it needs.
- Get to your first dashboard in three steps. When you have none yet, a guide lets you pick your
  display, what it shows and your own calendars and sensors, and shows the picture with your data
  before you send it. One press saves the dashboard, sends it and keeps the display up to date with
  it. You can skip any step or keep a draft. When no display is found, the guide helps you to add
  one and names those that Home Assistant cannot reach. "Guide me" in New dashboard opens it again.
- Begin with a ready-made dashboard. New dashboard offers those that fit your display, such as My
  day, Weather, Family board or Home overview, each with a picture of example data. Pick one, choose
  your own calendars, sensors and lists, and it opens as a draft. You can leave any of them empty.
  An empty dashboard is still the first choice.
- A new dashboard is no longer linked to a device or a predefined display after you switch from it to
  a custom size.
- When the connection breaks while a dashboard is made, Studio loads the list again and asks you to
  look there first, so that you do not make it twice.
- See what is on each dashboard in the list of dashboards. Every card shows the picture of its saved
  dashboard, drawn with the data of now. The pictures appear one after another, only for the cards
  on the screen. Nothing new is stored.
- Change the display of a dashboard at any time. The new button in the header shows its size and
  device and opens Dashboard settings: pick another device, a predefined display or a custom size.
  Everything in the dialog is one step you can undo, stored with Save. Older dashboards can be
  linked to a device this way. When a display was turned or has another size now, its dashboards
  say that they no longer fit.
- See your dashboard on another display before you decide. "Try another display" above the canvas
  shows it with its size, colors and rotation, with your unsaved changes. It names what would be cut
  or moved. Nothing changes, and nothing is saved or sent.
- Find out which way up your display hangs. Studio sends a card with a number in each corner, you
  say which one is at the top left, and Studio sets the rotation. The button is in New dashboard
  and in Dashboard settings. The card stays on the display until you send a dashboard.
- Before a dashboard gets another display, Studio asks which colors to use for those the new display
  lacks, as the import does. In an Advanced dashboard it also names the elements that the new display
  cuts, leaves outside or has to move. You can go back or cancel without changing anything.
- Colors written in a text, such as `[red]Hot[/red]`, are now part of that question, also when you
  import a file.
- Import a dashboard made for a larger display even when a rectangle, ellipse, plot, progress bar or
  line lies far outside yours. It arrives at the edge with its size. Before, the import was refused.
- Show the last 4 weeks, 3 months, 12 months or 5 years in History chart. It uses Home
  Assistant's long-term statistics, with one value for each day, week or month.
- Show how much a meter counted as bars in History chart: energy, gas, water or rain per hour, day,
  week, month or year. Turn on "Amounts as bars". A temperature stays a line over them.
- Find out when a display is no longer updated. After 24 hours in which nothing got there, a message
  under Settings → Repairs names the display and the reason, and says what you can check. It goes
  away by itself once a picture gets there.
- Send a Ready dashboard from an automation with the action `opendisplay_studio.send_dashboard`.
  Pick the dashboard by name. It goes to its own display, or to one or more others of the same
  size.
- Automations spare the battery: they update a display every 15 minutes at most, or every minute if
  it runs on USB. A call of the action that comes earlier answers `waiting` with `send_at`, and
  Studio sends the latest one with current data when the time is over. What you send from the editor
  goes at once, and no automation replaces it while it waits for a sleeping display.
- Control each display from Home Assistant. Its device has five new entities: choose its dashboard,
  send it now, turn automatic refreshing on or off, pause it, and see when it was last updated. Use
  them on Home Assistant dashboards and in automations. What you choose there goes out at once. By
  voice you can switch the refreshing, and use scripts for the rest. A voice satellite waits like an
  automation.
- Pause a display for 1 hour, 4 hours, 1 day, 1 week or until you resume, in the settings under
  Displays. Studio says until when. "Change" makes the pause longer or shorter, and "Resume" goes
  on. The switch "Pause Studio updates" in Home Assistant pauses until you turn it off. The picture
  then stays: Studio sends nothing by itself, and automations that use Studio get the answer
  `paused`. What you send yourself still goes out at once. A pause survives a restart.
- A display with automatic refreshing on stays up to date by itself: Studio sends its dashboard
  again when something in it changed, and checks it at least every hour.
- A display that already shows exactly this picture is skipped by that action. Set `force` to send
  the picture anyway. The button in the editor always sends.
- The answer of `opendisplay_studio.send_dashboard` has `next_change_at`, the time at which the
  dashboard goes out of date, such as the end of a meeting. An automation can send it again then.
  The widgets for calendars, to-do lists, waste collection, weather, the sun and the date report
  a time.
- The answer of `opendisplay_studio.send_dashboard` says for each display whether the picture was
  `delivered` or is `queued` for a display that is asleep, and until when it waits. This needs
  OpenDisplay from HACS; otherwise the answer stays `unconfirmed`. Once a queued picture has
  arrived, repeats of it are skipped too.
- See in the editor whether a picture you sent is on the display. When the display is asleep, the
  editor says until when the picture waits, and later that it arrived or why it did not. This needs
  OpenDisplay from HACS; Home Assistant's own integration does not report it, and the editor says so.
- An older picture never replaces a newer one. When a dashboard goes to several displays, or takes
  long to draw, a display that got something newer from Studio meanwhile keeps it. The answer of
  `opendisplay_studio.send_dashboard` then says `replaced`.
- The preview also follows the entities of plots and of camera and image pictures, even when a plot
  has no data yet.
- Pictures that are drawn at the same time share two places for all their work, so Home Assistant
  stays responsive while several dashboards are drawn.
- A widget of your own that never finishes drawing no longer stops all pictures until Home Assistant
  restarts. After 30 seconds its place says that it could not be drawn, and everything else goes on:
  the editor, sends, the list of dashboards and Browse media. Studio starts it again when it has
  finished after all or when you reload widgets with a corrected version.
- For authors of Inklets: say when an Inklet changes with a function `NEXT_CHANGE` in
  `renderer.py`, or `next_change` of a provider. The SDK has `earliest`, `next_midnight` and
  `next_hour`, and `widget_devkit check` tests the result.
- Choose for each dashboard how OpenDisplay dithers its picture and how the display refreshes,
  under Sending in Dashboard settings or in the YAML tab. Without them the defaults of OpenDisplay
  apply, as before.
- Edit the whole dashboard as text in the new YAML tab. Apply checks it and updates Design in one
  step you can undo, and Cancel discards it. Studio shows the line of a mistake, or its element and
  field, and asks about new web addresses first. The Code view is now called ODL.
- Choose the language and a 12- or 24-hour clock for all widgets in Dashboard settings.
  New dashboards start with the clock in your Home Assistant profile. German and Polish
  dashboards use a comma for decimals.
- For authors of Inklets: rename, remove or change options and sources in a new version. A
  `migrations.py` converts older dashboards. Studio changes a stored dashboard only when it is
  saved, and keeps the original as an earlier version.
- For authors of Inklets: name the oldest Studio version your Inklet needs with `minStudioVersion` in
  `widget.yml`. An older Studio skips the Inklet and says which version it needs.
- Reload widgets while a dashboard is open, and go on where you were. Studio brings the open
  dashboard, its undo steps and copied widgets to the new version, and no edit is lost.
- See labeled example data before picking a widget's sources in either editor. After sending,
  Studio names widgets that show a prompt on the display until you choose sources.
- Add Device card. Pick one device to see its state, temperature, humidity, power and battery
  level when available. The card adds other readings as space allows.
- Compare up to four entities in History chart. Temperature and humidity can share the same
  hours with a scale on each side. Different line styles work on black and white displays.
- Draw containers that arrange their elements themselves, in a row, a column, a grid or a
  masonry. A hidden element makes room for the others, and a hint names what does not fit.
- Choose the layout of a container in its properties. The elements go in the order in which they
  lie on the display and start with the size they have. Back to Absolute, they stay
  where they are and look the same where that is possible, and Studio names the others.
- Change the gaps, padding, alignment and columns of such a container in its
  properties. Settings that only YAML can write are shown as custom and stay until you replace
  them, and Studio asks before another layout drops one.
- Change the size of an element in such a container in its properties: in pixels, in percent or
  automatically, with a smallest and a largest size. In a grid it can cover several columns and
  rows, and in a row or a column it can fill the rest.
- Change the order of the elements in such a container with the arrow keys or in the tree, where
  the first element is on top. Add, copy, cut, paste and delete elements there too. An element that
  you drag out of it in the tree starts where it was on the display. Studio asks before a move or a
  paste loses a setting that only YAML can write.
- Drag the elements of such a container on the canvas: to another place in it, into it, out of it or
  into another one, also from the library. A line shows where the element goes, and everything else
  stays as it is until you let go. The container itself can be dragged and nudged too.
- Resize an element in such a container with a handle on its right or lower side, where the layout
  leaves the size to it. The container itself has all handles, and so has a group around it.
- Places, sizes and names no longer make Save fail. Moving, resizing, aligning and number fields
  stop at the farthest place that can be saved, also in containers and groups. When elements lie too
  far out or too far apart for a group, or containers would be nested too deep, the editor says so
  and changes nothing. A name can have at most 100 characters in every field.
- A size in pixels that you set by hand along a row or a column holds exactly, also when there is too
  little space. The other elements make room.
- Move any layer in the tree with `Alt` and an up or down arrow.
- For authors of Inklets: `python -m scripts.widget_devkit check` says what is wrong with an
  Inklet: errors, text that is cut off, drawing outside the frame and missing translations, each
  with the state, size and language.
- Add the To-do list: what is left to do on one or more to-do lists of Home Assistant, the first
  due on top, with a warning for what is overdue. It never changes a list, and it says so when a
  list cannot be read.
- Add Room status, a sign for the door of a meeting room or a home office: free or busy, until
  when, and what is next, from a calendar. The titles of events are hidden unless you turn them on.
- Add two views to the Calendar: one day and one week by the hour. Events are blocks at their
  time, side by side when they overlap, with all-day events on top. You set the first and last
  hour, and events outside them are named above or below.
- Add Sun and moon: sunrise, sunset, day length and the phase of the moon, calculated for the
  location in Home Assistant without a web service.
- Add the Countdown: the days until a date, which can repeat every year, or until the next
  event of a calendar, as one large number.
- Add the Status list: doors, windows, lights, locks and more, one line each with an icon that
  follows the state, the name and the state in words. It can show only what is active.
- Add Clock and date: the time, the date or both, as they were when the display was last
  refreshed, written the way of your language and as large as the frame allows.
- Add the Battery overview: all your batteries in one list with a small bar and the percentage,
  the lowest first, and a warning for those that are low.
- Add Hero weather: the temperature as one large number with the icon and name of the condition,
  and today's lowest and highest, to read from across the room.
- Copy a Basic dashboard as an Advanced one that looks exactly the same, to go on without the
  grid. "Copy as Advanced" is in the menu of the dashboard in the list; the Basic one stays.
- Add the Hourly weather chart: the temperature of the next hours as a curve, with the amount or the
  chance of rain as bars below it.
- Keep the rest of a dashboard when a widget fails: a frame with its name takes its place on the
  display, and the editor and the log say what went wrong. An element that cannot be drawn is
  left out with a warning.
- Keep the picture when a source of data fails or does not answer. The widget shows the last data
  of that source, up to 24 hours old, and the editor says how old it is. A value that Home
  Assistant knows now, such as the temperature beside a missing forecast, is always the current
  one. Each source, and the history of a plot, has 10 seconds.
- Mark old data on the display with a clock and an exclamation mark below the affected
  widget. Where space allows, it also says “Some data is old” in the dashboard language.
- Draw pictures for displays faster, most of all for dashboards with many elements. The text of
  the Code view is now written only for the editor.
- Keep keyboard shortcuts away from the dashboard while a picker of the properties, the list
  of export formats or a context menu is open. Delete, the arrow keys or Ctrl+D no longer
  change the selected element behind it. The arrow keys now walk through a context menu.
- Fix two ways to change an element by accident in the layers panel. Space and drag moves the
  view again after a click on a layer. A layer that is let go behind a question stays where
  it was.
- Fix dashboards arriving as a narrow strip on a display that is configured with a rotation of
  90 or 270 degrees. A new dashboard for such a display now has the right size. One you already
  have keeps its size: make a new one for the display.
- Add the Section title: a heading for a part of a dashboard, with an icon and a line if you
  like. A long title gets smaller before it is cut.
- Fit text that contains square brackets, such as `[red]`, in every widget. It could be wider
  than its room.
- Show everything in small frames: Battery, Calendar, Sensor card, Sensor chart, Sensor list,
  Waste collection and Weather no longer cut off or cover a text below their usual size.
- Write a message such as "Choose a weather entity" smaller before cutting it off.
- Draw an event of the Agenda on one line when its title or location has line breaks.
- Show "Unknown" for a Battery whose sensor reports an infinite level.
- Leave out the words of an unknown weather condition, and write 0° instead of -0°.
- Refuse a Basic layout that does not fit its display, and say what to change. Before, a grid with
  large gaps on a small display could be saved but not opened again. A Basic dashboard can now
  also be given a much smaller display.
- Leave out only the picture that cannot be loaded, with a warning, and draw the rest. A web
  address that failed, or a file that was no picture, stopped the whole dashboard. All pictures
  now load at the same time, each for at most 10 seconds.
- Enlarge a picture that is smaller than its frame when it is set to cover or crop, and draw a
  line break in the times of a history plot as a space. Both stopped the whole dashboard.
- For authors of Inklets: `sdk.text` draws several lines for a text with line breaks or one that is
  wider than its `max_width`. Before, a long name or state replaced the whole Inklet by an error. An
  older Studio still does that.
- Reload the widgets in one window, or with the action, and every open window of Studio has the new
  ones. An open dashboard goes on with its unsaved changes and undo steps. Studio waits until you
  have ended a drag, closed a dialog or finished a text. Several reloads at the same time no longer
  lose a widget that was just added. If a package hangs, Studio names it after 60 seconds.
- For authors of Inklets: `renderer` and `provider` in `widget.yml` have to be paths inside the folder
  of the package, without `..`. A package that ran a file outside its folder is no longer loaded, and
  Studio lists it with the reason.

## 0.3.0

- Add the Basic editor. When you create a dashboard you choose the editor: Advanced is the
  full editor you know and stays the default, Basic cuts the screen into regions and puts
  one widget in each, with nothing to drag or align. A dashboard keeps the editor it was
  made in. In Basic you set the grid (columns, rows, the gap and the outer padding),
  click one cell and another to make a region of the cells between them, and double-click
  a region to remove it. A region can be any rectangle of cells, from one cell to the whole
  grid, and there is no limit to how many. Regions are lettered in the order you made them.
  On the Widgets tab you drag a widget into a region, or click one to fill the selected
  region, and its properties are on the right. Only empty regions are outlined, and a click
  beside the regions lets go of the selection, so you see the picture as it will be
  rendered.
- Mark each dashboard in the list as Basic or Advanced.
- Rebuild the New dashboard window: pick where the display comes from (a device, a
  predefined display or a custom size), then the display and the name, and see the display
  drawn in the proportions of its resolution. Two arrows turn it a quarter at a time, with a
  small lean back and a settle at the end, and the canvas turns with it.
- Draw each dashboard in the list as its display: in the proportions of its resolution,
  turned as it is set up, with the colors of its palette and its resolution at the bottom,
  and cards no taller than they need to be.
- Add a setting to Display settings, "Media Source picture as designed". Off, as before,
  the picture the Media Source gives is turned for the display. On, it keeps the
  orientation you see in the designer, which suits a preview or a card; to show it with
  `opendisplay.upload_image` give the rotation of the dashboard as `rotation`, which the
  text under the switch names. What the editor sends to a device is always turned for it.
- Fix a text that starts outside the display and is turned: the Media Source and the
  picture sent to a device lost its first letters while the editor showed it whole. The
  display now receives the same pixels the editor shows, at every rotation.
- Fix the cells of a grid in widgets, which stopped short of the edge of their box by the
  width of the gaps; the weather widget moved by a few pixels.
- Give Display settings a cog in the menu of a dashboard.

## 0.2.0

- Add a Settings view, opened from the list of dashboards, with the fonts, the widgets and
  an overview of your dashboards. Install any `.ttf` or `.otf` font by picking or dropping
  the file, see each one in its own letters as the display draws it, and remove one with
  a warning that names the dashboards that still use it. Their text is drawn with the
  default font until the font is installed again, so a removed font never breaks a
  dashboard.
- Choose the font of any text, multiline text, progress bar, history plot or debug grid
  from the installed fonts, shown in their own letters, and the font of every widget.
  The panel loads the font files itself, so the samples are crisp and follow a light or
  dark theme.
- Show the icons in the icon picker as the display draws them, from the same icon font.
- Add fonts that come with OpenDisplay Studio: Carlito (made to look like Calibri) and
  Atkinson Hyperlegible (made to be easy to read), each in Regular and Bold, Inter
  (SemiBold), IBM Plex Mono (Medium) for numbers that line up, and Barlow Condensed
  (Bold) for large values in a narrow space. All have Polish and German letters and are free
  under the SIL Open Font License; the license sits next to the files.
- Give the Agenda, the Calendar and the Sensor list a text size: leave it on Auto to fit
  the frame as before, or type the size you want. Other widgets will follow.
- Show a picture of every widget in the Widgets tab of the settings, and say in each tab
  what it is for and what you can do there. Turning widgets off, removing them and adding a
  package are shown as coming soon.
- Translate what was still English in Polish and German: the search box of the layers,
  the Draft and Ready labels, the keyboard shortcuts, the groups and the containers, the
  menus of the dashboards and the background of a dashboard. A test now fails when a
  text is missing in a language.
- Take the Hidden switch and the Remove button out of the properties panel: the list of
  elements, the context menu and the keyboard already do both.
- Give the school timetable a color for its grid lines, so white lines can run over green or
  white text on a black background. Left on Auto they are in the color of the text, as before.
- Align one element or one group with the buttons of the arrange bar: with a single item they
  put it at an edge or in the middle of its container, or of the working area.
- Show every example of a widget on the widgets page, not one, with the title under each
  picture, a contents table at the top and the options every widget has described once.
  More than forty new examples show the new fonts and the text size.

## 0.1.5

- Let every widget that shows a reading set its decimals. The Weather widget was the last
  one without the Decimals option: it rounded to whole degrees, and now writes
  temperatures as the entity reports them, or to 0 to 3 places. The Gauge and Thermometer
  show one decimal by default.

## 0.1.4

- Add the Gauge widget: the value of a sensor on a half dial, with a marker across the
  arc or the arc filled up to the value, a scale you set (a fraction works too, from 0 to
  1), ticks and the lowest and highest value under the ends. Color the arc in as many
  ranges as you want, each with its own start and a color of your display: green, yellow
  from 40 and red from 80 for the load of a processor.
- Add the Thermometer widget: a temperature on a classic round dial that opens at the
  bottom, with a numbered scale, a needle in the color you pick, the temperature and the
  name of the sensor, and the same colored ranges as a band along the edge of the dial.
  Each has its own scale, for a dashboard of outdoor and indoor temperatures, a boiler, a
  hot water tank or the processor of a computer.
- Widget options can be a list of colored ranges, edited with a row for each range, and a
  number option can take a fraction (`step: any`).
- Say the words every widget shares (Appearance, Show frame, Color, the Sensors category
  and a few more) once for all of them, and the labels every primitive with the same field
  shares once as well; a widget package or one primitive can still say it its own way.
  The German word for a threshold is the same in every widget now.

## 0.1.3

- Turn any primitive: every element but the debug grid has a Rotation in the Layout
  section, from -360° to 360° clockwise. Select an element and drag the round handle above
  its frame to turn it, with <kbd>Shift</kbd> for steps of 15° and <kbd>Esc</kbd> to cancel,
  or type the angle. The frame turns with the element, about the point the renderer turns
  it about, and the preview shows the result. Dashboards made before keep their look: an
  element with no rotation is drawn exactly as it was.
- Let the Battery widget be made much smaller: its smallest size is now 24 × 24, and a
  frame too small for the name and the percentage draws less of them, down to the
  battery alone, instead of failing to render.

## 0.1.2

- Add the Battery widget: the charge of a battery sensor, or of a binary sensor that says
  low or ok, as a battery that fills up, with the percentage beside it or inside, and the
  color of the display for a low charge. It can show the charge as up to ten rounded segments
  of one size, and without a name and a percentage it fills the whole widget, for the
  corner of a display.
- Add the Waste collection widget: when up to four bins are collected, from their calendars,
  with the dates nearest in time highlighted in a color of the display.

## 0.1.1

- Explain in the log when another integration has loaded an `odl-renderer` older than
  0.5.13, and accept any newer one so the OpenDisplay integration can use its own.

## 0.1.0

The first release for testers. The editor, the widget platform and the renderer
pipeline are in place; expect fixes and changes from here on.

- Design dashboards on a canvas of the display's exact pixel size from every
  ODL primitive, containers, groups and widgets, rendered by `odl-renderer`
  and offered as Media Sources.
- Widgets: sensor card, sensor list, sensor chart, agenda, calendar (month,
  week and upcoming views), school timetable and weather.
- Arrange bar under the canvas toolbar: align the edges or middles of a
  selection, space elements out evenly, and stack them. Ctrl / ⌘ + click adds
  an element to the selection and a second click takes it out.
- Dashboard Appearance section with the background, outer padding and snap size;
  the background is picked from the colors of the display's palette.
- Elements can be resized past the edge of the canvas as freely as they can be
  moved, up to twice the display.
- Palettes match the schemes an OpenDisplay device can be configured with
  (`GRAYSCALE_8` is not offered); BWRY uses the red accent the integration uses.
- The debug grid starts at the corner of the display in the editor.
- Sensor cards of one size lay out identically whatever digits they show.
- The render time warning of a widget is 200 ms.

## Development history

These entries are from before the first release and used an internal numbering.

## 3.0.6

- Match the Studio top bar to Home Assistant's `--header-height` and safe-area
  inset so both headers align exactly.
- Replace the single resize control with eight directional edge and corner
  handles, fixed opposite-edge geometry, Shift aspect locking, and a live size
  badge below the selection.
- Keep intrinsic ODL primitives such as circles, icons, text, and QR codes
  proportional while anchoring them to the correct resize edge.
- Add pure geometry tests plus rendered E2E coverage for every resize handle,
  Shift resizing, circles, box and quantized primitives, stable canvas
  positioning, and catalog drops across varying Home Assistant sidebar widths.

## 3.0.5

- Generate frontend item IDs when `Crypto.randomUUID()` is unavailable, as it
  can be outside secure browser contexts, and run the complete E2E suite with
  that API disabled.
- Preserve the pointer hotspot in a compact source-sized catalog drag preview
  and place the center of a dropped widget or primitive at the drop point.
- Match the compact reference designer's catalog density and make a persisted position
  lock explicit and directly unlockable from the element inspector.
- Add regressions for catalog geometry, UUID fallback, centered primitive and
  widget drops, Temperature lock/unlock parity, and immediate widget movement.

## 3.0.4

- Make the catalog drag preview identify the exact widget or primitive being
  dragged, matching the direct manipulation model used by the reference
  designer.
- Add E2E coverage for consecutive catalog drops, immediate selection and
  movement of a newly created element, and cancellation outside the canvas.

## 3.0.3

- Correct catalog drag coordinates when the Studio panel is offset by Home
  Assistant navigation or header chrome. The drag indicator now follows the
  pointer instead of applying the panel offset twice.
- Add a rendered E2E regression that embeds Studio at a 252 px horizontal and
  48 px vertical offset, verifies pointer/indicator alignment, performs the
  complete pointer drop, and checks the created element's canvas position.

## 3.0.2

- Replace browser-native catalog drag-and-drop with pointer tracking that works
  across the Home Assistant panel shadow boundary and clearly marks the canvas
  as a valid drop target.
- Add Undo and Redo controls and keyboard shortcuts for element creation,
  movement, resizing, visibility, locking, layer ordering, property changes,
  and deletion.
- Compact the layer list, reveal layer actions on hover or selection, move the
  inspector collapse control to the panel header, and show an exact insertion
  line while reordering layers.
- Require confirmation before removing a layer and keep deletion recoverable
  through Undo.
- Exercise real pointer sequences in E2E tests for loading, catalog drops,
  movement, visibility, layer ordering, insertion feedback, Undo/Redo, and
  confirmed deletion.

## 3.0.1

- Constrain the complete designer to the Home Assistant viewport so switching
  between dashboard and element inspectors cannot resize or recenter the canvas.
- Make catalog drops reliable across the complete canvas stage and add
  click-to-add as an accessible fallback for every widget and primitive.
- Reproduce Home Assistant's delayed and repeated `hass` assignments in the E2E
  harness, covering dashboard loading, selection/deselection, property editing,
  movement, and adding elements without a canvas position change.

## 3.0.0

- Keep the canvas transform and page scroll position stable while selecting,
  moving, and editing elements; avoid preview renders for selection-only clicks.
- Reset the Inspector scroll position when its subject changes and prevent
  browser scroll anchoring from moving the workspace during reactive updates.
- Compact the element library, layer controls, and icon sizing while giving
  the properties panel more usable vertical space.
- Replace the logical row/column grid with a freeform pixel canvas, configurable
  outer padding, and configurable snap size.
- Restore a multi-dashboard workflow with predefined/custom display setup and
  persistent dashboard tabs.
- Add an Elements layer panel with selection synchronization, drag reordering,
  overlap support, visibility, position locking, and per-layer deletion.
- Redesign the workspace around a dark fixed-size canvas, compact property
  controls, and the existing pan/zoom/collapse/resize interaction model.
- Preserve the selected catalog primitive type end-to-end instead of silently
  falling back to Rectangle, and add clipboard copy for generated ODL YAML.
- Keep Temperature titles centered across the complete tile, align the native
  thermometer icon with the reading, and fit the complete value and unit
  without ellipsis in compact grid cells.
- Expand the primitive catalog with Line, Circle, Ellipse, Icon, QR code, and
  Progress bar elements backed directly by `odl-renderer`.
- Add E Ink Spectra 6 profiles and expose its complete black, white, red,
  yellow, blue, and green palette throughout the editor and ODL pipeline.
- Fix stale Studio frontend assets after an integration replacement by adding
  the bundle content hash to the panel module URL and showing the running
  integration version in the panel header.
- Replace the external Chromium Renderer App, Liquid, and TRMNL pipeline with
  the embedded `odl-renderer` package.
- Introduce the v3 semantic dashboard model with ordered widgets and raw ODL
  primitives; earlier experimental dashboards are intentionally not migrated.
- Add the Temperature widget, Text and Rectangle primitives, direct canvas
  editing, and a shared searchable Widgets/Primitives catalog.
- Use the exact backend ODL PNG as the designer preview and expose generated
  YAML, authoritative item bounds, warnings, and full pipeline timings.
- Add a fixed native-size canvas viewport with mouse pan, modifier-key zoom,
  zoom presets, Reset, and Fit controls.
- Add mouse resizing for ODL primitives, compact screen/snap and
  element layout controls, persisted widget padding, collapsible side panels,
  and a resizable Inspector.
- Add deterministic Playwright coverage for dashboard layout persistence,
  primitive resize gestures, viewport controls, and panel interactions.

## 0.9.5

- Add self-contained Section Title and Hero Weather widgets with English and
  Polish localization, Home Assistant weather data, and palette-aware colors.
- Add palette color selectors whose available choices follow the selected
  display capabilities instead of exposing unsupported colors.
- Add display-level corner radius and optional per-region overrides, applying
  the same clipped geometry in the editor, live preview, and final render.
- Expand unit, editor, and cross-platform visual regression coverage for the
  new widgets, palette selection, and rounded region rendering.

## 0.9.0

- Treat the logical grid as an editor aid and render only explicitly composed
  regions, leaving all inactive cells open to the display background.
- Add independent per-region controls for a transparent or opaque surface and
  an optional border; transparent regions also suppress the widget root
  background.
- Add display-level Screen padding and Region gap controls in native output
  pixels and use the same geometry in Studio previews and final Renderer
  output.

## 0.8.2

- Keep the interactive region-composition grid aligned with the rendered
  region overlay at high grid densities such as 12 × 8.

## 0.8.1

- Keep the selected display background visible while composing regions by
  rendering layout previews without widget surfaces and applying translucent
  editing overlays locally.
- Prevent long Home Assistant Media identifiers from widening the layout
  inspector and show a concise media title when metadata is unavailable.
- Add an accessible collapse control for the saved-display rail to provide
  more working space without changing the display canvas.

## 0.8.0

- Add display backgrounds selected through Home Assistant Media with Stretch,
  Fit, Cover, and natural-size Manual modes plus a nine-point anchor.
- Render layout drafts through the exact Renderer preview so background fit,
  position, and scale match final Media Source images before applying changes.
- Keep background rendering local by validating bounded PNG, JPEG, and WebP
  media and embedding it directly in the composed screen document.

## 0.7.2

- Display widget package labels for Home Assistant selector fields instead of
  exposing raw configuration keys such as `showEntityId` and `showFooter`.
- Restore a theme-independent red selection outline and add keyboard selection
  and focus states for display regions.

## 0.7.1

- Add independent Sensor and Weather options for hiding the entity label or
  the complete footer while preserving entity update timestamps.
- Default new displays to the Seeed Studio 7.5-inch DIY EE04 profile and keep
  the device selector synchronized with the previewed profile.

## 0.7.0

- Replace the bundled Entity State widget with the focused Sensor widget and
  use Home Assistant's native sensor entity selector.
- Resolve sensor names, units, values, timestamps, and Material Design icons
  from Home Assistant, including official device-class icon resources.
- Keep the Sensor data provider, Liquid template, styles, and English/Polish
  translations inside its self-contained widget package.
- Add responsive Sensor compositions for full, wide, tall, quadrant, dense
  3x3, and small displays with the shared Weather-style footer.
- Remove integration-global Entity State presentation CSS so package-owned
  widgets render consistently in CLI previews, Studio previews, and final
  Renderer output.
- Breaking: the widget ID `entity-state` is now `sensor`; existing test
  dashboards using the old widget must select Sensor again.

## 0.6.1

- Use Supervisor discovery only for Renderer transport details and verify API
  compatibility through the authenticated health endpoint, allowing clean
  upgrades while discovery identity metadata is briefly stale.
- Accept numeric discovery ports serialized as either JSON numbers or strings
  and log sanitized diagnostics when transport data is invalid.

## 0.6.0

- Resolve package-owned files from `widgets/<id>/assets` into bounded `data:`
  URIs exposed to Liquid through the `assets` mapping.
- Replace all Weather network images with locally bundled Material Design Icon
  classes and require Renderer App 0.6.0.
- Add package-level `permissions.network.allowedOrigins`; widgets remain
  local-only by default and only origins actually used by a screen are passed
  to Renderer API v2.

## 0.5.1

- Replace the integration-owned Liquid subset with `trmnl-liquid-py` 0.1.0,
  matching the supported non-I18n TRMNL Liquid 0.8.2 rendering surface.
- Validate every bundled widget template against the shared TRMNL engine and
  cover lax missing-data and inline-template behavior with regression tests.
- Add dashboard-level light and dark TRMNL themes.
- Add dashboard-level default, classic, and TRMNL font families plus four text scales.
- Add a short-wide Weather composition for dense grids such as 800×480 at 3×3.
- Verify bundled Home Assistant brand icon dimensions in CI.

## 0.5.0

- Introduce self-contained widget packages under `opendisplay_studio/widgets`.
  Templates, selectors, translations, and optional Python data providers now
  ship with their owning widget and can be updated independently.
- Discover locally installed widget packages without hardcoded widget IDs and
  expose backend-only community widgets in the Studio picker.
- Scope providers to their owning package, preventing name collisions between
  independently installed community widgets.
- Use the dashboard language across live preview, Media Source, and physical
  output. Weather reuses Home Assistant condition translations and carries its
  own English and Polish presentation vocabulary.
- Require Renderer App 0.5.0 so the public suite has one compatible release
  line for exact previews and final images.

- Make the Weather data contract total: current conditions render when the
  entity is not selected, forecast data is absent, or `weather.get_forecasts`
  fails.
- Fix successful unsaved previews crashing in diagnostic logging when the
  normalized dashboard has no `id`.
- Use the corrected Home Assistant discovery service name.

## 0.3.5

- Restore display creation when Home Assistant is served from a context where
  `crypto.randomUUID()` is unavailable.
- Store one shared Renderer client for both designer previews and final Media
  Source images, avoiding config-entry state timing races.
- Preserve Home Assistant WebSocket error messages in the panel and add
  backend exception diagnostics for failed live previews.

## 0.3.4

- Render the designer preview through the configured Renderer App, making the
  preview and final Media Source PNG use the same pipeline.
- Preserve physical device dimensions independently from responsive region
  dimensions and remove editor-only region borders from rendered output.
- Report Renderer and total pipeline timings and surface preview failures
  instead of falling back to a misleading local approximation.

## 0.3.3

- Add the adaptive Weather widget with a native Home Assistant weather entity
  selector and live designer preview.
- Resolve current conditions from entity state and daily forecasts through
  `weather.get_forecasts`, deduplicated across regions.
- Allow widget packages to provide native Home Assistant selector schemas while
  keeping executable provider code inside the integration.

## 0.3.2

- Make the designer preview use the live Liquid/TRMNL HTML composed by the
  integration instead of separate frontend sample values.
- Rebuild Entity State as an adaptive square, wide, or tall tile with current
  Home Assistant state, unit, friendly name, and a local device-class icon.
- Add Entity State controls for icon/name visibility and preserve their
  defaults for dashboards created with earlier versions.
- Add the missing TRMNL screen-size classes and verify the 800 × 480 output in
  the persistent Renderer App at 178.5 ms warm render time.

## 0.3.1

- Stop bundling and registering a private WebAwesome copy in the Home Assistant
  panel; use the host-provided `ha-button` component like the Matter and ZHA
  panels do.
- Add a release regression check that rejects bundled `wa-*` and `ha-*`
  component registrations.
- Validate the integration test suite against Home Assistant 2026.8.2.

## 0.3.0

- Move the accepted ODX designer into an admin-only Home Assistant panel.
- Add server-owned dashboard IDs, versioned HA storage, Draft/Ready lifecycle,
  predefined/custom displays, editable grids, and graphical regions.
- Add schema-driven Entity State, Calendar, and Text widget configuration with
  Home Assistant entity selectors.
- Add declarative one/many/optional data requirements, deduplicated Entity State
  and Calendar providers, normalized widget data, and one-page Liquid/TRMNL
  composition.
- Expose every Ready dashboard at a stable dynamic Media Source URI.
- Add frontend CI, TypeScript checks, Vitest coverage, and committed local panel
  bundle verification.

## 0.2.0

- Add bounded Liquid processing before the Renderer call with separate timing.
- Add ten Stage 2 TRMNL documents across three dimensions and BW/BWR/BWRY modes.
- Add Polish glyph, missing/empty data, malformed template, resource-limit, and
  dynamic timestamp coverage.
- Require Renderer health to expose its pinned TRMNL Framework version.

## 0.1.0

- Add managed Renderer App installation/start/recovery through Core AddonManager.
- Add two dynamic image Media Sources and a short-lived PNG endpoint.
- Add renderer health/API compatibility checks and render timing logging.
- Add HACS validation and semantic release CI/CD.
