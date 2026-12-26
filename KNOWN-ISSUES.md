# Known issues

This file lists known limits and defects that we accept.
Append each entry at the end in the same change that accepts it.
Coding agents append without reading this file unless asked to read it.
Use the first entry as a pattern. Give a reason with `Accepted:` or a roadmap step with `Planned:`.

## A broken dashboard export will not import
Exporting a broken dashboard saves the original record. Try restoring an earlier version.
Accepted: Import expects a dashboard file with a format and version.
Since: 13.1

## A dashboard can have fewer than ten earlier versions
Large dashboards reach the storage limit sooner. Export a copy before major edits.
Accepted: Studio keeps up to 5 MB per dashboard and always keeps the latest saved copy.
Since: 13.8

## An old Basic dashboard opens in Advanced
Version 1 files keep widget positions but lose the grid. Export again from the original if possible.
Accepted: The old file format did not store the grid.
Since: 16.2

## Import skips the choice of entities for large files
This happens above 200 entities or 524,288 characters of distinct templates.
Check the entities in the imported draft before sending.
Accepted: Finding and reviewing every reference can take too long.
Since: 16.4

## Import can drop a misspelled setting without warning
A file can import even when Studio ignores an unknown field. Check edits in the YAML tab first.
Accepted: Only Apply in the YAML tab checks for unknown settings.
Since: 19.11

## Studio refuses YAML that reuses a value with an alias
Even a single reference such as `*color` fails. Write the value in each place.
Accepted: Repeated references can expand a small file into too much data.
Since: 19.10

## Text can wrap differently after switching to Absolute
This can affect multicolored text and small frames. Check the named elements or undo the change.
Accepted: Fixed positions and sizes cannot reproduce every automatic layout.
Since: L5.1c

## Mixed text colors can stay unchanged when you switch displays
Studio can leave a shade such as `[half_red]` in colored text. Replace it by hand if needed.
Accepted: Studio only maps colors found in a display palette.
Since: 16.7b

## A vertical line can turn sideways when you shorten it
Dragging a thin line down to one pixel can join its ends. Undo and leave two pixels.
Accepted: The editor moves one end sideways to keep the endpoints apart.
Since: 2026-12-26

## Same width can use the previous width of a text
After typing, wait for the preview to update before choosing Same width.
Accepted: Studio uses the most recent measurement from the preview.
Since: 19.1

## Keyboard focus can disappear after arranging elements
Pressing Enter can disable the button you just used. Press Tab to find the next control.
Accepted: A disabled button cannot keep keyboard focus.
Since: 19.1

## A text edit can prevent saving and remove its entity link
Clearing Text or turning a long value into a template with `{}` can block Save.
Undo the edit. Keep some text and limit the whole template to 2,048 characters.
Planned: 19.3b
Since: 19.3a

## Leaving through the Home Assistant sidebar can lose edits
Switching panels can close the editor without asking. Apply YAML changes and save before leaving.
Accepted: The browser warns when the page closes, but switching panels can keep the page open.
Since: 19.11

## A new preview can miss a sensor change
A value that changes while the first preview loads can stay out of date. Reopen the dashboard.
Accepted: Studio learns which entities to watch from the preview it receives.
Since: 2026-12-26

## A removed entity can stay visible on a display
This can happen if the entity disappears during the first automatic update. Send again.
Accepted: Studio checks for missed changes using only entities that still exist.
Since: 2026-12-26

## A widget can show yesterday’s data
If a source fails, look for the clock on a built-in widget. Check the source before relying on it.
Accepted: Studio can reuse the last successful reading for up to 24 hours.
Since: 13.3

## A chart can show old totals after a refresh
Studio can reuse the same long-term statistics for five minutes. Check again after that.
Accepted: Studio reuses recent answers to reduce work for the recorder.
Since: 18.7

## A widget update can leave a dashboard marked as broken
If an update removes a setting, restore a compatible package or ask its author for a fix.
See [Limits and known gaps](docs/inklet-spec.md#limits-and-known-gaps) for widget authors.
Accepted: Studio keeps the dashboard intact when a package cannot convert it.
Since: 8.3.4

## Reloading widgets can take a minute every time
A package that hangs while loading can delay every reload. Fix or remove it and restart.
Accepted: Studio stops waiting after 60 seconds but cannot stop the thread running the package.
Since: 20.1a

## Home Assistant can freeze during a widget update
This can happen when a widget gets stuck converting old settings.
Remove the faulty package before restarting Home Assistant.
Planned: 20.4
Since: 8.3.4

## An automation can skip a picture the display no longer shows
Studio can miss an upload from a phone or one that takes over five minutes in Home Assistant.
Send from the editor or set `force: true` on the action.
Accepted: Studio cannot track every outside upload.
Since: 14.3

## An unchanged picture can go out again
This can happen after a restart, soon after another sender, or with the HACS image entity off.
Keep the display’s image entity enabled if you use OpenDisplay from HACS.
Accepted: Studio sends again when it cannot tell which picture is on the display.
Since: 14.3

## A send can stay unconfirmed even when the picture arrives
The OpenDisplay integration built into Home Assistant does not confirm delivery.
Check the display before trying again.
Accepted: Studio starts the interval when OpenDisplay accepts the request.
Since: 14.2

## A picture can arrive after its queue expires
A sleeping display can start a transfer just before the deadline. Check the last sends.
Accepted: The expiry time limits the wait in the queue. A transfer can finish later.
Since: 14.7

## Only the last waiting automation may run
If several calls have to wait for the same display, the latest replaces earlier ones.
A Home Assistant restart clears the wait. Check the display and send again if needed.
Accepted: Studio keeps one pending request per display in memory.
Since: 15.1

## A forced send can still wait
The send action follows the shortest interval even from Developer Tools. Use the editor to send now.
Accepted: Force skips the picture comparison. The action still counts as an automation.
Since: 15.1

## A script can send during a pause
A script you start or a program using its own token can operate Send now as a person.
Use the send dashboard action to respect pauses and the shortest interval.
Accepted: Home Assistant can give these calls the same user context as a manual press.
Since: 15.4

## Pausing updates can still let a queued picture through
A picture already handed to OpenDisplay can arrive during a pause. Check for waiting pictures first.
Accepted: Studio can stop new sends but cannot recall one already handed over.
Since: 15.9a

## A paused display can still give an error
The send action can fail if the display is missing or the dashboard has the wrong size.
Check the connection and dashboard size before calling the action.
Accepted: Studio checks the destination before it checks the pause.
Since: 15.9a

## An automation can change the display during quiet hours
Use Pause updates to stop automation sends through Studio as well.
Accepted: Quiet hours apply only to automatic content refreshes.
Since: 15.1

## Battery readings can lag or cause repeated updates
Studio waits for the next refresh to show a battery change. A template sensor can trigger a loop.
Use the display’s own battery entity directly.
Accepted: Studio filters changes caused by sends but cannot trace them through other sensors.
Since: 15.1

## The low battery mark can cover part of a dashboard
At 15% or less the mark appears over the top right corner on the next update.
Leave space there or turn off Show when the battery is low in the display settings.
Accepted: The mark overlays the picture so the rest of the dashboard keeps its size.
Since: 15.11a

## Changing dithering can leave the preview unchanged
Check the result on the display. An unsupported setting falls back to the OpenDisplay default.
Accepted: OpenDisplay applies these settings when it receives the picture.
Since: 14.1

## A picture in the last sends can be unavailable
Older pictures can disappear when other displays get updates. A restart clears all pictures.
Send the dashboard again for a picture with current data.
Accepted: All displays share 16 MiB of memory for pictures. The log is stored separately.
Since: 15.16a

## Switching a rule on or off can undo another edit
Two people changing the same rule at once can overwrite each other. Refresh before switching.
Planned: 15.2d
Since: 15.2c

## You may be unable to switch off a rule at the size limit
At exactly 16 KiB, changing `true` to `false` can put the rule one byte over the limit.
Pause updates on the display if you need to stop automatic sends.
Planned: 15.2d
Since: 15.2c

## Focus can move off screen after deleting a rule
On a small screen the heading may be above the visible rules. Scroll up to find it.
Accepted: Studio focuses the heading without scrolling the page.
Since: 15.2c

## A missing entity can look like an invalid trigger
When Home Assistant rejects a nested trigger list, check the entities inside it too.
Accepted: Studio checks only the outer list for missing entities after a rejection.
Since: 15.2a

## Some remote buttons do not update the display immediately
A remote reported as an event or device trigger can follow the normal interval.
Use a button entity when available.
Accepted: Without a matching entity Studio cannot identify a press.
Since: 15.2b

## Only the last missed time of each rule counts after a restart
Studio can catch up on fixed times. It cannot replay events that happened while it was offline.
Accepted: Studio uses the latest fixed time per rule to decide what should be showing now.
Since: 15.2b

## A rule held back by the hourly limit can be forgotten
For rules without an end, only the last blocked start per display waits for another chance.
Restarting or reloading clears it. Check the dashboard after restarting.
Accepted: Studio keeps this pending start in memory.
Since: 15.2b

## A power cut can make Studio forget which rule was running
After power returns, the display can follow an earlier rule. Check which rule is running.
Accepted: Studio spaces writes to storage up to a minute apart to reduce wear.
Since: 15.2b

## A dashboard can return early after a restart
If a rule ended during a pause, restarting after resuming can skip the shortest interval once.
This can also happen when a timed rule showed the usual dashboard earlier.
Accepted: Studio reconstructs what needs sending from recent sends and the rules still running.
Since: 15.3a

## Choosing the dashboard of a running rule can leave a manual picture in place
If you make that dashboard the usual one, your manual picture can stay until the next refresh.
Use Send now to replace it sooner.
Accepted: Studio sees the same dashboard before and after the choice.
Since: 15.3a

## A deleted rule’s dashboard can stay on the display after a restart
This can happen if repeated failures hid the rule’s start in the last sends. Use Send now.
Accepted: Studio groups similar failures and can lose the reason for the first one.
Since: 15.3a

## A second finger can cancel a drag
Even tapping a button or panel with another finger can cancel it. Finish the drag first.
Accepted: Studio allows one gesture at a time.
Since: 2026-12-26

## A plot can take a long time to draw
On a 30-day plot, a label every second asks for over two million labels.
For a month of data, set **Label every** to 86,400 seconds (one day).
Accepted: Studio lets you choose the label interval independently of the time span.
Since: 2026-12-26

## Selection outlines can miss the edges of text
With display margins, the picture can shift slightly inside its outline. Check the preview image.
Accepted: The picture uses whole pixels and font sizes while the outline follows the original box.
Since: 16.14

## Widgets from a removed integration can stay in the library
This can happen if the last entry was removed before Studio loaded. Restart Home Assistant.
Accepted: Studio cannot tell this case from an integration configured in YAML.
Since: 20.4a

## A delayed rule can replace a timed dashboard early
This can happen if the system clock moves back while a rule waits for the hourly limit to end
and a timed rule fires again. Check the system clock and the running rule.
Accepted: Studio uses start times to decide which rule takes priority.
Since: 15.2b

## "Next" can skip a dashboard that the display does not show yet
"Next" and "previous" count from the dashboard whose turn it is, even if its picture is late.
If the display still shows A but it is already the turn of B, "next" goes to C.
Accepted: It keeps the rule simple, and several quick presses still count.
Since: 15.7b

## One press of some buttons moves the list twice
This happens on a press of over 10 seconds without news, with homee and Z-Wave JS, and with remotes
that have no event entity. Choose one kind of press in the trigger.
Accepted: Home Assistant has no common words for the parts of a press.
Since: 15.7b

## A press right after another one does not count
Two presses of a button within a second count as one. On some remotes (HomematicIP, Matter) a press
within a second after a long one is lost too. If the end of a press got lost, so can be the next one
within 10 seconds. Press again.
Accepted: One press must never move the list twice.
Since: 15.7b

## Several long holds in a row count as one
Only if the trigger names nothing but repeating news, such as "repeat" of Hue, and the holds are
less than 10 seconds apart. Choose "initial press" or "long press" instead.
Accepted: Studio cannot tell where one hold ends and the next begins.
Since: 15.7b

## A retained MQTT message moves the list at each restart
Its trigger fires whenever Home Assistant subscribes. Send the message without "retain".
Accepted: Nothing tells Studio that the message is old.
Since: 15.7b

## A step in a list is lost at a restart with "Keep up to date" off
Only if its picture had not reached the display yet. Press again.
Accepted: The cause of a step is not stored.
Since: 15.7b

## Studio is tested on one version of Home Assistant only
The full tests run on the newest version that the test plugin supports. Older supported versions are
not tested. On newer ones only the setup and the drawing of old dashboards are.
Accepted: One version keeps the tests fast.
Since: 2026-12-26

## What starts a rule and how long it lasts cannot be changed in the panel
The page of a rule changes only its dashboard and its name, and says that the rest stays.
Planned: 15.2d2 (how long, show at once) and 15.2d3 (what starts it).
Since: 15.2d1

## What was typed for a rule that somebody else deleted cannot be saved
The page keeps the input and says that the rule is gone, but offers no way to store it.
Planned: 15.2d2 saves it as a new rule.
Since: 15.2d1

## Two people who save the same rule at the same moment can undo each other
A save carries the whole rule as the page knew it. What somebody else stored while it was on its way
is replaced without a word, also by a switch in the list.
Planned: 15.2d2, where the backend checks what the edit started from and gets a command for the switch.
Since: 15.2d1

## Reloading or the sidebar of Home Assistant loses an edited rule without asking
Studio asks only for its own ways out: back, Escape and the tabs. Save the rule before you go on.
Accepted: The sidebar cannot be held back, as for the YAML of a dashboard.
Since: 15.2d1
