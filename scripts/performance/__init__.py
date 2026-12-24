"""
Measure how long dashboards take, from the dashboard to the PNG for the display.

It follows "Performance testing" in `LAYOUT.md`, inside a real Home Assistant and
through the delivery path of Studio. It runs on Linux. `ENVIRONMENT` is one made by
`scripts.integration.environment` with `--without-test-plugin`, and `WORK` is a folder
that must not exist yet:

    python -m scripts.performance ENVIRONMENT WORK

Each dashboard is drawn first by a Home Assistant that has just started (cold) and then
30 times more (warm). That is repeated in new processes, because the first drawing
exists only once in each, and because other programs on the computer disturb some.
"""
