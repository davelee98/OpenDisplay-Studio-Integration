# OpenDisplay Studio

**Design e-paper screens inside Home Assistant.** Drag shapes, text, icons and
live widgets onto a canvas that is exactly the size of your display, bind any
property to Home Assistant data, and send the result to an
[OpenDisplay](https://opendisplay.org) device, or serve it as an image that any
display can fetch.

[![Open this integration in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=OpenDisplay&repository=OpenDisplay-Studio-Integration&category=integration)
[![Add OpenDisplay Studio to Home Assistant](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=opendisplay_studio)

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/editor-widgets.webp" alt="The OpenDisplay Studio editor with a weather widget selected" width="900">
</p>

## What you get

- **Live preview.** The canvas and the display share the same renderer. Before you
  choose a source, a widget can show **Example data** in the editor. The display
  and Media Source show a prompt to choose a source until you pick one. After
  sending, Studio names the widgets that still need a source.
- **Every OpenDisplay drawing type**: text, multiline text, lines, rectangles,
  patterns, polygons, circles, ellipses, arcs, icons, icon rows, images, QR
  codes, progress bars, history plots and a debug grid.
- **Turn anything.** Drag the round handle above any element to rotate it, or type an
  angle; the preview follows at once.
- **Your own fonts.** Open Settings in the list of dashboards, drop in any `.ttf` or `.otf`
  and pick it for any text or widget, previewed in its own letters. Removing a font that
  dashboards use asks first, and nothing breaks if it is gone.
- **Live widgets** include Sensor card, Sensor list, Table, Status list, Sensor chart, History chart,
  Gauge, Thermometer, Calendar, Agenda, Room status, Countdown, To-do list, School timetable,
  Waste collection, Battery, Battery overview, Weather, Hero weather and Hourly weather chart.
  They read your entities, recorded history, calendars, tasks and forecasts.
  Device card automatically picks the main state and readings of a device you choose.
  Clock and date shows when the display was last refreshed, and Status strip adds the battery and
  signal of the display itself. Sun and moon shows sunrise, sunset, day
  length and the moon without a web service. Energy overview shows solar, grid, battery and home from
  the energy dashboard of Home Assistant, without anything to pick. Section title is a heading
  for a part of a dashboard. Write
  your own widget as a small Python package (see
  [`docs/widget-sdk.md`](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/blob/main/docs/widget-sdk.md)). Every widget is described, with its
  options and pictures, in [`docs/widgets`](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/blob/main/docs/widgets/README.md).
- **The value of an entity in a text.** Pick the entity, its decimals and its unit. No template
  needed. See [Show an entity in a text](#show-an-entity-in-a-text).
- **Your data in any property.** Switch the `{}` toggle next to a field and
  type a Home Assistant template. It suggests your entities by name and ID while you type inside
  quotes, as in `states('kitchen')`. Below the field you see what it gives now, or what is wrong.
  The panel re-renders when the entities it reads change.
- **Made for e-paper.** Pick the colours of your display (black/white,
  red, yellow, Spectra 6, grayscale…); the colour pickers only offer what the
  panel can show.

## Start from the display you own

The first time you open Studio, a guide takes you to your first dashboard in three steps: pick your
display, pick what it shows, and send it. Before you send, you see the picture as your display will
get it, with your own data. From then on Studio [keeps the display up to
date](#keep-a-display-up-to-date) with it. You can skip any step, or keep a draft and send nothing. To
see the guide again, choose **Guide me** in the dialog for a new dashboard.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/guide.webp" alt="The last step of the guide: the picture for the display, the name of the display it goes to, and the buttons Keep as draft and Send to Hallway display" width="640">
</p>

Or create a dashboard from a display Home Assistant already knows, from a list of
common panels, or at any custom size. Rotation is part of the dashboard: turn the
display in the preview and the canvas turns with it, so a portrait display just works. Not sure how yours hangs?
**Find out which way up** sends it a card with a number in each corner. Say which number is
at the top left, and Studio sets the rotation. The card stays until you send a dashboard.

Then pick what is on it: an empty dashboard, or a ready-made one such as *My day*, *Weather*,
*Family board* or *Home overview*. Studio offers those that suit the size of your display, each with
a picture of example data. It then asks once for each thing the dashboard needs from your home, such
as your calendars. You can leave any of them empty and choose it later in the editor.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/new-dashboard.webp" alt="The new dashboard dialog: a device, a name, a preview of the display that the arrows turn, and the ready-made dashboards that fit it" width="560">
</p>

All your dashboards live in one list, each with a picture of what is on it, its size,
colours and state (Draft or Ready). Ready dashboards get a stable image address; send them to a
device with one click, or [from an automation](#send-a-dashboard-from-an-automation).
With OpenDisplay from HACS the editor tells you when a display is asleep and your picture waits for
it, and later whether it arrived.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/gallery.webp" alt="The list of dashboards: each shows its picture on its display and is marked Basic or Advanced" width="900">
</p>

## Two editors: Basic and Advanced

You choose the editor when you create an empty dashboard, and the dashboard keeps it. A ready-made
one is made for one of the two, and says for which.
**Advanced** is the full editor described below: place and arrange every element
freely. **Basic** cuts the screen into regions and puts one widget in each; there is
nothing to align, so a screen is made in a few clicks. Advanced is the default, and
the list of dashboards marks each one as Basic or Advanced.

When you want to do more with a Basic dashboard than its regions allow, choose **Copy as
Advanced** in its menu in the list. You get a new Advanced dashboard, as a Draft, that looks
exactly the same: every widget is where its region was. The Basic one stays as it is. There
is no way back, because freely placed elements do not fit a grid.

<p align="center">
  <img src="docs/images/basic-new-dashboard.webp" alt="The new dashboard dialog with the Basic editor chosen" width="400">
</p>

**1. Pick a layout.** Choose a ready-made one, such as two columns, three rows or one large
region on top, when you create the dashboard or later on the *Layout* tab. Studio offers the
ones that suit the size of the display. Your widgets move along in reading order, and Studio asks
first when the new layout has no region for some of them. To cut the screen your own way, set the
number of columns and rows and the gap between the cells.

<p align="center">
  <img src="docs/images/basic-grid.webp" alt="A grid of three columns and two rows" width="900">
</p>

**2. Make the regions.** Click one cell, then another: the cells between them become one
region. To choose another region instead of joining, press <kbd>Escape</kbd> or *Cancel* first. A
region that would be cut in two is refused. Double-click a joined region to get its cells back.
Regions are lettered A, B, C … in the order you made them.

<p align="center">
  <img src="docs/images/basic-join.webp" alt="A first region is chosen, and a hint on the canvas says that the next click joins" width="900">
</p>

<p align="center">
  <img src="docs/images/basic-regions.webp" alt="Two joined regions, one of them selected" width="900">
</p>

Drag the line between two regions to give them other sizes. All regions along the line change
together. It is pulled to easy parts, such as a quarter or a third, and stops where a widget would
become too small. Hold <kbd>Alt</kbd> to place it freely.

<p align="center">
  <img src="docs/images/basic-divider.webp" alt="The line between the first two columns dragged to a quarter; every region shows its size in pixels" width="900">
</p>

To make two regions out of one, click it and choose *Side by side* or *One above the other* on the
left. Its widget stays in the left or top part, and the line between the parts moves only these two.
Double-click a part to undo the split. If both parts have a widget, the second one moves to a free
region.

<p align="center">
  <img src="docs/images/basic-split.webp" alt="A region split into two parts, one above the other, with the buttons for it on the left" width="900">
</p>

**3. Fill them with widgets.** On the *Widgets* tab drag a widget into a region, or select
a region and click a widget. Selecting a widget shows its properties on the right; with no
tree and no alignment tools there is more room for them.

<p align="center">
  <img src="docs/images/basic-widgets-empty.webp" alt="The Widgets tab with four empty regions" width="900">
</p>

<p align="center">
  <img src="docs/images/basic-widgets.webp" alt="Four widgets in four regions, the weather widget selected" width="900">
</p>

Drag a widget to move it to another region, or select it and press an arrow key. If there is a
widget already, the two swap. One undo puts both back.

<p align="center">
  <img src="docs/images/basic-move.webp" alt="The weather widget dragged over the calendar, whose region is marked and offers to swap the two" width="900">
</p>

Only empty regions are drawn with a border. Click beside the regions to let go of the
selection and you see the picture as it will be rendered.

<p align="center">
  <img src="docs/images/basic-result.webp" alt="The four widgets with nothing selected, as they will be rendered" width="900">
</p>

There is no limit to the layout but the size of the grid: a region may be any rectangle
of cells, so a tall one, a square one and a row of single cells can share a screen.

<p align="center">
  <img src="docs/images/basic-many-regions.webp" alt="A grid of six columns and four rows cut into ten regions of different sizes" width="900">
</p>

A Basic dashboard is rendered by the same `odl-renderer` as an Advanced one, and its image
address works the same way.

## Shapes you can shape

Select a polygon and drag its points. Click the **+** on an edge to add a point,
double-click a point to remove it. A line has a handle on each end. Everything
snaps to the grid and to the edges and centres of its neighbours, and guides
with equal-gap badges show you when things line up. Hold <kbd>Ctrl</kbd> to
turn snapping off, press <kbd>Esc</kbd> to cancel a drag.

To line up everything on a page, snap to columns. With nothing selected, choose **Columns**
under **Snap to** in the properties. You begin with 12 columns and 8 rows and can change
both, the margin and the gap. The canvas shows them, and the edges of what you move or
resize are pulled to them. No picture has the columns. The dashboard keeps them, and so
does its file.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/polygon-editor.webp" alt="Editing the points of a polygon" width="900">
</p>

## Show an entity in a text

Select a text and choose **Show an entity** below it. Pick the entity, and the text shows its value.

| Setting | What it does |
|---|---|
| **Decimals** | As reported, or 0 to 3 |
| **Unit** | As reported, none, or your own |
| **Before**, **After** | Text around the value. Spaces count: write one after "Kitchen:" to get "Kitchen: 21.5" |

An entity that is missing or has no value now shows "—". **Write text instead** brings back the
text you had. For anything more, the `{}` button beside the entity makes a template that shows the
same entity, with your unit and your texts. Home Assistant writes the value then: without your
decimals, with numbers and words in English, and with "unknown" or "unavailable" in place of "—".

## Red above 25, or shown only when the door is open

Choose **Change with an entity** below a color. Pick the entity, type a limit and choose a color:
"is above 25" and red. Up to four rules are possible, and the first that fits counts. If none fits, it
is the normal color above them. An entity with words, such as a door, offers its states instead.

**Show only when …** below the visibility shows an element, or a container with everything in it, only
while its entity fits. Both are in Advanced dashboards.

## Turn anything

Every element except the debug grid can be turned. **Turn 90° to the right** in the arrange bar
and the context menus turns what is selected, each element about its own middle. Or select one,
and drag the round handle above its frame or set the angle under **Layout → Rotation**. What is
locked, in an automatic layout or has full width or height cannot be turned.

Widgets and containers turn by quarters, a container with everything in it. Their position and
size stay those before turning. Everything else turns by any angle, and the handle stops at
each quarter turn. Hold <kbd>Ctrl</kbd> / <kbd>⌘</kbd> or turn **Snap** off to pass it, hold
<kbd>Shift</kbd> to turn in steps of 15°, and press <kbd>Esc</kbd> to cancel. The whole turn is
one step of the history.

The frame turns with the element, about the point the renderer turns it about, so what you see
is what the display shows. Text, icons, lines, shapes, QR codes and charts all turn, and a
design made before keeps its look until you turn something. At a quarter turn you still pull
the squares of its frame to resize it, and the side across stays where it is. At any other
angle, for a turned text and with a template for the place or the size there are no squares;
type the size, or set the rotation back to 0.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/rotation.webp" alt="A text, a rectangle, an icon, a QR code, a gauge, an arc and a line, each turned, with the text selected and its rotate handle above it" width="900">
</p>

## Charts, gauges, codes and patterns

The more advanced drawing types are as easy to use as a rectangle. A **history
plot** draws the recorded history of up to four entities, each with its own
colour, line width and smoothing, optional axes and labels, and a multiplier for
values that need scaling. Pick the entity of every series from the usual Home
Assistant entity picker. Progress bars, arcs, QR codes, repeating patterns,
rows of icons and multiline text sit next to them in the library.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/plot-editor.webp" alt="Editing a history plot with two series" width="900">
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/primitives.webp" alt="Progress bars, an arc, a pattern, a QR code and multiline text" width="900">
</p>

## One panel for every element

Primitives, widgets and containers are edited with the same compact controls:
numbers with units, segmented choices, colour swatches limited to your
display's palette, a searchable picker for every Material Design icon, an image
picker, and an entity picker for each series of a history plot. Sections show a dot when something differs from the defaults
and a **reset** link puts it back in one step; rarely needed fields wait under
**Advanced**.

To show a different picture every day, add **Photo frame** and choose any picture in a folder
in Home Assistant’s own media. Choose **By name** or **Mixed** and how often to change pictures.
Turn on automatic updates for the display or schedule the dashboard to send the next picture.

A photo of your own needs no detour. Choose **Upload a photo** above the picture of an Image element,
or drop the file on that field, on an Image element or on the empty canvas. Studio saves it in the
media of Home Assistant, in the folder `opendisplay_studio` under **My media**, and tells you so. It
takes JPEG, PNG, WebP, GIF and BMP files up to 16 MB. An iPhone may convert a photo chosen from its photo library
to JPEG. If Studio cannot read it, save it as JPEG first. Studio never deletes an uploaded photo, so remove
what you do not need any more in the media browser of Home Assistant.

A photo that fills its frame, with **cover** or **crop** under **Resize**, keeps its middle. Press **Choose
the visible part** below it if a head is cut off. You see the whole photo; drag on it until the bright
part is where it belongs, or use the arrow keys, and press **Use this part**. **Center** goes back to the middle.

For a logo, choose **SVG drawing** in the Library of an Advanced dashboard. Paste the text of the
drawing or choose its file, press **Check** and then **Add to dashboard**. Studio draws no text in it, so turn
text into paths in your drawing program first. The dialog says what kinds of content were left out.

If a photo looks pale or too dark on your display, move **Brightness**, **Contrast** and **Color strength**
under **Appearance**. In the middle, at 0, the photo is as it was, and the arrow beside a slider goes back
there. Another photo in the same element starts at 0 again,
but a template for the picture keeps what you set.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/properties.webp" alt="The property panel of a rounded rectangle" width="900">
</p>

## Widgets

Pick a device, entities, calendars, to-do lists, a picture or a weather source. Choose the options
and resize the frame. For Device card, use the device picker to select one device.
The layout adapts to the size you give it. Most widgets can be drawn without a
frame and background, or in white on black. [The widgets page](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/blob/main/docs/widgets/README.md)
lists each widget with its sources, options and pictures.

The widgets that come with Studio:

<table>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/sensor-card-1.png" alt="Sensor card" width="360"><br>
      <b>Sensor card</b><br>
      The value of one entity as a tile whose layout follows the shape of its frame: wide, square or tall.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/sensor-list-1.png" alt="Sensor list" width="360"><br>
      <b>Sensor list</b><br>
      The values of several entities, one line each, with alerts above or below a threshold.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/sensor-chart-1.png" alt="Sensor chart" width="360"><br>
      <b>Sensor chart</b><br>
      The value of one entity with its history as a line chart.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="docs/widgets/images/history-chart-1.png" alt="History chart" width="360"><br>
      <b>History chart</b><br>
      Compare up to four entities over time, with a separate scale for a second unit.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/agenda-1.png" alt="Agenda" width="360"><br>
      <b>Agenda</b><br>
      Upcoming events from several calendars on one list.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/school-timetable-1.png" alt="School timetable" width="360"><br>
      <b>School timetable</b><br>
      A school week of one calendar as a table of days and lesson slots, with the lesson in progress marked.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/waste-collection-1.png" alt="Waste collection" width="360"><br>
      <b>Waste collection</b><br>
      When each of up to four bins is collected, with the nearest dates highlighted in a color of the display.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/weather-1.png" alt="Weather" width="360"><br>
      <b>Weather</b><br>
      Current conditions and a daily or hourly forecast of a weather entity.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/battery-1.png" alt="Battery" width="360"><br>
      <b>Battery</b><br>
      The charge of a battery as a battery that fills up, with its percentage beside it or inside, and a color for a low charge.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/gauge-2.png" alt="Gauge" width="360"><br>
      <b>Gauge</b><br>
      The value of a sensor on a half dial, with a marker or a filled arc, and as many colored ranges as you want, as for the load of a processor.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/thermometer-3.png" alt="Thermometer" width="360"><br>
      <b>Thermometer</b><br>
      A temperature on a classic round dial with a scale, a needle and colored ranges: outdoor, a boiler, a hot water tank, a processor.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/status-list-1.png" alt="Status list" width="360"><br>
      <b>Status list</b><br>
      What is open, on or unlocked: doors, windows, lights and locks, one line each, or only what is active.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/countdown-1.png" alt="Countdown" width="360"><br>
      <b>Countdown</b><br>
      The days until a date, once or every year, or until the next event of a calendar, as one large number.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/clock-1.png" alt="Clock and date" width="360"><br>
      <b>Clock and date</b><br>
      The time and date when the display was last refreshed, in the way of your language.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/battery-overview-1.png" alt="Battery overview" width="360"><br>
      <b>Battery overview</b><br>
      All your batteries in one list, the ones to charge or replace first, with a warning for those that are low.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/sun-and-moon-1.png" alt="Sun and moon" width="360"><br>
      <b>Sun and moon</b><br>
      Sunrise, sunset, day length and the phase of the moon for your home, without a web service.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/hero-weather-1.png" alt="Hero weather" width="360"><br>
      <b>Hero weather</b><br>
      The temperature as one large number, with the condition and today's lowest and highest.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/hourly-weather-chart-1.png" alt="Hourly weather chart" width="360"><br>
      <b>Hourly weather chart</b><br>
      The temperature of the next hours as a curve, with the rain as bars below it.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/room-status-1.png" alt="Room status" width="360"><br>
      <b>Room status</b><br>
      Whether a room or a person is free or busy, until when, and what is next, from a calendar whose titles stay hidden.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/section-title-1.png" alt="Section title" width="280"><br>
      <b>Section title</b><br>
      A heading for a part of a dashboard, with an icon and a line if you like.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/widgets/images/calendar-1.png" alt="Calendar" width="360"><br>
      <b>Calendar</b><br>
      Events of one or more calendars as upcoming days, an agenda, one day or week by the hour, or a grid of weeks.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="docs/widgets/images/todo-list-1.png" alt="To-do list" width="360"><br>
      <b>To-do list</b><br>
      What is left to do on one or more to-do lists, the first due on top, with a warning for what is overdue.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="docs/widgets/images/device-card-1.png" alt="Device card" width="360"><br>
      <b>Device card</b><br>
      See the device name and area. The card automatically selects readings such as
      temperature, humidity, power and battery level when available.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="docs/widgets/images/energy-overview-1.png" alt="Energy overview" width="360"><br>
      <b>Energy overview</b><br>
      Solar, grid, battery and home, now and today, from the energy dashboard of Home Assistant.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="docs/widgets/images/status-strip-1.png" alt="Status strip" width="360"><br>
      <b>Status strip</b><br>
      When the picture was made, with the battery and signal of the display that shows it. There is
      nothing to set up.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="docs/widgets/images/table-1.png" alt="Table" width="360"><br>
      <b>Table</b><br>
      One row for each room or thing, with up to four values side by side, column titles and a total.
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/widgets/images/photo-frame-1.png" alt="Photo frame" width="360"><br>
      <b>Photo frame</b><br>
      Pictures from one media folder, by name or mixed, from hourly to weekly.
    </td>
  </tr>
</table>

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/widget-properties.webp" alt="The properties of a sensor card widget" width="900">
</p>

### When something does not fit

Make a widget too small for what it shows, and the panel on the right says so, for example
"Weather: the content needs 40 px more height". Nothing extra appears in the picture, and
the dashboard can still be sent. An element that you place over the edge of the display on
purpose gives no hint.

## Undo, redo and a safety net

Every change is one undo step: moving, resizing, typing a value, ordering,
grouping, pasting. Drag and nudge bursts are grouped sensibly, and
<kbd>Esc</kbd> abandons a gesture without leaving a trace.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/undo-redo.webp" alt="Undo and redo in the toolbar after moving an element" width="900">
</p>

## See the code

The **ODL** tab shows the clean, flat ODL YAML that is generated from the
dashboard: absolute coordinates, only valid fields, nothing else. Copy it into
an automation if you prefer to drive a display yourself. If the dashboard has a
container that arranges its elements itself, the copied positions are those of
this moment.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/code-view.webp" alt="The generated ODL YAML" width="900">
</p>

## Edit the dashboard as YAML

You never need it, but the **YAML** tab has every setting of the open dashboard as
text, including those the properties panel does not show. It starts with your unsaved
changes.

- **Apply** checks the text and updates **Design** in one step that you can undo.
  Nothing is saved until you save.
- **Cancel** discards the text and goes back to **Design**. If you go anywhere else
  with changes in the text, Studio asks whether to apply or discard them.
- If something is wrong, Studio names the line, or the element and the field, and keeps
  your text, so you can correct it and apply again. The dashboard stays as it was. A
  setting that Studio does not know is refused too, so a typing mistake is not lost.
- If the text adds web addresses or uses one in a new way, Studio lists them first and
  you can leave out each one.
- If you reload or close the page with changes in the text, the browser asks first.
  Another page of Home Assistant opens without a question.

A dashboard stays Basic or Advanced. Its status and device are not in the text. If you
change the size of the display, Studio says that the dashboard is no longer linked to its
device. Comments are not kept.

### Send to other displays

**Send to device** sends the open dashboard to its own display, also a Draft or changes that you
have not saved. If you have other displays of the same size, a small arrow beside the button opens a
list. Tick one or more and press **Send**. A dashboard that belongs to no display has the button
**Send to…** instead.

Studio then tells you the result for each display: whether the picture is there, waits until the
display wakes up, or could not be sent.

The dashboard is turned the same way for every display. If one hangs another way round, duplicate the
dashboard and turn the copy.

### Colors, dots and refresh mode

Colors that a display lacks can be made of dots, which is called dithering. With OpenDisplay from
HACS (4.1 or newer), Studio does that itself. The editor then shows the picture as the display gets
it: photos and light fills are made of dots, and text, icons and lines stay solid. A color that the
display lacks becomes a close one or black there. Short messages have the colors of the display too.
Studio does the colors only if the dashboard has the size of its display, the display is in its
default "Display mode", and Studio knows its colors. Otherwise, and with the OpenDisplay that comes
with Home Assistant, Studio sends full color, and OpenDisplay makes the whole picture of dots.

To compare, press **Show without color handling** in the bar above the canvas, the button with the
two halves. The editor then shows the picture in full color until you press it again or open another
dashboard. Only the view changes: the display gets the same picture as before. If the picture is in
full color anyway, the button cannot be pressed, and its tooltip says why.

Three settings are in [Dashboard settings](#change-the-display-and-other-settings), or in the YAML
tab under `display`. **Use only native colors** and **How dots are placed** are under **Colors**, and
**Refresh mode** is under **Sending**:

```yaml
display:
  nativeColors: false
  ditherMode: atkinson
  refreshMode: fast
```

- `nativeColors`: `false` makes everything of dots that the display lacks, also text and lines, which
  can be harder to read. You can then pick any color with **Custom color…** in the color picker.
  Without the line, the dashboard uses only native colors as described above. Your colors stay stored.
  This counts only if Studio does the colors. If it cannot, the dialog says why.
- `ditherMode`: `none`, `burkes`, `ordered`, `floyd_steinberg`, `atkinson`, `stucki`, `sierra`,
  `sierra_lite`, `jarvis_judice_ninke` or `dizzy`. `none` uses the nearest color instead of dots.
  With only native colors, a fill halfway or a quarter of the way between two colors of the display,
  such as `gray`, has the same even dots with each of them.
- `refreshMode`: `full`, `fast` or `partial`. `full` removes all traces of the old picture. The
  others flash less but can leave traces, and not every display supports them.

With **Use only native colors** on, choose **Made of dots** in the color picker for a shape’s
fill, a rule that changes its fill, or the background of a container, Inklet or dashboard.
You can set the dashboard background in its properties or in **Dashboard settings**.
Each swatch shows how two display colors repeat in a square of four dots to make a shade
such as light gray or pink. The pattern stays the same even with **None**.

Studio offers these shades when it makes the display colors and the display has neither 4 nor
16 grays. For an element, container or Inklet, **Dithering** must be off, either directly or
through the setting it inherits.

An element, an Inklet or a container can differ from the rest. In an Advanced dashboard, select it
and choose **On** or **Off** under **Dithering** in its properties. This counts for what is in it
too, and the closest one wins. An Image starts with **On**. Everything else starts with **Same as
what it is in**, and the text below tells whether that is on or off now. **Off** gives a black or
red logo clean edges, but light parts of a photo can disappear. This too needs OpenDisplay from
HACS. In the YAML tab, also of a Basic dashboard, it is `dithering: on`, `off` or `inherit` beside
the `id`.

Select **Default of OpenDisplay**, or leave the line out, to use its default. Dashboard settings
list what your OpenDisplay offers, or every value if Studio cannot find that out. Only the one from
HACS offers `dizzy` and `partial`. A value that is set but not offered stays in the list, marked as
such, and the default is used when Studio sends.

`ditherMode` and `refreshMode` count when Studio sends the dashboard, from the editor or with the
action below. All three stay when you move the dashboard to another display. The picture in the editor
and the Media Source show the dots only if Studio makes them. An automation that uploads the Media
Source with `opendisplay.upload_image` chooses its own dithering and refresh mode in that action.

## Change the display and other settings

The button beside the name of an open dashboard shows its size and device. It opens
**Dashboard settings**, which are also in the menu of a dashboard in the list. There you
can move the dashboard to another device, a predefined display or a size of your own, turn
it and choose its colours. **Apply** changes the dashboard in one step you can undo, and
**Save** stores it.

A Basic dashboard adapts its regions to the new display. In an Advanced one, elements keep their
place. Before anything changes, Studio lists the colours the new display lacks, also that of the
background. Keep each, or replace it with one of its own. In an Advanced dashboard it also names the
elements that the new display cuts or no longer shows. Select **Back** to choose again, or **Apply**
to go on. One undo brings back the display, the elements and their colours.

If someone turned the display or changed its size, the open dashboard says that it no longer
fits. Select **Change display**, then the button with the new size.

To only look at the dashboard on another display, select **Try another display** above the canvas,
in either editor. Choose a device, a predefined display or a size, and turn it with the arrows. You
see the picture that display would get, with your unsaved changes and your own data, and below it
the elements that would be cut or moved, and those that are hard to read there. Your colours are
kept, and what the display lacks can look different there. Without OpenDisplay from HACS you see the
nearest colours instead. Nothing is changed, saved or sent, and **Close** brings you back to where
you were.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/display-trial.webp" alt="The dialog Try on another display with a dashboard on a smaller display" width="640">
</p>

If a text or icon is hard to read, or can hardly be seen, because its color on the display is too
close to what is behind it, Studio says so in the editor and in **Try another display**. Press
**Select** beside the warning to go to the element or Inklet and choose another color. Studio never
changes the color itself. Without OpenDisplay from HACS it goes by the full-color picture that you
see, so it can miss colors that only become the same on the display.

Dashboard settings also let you change the language of its widgets or choose a 12- or
24-hour clock. New dashboards start with the clock in your Home Assistant profile. Older
dashboards keep each widget's clock until you choose one for the dashboard. German and
Polish widgets show decimal numbers with a comma, for example 21,5 °C.

## Move a design between dashboards

**Export** saves the open dashboard as a JSON or a YAML file. Both hold the same
and you can import both; YAML is easier to read and to change by hand. In the editor, Export
and Import are the two icons before **Send to device**.

**Import** in the list of dashboards makes a new dashboard from such a file, as a
draft with the name, language, time format if set, display settings and, for a Basic dashboard, the
grid of the file.

**Import** in an open dashboard replaces its elements with those of the file,
keeping its name, status and display settings. The file supplies the language and
time format when present. Missing settings stay as they are.
A Basic dashboard takes only a Basic file, and its grid is
replaced too; an Advanced one takes only an Advanced file. If the file was made
for a display with more colors than yours, the import lists the colors your
display lacks. They are kept, and the display shows something similar. You can
pick a color of your display for each instead. Without OpenDisplay from HACS,
Studio suggests the nearest ones. This import is one undo step and is not saved
until you save.

A container can arrange its elements itself. Select it and choose **Row**, **Column**, **Grid**
or **Masonry** as its **Layout** in the properties. The elements go in the order in which they
lie on the display. They start with the size they have, but shrink in a row or column that is too
small for them, and in a grid or masonry they are as wide as their column. If one of them needs a
fixed place, such as a rotated text, Studio names it and changes nothing; put it in a group first.
**Absolute** ends the layout, and the elements stay where they are and look the same where that is
possible. Some can look different or move a little, such as a text with several colors, a multiline
text, an element in a very small space or one whose size comes from an expression. Studio names
each of them until you close the message, change a layout again, undo this change or leave the
dashboard.

A container directly on the display can be as wide or as high as the display. Turn on **Full width**,
**Full height** or both in its properties. It then follows when you turn the display, choose another
one or change the outer padding, which stays free. A layout in it whose elements have a size in
percent or **Fill the rest** adapts too. Turn the switch off to move the container or change its size
on that side. In another container or in a group the switches go off, and the size stays.

The gaps, padding, alignment and columns of a container that arranges its elements are in its
properties too. A setting that only YAML can write, such as columns of unequal width, is
shown as custom and stays until you replace or remove it. If another layout has no use for
one, Studio asks first.

Select an element in such a container to change its size. **Auto** lets the content and the
container decide, and shows the size that comes out. Type a number for a fixed size, or
choose **%** for a share of the space: of the container in a row or a column, of the cells
of the element in a grid, and of its column in a masonry, where a height is a share of the
container. In a grid, an element can cover several columns and rows. In a row or a column,
**Fill the rest** gives it the space that the others leave.

A width in pixels that you type or drag in a row, and a height in a column, hold exactly, also when
there is too little space. The others make room, and if none of them can, the elements run past the
edge. A size that an element brought along, for example when you drag it into the row or make the
container a row, can still shrink until you set it there. Typing or dragging such a size replaces a
`shrink` from YAML, and a change to another direction drops it again.

You can also drag the handle on its right or lower side, which sets a fixed size for that side. The
layout is arranged again once you let go. In a grid the columns keep their width, so a wider element
runs under its neighbor. A handle is missing where the layout decides: the width in a masonry, and
the direction in which an element fills the rest. A text, an icon, a QR code, a line and a polygon
have none, because a handle would not make them larger or smaller: a text wraps in a narrow space,
and the others keep their size.

Drag an element on the canvas to give it another place, or to take it into or out of such a
container. A line shows where it goes; the others make room once you let go. Without a line in a
container that arranges its elements, the element stays where it is. <kbd>Esc</kbd> ends the drag.

The elements follow the order of the tree, where the first one is on top. Instead of dragging, you
can select one and press <kbd>←</kbd> or <kbd>↑</kbd> to move it earlier, <kbd>→</kbd> or
<kbd>↓</kbd> to move it later, or drag its row in the tree. An element that you click in the
library or paste goes after the selected one, or to the end if the container itself is selected. If
the container cannot arrange an element, Studio says why and changes nothing. Drag the element or
its row out of the container to place it yourself. From the tree it starts where it was on the
display. The others close the gap, so if you put it into an absolute container that is in the same
row, it moves along with that container. Studio asks before a move or a paste loses a setting that
only YAML can write.

Studio tells you before the import when the file uses widgets or fonts that you do
not have. You can import it anyway and install them later.

It also lists every web address the dashboard can load, for example of a photo, and
you can leave out each one. A template in an address can send values from your Home
Assistant to that server, so look at those with care. Nothing is loaded before you
confirm. The code of a widget can make up an address by itself, and Studio cannot
list that: install only widgets you trust.

Every address is shown with the server it contacts, or with a note that the server is
not known. A server can still send Studio on to another one. A media source,
such as `media-source://radio_browser/…`, belongs to a Home Assistant integration that can
contact its own service, so it is listed too, without a server. Your media folders and
uploaded images are not listed. A file with more than 100 web addresses is refused.

Then Studio asks for **your own entities**. It lists every entity, calendar and other
source the file uses, each once, with the widgets, plots, images, templates and
texts that use it. Those you do not have come first. Pick yours from a list with only what
fits, leave a row empty to keep what the file has, or press **Skip** to keep everything.

Some things cannot be changed for you. Studio names them, so you can check them after the
import, and leaves them as they are in the file:

- a template that may use entities, devices, areas, floors, labels or integrations in
  another way than by the whole name of an entity
- a widget with something else of a home, such as a device or an area
- a widget that is not installed
- an entity in a widget with a filter Studio does not know

A file with more than 200 entities, or with very much text in templates, is imported with
the entities it has. The dialog says so.

Files from older versions still work. They do not have the grid of a Basic
dashboard, so such a file becomes a new Advanced dashboard with every widget where
it was.

### Move only a group

In an Advanced dashboard, right-click a group or a container and choose **Export as file**. In
another Advanced dashboard, choose **Insert from file…** under **Containers** in the library. The
group comes to the place it had, is selected, and one undo removes it. If a container is selected,
the group goes into it, as with a paste.

Studio asks the same as before an import: it names widgets and fonts you do not have, lists web
addresses, and lets you choose colors and your own entities. If there is nothing to ask, the group
is inserted at once. A group made for a larger display is made smaller so that it fits, and Studio
says so. It is never made larger. A place or size that comes from an expression stays as it is, and
a text or an icon cannot get smaller than its smallest size. Studio names these elements, so that you
can check them.

The file of a group cannot be imported as a dashboard, and a dashboard file cannot be inserted as a
group. Studio says where the file belongs. A dashboard can have at most 256 elements, so a group
that does not fit in is refused.

### Keep a group as a template

To use a group again and again, right-click it in an Advanced dashboard and choose **Save as
template…**. It then is under **Templates** in the library of every Advanced dashboard. Click or
tap it to add a copy where the group was, or drag it to a place with a mouse. If a container that arranges its elements is
selected, a click adds the copy to it. One undo removes it.

The copy has the same entities as the group, and Studio does not ask for them again. A change of the
copy does not change the template, and a deleted template leaves your dashboards as they are. Under
**⋮** you can rename a template, export it as a file, or delete it. When Studio shows the questions
of **Insert from file…**, you can also tick **Also save as template**.

Studio keeps up to 100 templates in Home Assistant, so they are in its backups. A template that
cannot be used any more stays in the list and says why when you click it.

## Let an AI assistant propose a dashboard

If you use an AI assistant with Home Assistant, it can propose a new dashboard or changes to one you
have. Studio has no AI of its own, and this is off until you turn it on:

1. Open **Settings → Devices & services → OpenDisplay Studio → Configure** and turn on **Let AI
   assistants use OpenDisplay Studio**. The page says what an assistant can read then. That may go
   to a cloud provider.
2. Choose **OpenDisplay Studio** in the settings of your assistant.
3. Ask it, for example: "Propose a dashboard with the weather and my calendar for the display in the
   hall."

A proposal only waits. Studio shows it under **Proposals of AI assistants** in the list of
dashboards, and in the editor of the dashboard that it is about. **Review** shows a preview and sums
up the changes to a dashboard you have. **Apply** puts them in the editor as one undo step and saves
nothing. A new dashboard becomes a Draft. **Discard** forgets the proposal. Proposals also go away
after 7 days, when Home Assistant restarts, or when you turn this off.

Before you save such changes to a Ready dashboard, Studio names the displays that show it. **Earlier
versions** says which versions were saved with changes of an assistant.

Only administrators who are signed in can ask for this, so a voice speaker cannot. An assistant can
only use entities for something new that you share under **Voice assistants**. Before you turn this
off, deselect OpenDisplay Studio in the settings of the assistant, or it may stop answering.

## Keep a display up to date

Give each display its usual dashboard, and Studio sends it again when something in it changes, such as
a sensor, a new event or the end of a meeting. You need no automation. There are five ways to turn
this on, and nothing turns on by itself:

- The [guide](#start-from-the-display-you-own) does it when you confirm its last step. If the display
  has another usual dashboard, the guide names it before you confirm.
- After you sent a saved Ready dashboard from the editor, press the button that offers to keep the
  display up to date with it.
- In Studio's settings, under **Displays**, choose the usual dashboard of a display. Only Ready
  dashboards that fit the display can be chosen.
- A first [list of dashboards](#several-dashboards-in-turn) does it too.
- In Home Assistant, choose it with the entity **Dashboard** of the display. See
  [Control a display from Home Assistant](#control-a-display-from-home-assistant).

**Displays** lists all your displays, each with its dashboard and a small copy of its last picture.
Those that need attention come first, with the reason, such as a low battery or an update that
failed. The button **Displays** in the list of dashboards leads there and counts them. Choose one to
see everything about it. A single display is open at once.

**Condition** shows the last picture that is known to have arrived, and apart from it what waits or
did not get there. It also says how full the battery is, how strong the signal is, when the display
was last heard and what it has. What nobody knows is called unknown.

The switch **Keep up to date** is there too, and you see what comes next and why. **Last sends**
answers why a display changed, or why it did not: each of the last 20 sends of Studio has a sentence
such as "Updated because Outside temperature changed" or "Not sent: the picture is the same".

**Show the picture** in the last sends opens what was sent then, and **Send again** sends exactly
this picture to the same display, with the data of then. If the display is kept up to date and no
rule runs, its usual dashboard returns with the next update. Studio keeps these pictures in the
memory of Home Assistant only, 16 MB for all displays together. After a restart they are gone, and
the list says so.

Under **More** you find:

| Setting | At first | What it does |
|---|---|---|
| Shortest interval | 15 minutes, or 1 minute with a cable | Studio waits at least this long between two updates. Less than 15 minutes empties a battery sooner |
| Longest interval | 1 hour | Studio checks the dashboard after this time, even if nothing seems to have changed. Choose from 5 minutes to 7 days |
| Quiet hours | Off | Studio does not refresh the content then. Rules and turns go on. What you or an automation send still goes out |
| Hidden by the frame | 0 at each edge | How many pixels the frame around the display covers. See [below](#keep-dashboards-clear-of-the-frame) |

**Test pictures**, below these settings, show what the display can do. See
[Try a display with test pictures](#try-a-display-with-test-pictures).

You can still send any other dashboard to the display. The usual one comes back at the next update:
when something in it changes, or at the latest after the longest interval. The editor tells you so.
To keep a picture for longer, [pause the display](#pause-a-display).

Good to know:

- **These limits hold only for Studio.** Other apps, and automations that send a picture with
  OpenDisplay itself, are not held back. Studio sends its dashboard over their picture, at the latest
  after the longest interval, or once quiet hours are over. To show such a picture for longer,
  [pause the display](#pause-a-display).
- **An update never causes the next one**: Studio ignores what OpenDisplay reports about the display
  itself, such as its battery or "Last seen", and shows the new values at the next update. It cannot
  know what your other entities follow. A template sensor or another integration that takes its value
  from the battery or "Last seen" of the display can still cause an update after each update, as often
  as the shortest interval allows. Leave such entities out of the usual dashboard, or choose a longer
  shortest interval.
- **A low battery shows in the picture.** When the battery of a display has 15 % or less, a small
  battery appears in the top right corner, over the dashboard. It goes away once the battery has
  20 % again. Both come with the next update, at the latest after the longest interval. The editor
  shows the mark for the display of the dashboard. It is not in your dashboard or in exported files.
  To turn it off for a display, choose the display under **Displays**, open **More** and turn off
  **Show when the battery is low**.
- **A Status strip says when the picture was made.** A new time or another signal alone updates
  nothing, so the strip can be hours or days old while nothing else changes. A new number of the
  battery does update the display, at the next check.
- After a restart of Home Assistant, Studio goes on after about two minutes.

### Show a dashboard at a time or when something happens

A rule shows another dashboard on a display when something happens: Morning from 6:00 to 9:00, or
Laundry for 10 minutes when the washing machine has finished. In Studio's settings, under
**Displays**, choose the display and then **Add a rule**. The display needs a usual dashboard first,
because that returns after the rule.

<p align="center">
  <img src="docs/images/display-rules.webp" alt="The rules of a display: Morning is started by 06:00, Laundry by something in Home Assistant, and Calendar by a button. Laundry runs until 18:28, with the button Show the usual dashboard" width="560">
</p>

| Field | What you choose |
|---|---|
| **What starts it** | A time, a device that changes, a button and much more. **At a time**, **A button on this display**, **A touch area** and **A swipe** are the short ways. The list below them is the one of Home Assistant's automations and has everything else. Home Assistant calls this a trigger. With more than one, each of them starts the rule |
| **What it shows** | A Ready dashboard that fits the display, or the usual one. If the display shows [several in turn](#several-dashboards-in-turn), also the next or the previous dashboard of its list |
| **How long** | Until something else changes it, for some minutes or until a time. The next or previous dashboard of a list has no such end |
| **Show at once** | Only for a rule without an end. It then does not wait for the shortest interval, which empties a battery sooner if the rule starts often |
| **Name** | At first that of the dashboard |

For example, to show Evening at 18:00 for 2 hours: press **At a time** and change the time below to
18:00. Choose the dashboard Evening and "For some minutes" with 120, and press **Save**.

**A button on this display** adds a press of a button, and asks which one if there are several. It
is there if the display has a button that is turned on in Home Assistant. With Home Assistant's own
OpenDisplay integration the rule starts when you let go of the button.

The details of the display list its rules, say what starts each and which one runs. There you turn a
rule off, edit or delete it, and **Show the usual dashboard** ends the one that runs. The list of
displays also names the dashboard of the rule that runs, and until when.

**Later today** in the details lists what the display will show until midnight, for example "18:00
Evening (rule Evening)" and "20:00 back to Weather". **Show all** gives you more than the next three
lines, and the list of displays names the next change.

- Turns of a list say "about", because the time of each dashboard counts from when it arrives. What a
  rule for the next or previous dashboard shows after that is only "probably" right.
- Of many turns in a row, only the first three are listed, and until when the dashboards go on in
  turn. A dashboard that then stays is listed too.
- Only what Studio sends is listed. If "Keep up to date" is off, a picture that you sent stays when a
  rule or a [pause](#pause-a-display) ends, until another rule begins.
- Rules that wait for something other than a fixed time are not listed, because nobody knows when that
  happens.

How rules behave:

- **The newest rule wins.** When a rule with an end is over, the display goes back to an earlier rule
  that still runs, or to the usual dashboard.
- **A rule with an end is on time**, also during quiet hours and within the shortest interval. Only a
  [pause](#pause-a-display) holds it back.
- **The minutes count from when the rule starts.** A sleeping display may show the dashboard later,
  and then for a shorter time.
- **If you change the end of a rule that runs,** it goes on with the new end, counted from its start.
  If that is over already, the rule ends at once.
- **A new rule for a time that has passed today starts as soon as you save**, if its end is still to
  come. After a restart Studio also makes up for such times. It cannot do that for anything else that
  starts a rule.
- A display can have up to 20 rules, and a rule up to 10 things that start it. A rule that changes the
  display 12 times in an hour is ignored until the hour is over. Presses of a button do not count. A
  rule for the next or the previous dashboard goes on moving the list, but then waits for the shortest interval.
- **A picture that you send while a rule runs** stays until the next update, also when the rule ends
  before that. **Show the usual dashboard** brings that one back at once.
- For conditions or several actions, write an automation that
  [sends a dashboard](#send-a-dashboard-from-an-automation).

### Several dashboards in turn

A display can take turns: weather for 30 minutes, then the calendar for 20, then the weather again.
In Studio's settings, under **Displays**, choose the display and press **Show several in turn**. The
list begins with the usual dashboard, or another one if that cannot be shown, and 30 minutes, or the
shortest interval if that is longer. Press **Add a dashboard**, set how long each one
is shown, and press **Save**. The arrows move a dashboard up or down. A list has 2 to 20 dashboards,
and the same one can be there more than once.

**To go on with a button,** choose "Until a rule moves on" in place of minutes, for one dashboard or
for all of them. After saving, press **Add a rule for the next dashboard** at that dashboard in the
details of the display, then **A button on this display**, and save the rule. A second rule can show
"The previous dashboard of the list" with another button. Such rules also work for dashboards that
have a time: a press moves on before that is over.

- **No turn can be shorter than the shortest interval of the display**, which is under **More**. The
  page names the dashboard whose time is too short and has two buttons for it: **Allow updates every
  5 minutes**, for example, makes the shortest interval shorter for the whole list, and **Show it for
  15 minutes** gives this dashboard more time. Nothing changes before you save. An interval below 15
  minutes empties a battery sooner. If you choose a shortest interval under **More** that is
  longer than the time of a dashboard, Studio asks there too what to change.
- **On a battery, fewer turns are better.** Studio says about how many pictures a day the turns cost, if
  each dashboard has a time and the display is not known to be on a cable. What changes in a dashboard
  and what rules show comes on top.
- **Each press of a button counts once**, and ends all rules that run. A second press of the same
  button within one second does not count. In a pause a press does nothing, also not later.
- **Turns need the switch Keep up to date.** While it is off, the list does not go on by itself.
- **Turns go on during quiet hours.** In a [pause](#pause-a-display) and while a rule runs, the list
  goes on unseen.
- A dashboard that cannot be shown now, such as a Draft, stays in the list and is passed over.
- To change the list, press **Edit the list**. The dashboard of now keeps its turn if only times or
  places change, unless its new time is over already.
- **Show only one** lets one dashboard take the place of the list. The list is kept, and **Use the
  list again** brings it back. So does saving it after **Edit the list**.
- Saving a new list, or one that was only kept, ends all rules that run. Editing a list in use does not.

### Copy a schedule to another display

Two displays of the same size can show the same at the same times. In Studio's settings, under
**Displays**, choose the one that is set up already and press **Copy to another display**. Choose the
other display, and Studio shows what will change there: its usual dashboard or list, how often it is
updated, its quiet hours and its rules. **Replace the schedule of …** copies all of that. Afterwards
you can change each display on its own.

If a dashboard does not fit the other display, Studio names it and copies nothing.

### Keep dashboards clear of the frame

Many frames cover a few pixels at the edges of a display. In Studio's settings, under **Displays**,
choose the display, open **More** and enter the pixels at the edge where they are hidden. The
drawing shows what stays visible. If the display hangs in another direction than the drawing, turn the
drawing with the arrows first. Then select **Save**.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/display-margins.webp" alt="The fields for the pixels that the frame hides, around a drawing of the display with the hidden edges hatched" width="360">
</p>

All dashboards on that display then get a little smaller and keep their proportions, so that nothing
is hidden. You need not change any of them, and exported files do not contain these pixels. The editor
shows the hidden edges hatched around the dashboard. The frame can hide at most half of the width and
half of the height. While Home Assistant cannot reach the display, the fields cannot be changed.

You do not know how many pixels are hidden? Send the test picture **Edges**, which is explained next.

### Try a display with test pictures

In Studio's settings, under **Displays**, choose the display, open **More** and then
**Test pictures**. Choose one to see it as the display gets it. Nothing is sent until you press
**Send to …**. The picture stays on the display until the next update.

| Picture | What it tells you |
|---|---|
| Colors | Every color of the display as a full area |
| Shades | How photos look, from black to white |
| Text | The smallest size that you can read from your usual place |
| Edges | About how many pixels the frame hides |

For **Edges**, look at each edge for the smallest number whose line you can see, and enter it under
**Hidden by the frame**. After you have saved, turn on **Beside the frame** and send the picture
again: the outer line should now be visible on all four sides.

## Send a dashboard from an automation

To show the same dashboard all the time, you need no automation: Studio can
[keep the display up to date](#keep-a-display-up-to-date). For another one at a certain time, a
[rule](#show-a-dashboard-at-a-time-or-when-something-happens) is easier. Use an automation for
conditions, for several actions, or to send a dashboard once.

Set the dashboard to Ready. Then add the action **OpenDisplay Studio: Send dashboard** to an
automation and pick the dashboard by its name. Studio draws it with current data and sends it to
its own display. This one does so every morning; Home Assistant stores the ID of the dashboard:

```yaml
triggers:
  - trigger: time
    at: "06:30:00"
actions:
  - action: opendisplay_studio.send_dashboard
    data:
      dashboard_id: 6f1c2a54-0d0e-4f0b-9a53-1c7f0f6f2a11
```

To use other displays instead, choose one or more of the same size:

```yaml
actions:
  - action: opendisplay_studio.send_dashboard
    data:
      dashboard_id: 6f1c2a54-0d0e-4f0b-9a53-1c7f0f6f2a11
      device_id:
        - 0b6e3f0c5d6b4f0fa1f0a7d3c1f1b111
        - 7d1c9a2e8f3547c1b0a2d4e6f8a1c222
```

Studio spares the battery of the display. After a picture got there, an automation can update it
again only after 15 minutes, or after 1 minute if the display has a cable (USB). You can change this
shortest interval in Studio's settings, under **Displays**. When you call the
action earlier, Studio remembers it, answers `waiting`, and sends the dashboard with the data of
that moment as soon as the time is over. Only the latest call for each display is kept. Every call
of the action counts as an automation, also with `force` or from **Developer tools**. What you send
from the editor goes out at once, and the time begins again after it. A send that waits is forgotten
when Home Assistant restarts, and if it fails later, only the log says so. It stays when only Studio
is loaded again.

What you sent from the editor is also safe while it waits for a display that is asleep: an
automation does not replace it, not even with `force`. It answers `waiting`. Once your picture
arrived, the 15 minutes or the minute begin, and then the latest call goes out. If your picture
never arrives, for example because OpenDisplay gave up, that call goes out as soon as Studio knows.
This needs OpenDisplay from HACS.

A display that already shows exactly this picture is skipped, and the response says
`unchanged` for it. The time and the signal in a Status strip do not count as a difference. When the settings that OpenDisplay gets change, it is sent once more. Studio
cannot see everything that changes a display, such as an upload from a phone. Add `force: true`
to send the picture anyway:

```yaml
actions:
  - action: opendisplay_studio.send_dashboard
    data:
      dashboard_id: 6f1c2a54-0d0e-4f0b-9a53-1c7f0f6f2a11
      force: true
```

After a restart of Home Assistant each display gets its picture once more. If something else in
Home Assistant sends to the display, repeats can go out for five more minutes, because its picture
may arrive after the one of Studio.

With OpenDisplay from HACS, skipping needs the image entity that it has for each display. It is
enabled unless you disabled it. While a picture that an automation sent waits for a display that is
asleep, the same one is not sent again, and the answer is `queued`. A different one takes its place.
While a picture that you sent from the editor waits, every call answers `waiting`, also one for the
same dashboard. Only for a [paused display](#pause-a-display) the answer is `paused`.

If sending to a display fails, Studio still tries the others. The action then fails and
names each display whose failure was reported. Add `continue_on_error: true` to let the automation
go on after a failure. Displays that have to wait still get the dashboard later. If nothing fails,
the response has a `status` for each display:

| `status` | Meaning |
|---|---|
| `delivered` | OpenDisplay reported that the whole picture was sent |
| `queued` | The display is asleep. OpenDisplay keeps the picture until the display wakes up, or until `expires_at` |
| `waiting` | The display was updated a short time ago, is being updated, or is asleep and has yet to get a picture that you sent from the editor. Studio sends the dashboard later, about at `send_at`. Another update can move that time. If a picture that you sent waits for the sleeping display, `send_at` is when OpenDisplay gives that up. The dashboard mostly goes out earlier, or up to 15 minutes later if your picture arrives at the last moment |
| `paused` | You [paused the display](#pause-a-display). The dashboard is not sent, and not later either. `resumes_at` says when the pause ends, if it has an end |
| `unchanged` | The display already shows this picture, so it was skipped |
| `replaced` | A later send from Studio had already begun for this display, so this older picture was not sent. If you sent another dashboard from the editor meanwhile, or your picture of the same one has not arrived, the answer is mostly `waiting` instead |
| `unconfirmed` | Nobody can tell. Home Assistant's own OpenDisplay integration never confirms a picture, and a newer one may have replaced it |

The action does not wait for a display that is asleep, and says what was known when OpenDisplay
answered. A transfer that has begun by `expires_at` can still arrive after it. This automation tells you when the picture
has to wait:

```yaml
actions:
  - action: opendisplay_studio.send_dashboard
    data:
      dashboard_id: 6f1c2a54-0d0e-4f0b-9a53-1c7f0f6f2a11
    response_variable: answer
  - variables:
      asleep: >
        {{ answer.results.values() | selectattr("status", "eq", "queued") | list }}
  - if: "{{ asleep | count > 0 }}"
    then:
      - action: persistent_notification.create
        data:
          message: >
            The display is asleep. The picture waits until
            {{ asleep[0].expires_at | as_datetime | as_local }}.
```

The response also has `next_change_at`: the earliest time at which a widget knows that it
will look different, such as the end of a meeting on the Room status. It is there for skipped
displays too, but it is `null` when every display has to wait, because nothing is drawn then.

`next_change_at` is a time with its time zone, such as `2026-12-24T15:00:00+01:00`, or `null`
when no widget knows one. It is no promise that nothing changes before: a sensor, a template,
the weather or a new event can change the picture at any moment. After a slow upload it can be
in the past, and then the display is already out of date. The calendars, Room status, Countdown,
School timetable, To-do list, Waste collection, the weather widgets, Sun and moon, Energy
overview and the date in Clock and date report a time. The time in Clock and date does not
count: it says when the
picture was made.

## Show a message

Let an automation show a short text on a display for a while, as large as it fits. Then the
display goes back by itself to what it should show. It needs a
[usual dashboard](#keep-a-display-up-to-date) for that, but **Keep up to date** can be off.

Add the action **OpenDisplay Studio: Show message** to an automation. This one says for ten minutes
that the washing machine is done:

```yaml
triggers:
  - trigger: state
    entity_id: sensor.washing_machine
    to: "finished"
actions:
  - action: opendisplay_studio.show_message
    data:
      device_id: 2f6a0c1d9be84f7c8a53b1e07d4c96fa
      message: The laundry is done
```

The visual editor lets you pick the displays by name and stores their IDs. `message` can be a
template, and `duration` is from 1 minute to 7 days:

```yaml
actions:
  - action: opendisplay_studio.show_message
    data:
      device_id:
        - 2f6a0c1d9be84f7c8a53b1e07d4c96fa
        - 7b0e5d3c41a94c0f9d62e8f1a3570b2d
      message: "It is {{ states('sensor.outdoor_temperature') }} °C. Please close the windows."
      duration:
        hours: 2
```

- **The text** has up to 500 characters and can have several lines. Emoji, and letters of other
  scripts such as Arabic, Greek and Cyrillic, are not in the font. A box with a cross stands in
  their place.
- **It is sent at once**, also during quiet hours and before the shortest interval is over. A newer
  message or a rule can take its place. When that is over, the older message comes back for the rest
  of its time. If the battery of the display is low, the message has the same small battery
  in the corner as your dashboards.
- **What you send yourself during a message stays** until the next update, and the message does not
  come back. **Show the
  usual dashboard** in Studio's settings ends a message early.
- **A display that is asleep** gets the message when it wakes up. If its time is over by then, it gets
  what comes after it instead, so choose a time that is longer than the sleep. Only if you pause the
  display meanwhile can the message still appear later. It then stays until the pause is over.
- **A [paused display](#pause-a-display)** gets no message, whoever asks for it, and not later either.
- **After a restart of Home Assistant** a message stays until its end only if Studio is sure that it
  is on the display. Else the display goes back to what it should show.
- **A display takes 12 new messages an hour** at most, to spare its battery.

The action answers before the message is sent, with a `status` for each display. What became of it
stands in **Last sends**:

| `status` | Meaning |
|---|---|
| `accepted` | Studio took the message and tries to show it until `ends_at` |
| `paused` | You paused the display. `resumes_at` says when the pause ends, if it has an end |

If a display cannot take the message, the others still get it. The action then fails and says why,
for example because a display has no usual dashboard or cannot be reached.

**Privacy:** Studio never stores or logs the text. Home Assistant itself can: an automation contains
it, and so do its traces.

## Control a display from Home Assistant

Studio adds five entities to the device that OpenDisplay has for each display. Use them on your Home
Assistant dashboards, in automations, scripts and scenes, and partly [by voice](#by-voice):

| Entity | What it does |
|---|---|
| **Dashboard** | Shows the usual dashboard of the display. Choose another one, and Studio sends it |
| **Send now** | Sends the usual dashboard again with current data, even if the picture is the same |
| **Automatic refreshing** | Keeps the display up to date: Studio sends the dashboard again when something in it changed, and checks it at least every hour, or as often as you set in Studio. It is the switch **Keep up to date** in [Studio's settings](#keep-a-display-up-to-date). Turned on when you first choose a dashboard |
| **Pause Studio updates** | While it is on, only what you send yourself gets to the display. See [Pause a display](#pause-a-display) |
| **Last update** | When a picture from Studio last got to the display |

The list has the Ready dashboards that fit the display. A dashboard that is made for the display is
always there; the others need its size, which Studio knows once OpenDisplay has loaded the display.
If the chosen dashboard becomes a Draft or breaks, it stays in the list, and choosing it says why it
cannot be sent. If you delete it, the state is unknown until you choose another one.

This automation shows another dashboard in the evening:

```yaml
triggers:
  - trigger: time
    at: "18:00:00"
actions:
  - action: select.select_option
    target:
      entity_id: select.hallway_display_dashboard
    data:
      option: Family board
```

**An automation chooses by name.** If you rename the dashboard, change the automation too. The
action `opendisplay_studio.send_dashboard` uses an ID that stays. Two dashboards with the same name
are listed as "Weather" and "Weather (2)", the older one first, on every display. **Give the
dashboards that automations choose names of their own:** when you add or delete one with the same
name, the numbers can move, and "Weather (2)" is another dashboard then.

**What you do goes out at once. An automation waits** for the 15 minutes, or the minute on USB, like
the action. The new choice itself always counts at once. If you choose another dashboard while a
send of the **Dashboard** list or of **Send now** waits, that send is dropped. A call of the action
still goes out. A program with its own access token, such as Node-RED, and a script that you start
yourself look like a person to Studio, so they do not wait. Mind the battery there, or let them call
the action.

Everybody who may control the entities in Home Assistant can use them, not only administrators. A
display that OpenDisplay has not loaded keeps its entities, but **Send now** is unavailable then.
You can still choose each dashboard in the list. The choice is remembered, and you get an error
because the dashboard could not be sent. With **Automatic refreshing** on, Studio sends it when the
display is there.

A dashboard may show these entities, and they never cause a refresh. Studio cannot see through a
template sensor or another integration, though. One that follows **Last update**, or the battery or
"Last seen" of the display, changes after each send. A dashboard that shows it is then refreshed
again and again, as often as the shortest interval allows, which costs battery.

### Tap or swipe on a display

A display with touch also has the entity **Touch**, if it is set up with OpenDisplay from HACS. It
tells Home Assistant of each tap on a touch area and of each swipe.

To make a touch area, select an element, an Inklet or a container in the editor and turn on **Touch
area** in the section **Touch**. It gets the name of the element, which you can change. Areas with
the same name do the same. While one is selected, the canvas shows all of them with a dotted frame,
and **Show touch areas** in the bar above the canvas keeps them there. Around a small one a second
frame shows how far a fingertip reaches. A tap counts once the display shows the dashboard with the
area.

To let a tap start a [rule](#show-a-dashboard-at-a-time-or-when-something-happens), save the
dashboard and choose **Make a rule for it** below the name. If several displays with touch fit,
Studio asks for which one. Nothing is stored until you save the rule. You can also make the rule in
the details of the display and choose **A touch area** or **A swipe** there. With a list of
dashboards, a swipe to the left proposes the next one and a swipe to the right the previous one. If
you rename an area, choose it again in its rules: a rule says when no dashboard for its display has
the area any more.

In an automation choose the trigger **Event received**, the entity **Touch** and the name of the
area, or the swipe to the left, to the right, up or down, as you see the dashboard:

```yaml
triggers:
  - trigger: event.received
    target:
      entity_id: event.hallway_display_touch
    options:
      event_type:
        - Lamp
        - swipe_left
```

- For a tap, touch the area for a moment, not too short, and keep the finger where it is.
- For a swipe, move the finger at least 2 cm, and mostly in one direction.
- A tap counts only if Studio knows which picture is there. After another app on your phone has sent
  one over Bluetooth, Studio does not know of it, and taps still count for the old picture until the
  next update.
- During an update, and while it sleeps, the display does not feel your finger.
- The display tells of a touch over Bluetooth. If Home Assistant or a Bluetooth proxy is far away, a
  tap or a swipe can get lost, or rarely count as something else. Do not open a door lock with it.

### Pause a display

Do you want the picture on a display to stay for a while? In Studio's settings, under **Displays**,
choose the display and then **Pause updates**. It can last 1 hour, 4 hours, 1 day, 1 week or until
you resume. Studio then says until when the display is paused. **Change** gives the pause another
length, counted from now, and **Resume** ends it early. In Home Assistant the switch **Pause Studio
updates** does the same: it pauses until you turn it off, it is also on during a pause that you
began in Studio, and turning it off ends any pause.

Studio then sends nothing there by itself, and automations that use Studio cannot send either, not
even with `force` or with **Send now**. After the pause Studio goes on. If something changed
meanwhile, the display then gets one picture with the data of now. The shortest interval and quiet
hours still count.

- **What you send yourself still goes out at once**: from the editor, with **Send again** in the last
  sends, and with **Dashboard** or **Send now** in Home Assistant. The pause goes on. The editor, or
  the dialog with the picture, says that the picture stays until it ends.
- **Automations get the answer `paused`** from the action `opendisplay_studio.send_dashboard`. It is
  no error, and what they asked for is not sent later. [Messages](#show-a-message) get the same
  answer. Last sends shows "Not sent: the display is paused". The action still fails if OpenDisplay
  has not loaded the display, or if the dashboard has another size, as it does without a pause. A
  script that you start yourself counts as you, so it still sends.
- **A new choice is kept.** You and your automations can choose another dashboard or turn
  **Automatic refreshing** on. The display shows it after the pause.
- **A picture that is already on its way can still arrive**, also when it waits for a sleeping
  display.
- **Only Studio is paused.** Other apps, and automations that send a picture with OpenDisplay
  itself, are not.

The pause survives a restart of Home Assistant. An automation can use the switch, for example to
pause the display in the living room while you are away.

### By voice

Home Assistant shows none of these entities to its voice assistants by itself. Choose them under
**Settings → Voice assistants → Expose**. Then you can turn **Automatic refreshing** and **Pause
Studio updates** on and off and ask for **Last update**. Home Assistant has no sentence that chooses
from a list or presses a button. Put that into a script, expose the script, and say its name.

A voice satellite, such as a speaker in the kitchen, does not tell who spoke. So Studio treats it as
an automation: the choice counts at once, and the picture waits for its time. In the app or the
browser Home Assistant knows you, and the picture goes out at once.

### When a display is not updated

If a display could not be updated for 24 hours, a message appears under **Settings → Repairs** in
Home Assistant. It names the display, since when nothing got there, and the last reason, such as
what OpenDisplay said, a display that never wakes up, or a dashboard that is broken or deleted. It
also says what you can check. A single picture that you send by hand and that fails is no reason for
a message, and neither is a Draft or a restart of Home Assistant.

The message goes away by itself once a picture gets there. It also goes away, and the 24 hours begin
again, when you choose another usual dashboard for the display or turn **Automatic refreshing** on or
off. It stays while the dashboard is a Draft, because nothing is sent then. You can ignore it like
any other message there.

Only the time counts in which Home Assistant ran and the display was not [paused](#pause-a-display).
If it is off for some hours each night, the message comes later. The 24 hours begin again if Studio
did not try for more than 24 of them, or for 8 days without automatic refreshing. A message that is
already there stays, but without automatic refreshing it goes away after those 8 days too, with the
next attempt or the next start of Home Assistant.

For a sleeping display, only the time counts in which a picture really waits for it. A restart of
Home Assistant ends that wait, and the time goes on with the next picture.

## Working with the canvas

| Do this | To get this |
|---|---|
| Mouse wheel | Pan |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + wheel | Zoom toward the pointer |
| Middle button, or <kbd>Space</kbd> + drag | Move the view |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + drag on the empty canvas | Move the view |
| <kbd>Shift</kbd> or <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + click | Add to the selection; click an element again to take it out |
| <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>A</kbd> | Select all, or everything in the group that is open |
| Arrow keys, <kbd>Shift</kbd> + arrow | Nudge by 1 px, or by the grid size |
| Arrow keys in Basic, on the *Widgets* tab | Move the widget to the next region, or swap the two |
| Arrow keys on a line between regions, on the *Layout* tab in Basic | Move the line by 1 px, or with <kbd>Shift</kbd> to the next easy part or the end |
| Arrow keys on an element in a container that arranges its elements | Move it earlier or later in the order |
| Drag an element in, into or out of such a container | Move it to where the line is, or to where you let go outside |
| <kbd>Ctrl</kbd> + <kbd>G</kbd> | Group the selection |
| <kbd>Ctrl</kbd> + <kbd>D</kbd>, <kbd>Ctrl</kbd> + <kbd>C</kbd> / <kbd>V</kbd> | Duplicate, copy and paste |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Y</kbd> | Undo and redo |
| Drag the round handle above a selection, with <kbd>Shift</kbd> | Turn it, in steps of 15° |

On a touch screen:

| Do this | To get this |
|---|---|
| Move one finger | Move the view, also when you begin on an element |
| Tap an element | Select it. Tap beside the elements to let go of it |
| Move one finger on the selected element | Move the element |
| Move two fingers apart or together | Zoom, and move the view with them |
| Tap a group twice | Open it, to select what is in it |
| Hold a finger on an element | Open its menu, if your browser offers that |

In Basic, on the *Widgets* tab, first tap a region and then drag its widget. To draw a box around
several elements you need a mouse or a pen. **Select all** is in the menu that opens when you hold
a finger on an element, if your browser offers that.

### On a phone or a tablet

When there is little room beside each other, the picture gets the full width and the panels move
into a bar at the bottom. Tap **Add**, **Elements** or **Properties** to open one, in Basic **Layout**,
**Widgets** or **Properties**, and tap it again to close it. After you add something, its properties
open by themselves. The menu button at the top left opens the menu of Home Assistant.

Drag the short line at the top of a panel to make it higher, or fling it down to close the panel. A
tap on the line changes the height too. While no panel is open, a bar under the picture shows what
you selected: **Edit** opens its properties, **Delete** asks and then deletes it, and **×** lets go of
it. In the lists, move one finger to scroll and tap an element to add or select it. To drag one out
of a list, use a mouse.

<p align="center">
  <img src="docs/images/basic-phone.webp" alt="The editor on a phone: the dashboard above, and below it the list of widgets over a bar with the tabs Layout, Widgets and Properties" width="300">
</p>

## Commands

Every action is one command, and the toolbar buttons, the keyboard, the two context menus
and the shortcut list (<kbd>?</kbd>) all use the same ones. Shortcuts wait while you type in
a field and while a menu, a dialog, a picker or the list of export formats is open;
<kbd>Esc</kbd> closes it.

| Command | Shortcut | What it does |
|---|---|---|
| Undo, Redo | <kbd>Ctrl</kbd> + <kbd>Z</kbd>, <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd> or <kbd>Ctrl</kbd> + <kbd>Y</kbd> | Step through the history; every change is one step |
| Copy, Cut, Paste | <kbd>Ctrl</kbd> + <kbd>C</kbd> / <kbd>X</kbd> / <kbd>V</kbd> | Use the clipboard of the panel |
| Paste here | context menu of the empty canvas | Paste at the place that was clicked |
| Duplicate | <kbd>Ctrl</kbd> + <kbd>D</kbd> | Copy the selection 8 px to the side. In a container that arranges its elements the copy comes next in the order |
| Select all | <kbd>Ctrl</kbd> + <kbd>A</kbd>, context menus of the canvas, not in Basic | Select everything on the display, or in the group that is open. Hidden elements are left out |
| Delete | <kbd>Del</kbd> | Remove the selection, after asking |
| Rename | <kbd>F2</kbd> | Rename a layer |
| Hide, Lock | tree buttons, context menu of the tree | Hide an element from the picture, or keep it from being moved |
| Make group, Ungroup | <kbd>Ctrl</kbd> + <kbd>G</kbd>, <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>G</kbd> | Turn the selection into a group, or dissolve one |
| Convert to elements… | context menus of a widget, not in Basic | Turn a widget into a group of the elements that it draws now, after asking. You can then edit each of them, but they no longer get new values |
| Save as template… | context menus of a group or a container, not in Basic | Keep a copy in the [library](#keep-a-group-as-a-template) |
| Export as file | context menus of a group or a container, not in Basic | Save it as a file for [another dashboard](#move-only-a-group) |
| Insert from file… | library, under Containers, not in Basic | Put such a file in the dashboard |
| Enter group, Exit group | <kbd>Enter</kbd> or double-click, <kbd>Esc</kbd> | Select the members of a group one by one |
| Bring to front, Send to back | arrange bar, context menus | Change the drawing order; the last element is on top. In a container that arranges its elements they are called Move to end and Move to start |
| Move up, Move down | <kbd>Alt</kbd> + <kbd>↑</kbd> / <kbd>↓</kbd>, arrange bar, context menus | Move the element one row up or down in the tree |
| Align | arrange bar | Put the edges or the middles of the selection on one line |
| Space out evenly | arrange bar | Make the gaps between the elements equal |
| Same width, Same height | arrange bar | Give the selection the size of the element that was selected first |
| Turn 90° to the right | arrange bar, context menus, not in Basic | [Turn](#turn-anything) each selected element about its own middle |
| Nudge | arrow keys, <kbd>Shift</kbd> + arrow keys | Move by 1 px, or by the snap size or as far as the next column. In a container that arranges its elements the arrow keys change the order. In Basic the arrow keys move the widget to the next region |
| Save | <kbd>Ctrl</kbd> + <kbd>S</kbd> | Save the dashboard |
| Design / ODL | <kbd>Ctrl</kbd> + <kbd>E</kbd> | Switch between the canvas and the generated ODL |
| Zoom in, out, reset | <kbd>Ctrl</kbd> + <kbd>=</kbd> / <kbd>-</kbd> / <kbd>0</kbd> | Change the view |
| Keyboard shortcuts | <kbd>?</kbd> | List every shortcut |

### Context menus

Right-click an element on the canvas or a layer in the tree. The two menus offer what
suits where you are: the canvas menu has Duplicate and the drawing order, the tree menu
has Move up and down, Hide, Lock and Rename. Commands that cannot run now are dimmed.
In an open menu the arrow keys go from entry to entry and <kbd>Enter</kbd> chooses one.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/context-menu-canvas.webp" alt="The context menu of an element on the canvas" width="260">
  &nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/context-menu-tree.webp" alt="The context menu of a layer in the tree" width="260">
</p>

### Align and space out

The bar under the canvas toolbar is always there, and a button is dimmed until enough is
selected. Select elements with <kbd>Shift</kbd> or <kbd>Ctrl</kbd> / <kbd>⌘</kbd> and a
click (the second click takes an element out again), or drag a box around them.

<p align="center">
  <img src="https://raw.githubusercontent.com/OpenDisplay/OpenDisplay-Studio-Integration/main/docs/images/arrange-bar.webp" alt="The arrange bar with three elements selected" width="900">
</p>

| Buttons | Need | Result |
|---|---|---|
| Align left edges, centers horizontally, right edges | 2 elements | The edges or the middles sit on one vertical line, that of the selection's box |
| Align top edges, centers vertically, bottom edges | 2 elements | The same on a horizontal line |
| Space out evenly, left to right / top to bottom | 3 elements | The outer two stay; the ones between are moved so that every gap is equal |
| Same width, Same height | 2 elements | The others get the size of the element that was selected first. Their top left corner stays |
| Turn 90° to the right | 1 element | Each element turns about its own middle, a container with everything in it. Not in Basic |
| Bring to front, Move up, Move down, Send to back | 1 element | Change the drawing order |

To change more than their place, look at **Shared settings** in the properties, below the box of the
selection. It has what all selected elements have, such as the color of texts and icons. Where they
differ it says "Mixed". Choose a color there, and all of them get it. Locked elements and those with a
template or a rule for the color stay as they are.

Two buttons beside them choose what the others measure against. **Align to the selection**
is the default. **Align to the container or the working area** puts each element against the
box it lives in, so one element is enough to align, and two are enough to space out: the first
goes to one edge of the box, the last to the other.

For three entity widgets of one size: select them, centre them vertically, then space them
out left to right. For a grid of nine, do that for each row, then align and space out each
column. Locked elements and elements whose position comes from an expression are left where
they are, and an element inside a selected container moves with it. Gaps that cannot be
equal in whole pixels differ by at most one. Every press is one undo step, and a press that
would change nothing does not add one.

For the same size, first select the element that has the size you want. It has a stronger frame,
and the tooltip of the two buttons names it. After **Select all** or a box it is the lowest one in
the drawing order. Icons, circles and QR codes keep their proportions, so they get the size that
comes closest. Texts and turned elements stay as they are, and so do locked ones, those with a
place or size from an expression, those in a container that arranges its elements, and a side that
fills the display. An element stops at the smallest size of its widget.

Press <kbd>?</kbd> in the editor for the complete list. Elements may hang out of
the canvas; the renderer simply draws what is in view.

## How it works

```text
Home Assistant data
        ↓
dashboard (a tree of shapes, containers and widgets)
        ↓
ODL elements with absolute coordinates
        ↓
odl-renderer
        ↓
exact-size PNG
        ↓
editor preview, Media Source, or your device
```

The integration embeds `odl-renderer`:
no add-on, no browser, no extra service. The editor preview and the image your
display receives come from the same code path.

Every Ready dashboard has a stable address:

```text
media-source://opendisplay_studio/<dashboard-id>
```

### Fonts

Text uses the two fonts that ship with the renderer. To use your own, put
`.ttf` or `.otf` files in `/config/opendisplay_studio/fonts/`; they appear in the
font lists of the editor.

### Widgets from other people

Open Settings in the list of dashboards, choose **Widgets** and then **Add package**, or drop the ZIP
file there. Studio shows the name, the version and the author that the file gives, and installs it
after you confirm. No restart is needed. An update works the same way.

**Only install packages from people you trust.** A package is a program. It runs inside Home
Assistant and can read and change everything there, also passwords and devices. OpenDisplay Studio
cannot check what it does.

To take a package away, press the bin on its card. If dashboards still use it, Studio names them
first. They keep their settings and show a placeholder. How to make a package is in the
[guide for authors](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/blob/main/docs/widget-sdk.md#give-it-to-others-as-a-zip-file).

Another integration can bring widgets too. They are in the Library as soon as it is set up, and go
when you disable or remove it. The card of each widget says where it comes from: built in, yours, or
the name of the integration. If you write an integration, the guide says
[how to add widgets to it](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/blob/main/docs/widget-sdk.md#ship-inklets-with-your-integration).

## Installation

1. Click **Open this integration in HACS**, download OpenDisplay Studio, and
   restart Home Assistant when requested.
2. Click **Add OpenDisplay Studio to Home Assistant**.
3. Open **OpenDisplay Studio** in the Home Assistant sidebar.
4. Follow the guide: pick your display, pick a dashboard and your own calendars or sensors for it,
   then send it. If Studio finds no display, the guide says how to add one.

It works on Home Assistant OS, Supervised, Container and Core.

### Troubleshooting: Studio does not start because of `odl-renderer` or `odl-layout`

The log of Home Assistant says "OpenDisplay Studio does not work with the odl-renderer … that
is loaded" and names what is missing. Your dashboards stay as they are.

If it says "could not load" instead, the package is missing, damaged or not made for your
computer. Update Studio and Home Assistant, then restart. If that does not help, report a
problem with the message from the log.

Studio and the OpenDisplay integration from HACS both use the `odl-renderer` package, and
Home Assistant keeps only one copy of it. An OpenDisplay that needs an older version than
Studio, such as 3.1.0 with 0.5.12, cannot be installed together with Studio. (The OpenDisplay
integration that ships with Home Assistant does not use `odl-renderer`.) Update both
integrations, then restart Home Assistant. A restart is always needed after a package changes.

### Report a problem

Check [known issues](KNOWN-ISSUES.md) for workarounds before reporting a problem.

Download a report and attach it to your
[issue](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/issues): open **Settings →
Devices & services → OpenDisplay Studio**, and choose **Download diagnostics** in the menu
with the three dots. Studio does not send it anywhere.

It contains, under `data`:

- the versions of Studio, Home Assistant, Python and the libraries that draw text
- each widget (Inklet) with its version. For one that could not be loaded, also the kind of
  error and its line, or the wrong key of `widget.yml`.
- the size and colors of each display
- how many of the last sends ended in which way, for all displays together, and how much memory
  their pictures take. The pictures themselves are not in it.
- how many group templates there are, and how many of them cannot be used
- the structure of each dashboard: its size, language, time format and Draft or Ready status,
  the kinds of
  elements, where they are, their layout rules, and which fields have a template or
  an entity. For a widget,
  also its version and how many sources it uses. For a broken dashboard, also the check that
  fails.

It does not contain names, texts, templates, entity ids, web addresses, names of your files or
the settings of a widget. Displays, and widgets that do not come with Studio, get a number
instead of their name. Studio lists only what is known to be safe, and writes `unknown` for the
rest.

Home Assistant adds a part of its own around `data`:

- your time zone and the kind of installation
- the operating system and its version, and the type of processor
- what Studio's `manifest.json` says, how long Studio took to start, and its open repair issues.
  An issue about a display has the internal ID of that display, but not its name
- every custom integration you use, with its version, requirements and a link to its
  documentation. **The link of a private integration can show who you are.**
- the id of the Studio entry, which is also in the name of the file

Open the file in a text editor, and remove what you do not want to share.

The download needs Studio to have started. If it did not, copy the error from **Settings →
System → Logs** instead. The log can have names, addresses and entity ids in it, so check it
before you share it.

## Development

On `studio_v2`, replace the first line with the
[setup for development libraries](#working-on-the-layout-and-renderer-libraries).

```bash
python -m pip install -r requirements_test.txt
python -m ruff check .
python -m ruff format --check .
python -m mypy custom_components/opendisplay_studio scripts
python -m pytest

cd frontend-src
npm ci
npm test
npm run build
npm run test:e2e
```

`npm run test:e2e` builds the test page in `frontend-src/dist-e2e/` on every run and
serves it on `127.0.0.1:4173` for four Playwright workers. Each worker runs a separate
headless Chromium process with its own clipboard. For manual testing with live updates,
use `npm run dev:e2e` and stop it before running the browser tests.

Only GitHub measures the test coverage every time. To see locally which lines the tests of a
file reach, add two options, here for the schedules:

```bash
python -m pytest tests/test_schedules.py \
  --cov=custom_components.opendisplay_studio --cov-report=term-missing
```

After adding, renaming or removing a Python file of the integration, also of an Inklet, run
`python -m scripts.shipped_files`. The problem report names only the files on that list.

### Working on the layout and renderer libraries

To run Studio with local checkouts of
[odl-layout](https://github.com/OpenDisplay/odl-layout),
[odl-taffy](https://github.com/OpenDisplay/odl-taffy) and
[odl-renderer](https://github.com/OpenDisplay/odl-renderer) instead of their released
versions, clone their `studio_v2` branches beside this repository and run this from the root, with
Python 3.14.2 or newer:

```bash
python -m scripts.dev_environment
.venv-dev/bin/python -m pytest
```

On Windows the second command is `.venv-dev\Scripts\python -m pytest`. The script installs
all three checkouts in editable mode in `.venv-dev`, together with the rest of
`requirements_test.txt` in the versions Home Assistant supports. It then verifies that all three
libraries are imported from the checkouts and prints the four revisions with their
branches and uncommitted changes. Keep that report with your test results.

- **Other checkouts:** add `--odl-layout PATH`, `--odl-taffy PATH` and `--odl-renderer PATH`, for example
  `--odl-layout ../odl-layout-agent-1`. Add `--environment PATH` to keep several
  environments.
- **Python changes** in a checkout are used by the next run without installing again.
- **Rust or dependency changes** need the script again, with the same options. This applies
  after an edit, and after a pull or a branch switch that changes Rust sources or the
  dependencies in a checkout's `pyproject.toml`. Building `odl-taffy` needs Rust. To rebuild only the binding, run
  `.venv-dev/bin/python -m pip install --no-deps --editable ../odl-taffy`.
- **Before a test run,** `python -m scripts.dev_environment --check` verifies the imports
  and prints the revisions again without installing anything. Give it the same paths. It
  cannot detect an outdated native build: it reports the revision of the sources.
- **To start over,** delete `.venv-dev`.

Use a clean environment for baseline comparisons and release verification.

#### Trying the published Taffy wheel

`odl-taffy` 0.1.0 is on [PyPI][taffy-pypi]. To check that its wheel loads on your computer, install
it in a separate environment. It needs no Rust. From the Studio root on Linux:

```bash
python -m venv build/taffy &&
  build/taffy/bin/python -m pip install --only-binary=:all: odl-taffy==0.1.0 &&
  build/taffy/bin/python -c "from odl_taffy import compute"
```

This installs only the geometry engine. Work on Studio and its layouts still needs the checkouts
above, because it uses unpublished changes of `odl-layout` and `odl-renderer`. `odl-layout` on
`studio_v2` requires exactly `odl-taffy==0.1.0`, so the `odl-taffy` checkout must have that version
too. If pip reports a conflict between the two, update both checkouts. See the
[verification record](LAYOUT.md#taffy-010) for the tested builds and the open release checks.

[taffy-pypi]: https://pypi.org/project/odl-taffy/0.1.0/

### Checks of `studio_v2`

Pushes and pull requests skip automatic checks when they change only top-level Markdown,
Markdown or checksums directly under `docs/`, files in `docs/design/`, `docs/ha-frontend/`,
`docs/images/`, `.claude/` and `licenses/`, or the top-level `LICENSE`.
Generated widget docs, Markdown in `frontend-src/` and changes that also touch code still run
the checks. Manual runs and release validation always run.

`.github/workflows/integration.yml` tests `studio_v2` with wheels built from the three
library revisions selected in the workflow.
It has these jobs:

- **Build the library wheels** looks up the four revisions once. The other jobs use them.
- **Tests (1/2)** and **Tests (2/2)** share the full test suite, on one Home Assistant: the
  newest stable version that `pytest-homeassistant-custom-component` supports. The workflow
  looks it up, and warns while there is a newer release. Each job uses four `pytest-xdist`
  workers with `--dist worksteal`, and a skipped test fails it. The first one also runs Ruff
  and `mypy` and checks the layout schema. `scripts/integration/suite_parts.py` lists the paths
  of the first job. The second one runs everything else that pytest finds under `tests/`.
  Each prints the coverage of its own part only.
  Versions from the oldest supported one, 2026.10.0 in `hacs.json`, up to the tested one are
  not tested.
- **Test the colors of displays** runs `tests/colors` with the libraries of OpenDisplay from HACS,
  see `requirements_colors.txt`. The other jobs have the older ones of Home Assistant's own
  OpenDisplay integration, and leave these tests out.
- **Set up Studio without a wheel of odl-taffy** starts the latest stable Home Assistant
  with a version of the library that has no wheel for the computer, then adds the wheel.
  Home Assistant has to keep running, the log has to give the reason, stored dashboards must
  not change, and Studio has to work again after a restart.
- **Compare legacy dashboards** draws the fixtures twice with the latest stable Home
  Assistant: with an approved Studio revision and the approved released libraries, then with
  this Studio and the wheels. ODL, geometry and pixels must be the same. A missing fixture
  fails, and a new one is listed. To approve an intended change of legacy pictures, commit
  it, have the pictures reviewed, then set `APPROVED_STUDIO` to that commit in a second
  commit of the same pull request. `scripts/render_comparison/__init__.py` explains this and
  how to compare locally, also two versions of the renderer.
- **Checks** is the overall result. It fails unless all other jobs of this workflow succeeded.

The artifacts hold the revisions, hashes, installed packages, test results and the pictures
that differ. The scripts behind the jobs are in `scripts/integration`. There is no nightly
run.

On pull requests, `.github/workflows/validate.yml` also runs hassfest, HACS and the frontend
checks. One `npm ci` supplies a tar archive of `node_modules` for the frontend and four
Playwright shards. Each shard builds the test page once and runs up to four spec files
at a time. The frontend runs ESLint, Prettier and Vitest, checks types
with `tsc` during the build and verifies the committed bundle. Each failing shard uploads
its own report and test results.

Until L6.1, `validate.yml` tests pushes and pull requests to `main` with fixed commits of
`odl-layout` and `odl-renderer`. Layout requires the published `odl-taffy==0.1.0`.
Tag validation still uses `requirements_test.txt` unchanged. Passing branch CI does not
verify installation from the production manifest. The golden images in
`tests/widgets/golden` show the development renderer, so run them in the environment above.
They are drawn on Linux, and text looks different on Windows.

Read [TESTS.md](TESTS.md) before writing, changing, running or reviewing tests.

See [ARCHITECTURE.md](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/blob/main/ARCHITECTURE.md) for the render boundary,
[WIDGET_CONTRACT.md](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/blob/main/WIDGET_CONTRACT.md) for the widget contract and
[ROADMAP.md](https://github.com/OpenDisplay/OpenDisplay-Studio-Integration/blob/main/ROADMAP.md) for what is done and what is next.

## License

MIT
