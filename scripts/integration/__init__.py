"""
What the workflow `integration.yml` does beyond calling the usual checks.

It tests Studio with wheels built from development revisions of `odl-layout` and
`odl-renderer`. Each module is one command, in the order the workflow runs them. The
second, the third and the last one need more options, which `--help` lists:

    python -m scripts.integration.home_assistant
    python -m scripts.integration.wheels build/wheels --odl-layout PATH ...
    python -m scripts.integration.environment build/environment --wheels build/wheels
    python -m scripts.integration.record build/results --environment build/environment
    python -m scripts.integration.skipped_tests build/results/pytest.xml
    python -m scripts.integration.missing_wheel build/environment build/work ...

They need nothing but Python, so they run before anything is installed. Only the wheel
of `odl-layout` needs Rust, in the version that its `rust-toolchain.toml` names. To
repeat a run on Linux, check out the three revisions from its `build.json` and run the
same commands.
"""
