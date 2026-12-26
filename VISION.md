# Vision — OpenDisplay Studio

Anyone with Home Assistant and an e-paper display should be able to put something useful and
good-looking on it in minutes, and then forget about it.

## How to read this file

This file is for people and for AI coding agents. It says **why** Studio exists and **where** it
is going. It describes the goal, **not what Studio does today**.

| Question | File |
|---|---|
| Why, and where to? | This file |
| What do we build, in which order? | [`ROADMAP.md`](ROADMAP.md) |
| How do we build it? | [`CLAUDE.md`](CLAUDE.md) |
| How do we test it? | [`TESTS.md`](TESTS.md) |
| What works today, and what is the target? | [`FEATURES.md`](FEATURES.md) |

- **Each statement has an ID** (`V1`, `D2`, `N1`), so that a roadmap step, a review or a commit can
  refer to it. An ID is never given to another statement.
- **When files disagree**, this one decides what belongs in the roadmap. It does not permit work:
  only a roadmap step does that.
- **It changes rarely**, and only when the maintainers decide so. An agent may suggest a change but
  does not make one on its own.

**Words used here:**

- **Dashboard:** one screen, designed in Studio for a display.
- **Inklet:** the working name for a Studio widget, a building block that shows chosen data. Code
  says `widget`.
- **Green:** Home Assistant Green, a small computer we aim to support.
- **Media Source:** Home Assistant's own way to offer images to the rest of the system.

## Principles

These are always true. A feature that breaks one is changed or dropped.

### V1. Keep Home Assistant responsive

Studio runs inside Home Assistant. We aim to support Home Assistant Green. Test compatibility
at the end of the roadmap when hardware is available. The result is advisory.

- **So we:** draw pictures in the backend and measure speed and memory on available hardware.
- **So we never:** add a browser, a second service or a cloud step to make a picture.
- **Check:** does Home Assistant stay responsive while Studio draws and sends pictures?

### V2. Easy first, powerful later

A beginner makes a dashboard and gets it onto a display in a couple of clicks. The depth is there
for those who look for it.

- **So we:** choose good defaults, and show advanced settings only when asked for.
- **So we never:** require YAML, templates or a hand-written automation for a first dashboard.
- **Check:** does the first dashboard take as few clicks as before, or fewer?

### V3. Open to everyone's Inklets

Inklets come from three places: built into Studio, made by the user or a third party, and supplied
by other Home Assistant integrations. All are equal.

- **So we:** use one package format, one loader and one way of editing for all of them.
- **So we never:** give a built-in Inklet an ability that others cannot have.
- **Check:** could someone outside this repository build the same thing?

### V4. At home in Home Assistant

Studio follows Home Assistant's philosophy and architecture, and uses what is already there.

- **So we:** publish every finished dashboard as a Media Source, and rely on Home Assistant's
  automations, actions, entities and devices.
- **So we never:** build our own version of something Home Assistant already does well. The one
  exception is scheduling dashboards (D1), which uses Home Assistant's own triggers and can also be
  controlled from its automations.
- **Check:** does Home Assistant already have a way to do this?

## Directions

This is where we are heading. These are not steps and have no order or dates.

### D1. From a design tool to a display that just works

Scheduling is built into Studio. Choosing a display and a dashboard is enough to start, and nobody
has to write an automation. Studio offers four kinds:

- **Refreshing:** the picture is updated when its content changes.
- **Switching by time:** different dashboards are shown at different times, such as "Morning" from
  6:00 to 9:00.
- **Switching by event:** something that happens at home shows a dashboard, such as "Laundry" for
  10 minutes when the washing machine finishes.
- **Taking turns:** a display moves through a list of dashboards, by itself or with a button.

Studio uses Home Assistant's own triggers for this. A rule stays simple: when this happens, show
this dashboard, or the next one in a list, on this display, for this long if wanted. A display can
also be paused. Anything longer belongs in a Home Assistant automation, which can also send
dashboards. Serves V2 and V4.

### D2. From placing shapes to choosing content

People say what they want to see. Inklets decide how to show it well, at any size and on any
display. Placing every element by hand stays possible. Serves V2.

### D3. From our Inklets to everyone's

Studio becomes the place where other integrations and the community bring their data to e-paper.
Serves V3.

### D4. From working to dependable

A display on the wall always shows something sensible. One fault never blanks it, and nobody's work
is ever lost. Serves V2.

### D5. From correct to beautiful

Good typography and a consistent look come by default. They are designed for e-paper, with its few
colors and slow refresh, and not borrowed from screens. Serves V2.

## Hard limits

These are never crossed, whatever the benefit. Only the maintainers can change them.

- **N1. No browser and no screenshots** to make a picture (V1).
- **N2. No need for a powerful computer or a cloud service.** Keep resource use bounded (V1).

## How to decide

When two good ideas compete, choose the one that helps **a beginner using modest hardware**.

For a new feature or a change, ask in this order:

1. Does it break a principle (V1–V4) or cross a hard limit (N1, N2)? Then change it or drop it.
2. Does it make the first dashboard harder? Then it waits, or moves out of the beginner's way.
3. Does it move Studio in a direction (D1–D5)? If not, it needs a good reason of its own.
4. Is it a step in the roadmap? If not, propose one before building it.
