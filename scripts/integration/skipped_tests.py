"""
Fail when a test was skipped, because that would look like a pass.

Some tests skip themselves when the installed libraries lack something they need. With
the development libraries nothing may be missing.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from xml.etree import ElementTree as ET


def skipped_tests(results: Path) -> list[str]:
    """Return the skipped tests of a JUnit file, each with its reason."""
    cases = ET.parse(results).getroot().iter("testcase")  # noqa: S314 - our own file
    return [
        f"{case.get('classname')}.{case.get('name')}: {skipped.get('message')}"
        for case in cases
        for skipped in case.iter("skipped")
    ]


def main(arguments: list[str] | None = None) -> int:
    """Check the results named on the command line."""
    parser = argparse.ArgumentParser(prog="integration.skipped_tests")
    parser.add_argument("results", type=Path, help="JUnit file written by pytest")
    skipped = skipped_tests(parser.parse_args(arguments).results)
    if skipped:
        sys.stderr.write("\n".join([f"{len(skipped)} tests were skipped:", *skipped]))
        sys.stderr.write("\n")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
