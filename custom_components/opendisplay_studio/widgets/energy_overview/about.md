Shows what the energy dashboard of Home Assistant knows about your home: solar, grid, battery and
home. There is nothing to pick. Set up the energy dashboard once: open **Energy** in the sidebar of
Home Assistant. The widget is then filled. What your home does not have is not drawn.

**Now** is the power at the moment the picture was drawn. Below the name it says which way it
goes: "from grid" or "to grid", "charging" or "discharging". It needs the power sensors of the
energy dashboard. A source without one, or whose sensor does not answer, shows "—", and so does the
home, because it is worked out from all the others. When no source has one, only today is shown.

**Today** is the energy since midnight, as in the energy dashboard. Home Assistant adds to it after
each full hour, so it can be an hour behind, and until about 1:06 at night there is none yet. A
meter without any numbers for today shows "—" and never 0. Solar is the exception: before sunrise it
is 0, also when the inverter is switched off for the night.

The home uses what comes from the sun, the grid and the battery, less what goes back. The charge of
several batteries is one number, in which a larger battery counts more.

The widget asks to be drawn again a few minutes after each full hour, not with each change of the
power. That would refresh a display all day. For newer numbers, set a shorter longest interval for
the display.

A small frame leaves out today first, then the icons. If even that is too much, the battery goes
first, then the grid. A widget below 400 × 160 pixels often shows only the power now.
