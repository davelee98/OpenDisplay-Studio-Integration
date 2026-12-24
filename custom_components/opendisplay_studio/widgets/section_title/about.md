The text is drawn exactly as you type it, always on one line. It is plain text: a template such as
`{{ states('sensor.name') }}` is shown as it stands. Without a text the widget shows the word
"Title" in the language of the dashboard, so a new one is never an empty frame.

The text is as high as the frame allows. Titles in frames of the same height have the same size, as
long as they fit. A longer one gets smaller, down to 12 pixels, and is then cut with "…".
**Small** and **Medium** leave more space around it.

The line runs under the whole width. Turn off **Show frame** to place the title straight onto the
dashboard. An icon that the display cannot draw is left out. In a frame below the smallest size the
line goes first, then the icon, and then the text.
