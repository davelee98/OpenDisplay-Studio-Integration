"""
Compare what two versions of the renderer draw for the same fixtures.

Draw every fixture into a folder, once in an environment for each version, then
compare the two folders:

    python -m scripts.render_comparison.render build/old
    python -m scripts.render_comparison.render build/new
    python -m scripts.render_comparison.compare build/old build/new build/report

The report is `report.html`. A folder can be kept and compared again later.
"""
