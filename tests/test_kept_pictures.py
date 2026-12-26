"""Studio keeps the pictures of the last sends in memory, up to a limit."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, Any

import pytest

from custom_components.opendisplay_studio import kept_pictures
from custom_components.opendisplay_studio.devices import png_digest
from custom_components.opendisplay_studio.kept_pictures import (
    KeptPicture,
    KeptPictures,
)
from custom_components.opendisplay_studio.send_history import Cause, LoggedSend
from custom_components.opendisplay_studio.send_log import SendLog

if TYPE_CHECKING:
    from collections.abc import Callable

    from freezegun.api import FrozenDateTimeFactory

    from custom_components.opendisplay_studio.send_history import Result

TEN = datetime(2026, 12, 24, 10, tzinfo=UTC)
LIMIT = 100


def picture(content: str, size: int) -> KeptPicture:
    png = content.encode().ljust(size, b".")
    return KeptPicture(png, png_digest(png), {}, (296, 128), rotation=0, at=TEN)


class Shelf:
    """The log and the pictures of two displays, with a clock."""

    def __init__(self, clock: FrozenDateTimeFactory) -> None:
        self.clock = clock
        self.log = SendLog(lambda: None)
        self.pictures = KeptPictures(self.log)

    def begin(
        self, content: str, size: int = 10, display: str = "hall", name: str = "x"
    ) -> LoggedSend:
        self.clock.tick(timedelta(minutes=1))
        send = self.log.begin(display, Cause("person"), name, name)
        self.pictures.keep(send, picture(content, size))
        return send

    def send(
        self,
        content: str,
        size: int = 10,
        display: str = "hall",
        result: Result = "unconfirmed",
    ) -> LoggedSend:
        send = self.begin(content, size, display)
        self.log.end(send, result)
        return send

    def queue(self, content: str, size: int = 10) -> LoggedSend:
        """Hand over a picture for the display in the hall, which sleeps."""
        send = self.begin(content, size)
        send.result = "queued"
        self.log.tell("hall")
        return send

    def arrive(self, send: LoggedSend) -> None:
        send.result = "sending"
        self.log.end(send, "delivered")

    def fail(self, name: str, display: str = "hall") -> LoggedSend:
        """Let a dashboard fail that was never drawn."""
        self.clock.tick(timedelta(minutes=1))
        send = self.log.begin(display, Cause("person"), name, name)
        self.log.end(send, "failed", "render_failed")
        return send


@pytest.fixture
def shelf(freezer: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch) -> Shelf:
    monkeypatch.setattr(kept_pictures, "MAX_BYTES", LIMIT)
    freezer.move_to(TEN)
    return Shelf(freezer)


class TestTheLimit:
    def test_the_oldest_go_first(self, shelf: Shelf) -> None:
        a, b, c = (shelf.send(name, 40) for name in "abc")

        assert [send.picture for send in (a, b, c)] == ["no_room", "kept", "kept"]
        assert shelf.pictures.usage() == (2, 80)

    def test_the_last_confirmed_one_of_a_quiet_display_stays(
        self, shelf: Shelf
    ) -> None:
        quiet = shelf.send("quiet", 40, "kitchen", "delivered")
        photos = [
            shelf.send(f"photo {number}", 50, result="delivered")
            for number in range(100)
        ]

        assert quiet.picture == "kept"
        assert photos[-1].picture == "kept"
        assert {photo.picture for photo in photos[:-1]} == {"no_room"}

    def test_one_that_waits_goes_after_those_that_ended(self, shelf: Shelf) -> None:
        waits = shelf.queue("waits", 40)
        ended = shelf.send("ended", 40, "kitchen")
        shelf.send("newest", 40, "kitchen")

        assert waits.picture == "kept"
        assert ended.picture == "no_room"

    def test_a_new_one_never_drives_out_a_confirmed_one(self, shelf: Shelf) -> None:
        confirmed = shelf.send("confirmed", 90, "kitchen", "delivered")
        new = shelf.queue("new", 20)

        assert (confirmed.picture, new.picture) == ("kept", "no_room")

    def test_a_new_one_takes_the_place_of_the_confirmed_one_once_it_arrives(
        self, shelf: Shelf
    ) -> None:
        shelf.send("other", 40, "kitchen", "delivered")
        old = shelf.send("old", 50, result="delivered")

        failed = shelf.begin("failed", 50)
        assert (old.picture, failed.picture) == ("kept", "kept")
        shelf.log.end(failed, "failed", "upload_failed")
        assert (old.picture, failed.picture) == ("kept", "no_room")

        new = shelf.send("new", 50, result="delivered")
        assert (old.picture, new.picture) == ("no_room", "kept")

    def test_equal_pictures_count_once(self, shelf: Shelf) -> None:
        first = shelf.send("same", 60)
        others = [shelf.send("same", 60, display) for display in ("hall", "kitchen")]
        small = shelf.send("small", 40)

        assert {s.picture for s in (first, *others, small)} == {"kept"}
        assert shelf.pictures.usage() == (2, 100)
        assert first.kept
        for other in others:
            assert other.kept
            assert other.kept.png is first.kept.png

    def test_one_that_is_larger_than_the_limit(self, shelf: Shelf) -> None:
        small = shelf.send("small")
        large = shelf.send("large", LIMIT + 1)

        assert (small.picture, large.picture) == ("kept", "no_room")

    def test_whoever_shows_the_sends_hears_of_one_that_goes(self, shelf: Shelf) -> None:
        shelf.send("a", 60, "kitchen")
        told: list[str] = []
        shelf.log.async_listen(told.append)

        shelf.send("b", 60)

        assert "kitchen" in told

    def test_it_goes_with_its_entry(self, shelf: Shelf) -> None:
        shelf.send("a", result="delivered")
        shelf.send("b", display="kitchen")
        shelf.log.forget("hall")
        assert shelf.pictures.usage() == (1, 10)

        shelf.log.withdraw(shelf.begin("c"))
        for number in range(20):
            shelf.fail(f"dashboard {number}", "kitchen")

        assert shelf.pictures.usage() == (0, 0)

    def test_an_error_disturbs_no_send(
        self, shelf: Shelf, caplog: pytest.LogCaptureFixture
    ) -> None:
        send = shelf.begin("a")
        broken: Any = None

        shelf.pictures.keep(send, broken)

        assert "Could not note" in caplog.text

    def test_no_picture_is_in_a_text_for_the_log(self, shelf: Shelf) -> None:
        assert "private" not in repr(shelf.send("private"))
        assert "private" not in repr(picture("private", 10))


class TestTheLastConfirmed:
    def test_there_is_none_at_first(self, shelf: Shelf) -> None:
        shelf.send("a")

        assert shelf.pictures.last_confirmed("hall") is None
        assert shelf.pictures.last_confirmed("kitchen") is None

    def test_twenty_failures_do_not_push_it_out(self, shelf: Shelf) -> None:
        shelf.send("old", result="delivered")
        confirmed = shelf.send("new", result="delivered")
        for number in range(25):
            shelf.fail(f"dashboard {number}")

        sends = shelf.log.sends("hall")
        assert len(sends) == 20
        assert sends[-1] is confirmed
        assert shelf.pictures.last_confirmed("hall") is confirmed
        assert confirmed.picture == "kept"

    def test_nor_does_one_that_begins(self, shelf: Shelf) -> None:
        confirmed = shelf.send("a", result="delivered")
        for number in range(19):
            shelf.fail(f"dashboard {number}")
        begun = shelf.begin("b")

        sends = shelf.log.sends("hall")
        assert len(sends) == 20
        assert (sends[0], sends[-1]) == (begun, confirmed)

    def test_the_last_that_arrived_and_not_the_last_that_began(
        self, shelf: Shelf
    ) -> None:
        waits = shelf.queue("waits")
        shelf.send("faster", result="delivered")
        shelf.clock.tick(timedelta(minutes=1))
        shelf.arrive(waits)
        assert shelf.pictures.last_confirmed("hall") is waits

        # The clock went back.
        shelf.clock.move_to(TEN)
        latest = shelf.send("latest", result="delivered")
        assert shelf.pictures.last_confirmed("hall") is latest

    def test_one_that_arrives_after_it_left_the_list(self, shelf: Shelf) -> None:
        waits = shelf.queue("waits")
        for number in range(25):
            shelf.fail(f"dashboard {number}")
        assert waits not in shelf.log.sends("hall")

        shelf.arrive(waits)

        assert shelf.log.sends("hall")[-1] is waits
        assert len(shelf.log.sends("hall")) == 20

    def test_it_is_known_after_a_restart(self, shelf: Shelf) -> None:
        shelf.send("a", result="delivered")
        confirmed = shelf.send("b", result="delivered")
        shelf.fail("x")
        stored = shelf.log.sends("hall")[::-1]

        restarted = SendLog(lambda: None)
        restarted.restore("hall", stored)

        assert KeptPictures(restarted).last_confirmed("hall") is confirmed


@pytest.mark.parametrize(
    ("result", "reason", "expected"),
    [
        ("delivered", None, "restarted"),
        ("unconfirmed", None, "restarted"),
        ("unchanged", None, "restarted"),
        ("replaced", None, "restarted"),
        ("dropped", "lost", "restarted"),
        ("failed", "display_failed", "restarted"),
        ("failed", "home_assistant_stopped", "restarted"),
        ("failed", "render_failed", None),
        ("failed", "dashboard_draft", None),
        ("failed", "display_size", None),
        ("failed", "display_changed", None),
        ("failed", "display_unavailable", None),
        ("paused", None, None),
        ("cancelled", None, None),
    ],
)
def test_what_a_restart_leaves(
    result: Result, reason: str | None, expected: str | None
) -> None:
    send = LoggedSend("hall", TEN, Cause("person"), result=result, reason=reason)
    send.ended_at = TEN
    log = SendLog(lambda: None)

    log.restore("hall", [send])

    assert send.picture == expected


def test_the_last_of_several_in_a_row_has_the_picture(shelf: Shelf) -> None:
    first = shelf.send("a", result="failed")
    shelf.send("b", result="failed")

    [joined] = shelf.log.sends("hall")

    assert (joined.id, joined.count) == (first.id, 2)
    assert joined.kept
    assert joined.kept.png.startswith(b"b")


def test_a_resend_is_never_put_together_with_another(shelf: Shelf) -> None:
    """The original entry stays as it was, also if both fail in the same way."""

    def fail(kind: Callable[[], Cause]) -> None:
        send = shelf.log.begin("hall", kind(), "x", "X")
        shelf.log.end(send, "failed", "display_failed", "too far")

    causes = [Cause("person"), *[Cause("resent", TEN.isoformat())] * 2, Cause("person")]
    for cause in causes:
        fail(lambda cause=cause: cause)

    sends = shelf.log.sends("hall")
    assert [send.cause for send in sends] == causes[::-1]
    assert {send.count for send in sends} == {1}
