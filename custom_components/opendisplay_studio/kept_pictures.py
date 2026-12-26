"""
The pictures of the last sends, so that they can be seen and sent again.

They can show private things. So Studio has them only in memory and never writes them to
a file or a log, and they are gone after a restart of Home Assistant. If the user turns
on the debug log of Home Assistant's WebSocket, that has all answers, also these
pictures.
"""

from __future__ import annotations

from dataclasses import dataclass, field, replace
from typing import TYPE_CHECKING, Final

from .send_log import harmless

if TYPE_CHECKING:
    from collections.abc import Mapping
    from datetime import datetime

    from .send_history import LoggedSend
    from .send_log import SendLog

# For all displays together, without those that are being uploaded: an upload has its
# picture in memory anyway. A dashboard of texts takes 10 to 30 KB, a photo that fills
# a large display some MB.
MAX_BYTES: Final = 16 * 1024 * 1024


@dataclass(frozen=True, slots=True)
class KeptPicture:
    """A picture as it was sent, and all that another send of it needs."""

    # Never in the text of an error.
    png: bytes = field(repr=False)
    digest: str
    # What the dashboard chose for the upload, as far as OpenDisplay offered it then.
    settings: Mapping[str, str]
    # What filled the display then, None if that is not known.
    size: tuple[int, int] | None
    # How far the dashboard turned it. Whoever shows it turns it back.
    rotation: int
    # When it was sent for the first time.
    at: datetime


class KeptPictures:
    """
    Gives the sends in the log their pictures, and takes them away for want of room.

    A picture belongs to its send, so it goes when that leaves the log.
    """

    def __init__(self, log: SendLog) -> None:
        """Keep nothing yet."""
        self._log = log
        log.async_listen(self._make_room)

    @harmless
    def keep(self, send: LoggedSend, picture: KeptPicture) -> None:
        """Keep the picture of a send that begins now. Once that ends it needs room."""
        same = next(
            (kept for kept in self._all() if kept.digest == picture.digest), picture
        )
        send.kept = replace(picture, png=same.png)

    def last_confirmed(self, device_id: str) -> LoggedSend | None:
        """
        Return the last send that is known to have arrived, perhaps without a picture.

        OpenDisplay as it comes with Home Assistant never tells, so there is none.
        """
        return self._log.last_confirmed(device_id)

    def usage(self) -> tuple[int, int]:
        """Return how many different pictures are kept, and their bytes."""
        sizes = {kept.digest: len(kept.png) for kept in self._all()}
        return len(sizes), sum(sizes.values())

    def _all(self) -> list[KeptPicture]:
        return [send.kept for send in self._log.all_sends() if send.kept is not None]

    def _make_room(self, _changed_id: str) -> None:
        """Take pictures away until the others fit, the least important ones first."""
        sends = [
            send
            for send in self._log.all_sends()
            if send.kept is not None and send.result != "sending"
        ]
        room = MAX_BYTES
        counted: set[str] = set()
        poorer: set[str] = set()
        for send in sorted(sends, key=self._importance, reverse=True):
            if send.kept is None or send.kept.digest in counted:
                continue
            size = len(send.kept.png)
            if size <= room:
                room -= size
                counted.add(send.kept.digest)
            else:
                send.kept = None
                send.lost_picture = "no_room"
                poorer.add(send.device_id)
        for device_id in poorer:
            self._log.tell(device_id)

    def _importance(self, send: LoggedSend) -> tuple[int, datetime]:
        """
        Return what decides which picture goes first: the lowest one.

        What each display got last goes last: the last confirmed one, and one that was
        handed over since. One that waits for its display may become that. Otherwise the
        oldest goes first.
        """
        if send in (
            self.last_confirmed(send.device_id),
            self._log.last_handed_over(send.device_id),
        ):
            rank = 2
        else:
            rank = 1 if send.is_open else 0
        return rank, send.ended_at or send.at
