"""Which days a calendar event covers and which events the user wants to leave out."""

from __future__ import annotations

from datetime import date, datetime, timedelta


def last_day_of(start: datetime, end: datetime) -> date:
    """Return the last day covered; an end at midnight belongs to the day before."""
    if end <= start:
        return start.date()
    return (end - timedelta(microseconds=1)).date()


def lines_of(text: str) -> list[str]:
    """Return the lines of a text option that holds one entry per line."""
    return [line.strip() for line in text.splitlines() if line.strip()]


def mentions_any(title: str, description: str, phrases: list[str]) -> bool:
    """Tell whether an event contains one of the phrases, in upper or lower case."""
    haystack = f"{title}\n{description}".lower()
    return any(phrase.lower() in haystack for phrase in phrases)
