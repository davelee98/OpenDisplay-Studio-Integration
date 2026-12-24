Shows what is open, on or unlocked: one line for each entity, with an icon that follows its
state, its name and its state in the language of the dashboard. A door is "Open" or
"Closed", not "On" or "Off". The words are those of Home Assistant, also for entities that
an integration has given words of their own. So are the icons. An icon you set for an entity in
Home Assistant is used only when the usual icon does not follow the state either, so that an
open door always looks open.

**Show only what is active** leaves out what needs no attention. When nothing is left, the
widget says so, with **Text when nothing is active** if you typed one. This is what counts
as active:

| Kind of entity | Active | Not active |
|---|---|---|
| Doors, windows, motion, smoke, leaks, problems and other yes/no sensors (`binary_sensor`) | On: open, detected, problem, unlocked | Off |
| Connection sensors (`binary_sensor` with the device class `connectivity`) | Off: disconnected | On: connected |
| Locks (`lock`) | Unlocked, open, jammed, locking or unlocking | Locked |
| Covers and valves (`cover`, `valve`) | Open, opening or closing | Closed |
| Alarms (`alarm_control_panel`) | Triggered, pending, arming or armed | Disarmed |
| Lights, switches and other devices (`light`, `switch`, `fan`, `siren`, `humidifier`, `input_boolean`) | On | Off |
| Heating, cooling and hot water (`climate`, `water_heater`) | Any mode | Off |
| Media players (`media_player`) | On, playing, paused or buffering | Off, idle or standby |
| Robots (`vacuum`, `lawn_mower`) | Working, returning or error | Docked, idle, paused or off |
| People and devices (`person`, `device_tracker`) | At home or in another zone | Away |
| Updates (`update`) | Update available | Up to date |

An entity that is unavailable or unknown never looks closed or off. It has a question mark
and says so, and it stays on the list of what is active, because a door that cannot be read
may be open.

Active entries are drawn in **Color when active**. The color is never the only sign: the
word differs too, and for most kinds of entity the icon. For each entity you can type a
label and two icons of your own, one for when it is active and one for when it is not. A
name that is not an icon is ignored.

With **Columns** on automatic the widget adds columns when that shows more entries or
larger text. Long names are shortened.

When not everything fits, what is active gets a place first, then what cannot be read, in the
order you picked. The last line counts the rest and says when some of it is active or
unavailable, such as "+5 more, 2 active". An open door is never left out for a closed one.
