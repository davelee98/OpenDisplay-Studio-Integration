# OpenDisplay Studio architecture

The dashboard document is the only persisted source of truth. It contains display
settings, a pixel-based working area, semantic widgets, and raw ODL primitives.
The ordered item array is also the rendering layer order. Items may overlap and
carry persistent visibility and position-lock flags.

The frontend edits that document through Home Assistant WebSocket commands. It
does not persist dashboards in `localStorage` and does not render widgets with a
parallel HTML/CSS implementation.

For both preview and Media Source resolution, the backend performs the same
steps:

1. validate the dashboard;
2. collect and deduplicate widget data requirements;
3. resolve normalized Home Assistant data;
4. use the persisted absolute pixel frames and primitive coordinates;
5. compile widgets and primitives into one ordered ODL element list;
6. render the list with the pinned `odl-renderer` package;
7. validate exact PNG dimensions and publish a short-lived token URL.

Sending uses the same steps. `sending.py` draws a validated dashboard once and uploads
that picture to one display after the other through `opendisplay.upload_image`. The
editor calls it with its working copy, and the action `opendisplay_studio.send_dashboard`
(`send_action.py`) with a saved Ready dashboard. Each upload has a task of its own,
because OpenDisplay cancels the task of an older upload when a newer one arrives.

`sent_pictures.py` remembers, in memory only, a digest of the last picture each display
accepted, so that the action can skip a repeat. `async_upload` in `devices.py` keeps it up to
date for every sender in Studio. A listener for calls of OpenDisplay's own actions notices what
other senders draw. A picture is remembered only if nothing else can still arrive after it.

The frontend receives the PNG, generated YAML, authoritative item bounds,
warnings, and timings. The YAML is written only for this preview. The editing
overlay uses those bounds for selection and only applies an optimistic local
position while a pointer gesture is active.

Rendering is protected by a bounded semaphore. Timings cover queue wait, data
resolution, compilation, ODL rendering, PNG encoding, and the complete
pipeline. No separate Renderer App or browser process is involved.
