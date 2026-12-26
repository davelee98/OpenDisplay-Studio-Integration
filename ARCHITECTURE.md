# OpenDisplay Studio architecture

[`KNOWN-ISSUES.md`](KNOWN-ISSUES.md) lists accepted limits and defects that users may encounter.

The dashboard document is the only source of truth for what is drawn. It contains the
display settings and a tree of containers, widgets and ODL primitives, and in Basic also
the grid of regions. The order of the items is the order in which they are drawn. Items
may overlap and carry persistent visibility and position-lock flags.

Studio stores the dashboards with their earlier versions (`versions.py`), and for each display the
[schedule](#automatic-refreshing), [the rules that run now](#rules), the [settings](#margins), a
[pause](#pause) and its end, the time of the last update, the [last sends](#the-last-sends) and
since when [its updates fail](#a-display-that-cannot-be-updated). It also stores the
[group templates](#group-templates) of the Library.

The frontend edits that document through Home Assistant WebSocket commands. It
does not persist dashboards in `localStorage` and does not render widgets with a
parallel HTML/CSS implementation.

Another display for the open dashboard and an imported file go through the same
steps in `display_change.py`: fit the elements, validate, find and map colors.
The answer is content for the editor, and nothing is stored. For another display,
`display-review.ts` finds what the user has to know first, from that answer and the
item bounds of the current preview. `display-trial.ts` goes the same way with a copy, for a
display that is only tried, and asks `preview_sending` for the picture.

A container with the full width or height gets the size of the display from `display_fill.py`, before
each validation, and from `display-fill.ts` after each edit. The document keeps the result in pixels.

Only the backend converts Inklets to a new version, in `items.py`. When the packages are
reloaded, the editor sends those of the open dashboard and its undo and redo steps to
`opendisplay_studio/migrate_widgets`, and those on the clipboard when they are pasted.
`widget-versions.ts` puts the answers in place by content, so a late one never changes
something that was edited meanwhile.

`widget_reload.py` lets one reload run at a time, and those who ask meanwhile share the next one.
`subscribe_widgets` tells every panel the revision of the packages after each reload. A panel with
another one asks `list_widgets` (`catalog-watch.ts`), once the user is not in the middle of
something (`user-activity.ts`). See
[Loading and reload](docs/inklet-spec.md#loading-and-reload).

`widget_platforms.py` finds the integrations that bring Inklets of their own, and offers them as long
as an entry of theirs is not disabled. It loads each of their packages once, in a thread and with a
limit of time, before the lock of the reloads is taken. What failed, a package or the function, is
tried again in the same way when somebody asks for a reload, and when an entry of an integration that
had none in use is enabled or added. A function that failed is also asked again when an entry gets
ready. A file that cannot be imported or has no such function, and an `async` function that
hung, wait for the restart. Each reload puts them after the packages of Studio and of
the user. See
[Inklets of other integrations](docs/inklet-spec.md#inklets-of-other-integrations).

An uploaded package of an Inklet is only data until an administrator confirms it.
`package_upload.py` unpacks and checks the ZIP file in memory, `installed_packages.py` reads what it
would replace from the disk, and `websocket_packages.py` reports both. None of them runs code of a
package or writes anything. See [Review of an upload](docs/inklet-spec.md#review-of-an-upload).

`package_installation.py` installs, replaces and removes a package. It holds the lock of the
reloads, does the review again, and loads the package for the first time in `installing/`, beside
the installed ones, where it also looks which dashboards, templates and other Inklets could not be
used with it. `package_folders.py` moves whole folders by renaming them, and tidies up at the start
of Home Assistant if it stopped in the middle. Then the normal reload runs, still under the lock
(`async_load_locked`). See [Installing and
removing](docs/inklet-spec.md#installing-and-removing).

In the panel, `package-work.ts` goes from the chosen file to the result. It reads the file once and
sends the same bytes for the review and the installation. It belongs to `ods-app`, so the work goes
on when its dialog or the settings are closed, and the result is told where the user is by then.
`package-results.ts` turns answers and errors into that result, and `belongsToUser` in
`installed-packages.ts` alone decides which packages can be removed.

For both preview and Media Source resolution, the backend performs the same
steps:

1. validate the dashboard, which also turns the regions of Basic into frames;
2. put in the values of entities ([bindings](#bindings)), evaluate the expressions and find the
   fonts;
3. collect what data the widgets need, each source once, and read it from Home Assistant;
4. calculate the automatic layouts, and turn the tree with its relative coordinates into a flat
   list with absolute ones;
5. compile widgets and primitives into one ordered ODL element list, and load its pictures and
   recorded history;
6. render the list with the pinned `odl-renderer` package, with a margin around the display that
   only the preview keeps;
7. check the size of the picture and publish the PNG under a short-lived token URL.

Sending uses the same steps. `sending.py` draws a validated dashboard once, or once for each
different frame and [mark of a low battery](#mark-of-a-low-battery), and uploads the picture to one
display after the other through `opendisplay.upload_image`. The editor calls it with its working
copy, and the action `opendisplay_studio.send_dashboard` (`send_action.py`) with a saved Ready
dashboard. Each upload has a task of its own, because OpenDisplay cancels the task of an older
upload when a newer one arrives. `orientation_card.py` draws the card that tells which way up a
display hangs, with the same renderer. It goes through the same upload, but with the size of the
display and no settings. `upload_settings.py` alone turns the dithering and refresh mode of the
dashboard into data of that action, and leaves out what the installed OpenDisplay does not offer.

`message_picture.py` draws the picture of a short message (R 15.12) with the same renderer, black on
white. No action uses it yet. `message_text` trims the text and removes control characters.
`message_element` finds the largest size at which all words are whole. If the text does not even fit
at 12 px, a word that is too long goes on in the next line, and what has no room is cut off with
"...". The room for it is what the [margins](#margins) leave free, without a twentieth of the
shorter side at each edge. The text is made for that room and not made smaller afterwards.
`hanging_rotation.py` says which way up the picture is, because a message has no dashboard. The
normal dashboard of the display counts first, then the last one that a send showed there, then those
that are linked to it, if they agree. `hangingRotation` in the panel does not know the second one.

`sent_pictures.py` remembers, in memory only, a digest of the last picture each display
accepted, so that the action can skip a repeat. `async_upload` in `devices.py` keeps it up to
date for every sender in Studio. A listener for calls of OpenDisplay's own actions notices what
other senders draw. A picture is remembered only if nothing else can still arrive after it.

The same class numbers the requests to send as they come in, before anything is drawn. Right before
an upload, `sending.py` asks whether a later request has already begun one to that display, and then
sends nothing. So a slow drawing, or a slow upload to another display, never lets an older picture
replace a newer one. A later request that finds its picture on the display, or waits for an upload
of the same one, counts as well. A later request that cannot be drawn does not count, and other
senders have no number.

`send_rules.py` has the one decision whether a send may go now. It is a pure function of the time,
the origin and what is known of the display. `sending.py` asks it before drawing and again right
before an upload. The origin is an argument of every send: `person` for the editor and the card,
`automation` for the action, and for Studio itself `refresh`, or `rule` and `switch` for
[another dashboard](#rules). `GOES_AFTER` in that module says whose
sends each origin lets go first. `pending_sends.py` keeps the latest request of an automation for
each display that may not be updated yet, with one timer. It decides again when a delivery changes
or a send by a person ends. What is due goes out one after the other, because a Bluetooth adapter
has few connections. The refreshes share these turns (`turns.py`). Whatever has not ended after
`SENDING_LIMIT` holds nothing up any more. A request gets its place among those that wait when it
comes in, but the number that orders the pictures only when it is taken up, so a picture sent in
between does not make it an older one. While a person sends to a display, from the request on,
automations wait: else one that begins during the drawing would have the higher number. Each
`Delivery` keeps the origin of its send, so automations also wait while OpenDisplay holds the
picture of a person for a sleeping display. The end of that wait is a change of the delivery like
any other. Its latest end is known, so nothing waits for good. `delivery_times.py` stores when a
picture last got to each display, together with its last sends, in a file of its own. That is
written 10 seconds after a result, at most every 15 minutes, and at a normal stop. On a display with
[rules](#rules) it is written 1 second after another dashboard than before got there. What waits
ends with Home Assistant, or when the config entry of Studio is unloaded for more than a minute.

### Bindings

A field can follow an entity without a template. What it shows is then stored in the `bindings` map
of the element, beside the literal, as a template is stored in `expressions`. `bindings.py` checks
the map, and `bound_values.py` replaces each binding by a plain value before the layout.

- The literal stays as it is. A field has a template or a binding, never both.
- All states are read once, before anything is measured. So the layout, the picture and the Code
  view, which shows the value, always agree.
- Nothing that was drawn from an entity is stored, also not its last known value.
- The check of a proposal reads no entity ([What a picture may read](#what-a-picture-may-read)).
- Which fields can have a binding is part of the definition of a primitive (`entityValue`).

Only the text of a Text element has it today. [Studio functionality](docs/studio-functionality.md)
says what is shown in each case.

### Margins

The frame around a display can hide some pixels at its edges. `display_settings.py` keeps how many,
for each display, in `opendisplay_studio.displays`. `display_entries.py` has what this file shares
with that of the schedules: a damaged entry is kept and does nothing until the user changes
something for the display, which starts from nothing. A file that cannot be read is never written
over. An entry has `margins` (`top`, `right`, `bottom` and `left`) and `configuredRotation`. The
edges are those of the picture that the display was sent when they were saved. OpenDisplay may turn
pictures by another rotation later. The hidden pixels stay at the same place of the glass, so the
margins turn with it. No dashboard, version, export or YAML has them.

`margins.py` is pure. It turns margins to the edges of a dashboard and returns a `Fit`: the largest
place with the proportions of the dashboard, in the middle of what can be seen. `fit_on` decides
whether there is one. The display is the one a picture is sent to, and for the previews, the
thumbnails and the Media Source the one the dashboard is linked to. There is none without a display,
for one that was removed, when nothing is hidden, and when the picture has not the size of the
display. OpenDisplay shrinks such a picture, and nobody can tell where it ends up. There is none
either when the display was replaced by one on which the margins hide more than half. `marginsError`
says so, as it does for a damaged entry.

With a `Fit`, `fit_elements.py` makes the finished elements smaller, after the layout and right
before the drawing. A scaled picture would have gray pixels, or letters without some of their lines.
Every element stays at its number, because the renderer names the one that fails by it.

- Positions are rounded down, so what touches still touches.
- A size is at least 1 px. The steps of a row are rounded down, or a long row would grow out of its
  place.
- Texts of one font and size keep one size. It gets smaller until each of them takes no more lines
  than before, shows as much and is hardly wider than its place.
- A module of a QR code is a whole number of pixels. The code can be larger than its place, but
  never hangs out of the visible area because of that.
- `itemBounds`, `itemPivots`, the YAML and the warnings stay those of the dashboard.

Without a `Fit` nothing of this runs, and the bytes of the picture are the same as ever. For a
display the picture is cut to the place of the dashboard, with the background around it. The editor
goes on to see what hangs out.

`opendisplay_studio/set_display_margins` takes `device_id` and `margins` with all four edges, in
whole pixels of a picture as it is sent now. It is for administrators only. Left and right together
can hide at most half of the display, and so can top and bottom. Four zeros remove the entry. The
answer is `{margins: {...}}`. The errors are `display_unknown`, `display_unavailable` (its size is
not known), `invalid_margins` and `save_unconfirmed`. `subscribe_displays` and `list_devices` have
the `margins` of each display, and `marginsError` if they do not count. `compose_preview` answers
`hidden`, the margins at the edges of the dashboard, and `fit` with `scale`, `x`, `y`, `width` and
`height`, both only if there is a `Fit`. Changed margins make a display due that Studio keeps up to
date.

In the panel, `ods-display-margins` has the fields and `margin-saves.ts` stores them.
`display-margins.ts` is pure and turns the edges to a display as it hangs. On the canvas everything
stays in pixels of the dashboard. Only the picture is larger, so that the dashboard in it is where
it was, and `ods-frame-cover` draws the hidden edges (`framed-picture.ts`). After a save `ods-app`
composes the open dashboard again.

### Group templates

`group_templates.py` stores the groups that were saved from the editor, in
`opendisplay_studio.group_templates`: an id, a name, two times and the
[file of the group](docs/studio-functionality.md) each. There are at most 100, no file is larger
than 500 kB, and no two have the same name. Dashboards do not know them: what is inserted is a copy.
So the panel reads a template with `get_group_template` and puts it in through `prepare_group`, as
the group of a file, which also brings its Inklets to the installed version.

Every template is checked when the store is read and when the packages are reloaded. One that fails
is kept as it was read, is listed with the reason, and can be exported and deleted. When the file
itself cannot be read, or a newer Studio has written it, nothing is written. `websocket_templates.py`
has the commands, and `subscribe_group_templates` sends the list again after each change.

### Mark of a low battery

`battery_mark.py` is pure and returns the elements of the mark: a white plate with a black battery
and a little of the accent color in it. `needs_battery_mark` asks `DisplayBatteries` (see
[Condition of a display](#condition-of-a-display)) and the settings of the display. `picture_traits`
in `delivery.py` joins that with the `Fit`: it has all that a display changes about a picture. For
a preview, the list, a version and the Media Source it is that of the linked display. For a send,
each display has its own. The dashboard is compiled once and drawn once for each different
`PictureTraits`. One with [data of the display](#data-of-the-display) is the exception.

`ContainedDrawing` puts the elements after those of the dashboard. So they lie on top, are made
smaller with a `Fit` and are turned with the picture. They belong to no item. If the renderer ever
refuses one, the picture is drawn without the mark and the log says so once. The mark is not in the
YAML, `itemBounds`, a version, an export or `dependencies`, so it never makes a display due. The
next update draws it, and because the pixels differ it is sent.

`lowBatteryMark: false` in the entry of a display turns the mark off. Nothing is stored while it is
on. `opendisplay_studio/set_display_battery_mark` takes `device_id` and `shown`, for administrators
only and also while the display is not loaded, and answers `{shown}`. The errors are
`display_unknown` and `save_unconfirmed`. A wrong value makes the whole entry damaged, so its
margins do not count either. `subscribe_displays` still tells the part that is valid by itself,
beside `marginsError`, so that saving what the panel shows loses nothing. When the user then changes
the mark, the margins stay and count again if nothing is wrong with them, and the other way round. A
change makes a display due that Studio keeps up to date, but only if its battery is low.

`compose_preview` answers `batteryMark: true` if the picture has the mark. In this answer alone the
battery sensor of the linked display is among the `dependencies`, unless the mark is turned off, so
that an open editor follows it.

### Pause

`pauses.py` (`Pauses`) keeps which displays are paused in `opendisplay_studio.pauses`:
`{"until": <time>}` for each, with null for a pause without an end. It is one more `EntryKind` of
`display_entries.py`. The end is a moment in UTC. Once it has passed the pause is over, but it is
not taken out of the file, so a clock that is wrong for a minute after the start ends no pause for
good. One timer looks at the next end, and at least every 15 minutes while any end is stored.

`decide` answers `Paused` to everybody but a person, before the interval and the quiet hours:

- A refresh is not drawn. Its display stays due, and `forget_failures` lets it go right after the
  pause.
- The request of an automation ends as `paused`. `unfit_displays` runs before that, so a display
  that is not loaded or has another size is still an error. `PendingSends.remember` keeps nothing
  for a paused display, and `look_again` drops what waits when a pause begins. Both are in the log
  of the last sends, blocked refreshes are not.
- A drawing that goes on ends at the check before its upload. An upload goes on, and so does a
  picture that waits in OpenDisplay.

`opendisplay_studio/pause_display` takes `device_id` and `minutes`, 1 to 43200 or null for no end.
It is no time, because the clock of the browser may be wrong. `opendisplay_studio/resume_display`
takes `device_id`. Both are for administrators only and answer `{pause: {until}}`, or
`{pause: null}`. The errors are `display_unknown`, `invalid_pause` and `save_unconfirmed`. If the
file cannot be read, no display counts as paused, and `subscribe_displays` has the `pausesError`
`pauses_unreadable`.

In the panel, `ods-display-pause` pauses and resumes, and `pause-saves.ts` stores that. Like
`margin-saves.ts` it is a `DisplaySaves` (`display-saves.ts`): one save for each display. After no
answer it stays in doubt until the backend tells that the display has the value, in news that come
after the failure (`noteNews` in `ods-settings-displays`). The error about a pause also goes once
the backend tells another pause than when it failed. For a new length that is another end than
before, because the old pause can have an end too (`replaces` in `PauseChange`).
`display-pause.ts` is pure and has the lengths and the sentences. A pause is over when the backend
says so, never by the clock of the browser. `nextUpdateText` has what the details say about the next
update, and `afterSendText` what follows a send in the editor. Both know what a pause holds back.
That the picture stays is said only while `isSentThere` (`delivery-status.ts`) holds: the sent
picture is on the display or still waits for it, and no other one took its place or is on its way.

### Rules

A rule says: when one of its triggers fires, show this dashboard on this display. Or it moves the
[list](#lists-of-dashboards) of the display. The panel cannot make one yet.

`rules.py` is pure and says what a rule may hold. The rules of a display are the key `rules` of its
schedule in `opendisplay_studio.schedules`, in the order in which they were made. Each has `id`,
`name` (1 to 100 characters), `enabled`, `triggers` (at most 10), `show`, `forMinutes` (1 to 10080)
or `until` (`HH:MM`) or neither, and `urgent`. `show.dashboardId` is null for the normal dashboard.
Instead of it `show.move` is `next` or `previous`. Such a rule has no end, so `forMinutes` and
`until` are refused with it. A rule has at most 16 KB, and a display at most 20 rules.

- The `triggers` stay exactly as Home Assistant's picker gave them. What its validation returns has
  templates and times that JSON cannot hold, so `async_checked` in `rule_triggers.py` works on a
  copy. It turns every exception into a refusal: the library that checks differs between versions of
  Home Assistant, and a custom integration can raise anything.
- A rule that cannot be used, or has a key that Studio does not know, is a `DamagedRule`. It harms
  neither the other rules nor the schedule. `ScheduleStore` always writes back what it read and
  changes only the rule that was asked for, so a damaged one stays as it was until the user deletes
  it. Its ID for the panel is made from its content.
- `Schedule.as_dict` leaves the rules out. A change of a schedule that cannot be used starts from
  the defaults, but keeps the rules beside it.

Two commands, both for administrators only:

- `opendisplay_studio/set_display_rule` takes `device_id` and `rule`. Without an `id` it is a new
  one and gets an ID, else it takes the place of the rule with that ID. The answer is
  `{rule: {...}}`. A dashboard and triggers that stay the same are not checked again, so a rule can
  be turned off when its dashboard is a Draft or an integration is gone. The errors are
  `display_unknown`, `display_unavailable`, `display_size`, `dashboard_unknown`, `dashboard_draft`,
  `dashboard_broken`, `no_normal_dashboard`, `invalid_rule`, `invalid_trigger` (with the words of
  Home Assistant), `rule_unknown`, `too_many_rules` and `save_unconfirmed`.
- `opendisplay_studio/delete_display_rule` takes `device_id` and `rule_id`. The errors are
  `display_unknown`, `rule_unknown` and `save_unconfirmed`.

`subscribe_displays` has the `rules` of each display, empty beside a schedule that cannot be used. A
rule that does not work has a `problem`: `invalid_rule` (then only `id` and `name` are told),
`invalid_trigger` with `problemText`, what Home Assistant says about it, `trigger_missing` (an
entity or a device in it is gone), `no_normal_dashboard` (it shows the normal one, and there is
none), `no_list` (it moves a list, and none is in use), or `dashboard_unknown`, `dashboard_draft`,
`dashboard_broken` or `display_size`. If nothing
else is wrong, `too_often` says that Studio ignores the rule until `ignoredUntil`. `RuleChecks` in
`rule_checks.py` checks the triggers while a panel listens. Home Assistant may have to load an
integration for that, so a problem of a trigger can follow in the next message. It checks again when
a rule changes, a config entry is loaded, or an entity comes, goes or gets another ID. A check that
takes longer than 30 seconds is an `invalid_trigger`. That a helper in a `time` trigger is missing
is noticed from Home Assistant 2026.8 on.

**The triggers.** `armed_rules.py` (`ArmedRules`) has the triggers of each rule that is on, with the
helpers of Home Assistant (`async_listen_to` in `rule_triggers.py`). One that fires calls
`RunningRules.start`, and nothing else happens: there are no conditions, delays or actions, and the
`variables` of a trigger are left out.

- They begin before the event of the start of Home Assistant, so that a trigger can hear that.
  Before 2026.8 they begin after it, as those of automations did. They end when Studio is unloaded,
  and for one rule when it is changed, deleted or turned off, or its display is removed. A rule is
  armed anew only if its triggers change, because a "for 5 minutes" begins again then.
- Each trigger is checked and armed by itself, so one that is refused harms no other one, also of
  the same rule. One that takes longer than 30 seconds is refused too, and stopped if it works
  later. Studio tries again 5 seconds after the last config entry was loaded, after the start, and
  when the rule is saved. The log says once that a rule does not work, but not why: the words of
  Home Assistant can hold a part of a template. Only the panel gets them.
- A picture that a rule sends has a context whose parent is that of the trigger. So the logbook
  knows where it came from, and it is no send of a person.
- `press_in` decides whether somebody pressed a button or touched the display: the entity that fired
  is a `button`, an `input_button` or an `event`. When such an entity comes back, a trigger for its
  state fires too. That starts nothing. A remote that is no such entity cannot be told, so its rule
  has to be urgent.

**A rule that fires again.** If its dashboard is shown already, it only lasts longer. Nothing is
sent, and what a person sent since it began stays. That is so for an hour after each time that it
fired. Later it counts as a new start, or a rule for 22:30 would do nothing on the second day. A
press always is a new start, and draws the dashboard again with the data of now. Only within 10
seconds of the last drawing it does not, because OpenDisplay tells of a touch many times a second.

**A rule that fires too often.** `rule_limit.py` counts how often each rule begins to be drawn on
its display. After 12 changes within an hour its triggers start nothing until the first of them is
an hour ago. The log says so once, and again only after the rule was quiet for an hour. A press and
a fixed time that is made up for never count, and what only lasts longer is no change. Nothing of
this is stored. Of the starts that were ignored on a display, the last one of a rule without an end
is made up for when its hour is over. Else the display would say for good that a door is open. It
counts from when the rule fired: another rule or a picture that came later is newer, and a rule
with an end that still runs stays on top. The rule counts as it is by then. The start is forgotten
if the rule is deleted or turned off, gets other triggers or an end, if another rule without an end
starts, and if the user ends what runs. If the clock goes back, a start that lies ahead becomes the
present, for what runs and for this one alike, and the order in which they came stays.

**Fixed times that were missed.** `rule_clock.py` is pure and knows the fixed times of the `time`
triggers. It knows none for a helper, a sensor or a template. `checkedAt` in the file below is up to
when Studio heard all triggers of a display. When Studio begins, a rule whose fixed time came after
that starts as if it had fired then, at most 8 days back. So Morning is shown if Home Assistant was
off at six, for as long as it would still run. The newest start wins, as ever. A rule that was shown
at that time only lasts longer, as if Studio had run. Other triggers are never made up for. A rule
with an end that is new, is turned on, or gets other triggers or another end starts the same way:
Morning made at seven is shown today.

**What runs** is only `{kind: "rule", ruleId, startedAt}`, and `shownSince` if it was started again
since it is shown. The dashboard and the end always follow from the rule as it is now, so nothing
has to be done when it is edited, or when the time zone changes. `what_runs.py` is pure.
`what_should_show` returns the dashboard of the newest rule that is not over and whose dashboard can
be shown (it is there, Ready, valid and has the right size), else that of an older one, else the
normal dashboard. A start puts a rule on top and counts anew. One without an end removes the earlier
ones without an end. `until` is the next time that the clock says so after the start.

`running_rules.py` (`RunningRules`) keeps what runs in `opendisplay_studio.running`: `{"displays":
{<owner>: {"running": [...], "checkedAt": <time>, "place": {...}}}}`. The owner is the device ID so
far. What it does not know in that file stays there: other keys, and what runs with another `kind`.
A display where nothing runs has no `running`, and one without rules no `checkedAt`. Without that,
nothing is made up for. The file is written 1 second after a change, then at most once a minute, and
at a normal stop. After a power failure `checkedAt` can be old, but a rule that started since then
is in the file. If it is damaged, nothing runs. One that cannot be read at all, like that of a newer
major version, is never written over: rules run then, but only until the next restart. A timer looks
at the next end, and at least every 15 minutes while anything runs.

A **change** (`due_changes.py`, pure) is another dashboard that the display has not got yet. It is
in a hurry (`at_once`) when a rule starts that has an end or is urgent, and when somebody pressed a
button. Else it is `paced`. It is a **return** if the display may still show the dashboard of a rule
that is over, or if the user ends what runs. That is in a hurry too, and so is whatever comes next
until the display has got something else. A rule that ends before its dashboard went out leaves
nothing to return from, and a rule without an end that gets another dashboard keeps the shortest
interval. A rule that shows the normal dashboard for a while ends like any other. Failures from
before a return do not delay it.

What a display shows now is worked out in one place, `showing` in `due_changes.py`, from the newest
picture and the last send in the log. A picture of Studio that failed or still waits may be there,
and so may the one before it.

A change is there until its picture arrived, or was accepted by an integration that tells nothing.
Whether it is **due** is never stored. It follows from the newest picture for the display each
time: not while that brings the change, or is one that somebody asked for later, but again as soon
as that is lost.

What somebody else sent stays at the end of a rule, unless a rule that still runs started after it.
If the user ends what runs, the normal dashboard replaces it at once, and only what is asked for
after that is later. If the user chooses another normal dashboard, that goes out at once only if the
display may show what is over, else like any other that is chosen. A press counts until a person
sends something after it.

No change is stored either. After a restart it follows from what runs and from the last sends
(`send_log.py`):

- What a person or an automation sent stays, unless a rule that still runs started after it.
- A rule with an end that still runs is sent once more. One without an end is sent if the display
  shows something else, and as a return if that was the dashboard of a rule with an end.
- Else the normal dashboard returns if a rule ended meanwhile, or if the display still shows the
  dashboard of a rule. The causes in the log tell whether a dashboard was that of a rule. If they do
  not, a rule that is on and has this dashboard does.

It is the same when Studio is only loaded again. The pictures since the start of Home Assistant are
still known then, so a start that has not gone out yet is not lost.

`AutoRefresh` has a `DisplayRefresher` for the dashboard that should be shown. That of a dashboard
which can come back rests, sends nothing and notes what changes. So nothing that is over can go out:
no request is stored, and `is_overridden` asks once more right before the upload.

| Origin | Used for | Shortest interval | Quiet hours | Waits for |
|---|---|---|---|---|
| `switch` | a change in a hurry | no | no | a person who sends now, and the picture of a person that waits for the sleeping display |
| `rule` | a `paced` change | yes | no | the same, and an automation that asked later |
| `turn` | the next dashboard of a [list](#lists-of-dashboards) | yes | no | people and automations |
| `refresh` | the content | yes | yes | people and automations |

- A `switch` replaces the upload of an automation or of Studio. If somebody pressed a button, it
  replaces the waiting picture of a person too, but not the upload that goes on.
- It does not wait until more changes, nor for a refresh of another display (`turns.py`). Several
  go one after the other, and none waits longer than a minute for another.
- What an automation asked for before the start is dropped, once the rule can show its dashboard. If
  a person or an automation sent something after it and that got there, the change is off, and the
  dashboard comes back with the next refresh.
- In a pause nothing starts and nothing returns on the display, but the rules run on. After it a
  change is `paced`.
- Another normal dashboard ends what runs, and so does a person who chooses the same one in Home
  Assistant. With `automatic` off the changes still go out, but not the content.
- After the start of Home Assistant what a trigger wants in a hurry goes out at once. Everything
  else waits the two minutes. A rule with an end that still runs then is sent once more.
- What runs on a display that is removed is forgotten. Its rules stay in the schedule.

`opendisplay_studio/end_display_rules` takes `device_id`, is for administrators only and ends all
that runs. The error is `display_unknown`. `subscribe_displays` has `running` for each display, null
or `kind`, `ruleId`, `dashboardId` and, if it has an end, `endsAt`. `dashboard` there is still the
normal one. The panel does not promise after a send that this one returns while a rule shows another
(`returningDashboard`).

In the panel, `ods-display-rules` lists the rules in the details of a display and turns them off,
deletes them or ends what runs. `display-rules.ts` is pure and has the sentences, the problems and
the keys of a rule that go back to the backend, which refuses all others. `rule-saves.ts` has one
`DisplaySaves` for each rule. A switch sends the rule as it was told last, with only `enabled`
changed. A time that is over disappears without news. A `problem` or a kind of `show` that the panel
does not know gets a neutral sentence. All times there are on the clock of Home Assistant, as
`until` is (`serverClockOf`), and a hint says so if the reader has another. Without a usual dashboard
that can be shown, a sentence takes the place of the button that ends what runs.

`ods-rule-page` edits one rule, inside `ods-settings-page`: the frame of a page below the details of
a display, with the way back, a title and one Save button. `ods-settings-displays` opens and closes
the page, asks before input is lost, and has the Escape key and the focus. The details stay behind
the page, hidden, so that what was typed there is kept. `rule-draft.ts` is pure and holds only what
the user changed, with what the rule had before. A save sends the rule as it was told last with
these changes, so what the page was told of somebody else stays, and it says so if it would replace
some of it. The backend does not check yet what an edit started from (15.2d2).
A refusal about the dashboard is known by its code (`DisplaySave.code`). Without an answer the page
stays open until the display has the rule as it was sent.

### Lists of dashboards

The normal dashboard of a display can be a list of dashboards that take turns. The panel cannot make
one yet. It is the key `list` of the schedule in `opendisplay_studio.schedules`, with 2 to 20
entries: `id`, `dashboardId` and `minutes` (1 to 10080, or null for one that stays). The same
dashboard may be there more than once. The list is in use while `dashboardId` is null. A single
dashboard can be chosen beside it, and then the list is kept but not used.

`dashboard_list.py` is pure. `place_at` says whose turn it is, from the list, an earlier **place**
and the clock. So nothing has to happen at each turn, and after a stop of Home Assistant the list
has gone on. `list_places.py` (`ListPlaces`, as `RunningRules.places`) keeps the place of each
display, `{entryId, since, hasArrived}`, as the key `place` beside `running` in
`opendisplay_studio.running`. `ScheduleStore.normal_dashboard_id` asks it, so all others only see
that the normal dashboard is another one.

- **The time of an entry counts from the arrival of its first picture**, or from when an integration
  that tells nothing accepted it, or when the same picture was there already. Until then it counts
  from when its turn was due. So the list also goes on while nothing arrives, because the display
  sleeps or cannot be reached, in a pause, or while a rule is shown. Turns that nobody saw are never
  made up for. If another picture arrives first, the time begins only when the shortest interval lets
  the dashboard go out.
- **The time stands still** while the first picture of a turn has not arrived and anybody sends to
  the display through Studio, or it only waits for other displays (`RunningRules.note_hold`).
  Otherwise uploads that take longer than a turn would leave out dashboards, always the same ones
  if their times fit. It goes on when that ends, however it ends. So a display that fails cannot
  stop the list. In a send to several displays each is free once its own upload is done. An upload
  that never ends counts for 15 minutes. So a dashboard is only left out if the display cannot be
  updated for a whole turn, or if others send their pictures more often than the shortest interval.
  What is held is not stored: after a restart of Home Assistant the time of an upload counts, and
  turns may have passed in it.
- An entry whose dashboard is deleted, a Draft, broken or of another size is passed over, and has no
  time of its own. If only one can be shown it stays. If none can, the place stays, and the display
  says what is wrong as for a single dashboard.
- The entry of now stays when the user changes the list, also at another place. If it is removed,
  the one that takes its place in the order follows. A new list, or one that is used again, begins
  with its first entry and ends the rules that run.
- With `automatic` off nothing moves on. When it is turned on, the entry of now gets its whole time.
- If the clock goes back, a time that lies ahead begins now. This is noticed at the next look, at
  most 15 minutes later.

**A turn** is a `paced` change of `due_changes.py` with `is_turn`. It is there as long as the entry
of now has not arrived. Other than for a change of a rule, a newer picture of a person or an
automation does not void it: that stays for the shortest interval, and then the turn follows. Only a
picture that somebody sent past Studio stays for the rest of the turn. This also holds for the
dashboard that returns after a rule: if another picture takes its place, it has its turn afterwards.
The turn goes out with the origin `turn` and the cause `turn`, or `chosen` if the user made the list
or chose the dashboard, or that of the rule that moved the list. It does not wait for the five
seconds of a refresh. The content of a dashboard is not refreshed if the next one would have to wait
because of that picture. This holds for each cause, but not for the first picture of an entry and
not after a failure.

A turn is nobody's choice, so a display that cannot be reached is not tried more often because of
it, and only the first failure is a warning in the log. The failures of a display are therefore in
one place, `DisplayRetries`, which `AutoRefresh` keeps for all its refreshers. Those of drawing
stay with the dashboard. A picture that arrives, a choice, a press, a pause, the return after a
rule, that the display was away, and saving the dashboard that is shown forget them. So does a
change of the settings of the display or of the Inklets. Saving another dashboard, such as the
normal one while a rule shows its own, does not. For a list any picture that arrives forgets them,
whoever sent it. A single dashboard is still tried again at its time after the picture of somebody
else.

The place is written 1 second after the user moved it. What follows from the clock is written at
most every 15 minutes, and at a normal stop. The timer that looks at the next end of a rule also
looks at the next turn.

**A rule that moves the list** (`show.move`) calls `RunningRules.start` like any other, but nothing
runs then. `ListPlaces.move` begins the turn of the entry beside the one of now, `entry_beside` in
`dashboard_list.py`. Entries that cannot be shown are passed over, and those with the dashboard of
now too, because whoever presses wants to see another one. If there is no other, the place stays and
nothing is sent, whatever the display shows. What an automation asked for goes on waiting. If
nothing at all can be shown, or no list is in use, nothing happens.

- All rules that run end, so the list answers at once. If the place stays, they end as if their time
  were over: the dashboard of the list comes back, but what a person sent since then stays.
- A press goes out at once, also in quiet hours. So does a rule that is urgent, and one that ends a
  rule whose dashboard the display may still show. Everything else is `paced`. After a press the
  next turn is an ordinary one again, also if the display never got what was pressed for.
- Each press counts, also while an upload goes on. The new one replaces the upload of the one
  before. The entry that is reached has its whole time from its arrival. If the
  display has its dashboard already, a press draws it again with the data of now.
- **One press never moves it twice.** The same rule moves a list at most once a second, for a
  trigger that fires at the begin and at the end, or two triggers for one press. A press can be
  longer than that, so `Steps` in `rule_triggers.py` leaves out how it goes on and ends. Makers have
  no common words for that, but they build them alike. `_told_by` finds the begin, the middle and
  the end by the parts of a word, as in `press_start`, `long_press` and `short_release`. Whether
  `press` is a begin or a whole press depends on whether the entity can tell of an end at all
  (`event_types`).
- What goes on or ends belongs to a press only while that is open: its begin was told, no end yet,
  and the last news of it is under 10 seconds old. Else it is a press of its own, because
  OpenDisplay tells only the end if another button was pressed before. Within a second after an end,
  a summary such as `single_push` belongs to it too. Known words are those of Home Assistant,
  OpenDisplay, Hue, Shelly, Matter, Lutron and HomematicIP.
- News that are told again and again, such as `touch_move` or `repeat`, are one press while they
  keep coming, also without a begin, if the entity can tell of an end.
- Buttons that tell no begin (HomematicIP, some of Matter): a new press within a second after the
  end of a long one is taken for a part of that, and does not count.
- Not covered: a button held for more than 10 seconds without any news, words of another kind
  (homee, Z-Wave JS), and a remote without an `event` entity whose trigger names no kind of press.
  There one press can move the list twice, unless the trigger names one kind of press.
- "Next" and "previous" count from the dashboard whose turn it is, also if its picture has not
  arrived yet. For example, if the display still shows A, but it is already the turn of B, "next"
  goes to C.
- An entity that comes back or goes away is no step, also for a sensor with a trigger for its state.
  Nor is a change of its attributes alone, unless the trigger names an attribute. A scene is
  `unknown` until it is activated for the first time, and that is a step.
  What was missed is never made up for, neither a fixed time nor a start that a limit kept back. In
  a pause nothing moves, also not after it.
- The limit for rules that fire too often refuses no step, because a remote without an entity cannot
  be told from an automation. It only takes the hurry from it. Presses do not count for it, nor what
  is `paced`, and the panel is told no `too_often`.
- The cause is `next` or `previous`, as long as the entry has not arrived. It is not stored, so
  after a restart it is `turn`. With `automatic` off a step goes out too, but one that has not
  arrived is lost at a restart.

A damaged entry is passed over, and a list that is no list is not used. The log says so. Both stay
in the file until the user stores another list, and the rest of the schedule works. With a damaged
place the list begins with its first entry. Other keys of an entry and of the place are kept.

`turn_too_short` refuses an entry that is shorter than the shortest interval in force. It is checked
only when the user changes the list or the interval, or uses the list again. A default that grows
later refuses nothing: the turns come late then. A list that is not in use does not stand in the way
of a longer interval.

The `select` of a display shows the dashboard of now, so its state changes with each turn. Choosing
one that is in the list goes to its next entry, ends the rules that run, and the turns go on from
there. Any other one takes the place of the list. The request of an automation for the usual
dashboard is void once the list has moved on. For the 24 hours of a display that cannot be updated,
a turn is no new choice. The problem report has only the number of entries (`listEntries`).

### Automatic refreshing

`schedules.py` has what the user decides for each display: its normal dashboard or a
[list](#lists-of-dashboards) of them, whether Studio keeps it up to date, the shortest and the
longest interval, quiet hours, and its rules.
`schedule_store.py` stores that in `opendisplay_studio.schedules`, and nothing else of the
refreshing is stored. Its `normal_dashboard_id` is the one place that says what a display shows
without a rule.
`auto_refresh.py` has one `DisplayRefresher` for each display with the switch on or with
[a rule that runs](#rules). It begins two
minutes after the start of Home Assistant, because many entities come late, and ends with the config
entry.

`refresh_rules.py` is pure and says when a display is **due**: five seconds after the first change
of an entity that its picture uses, at `next_change_at`, and at the longest interval after the last
drawing. A display is drawn at most once a minute, also if no pixel changes. A failure is tried
again after 1, 5, 15, 30 and then every 60 minutes. Whether a picture may go out then is up to
`send_rules.py`, as for every other send. So a refresh stores no request. Its display stays due, and
is drawn with the data of the moment in which it may go. Nothing waits longer than 15 minutes
without a look at the clock.

Every send reports to `auto_refresh.py`. If it was the saved dashboard of the display, whoever sent
it, the display is up to date and what waits for it is done. Another dashboard changes nothing: the
normal one comes back when something changed, or after the longest interval.

`refresh_entities.py` listens to the entities of the last picture. **No entity of OpenDisplay or
Studio that a send itself changes may make a display due**, or it would refresh for ever and empty
its battery. So of the entities of OpenDisplay only the SHT40 sensors, buttons and touch count, and
none of Studio. The others, such as "Last seen", battery, chip temperature and the image, are shown
at the next refresh. This is a list of what counts, so that a new entity is safe. Studio cannot know
what other entities follow: a template sensor or another integration that shows the battery, "Last
seen" or "Last update" can make the display due after each send, at the pace of the shortest
interval. An entity that is missing or `unavailable` counts after five minutes, one that is `unknown`
at once.

A refresh that has not ended after 15 minutes counts as a failure. The longer and longer waits after
failures leave the turns to the other displays when one display hangs each time. A picture for a
sleeping display that expires or gets lost is a failure too. One that another picture replaced is
not, so the picture of another sender stays until the next refresh.

The panel gets all of this with two commands, both for administrators only:

- `opendisplay_studio/subscribe_displays` sends `{displays: [...]}` now and at each change. Each has
  `deviceId`, `name`, `isLoaded`, `width` and `height` (null while not loaded), `power` (`external`,
  `battery` or `unknown`), `schedule` or null, `defaults` with `minimumMinutes` and
  `longestMinutes`, `limits` with what can be chosen (`hiddenShare` is the largest part of a side
  that the margins may take), `margins`, `rules`, `battery`, and `pending` or null. `battery` has
  `level`, `isLow` and `isMarkShown`, or is null without a sensor. It is told when it gets low or is
  charged, and only while it is low at each percent. `error` says why a stored schedule cannot be
  used, `marginsError` why stored margins do not count, and `lastDeliveredAt` when a picture last
  arrived. `lastDashboardId` says whose picture was sent last, if it got there. `dashboard` has the
  `id`, `name` and `state` of the normal dashboard: `ready`, `draft`, `broken`, `other_size` or
  `deleted`. The panel relies on it, because another browser may have made or renamed the dashboard.
  With a list it is the dashboard of now, and `turn` has the `entryId` and, if it ends, `endsAt`.
  `pending` has a `reason`, the `dashboardId`, and `sendAt` if a time is known. The request of an
  automation goes before a refresh. `pause` is null, or has the time `until` which the display is
  paused, null if the pause has no end. The message has the `error` `schedules_unreadable` if the
  file with the schedules could not be read. No display has a schedule then, and none can be
  changed.
- `opendisplay_studio/set_display_schedule` takes `device_id` and any of `dashboardId`, `list`,
  `automatic`, `minimumMinutes` (1 to 1440), `longestMinutes` (5 to 10080) and `quietHours` (`from`
  and `to` as `HH:MM`). What is left out stays, and null means the default. If what is stored cannot
  be used, a change starts from the defaults. The first `dashboardId` or `list` turns `automatic` on
  unless the call says otherwise. An entry of `list` that has the `id` of a known one is that one,
  and any other gets an ID. Only new ones have to be Ready. The answer is `{schedule: {...}}`. The
  errors are `display_unknown`, `display_unavailable`, `display_size`, `dashboard_unknown`,
  `dashboard_draft`, `dashboard_broken`, `turn_too_short`, `invalid_schedule` and
  `save_unconfirmed`.

In the panel, `display-watch.ts` follows the first command for every element that needs it. It is a
`LiveWatch` (`live-watch.ts`), which asks again after a refusal and ends with its element.
`display-schedules.ts` is pure and says what the settings offer and which change is stored.
`schedule-changes.ts` shows a change before its answer. If one fails after its place in the panel is
gone, the page says so. `ods-settings-displays` shows a list of `ods-display-overview`, or
`ods-display-details` for the display that is open. It moves the focus between them and goes back to
the list if the open display goes away. A section with input that is not saved tells it with
`unsaved-input`, and the tab asks before the user leaves. `ods-settings` takes the `tab` to open
from outside. Its `deviceId` says which display is open when the settings open; a later change of it
does nothing. The other elements are `ods-update-offer` after a send and `ods-guide-updates` in the
guide.

The `reason` is one of `minimum_interval`, `uploading`, `queued_picture`, `automation`,
`quiet_hours`, `paused`, `other_display`, `retry`, `starting`, `display_unavailable`,
`display_size`, `dashboard_missing`, `dashboard_draft` or `dashboard_broken`.

### Data of the display

An Inklet with `displayData` shows something about the display itself, such as Status strip its
battery and signal. A dashboard with one is compiled and drawn for each display of a send
(`_async_render_for_each` in `delivery.py`). Any other dashboard still has one compile for all.

`SharedReadings` keeps the time and all other readings of the first compile for the next ones. So
no source of an Inklet is asked twice. Each compile gets copies, because a renderer may change what
it is given. Images, templates and the history of plots are read for each display, so they can
differ when something changes in between.

`DataResolver.request_display` asks the provider with the ID of the device, or with `NO_DISPLAY`
for a dashboard without one. This ID is never a dependency and is in no warning. Old data does not
stand in for a failed reading, because an old battery or time would look like a new one.
`display_status` takes its values from `DisplayBatteries` and `BluetoothContacts`, so a strip and
the mark of a low battery use the same rule, though not at the same moment. Previews, the list,
versions and the Media Source take the linked display. Only the preview follows the battery sensor.
An update by itself does not, because the sensor belongs to the display that the picture goes to.

### Condition of a display

`display_battery.py` (`DisplayBatteries`) is the only place that says whether a battery is low: from
15 % down, until it is 20 % or more, because the number goes down during a send and up again after
it. It follows the battery sensor of each display since the start of Home Assistant, whoever asks.
`get` returns the `level` and `is_low`, or None for a display without that sensor. It is None for
one on a cable too, whose old sensor may still be registered. The level is None while it is not
known, also for a display that sends 0 mV because it cannot measure its battery. The sensor of
OpenDisplay shows that as 0 %. `is_low` then stays as it was, for a display that sleeps. What was
never known since the start is not low. `async_listen` tells of each change. Nothing of this is
stored.

`display_contacts.py` says when a display was last heard, and its signal, from Home Assistant's
Bluetooth. The sensors of OpenDisplay for them are turned off by default or missing. `bluetooth` is
only imported when it is loaded, because Studio also starts without it. Bluetooth forgets a display
that is silent for some minutes. Its signal is None then, and the last contact is the one that
OpenDisplay remembers. Right after a start Bluetooth has displays that the adapter only knows from
before, as if heard at that moment but with a signal of -127. That is no contact, and
`BluetoothContacts` notes it at the start of Studio, because OpenDisplay takes it for one later.

`display_readings.py` has the rest. What nobody knows is None. `is_reachable` is the sensor
"Connectivity" of OpenDisplay, and a display that is not loaded is not reachable. `capabilities` is
what the configuration of a loaded display says. `guarded_readings.py` keeps a display that cannot
be read from harming the others: its reading is None, and the reason is logged once. In all lists of
displays and for a send, one with a damaged configuration, for example without a panel or with a
size of 0, counts as not loaded: `isLoaded` is false in `subscribe_displays`, although the health can
still have `capabilities`. `_read_safely` in `devices.py` is the one place that decides so. It only
guards the reading, so that a mistake in Studio does not look like a damaged display, and logs the
kind of error once.

`followed_entities.py` finds an entity of OpenDisplay by its platform and the end of its unique ID,
also after it was renamed or turned off, and follows it.

`opendisplay_studio/subscribe_display_health`, for administrators only, sends
`{displays: [...], neverReached: [...]}` now and at each change. `neverReached` has the names of the
displays that are set up but have no device yet. Each of the others has:

| Field | Value |
|---|---|
| `deviceId` | As in `subscribe_displays` |
| `battery` | `{level, isLow}` with a `level` from 0 to 100 or null. Null with a cable, or without a battery sensor |
| `isReachable` | true, false or null. By Bluetooth only |
| `signal`, `lastContactAt` | dBm and a time, or null. A display that is silent keeps its last contact, without a signal |
| `firmware`, `model` | From the device of OpenDisplay, or null. They stay while it is not loaded |
| `capabilities` | Null while it is not loaded. Else `width`, `height`, `colors` (null if Studio does not know them), `power` as in `subscribe_displays`, `buttons` (their number), `hasTouch`, `hasLight`, `hasBuzzer`, `hasNfc`, `hasWifi` and `hasClimateSensor` (temperature or humidity). Null for what the version of the OpenDisplay library does not know. Width and height are null for a configuration without a panel |
| `lastConfirmed` | The last send that is known to have arrived, or null: `{sendId, at, dashboardId, dashboardName, picture, changedByOthersAt?}` |
| `lastHandedOver` | In the same form, a send that OpenDisplay took since without a word about its arrival, or null |
| `lastProblem` | The last send that failed or was dropped, or null. As in `subscribe_sends` |
| `waiting` | The send that OpenDisplay keeps for the sleeping display, or null. As in `subscribe_sends` |

`last_deliveries.py` makes the last four from the log of the sends. Each has a trap:

- `lastConfirmed` is never a picture that was only handed over (`unconfirmed`), so Home Assistant's
  own OpenDisplay never adds a new one. `at` is when it arrived. It does not say what the display
  shows: an upload that failed halfway may have left anything there. `changedByOthersAt` is there if
  a call of another sender named this display after the last picture of Studio got there. Nobody
  hears of a picture from the app on a phone, a call for a whole room does not say which displays it
  means, and a restart forgets it. `picture` is as in `subscribe_sends`, and `sent_picture` has the
  picture itself.
- `lastHandedOver` is there only while it is newer than `lastConfirmed`. The result `unconfirmed` is
  not enough for it: an upload that another one took the place of has it too, and so has a picture
  that waited until nobody knew any more. `Delivery.counts_from` tells them apart. That is not
  stored, so after a restart it is null until the next send.
- `lastProblem` ends with the next picture that arrives or is handed over, and when the display
  shows what is wanted already. A picture that waited and was given up after a newer one arrived is
  none, and neither is `replaced`, `cancelled` or `paused`.
- `waiting` can be older than the 20 sends of the log.

It is a command of its own, because `subscribe_displays` has many users and none of them needs this.
Signal and last contact are read once a minute, by a timer that ends with the subscription, and the
rest is told at once.

### Entities

`select.py`, `button.py` and `sensor.py` have one entity each and `switch.py` two for every display
that OpenDisplay has set up, also while it is not loaded. `display_entities.py` has what they share.
An entity is on the device of OpenDisplay only because its `device_entry` is set. `device_info`
would make that device one of Studio too, which Home Assistant no longer allows. Their unique ids
are `<device id>-dashboard`, `-send_now`, `-automatic_refreshing`, `-paused` and `-last_update`.

They store nothing. Each reads the schedule, the pause, the dashboards and the deliveries again at
every change and writes a new state only if it shows something else. Home Assistant would keep the
entities of a removed display, so `async_remove_lost_entities` removes them, also at the start. It
looks one step after the change: Home Assistant itself has not told the entities yet before.

`origin_of` in `send_rules.py` says whether a person or an automation uses an entity. The send then
goes the same way as that of the action. Its request has `is_for_usual`: `is_overridden` drops it
when the display has another normal dashboard by then. `schedule_changes.py` checks and stores a
choice for the entities and for the panel. `dashboard_names.py` numbers equal names by the age of
all stored dashboards, so that an option means the same dashboard on each display.
`last_display_size` has the size for both the options and the check, also while a display is not
loaded.

An unload of the entry only pauses `PendingSends`, because Home Assistant loads Studio again by
itself after an entity was enabled. What waited goes on if the entry is back within a minute.

### The last sends

`send_log.py` keeps the last 20 sends of each display. `sending.py` feeds it, not its callers: an
entry begins with the drawing, and its end is noted in one place, in the task of the upload itself,
because the caller may be stopped before. A picture that waits for a sleeping display gets its
result from its own `Delivery`, so a late arrival never changes another entry. A send that has to
wait after the drawing is taken out again, since it begins anew later, and so is one whose drawing
the reload of Studio stopped. `log_refused` is for a request of an automation, an entity or, with
`send_to_displays`, a person that is refused before the drawing. The log only takes notes: an error
in it is logged and changes no send.

`send_history.py` is pure. It has the causes, results and reasons, puts sends in a row together that
did not change the display and are alike (`count`), and reads what was stored. A stored entry that
is damaged is left out, and the log of Home Assistant says so. While Home Assistant runs, the file
has only sends with a final result: after a crash nobody could tell whether an open one got to the
display. At a normal stop it gets the open ones too. The next start turns `queued` into `dropped`
with the reason `lost`, and `sending` into `failed` with `home_assistant_stopped`. Why a refresh
happens is worked out by `refresh_rules.py` (`why`).

The command `opendisplay_studio/subscribe_sends {device_id}`, for administrators only, sends
`{sends: [...]}` now and at each change, the newest first. For a display that Studio does not know,
the list is empty. Each has:

- `id`, which stays the same as long as the entry is there
- `at` and `endedAt`: when it began and when it ended (null while it is open). With a `count` above
  1 these are the first beginning and the last end.
- `dashboardId` and `dashboardName`, the name as it was then. Both are empty for the card with the
  four numbers, the ID for a dashboard that was never saved, the name for one that was deleted
  while it waited.
- `cause`: `person`, `orientation_card`, `automation`, or for a refresh `entity`, `content_time`,
  `longest_interval`, `saved`, `margins`, `battery_mark` (the mark of a low battery was turned on or
  off), `reloaded` (the Inklets), `start`, `chosen`, `returned` (after another picture of Studio) or
  `retry`. `resent` is a person who sent an earlier picture again. `rule` and `rule_ended` are the
  start of a rule and the return after it, and `next` and `previous` a rule that moved the list.
  `detail` is the entity ID for `entity`, the time of the picture for `resent`, the name of the rule
  as it was then for the last four, else null.
- `result`: `sending` and `queued` are not final. The others are `delivered`, `unconfirmed`,
  `unchanged`, `replaced`, `dropped`, `failed`, `cancelled` and `paused`.
- `reason`, or null. For `unchanged`: `already_waiting`. For `dropped`: `expired`, `not_delivered`,
  `replaced` or `lost`. For `cancelled`: `home_assistant_stopped`. For `failed`, the key of the
  error that the user gets, such as `display_failed`, `upload_failed` or `display_size`, and
  `render_failed` if it could not be drawn. `REASONS` in `send_history.py` has them all.
- `words`: what OpenDisplay said, only with `display_failed`, without addresses and at most 200
  characters.
- `picture`: `kept`, `no_room`, `restarted` or null, see below. It is not in the file.

Up to three sends are always among the 20, however many follow (`SendHistory`): the last one that is
known to have arrived, one that was handed over since, and the last one that failed or was dropped
if the display got nothing since. What ends a problem is decided by the order in which things
happen, because a clock can go back. After a restart the stored order and times tell.

In the panel, only the details of the open display follow this command, with a `LiveWatch`.
`ods-last-sends` shows the sends, and `ods-display-pause` says whether a picture is still on its
way. `last-sends.ts` is pure, makes the sentences and sorts the sends by the time shown, while the
command tells them in the order in which they began. A cause, result or reason needs a type in
`types.ts` and a text in each `strings` file. One that the page does not know leaves a plain
sentence.

### The pictures of the last sends

`kept_pictures.py` keeps the picture of each send in the log, so that a person can look at it and
send it again. It is part of its `LoggedSend` and goes with it. The pictures can show private things:
Studio has them in memory only and never writes them to a file or a log, and the problem report has
only their number and size. If the user turns on the debug log of Home Assistant's WebSocket, that
has all answers, also the pictures.

All displays together have 16 MiB (`MAX_BYTES`). Equal pictures count once. Without room the oldest
go first, then those that wait for a sleeping display, and last what each display got last: the
newest confirmed picture, and one that was handed over since. A picture that is being uploaded is in
memory anyway. It counts from the end of the upload, so it can take the place of the one confirmed
before it. One entry stands for several sends in a row that had no effect, and has the picture of
the last of them.

`picture` in `subscribe_sends` says whether it can be sent again: `kept`, `no_room` if it gave way to
newer ones, `restarted` if Home Assistant was restarted since, and null if nothing was drawn. Two
commands for administrators take `device_id` and `send_id`:

- `opendisplay_studio/sent_picture` answers `{picture, rotation, digest, at}`: the PNG as a `data:`
  address, how far the dashboard turned it, its digest, and when it was sent first. That can be later
  than `at` of an entry that stands for several sends. With `small` the PNG is a copy of at most
  480 x 276, and the rest is the same. It is made of the kept one and not drawn anew, one at a time
  together with the pictures in the list of dashboards, so a render place stays free.
- `opendisplay_studio/resend_picture` also takes that `digest` and answers `{delivery, isReplaced}`
  like `send_to_device`.

The errors are `not_found`, `picture_gone` with `no_room` or `restarted` as the message, and
`send_failed`. `picture_changed` means that another failure came to the entry, with another picture
than the one that the user looked at.

`resending.py` draws nothing. It sends the same bytes with the settings of then, without those that
the installed OpenDisplay no longer offers. It is a send of a person: at once, also in a pause, which
goes on. A display that is not loaded, or needs a picture of another size (`display_changed`), is
refused, and that is an entry too. An old picture does not make the display up to date, and it must
not drop the request of an automation that waits with newer data for the same dashboard. So its
`Delivery` has the name of the dashboard but no ID. A `resent` entry is never put together with
another one.

In the panel, `ods-last-sends` opens `ods-sent-picture`, which needs only `hass`, the display and the
send. It loads the picture when it is opened, turns it back by `rotation` and sends it with the
`digest` of what is on the screen. `sent-picture.ts` is pure and has the problems and what can be done
then. What became of the picture comes from a `DeliveryWatch` of its own, and what follows it from
`afterSendText`, as after a send from the editor. The row that was opened stays in the list until the
focus leaves it, although newer sends push it out.

### A display that cannot be updated

`update_problems.py` (`UpdateProblems`) has a repair issue `cannot_update_<device ID>` for each
display that could not be updated for 24 hours. It hears the final result of each send from the log,
and from `DisplayRefresher` what is due but held back, and changes no send. It has no timer: each
failure is an occasion to look at the time. `send_failures.py` is pure. It has the reasons that
count as a failure with the text for each (`KINDS`), and two things for each display:

- `Failing`: the failures since a picture last got there. The first one begins the 24 hours.
- `Waiting`: how long pictures have waited for the sleeping display. If a newer one always replaces
  them, none expires, so 24 hours of that are a failure too. The time between a picture that was
  `lost` in a restart and the next one does not count, because nobody knows whether the display
  would have come for it. The picture of another sender ends the wait, and so does one whose end
  nobody told.

Only the time counts in which Studio ran and the display was not paused. It comes from
`monotonic()`, so a clock that jumps changes nothing. `DisplayClock` stands still in a pause. The
time on the wall is only for the text. If the next attempt begins after more than 24 such hours (8
days without refreshing), the count begins again. What was reported stays with refreshing, and ends
after the 8 days without.

Both are stored as `failing` and `waiting` beside the last sends of the display, with `quiet`, the
time since anybody tried. They hold seconds before the write and not times, so what passes until the
next start does not count. A crash loses what came after the last write. At the start the issues are
made again from it, because Home Assistant keeps none that is not persistent. While a display is
held back, the file is written once an hour, or when more than these times is new.

A failure that began before the last delivery is no failure. What ends one is a delivery that counts
for the interval, or a picture that the display shows already.

### What a picture may read

`async_render_dashboard` and `async_compile_dashboard` take an `access`
([`outside_access.py`](custom_components/opendisplay_studio/outside_access.py)). Every picture today
has `FULL`. The two others are for proposals of assistants (roadmap 22.1), and no command uses them
yet. They go through the same code and the same render places. A check has to start with
`async_render_dashboard` in `delivery.py`: only that has the limits on time and render places, and
tells an error that ends the check by its type. `async_compile_dashboard` alone has neither.

| | `NOTHING`, the check | `WITHOUT_WEB`, the review |
|---|---|---|
| Web addresses of pictures | gray box | gray box |
| Other pictures | gray box | loaded |
| Templates | only parsed, the stored value beside them is drawn | evaluated |
| Entities of [bindings](#bindings) | not looked up, the stored value beside them is drawn | shown |
| Data of Inklets | an example of `states.yml`, or else every source is missing; no provider is asked | real |
| Plots | made-up values, the recorder is not asked | real |
| Battery mark, frame of the display | left out | as in a preview |

- `unchecked` of the result names what was left out: in `fields` those with a template or a binding,
  and in `pictures` the pictures. The review gets each address that was not loaded, also one from a
  template or from the code of an Inklet. The check gets only the element, because an address can
  hold a password.
- A check does not warn of a binding to a missing entity, because that tells what the home has.
- Without the web means that Studio loads no web address of the dashboard. A `camera` or `image`
  entity is asked for its picture as in a preview, and Home Assistant may fetch that from the web.
- A check never compiles a template. Jinja calculates constants while it compiles, and that runs
  filters of Home Assistant that read a state. Names of filters and tests are only looked up.
- A check may pass on `warnings`, `item_bounds` and `unchecked`. They do not depend on a state, the
  recorder or a picture of the home. Errors are told by their type, because a message can quote a
  value. The elements and the picture have the texts that are stored in the dashboard.
- The log is not part of that answer. Studio writes a failure of a check only at debug level, but
  the renderer writes its own errors to the log of Home Assistant, with their text.
- `without_values_of_home` in `expressions.py` is the one place that leaves out what follows the
  home. All pictures pass `PictureGate` before anything is loaded, and the renderer gets no session.
- A media source counts as the web unless it is a file here (`media_source`, `image_upload`,
  `ai_task`). Resolving another one can already send its address, such as a text to be spoken.

### Deliveries

`sent_pictures.py` also keeps the newest picture sent to each display and the one that OpenDisplay
from HACS still holds for a sleeping display, each as a `Delivery` (`delivery_record.py`) with its
status. `delivery_news.py` follows a waiting one: it matches the events of OpenDisplay by the time
at which the picture was queued, and compares the "Update pending" sensor, or the image entity, and
the loaded entry to notice what comes without an event. It only listens. Its timer and its listener
for the entity end with the wait. The command `opendisplay_studio/subscribe_delivery`
(`websocket_delivery.py`) tells the panel the newest picture for a display and the waiting ones, now
and at each change. `ended` has one whose wait ended just now. The command `send_to_device` answers
the state of its own picture as `delivery`, or that of the newest one if a later request replaced
it. `isReplaced` is always there and tells which, because both can be of the same dashboard. The
command `send_to_displays` takes the open dashboard and one or more `device_ids`. It draws once, as
the action does, and answers `results` with one entry for each display in that order: `delivery` and
`isReplaced`, or `error`. A display that fails never fails the command. Nothing of this is stored:
OpenDisplay forgets its queue in a restart too.

In the panel, `delivery-watch.ts` subscribes for the display of the open dashboard. It pauses while
the panel is off the page, in the list of dashboards and in the settings, and subscribes anew after
a lost connection. `delivery-status.ts` decides with pure functions what to say: the answer
to a send first, then what waits, then how the last wait ended. `ods-delivery-status.ts` shows it.
`display-deliveries.ts` owns that watch, and one more for each other display from a send to it until
its line is closed or the dashboard is left. `ods-delivery-lines.ts` shows those with the name of
each display. `send-targets.ts` decides which displays `ods-send-button.ts` offers.

A compiled dashboard also knows when its content goes out of date (`next_change_at`).
After the sources are read, each provider is asked about its value, and after an Inklet is
drawn, its package is asked in the same thread. `next_change.py` contains whatever they
raise or return. The earliest time of the Inklets on the display is in the answer of the
action. What a template shows does not count.

The command `opendisplay_studio/preview_sending` shows that picture before it is sent. It
takes a dashboard, saved or not, stores and sends nothing, and answers `imageUrl` and the
names of the Inklets without a source as `sourcePrompts`. It draws in the same way as a
send, but upright: the rotation of the dashboard is not applied. `compose_preview` is
only for the editor, because it adds a margin and example data.

The command `opendisplay_studio/dashboard_picture` gives a card of the list its picture. It takes a
`dashboard_id` and answers `picture`, a small PNG as a `data:` address or null, `display` with the
`width`, `height` and `rotation` it was drawn for, and `isCurrent`. The panel ignores a picture for
another display than the one it knows. With `draw` it first draws the saved dashboard through
`async_render_dashboard`, unless the picture is current: of the saved version, drawn with the loaded
widgets, the margins and the mark of a low battery of now, less than five minutes ago.
`thumbnails.py` keeps the pictures in memory only, at most 8 MB, and apart from the `RenderCache`,
where a long list would drop the pictures that displays are about to fetch. It draws one at a time,
so at least one of the two render places stays free for editors and displays. In the panel,
`dashboard-pictures.ts` asks for the cards on the screen and stops when the list is left.

Starter dashboards are ordinary dashboard files in `starters/`, in English, with named
slots instead of entities. `starters/index.json` has their order, icons and descriptions
and, for one that needs it, the smallest display. `starters/translations/` has all texts
in the other languages. `starters.py` reads them outside the event loop, checks each as
an import would, and keeps them until the Inklets are loaded again. One that is broken
is logged and left out, and a broken text falls back to English. A starter suits a
display only with the built-in Inklets it is made of. The command
`opendisplay_studio/list_starters` returns those, each with its file for this display
and language. `read_dashboard_file` then asks for the slots and fills them, as for a
file of the user, so there is no second import path. `starters/pictures/` has a picture of
each, drawn once by `scripts/starter_pictures.py`, so that offering them draws nothing. In
the panel, `ods-starter-picker` shows them and `starters.ts` asks for them, ignores late
answers and makes an unsaved dashboard of a starter and the chosen entities.

The guided start puts these parts in order. `guide.ts` has its steps, buttons and what is kept
as pure functions. `guide-session.ts` does the work between them for `ods-app` and holds the one
confirmation, `sendFirstDashboard`, which stores the dashboard and then sends what was stored.
`ods-guide-dialog` shows the display picker, the starters, the entity step of the import and
the picture of `preview_sending`, and decides nothing itself.

`StudioWidth` measures Studio itself, not the window, and `ods-app` passes the result down. Below
900 px `ods-panel-sheet` puts the panels it gets into one sheet over a bar with tabs. They are the
same elements at every width, so what is typed or searched in them stays. It also measures the room
that the sheet leaves for the canvas. `canvas-bars.ts` finds the places of the bars over it and what
a fitted view leaves free for them, and `hint-place.ts` the place for the hints.

The frontend receives the PNG, generated YAML, authoritative item bounds,
warnings, and timings. The YAML is written only for this preview. The editing
overlay uses those bounds for selection and only applies an optimistic local
position while a pointer gesture is active.

Rendering is protected by a bounded semaphore with two places, for all previews, sends, thumbnails
and Media Source requests together. Each calculation of a picture takes one place for itself: the
automatic layouts, the primitives, each Inklet, each placeholder, the drawing with its encoding, and
the thumbnail (`OdlRenderService.async_run_job`). They are served in order, so a dashboard with many
Inklets lets other pictures go on in between. No job starts another one and waits for it, because
both places could be taken by such jobs. Providers, the recorder and the loading of pictures need no
place.

An Inklet is code of others and may never return. A thread cannot be stopped, so an Inklet that
still draws after 30 seconds (`OdlRenderService.async_run_limited`) loses its place but goes on. It
gets the placeholder of a failed Inklet, and its code is not run again, on any dashboard, before
that run ends. `hanging_runs.py` remembers this by a hash of the code (the folder name for a
built-in), so a reload of the packages lets it run again only when its code changed. The log names
it once. The threads are those that all of Home Assistant shares, 64 at most, so there is a second
bound: while four different Inklets hang, no Inklet is run at all, and changed code counts as another
Inklet. That makes eight such threads at most. Everything but Inklets is still drawn then.
`late_notice.py` measures the time from the moment the thread begins, not while a job waits for its
place.

Timings cover queue wait, data resolution, compilation, ODL rendering, PNG encoding, and the
complete pipeline. No separate Renderer App or browser process is involved.
