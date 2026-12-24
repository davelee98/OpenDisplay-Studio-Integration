One widget with five views of the same calendars, chosen with **View**. Pick one or
more calendars; give each a label, a color and an icon of its own. Events of several
calendars are merged, identical ones are shown once, and the color of the calendar
marks its events.

* **Upcoming events** lists the next days (3 by default) in as many columns as fit the
  frame, each day under a heading that is filled for today. Events are numbered, all-day
  events carry a hash, and times, descriptions and places can be turned on or off.
  A bar at the bottom names the view and the calendars. What does not fit is counted
  as `+N more`.
* **Agenda** gives every day with events a bar and every event a line: when it starts,
  its title and description, when it ends. It shows as many days as the frame holds.
* **One day by the hour** and **One week by the hour** draw events as blocks at their time,
  between the first and the last hour you set. The week starts on the *First day of the week*,
  and *Shade weekends* applies to it too. Events at the same time stand side by side; when there
  are too many, the last block counts them. A block has the title, then the time, the label (with
  several calendars), the place and the description, as far as there is room. All-day events and
  events of 24 hours or more are bars on top, and an event over midnight is on both days. What
  lies before or after your hours is named above or below them beside a small arrow, and an arrow
  in a block says that the event goes on there. If the last hour is not after the first one, the
  view ends at midnight. The optional line for the current time stands at the last refresh of the
  display and does not move until the next one. In a frame too small for the hours you see the
  agenda of the same days.
* **Weeks** is a grid of up to six weeks, starting from this week or from the first of
  the month, on the weekday you choose. All-day and multi-day events are bars over
  their days (across rows too), events of a day are listed in its cell, weekends are
  dotted and today is marked. Week numbers and the month can be added.

Events that have ended are hidden in the two lists (turn that off with *Hide events
that have ended*) and stay in the other views. Events can be left out by a word they
contain or by their exact name. An event without a title is shown as "Busy".

Home Assistant gives a calendar no guests and no color per event, so there is no filter
for declined invitations, and the color is that of the calendar.
