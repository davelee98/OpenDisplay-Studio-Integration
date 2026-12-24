Shows what is left to do on up to ten of your to-do lists as one list. It only reads them: nothing
on a list is ever changed.

What is due first is on top. Within a day, items without a time come before those with one. Then
come the items without a due date, in the order of your lists and of each list. With **Show
completed items** the completed ones are at the end, with a marked box.

At the right is the day an item is due, or the time when that is today. An item is overdue once its
time has passed, or when its day is over if it has no time. An overdue item has a warning sign, and
its day is drawn in **Overdue color**. The sign says the same on a display without colors, and it
stays when you turn off **Show due date**.

Each list can have a label and a color. The color is used for the boxes and the label of the list.

**Maximum number of items** limits how many are shown; empty means as many as fit. When not all are
shown, the overdue ones get a place first. The last line counts the others, such as
"+4 more, 2 overdue". A narrow widget leaves out the labels first and then the due days, so that
enough of each text can be read. The warning sign stays.

If a list does not answer, a clock marks the last data read, kept for up to 24 hours. Overdue
items still reflect the current time. If the list has no saved data, the last line says
"1 list unavailable", or the whole widget says "List not available" when there is nothing else
to show. The unavailable count stays visible even when the last line is short.

A display gets the lists as they are when it is refreshed. The preview in the editor refreshes by
itself when the number of open items changes, but not when only a text or a due date does, because
Home Assistant does not report that.
