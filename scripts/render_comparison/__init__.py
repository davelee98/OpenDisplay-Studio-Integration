"""
Compare what two versions of the renderer draw for the same fixtures.

Draw every fixture into a folder, once in an environment for each version, then
compare the two folders:

    python -m scripts.render_comparison.render build/old
    python -m scripts.render_comparison.render build/new
    python -m scripts.render_comparison.compare build/old build/new build/report

The report is `report.html`. With `--exact` the second command fails unless every
fixture, existing icon name and input is the same; only `odl-renderer` and `odl-layout`
may have another version.

**The approved baseline is what the released `odl-renderer` 0.5.19 draws**, once the
maintainer has approved its differences from 0.5.13. It is not a stored folder: pictures
depend on the platform and on libraries such as Pillow. A check against the baseline
draws 0.5.19 again, in the same run and on the same platform as the candidate, and
compares the two with `--exact`.
"""
