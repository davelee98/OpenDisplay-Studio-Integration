"""Write what `widget_devkit check` found: each problem once, with its places."""

from __future__ import annotations

from collections import defaultdict

from scripts.widget_devkit.check import Finding, Place, Report, Size


def lines_of(report: Report) -> list[str]:
    """
    Return a line for each problem and, below it, its places.

    An error that differs only in its numbers is one problem.
    """
    if not report.problems:
        except_known = ", except known defects" if report.findings else ""
        return [f"  No problems{except_known}."]
    alike: defaultdict[str, list[Finding]] = defaultdict(list)
    for finding in report.problems:
        alike[finding.error or finding.text].append(finding)
    lines = []
    for findings in alike.values():
        most = max(finding.missing for finding in findings)
        amount = f" (up to {most} px)" if most else ""
        lines.append(f"  {findings[0].text}{amount}.")
        places = [finding.place for finding in findings if finding.place]
        lines += [f"    {line}" for line in _places(places, report.sizes)]
    return lines


def _places(places: list[Place], every_size: tuple[Size, ...]) -> list[str]:
    """Return `<state>: <sizes> in <languages>`, with equal languages on one line."""
    languages: defaultdict[tuple[str, Size], list[str]] = defaultdict(list)
    for place in places:
        languages[place.state, place.size].append(place.language)
    sizes: defaultdict[tuple[str, str], list[Size]] = defaultdict(list)
    for (state, size), spoken in languages.items():
        sizes[state, ", ".join(spoken)].append(size)
    return [
        f"{state}: {_sizes(found, every_size)} in {spoken}"
        for (state, spoken), found in sizes.items()
    ]


def _sizes(sizes: list[Size], every_size: tuple[Size, ...]) -> str:
    if len(sizes) == len(every_size):
        return "every size"
    return ", ".join(f"{width} x {height}" for width, height in sizes)
