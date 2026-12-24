"""
Compare what two versions of Studio or its libraries draw for the same fixtures.

Draw every fixture into a folder with each version, then compare the two folders. The
report is `report.html`. For two versions of the renderer, in an environment with
`requirements_test.txt`:

    python -m pip install odl-renderer==0.5.13
    python -m scripts.render_comparison.render build/old
    python -m pip install odl-renderer==0.5.19
    python -m scripts.render_comparison.render build/new
    python -m scripts.render_comparison.compare build/old build/new build/report

**The approved baseline** is what the Studio revision and the released libraries below
draw. With `--exact` the comparison fails unless the new run draws every fixture of the
old one with the same ODL, geometry and pixels, and has the same icons and other inputs.
New fixtures are only listed, and new icon names and fonts are allowed. What may differ
is Studio, the libraries under test, and what `APPROVED_INPUTS` in `compare.py`
lists.

**To approve an intended change,** commit it in a pull request. The comparison fails and
shows the pictures. After their review, set `APPROVED_STUDIO` to that commit in a second
commit of the same pull request, so that it passes before it is merged. A squash merge
leaves the commit out of the branch, but GitHub keeps it as part of the pull request
(`refs/pull/NUMBER/head`), where the workflow can still check it out by its SHA.

If the current Studio needs a newer layout API, port only the approved drawing
changes to the previous baseline and keep that commit as a parent of the pull
request. For step 9.14, the maintainer reviewed four pixel changes and eight
ODL-only changes. Revision 936fa59 keeps the 665 fixtures from 856776e and
draws those Calendar and Sensor list changes with the released libraries.

The baseline is not a stored folder, because pictures depend on the platform and on
libraries such as Pillow. The job `legacy-dashboards` of `integration.yml` draws it in
every run, beside this Studio with the development libraries. To repeat that with the
checkouts beside this one, on Linux or Windows, `git worktree add` the approved revision
at `build/approved` and follow the steps of the job.
"""

from typing import Final

# The Studio commit whose code and fixtures draw the baseline. It changes only together
# with a reviewed, intended change of legacy pictures, as described above.
APPROVED_STUDIO: Final = "936fa593b2730e2a20d6d860578465587b78dd1f"
APPROVED_RENDERER: Final = "0.5.19"
APPROVED_LAYOUT: Final = "0.1.1"
