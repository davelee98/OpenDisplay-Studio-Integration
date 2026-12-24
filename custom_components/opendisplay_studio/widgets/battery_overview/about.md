Shows the charge of all the batteries you pick in one list: the name, a small bar and the
percentage. The lowest comes first, so you see at once what to charge or replace.

The picker offers every battery that Home Assistant knows, with the device it belongs to. That
includes yes/no sensors (`binary_sensor`), which only say whether a battery is low. They have
no bar, and say "Low" or "OK" instead of a percentage. Type a label where the name of
an entity is too long.

A battery with the percentage of **Low battery at or below**, or less, is drawn in **Low battery
color**. A warning sign beside the bar says the same on a display without colors. A yes/no sensor
that says "low" always gets the warning, whatever the percentage is.

A battery that cannot be read never looks empty or full: it has no bar and says "Unavailable" or
"Unknown". That also goes for a value that is not a number or is below 0, because some devices report
-1 when they do not know their charge. A value above 100 is shown as 100%.

With **Lowest first** the low batteries are at the top, then those that cannot be read, then the
rest. Turn it off to keep the order in which you picked them.

**Maximum rows** limits how many batteries are shown; empty means as many as fit. When not all are
shown, the low ones get a place first, then those that cannot be read, also in the order you
picked. The last line counts the others and says when some of them are low or unavailable, such
as "+9 more, 1 low, 2 unavailable". Where that is too long it says "+9 more, 3 to check".

A widget narrower than 120 pixels leaves out the bars and the warning signs. One lower than 40
pixels has room for the most urgent battery only, and not for the line that counts the others.
