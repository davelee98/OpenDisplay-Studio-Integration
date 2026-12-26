"""The picture of a short message: its text as large as it fits, and nothing else."""

from __future__ import annotations

import itertools
import threading
from typing import TYPE_CHECKING, Any, Final

import pytest
from odl_renderer import (  # type: ignore[import-untyped]
    FontManager,
    TextMetrics,
    measure_text,
)

from custom_components.opendisplay_studio import message_picture
from custom_components.opendisplay_studio.const import DOMAIN
from custom_components.opendisplay_studio.exact_text import TextFitter
from custom_components.opendisplay_studio.margins import NO_MARGINS, Margins
from custom_components.opendisplay_studio.message_picture import (
    SMALLEST_SIZE,
    async_draw_message,
    message_box,
    message_element,
    message_text,
)
from custom_components.opendisplay_studio.rendering import OdlRenderService
from custom_components.opendisplay_studio.validation import DashboardValidationError

from .test_display_margins import hide, turned_display
from .test_orientation_card import BLACK, WHITE, ink_box, picture
from .test_rotation import use_services
from .test_send_dashboard import LANDSCAPE, SMALL, add_display, save

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant
    from PIL import Image

    from custom_components.opendisplay_studio import OpenDisplayStudioData
    from custom_components.opendisplay_studio.odl import Box

SMALL_UPRIGHT: Final = (128, 296)
LARGE: Final = (1600, 1200)
SIZES: Final = [SMALL, SMALL_UPRIGHT, LANDSCAPE, LARGE]
SHORT: Final = {
    "one-letter": "A",
    "words": "Pizza is ready",
    "three-lines": "Milk\nBread\nApples",
    "polish": "Żółć gęślą jaźń",
    "german": "Tür schließen, Öl prüfen",
    # The font has no Arabic letters. It draws a box for each, as in a dashboard.
    "arabic": "العشاء جاهز",
    "emoji": "Pizza 🍕 now",
    # Characters that other fonts leave empty have a box here, so they can be seen.
    "braille-blank": "\u2800",
    "hangul-fillers": "\u3164\u115f",
    "lone-accent": "\u0301",
    "lone-selector": "\ufe0f",
}
REFUSED: Final = "^message must (be a string|contain 1-500 characters)$"
LONG_WORD: Final = "Donaudampfschifffahrtsgesellschaft"
SENTENCES: Final = ("The bins go out tonight, and please feed the cat. " * 11)[:500]


def measured(element: dict[str, Any], **changes: Any) -> TextMetrics:
    """Return the lines and the size of a text, as the renderer itself lays it out."""
    text = {**element, **changes}
    font = FontManager([]).get_font("ppb.ttf", text["size"])
    return measure_text(
        text["value"],
        font,
        text.get("max_width"),
        max_lines=text.get("max_lines"),
        exact_layout=True,
    )


def lines_of(element: dict[str, Any]) -> list[str]:
    return list(measured(element).lines)


def is_inside(element: dict[str, Any], box: Box, **changes: Any) -> bool:
    metrics = measured(element, **changes)
    return bool(metrics.width <= box.width and metrics.height <= box.height)


async def drawn(
    hass: HomeAssistant, element: dict[str, Any], size: tuple[int, int]
) -> Image.Image:
    result = await hass.data[DOMAIN].renderer.async_render(
        width=size[0],
        height=size[1],
        elements=[element],
        background="white",
        accent_color="black",
    )
    return picture(result.png)


def check_ink(image: Image.Image, box: Box) -> None:
    """Check that the picture is black on white, with all of the black in the box."""
    assert {color for _count, color in image.getcolors() or []} == {BLACK, WHITE}
    left, top, right, bottom = ink_box(image)
    assert min(left - box.x, top - box.y) >= 0
    assert min(box.right - right, box.bottom - bottom) >= 0


class TestTheText:
    @pytest.mark.parametrize(
        ("typed", "expected"),
        [
            ("  Pizza is ready \n", "Pizza is ready"),
            ("Milk\r\nBread\rApples\u2028Tea", "Milk\nBread\nApples\nTea"),
            ("Milk \n\n  Bread", "Milk\n\nBread"),
            ("Pi\x00zz\x1ba\x07", "Pizza"),
            ("Milk\tBread", "Milk Bread"),
            ("[red]Stop[/red]", "[red]Stop[/red]"),
            ("Żółć 🍕", "Żółć 🍕"),
            ("ب\u200cب \u200e👩\u200d🍳", "ب\u200cب \u200e👩\u200d🍳"),
            (f"  {'a' * 500}  ", "a" * 500),
        ],
    )
    def test_it_is_trimmed_and_has_no_control_characters(
        self, typed: str, expected: str
    ) -> None:
        assert message_text(typed) == expected

    @pytest.mark.parametrize(
        "typed",
        [
            *("", " \n\t ", "\x00", "a" * 501, None, 7),
            # These have no width, so the picture would be empty.
            *("\u200b", "\ufeff", "\u2060", "\u00ad", "\u200e", "\u200b \n\u200d"),
        ],
    )
    def test_one_that_is_empty_or_too_long_is_refused(self, typed: object) -> None:
        with pytest.raises(DashboardValidationError, match=REFUSED):
            message_text(typed)

    def test_a_huge_one_is_refused_before_it_is_read(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        def read(_line: str) -> str:
            pytest.fail("This would stop Home Assistant for a while")

        monkeypatch.setattr(message_picture, "_visible", read)

        with pytest.raises(DashboardValidationError, match=REFUSED):
            message_text("a\n" * 1_000_000)


class TestTheBox:
    def test_it_leaves_some_room_inside_of_what_can_be_seen(self) -> None:
        hidden = Margins(top=40, right=100, bottom=0, left=20)

        box = message_box(LANDSCAPE, hidden)

        # 440 pixels are the shorter side, and 22 are a twentieth of it.
        assert (box.x, box.y) == (20 + 22, 40 + 22)
        assert (box.right, box.bottom) == (800 - 100 - 22, 480 - 22)


class TestTheSize:
    @pytest.mark.parametrize("size", SIZES)
    @pytest.mark.parametrize("message", SHORT.values(), ids=SHORT)
    async def test_it_is_the_largest_that_shows_whole_words(
        self, hass: HomeAssistant, message: str, size: tuple[int, int]
    ) -> None:
        use_services(hass)
        box = message_box(size, NO_MARGINS)

        element = message_element(message, box)

        lines = lines_of(element)
        assert " ".join(lines).split() == message.split()
        assert is_inside(element, box)
        assert not is_inside(element, box, size=element["size"] + 1)
        check_ink(await drawn(hass, element, size), box)

    def test_line_breaks_are_kept(self) -> None:
        element = message_element("Milk\n\nBread", message_box(LANDSCAPE, NO_MARGINS))

        assert lines_of(element) == ["Milk", "", "Bread"]

    @pytest.mark.parametrize("size", SIZES)
    async def test_a_letter_that_starts_early_stays_on_the_display(
        self, hass: HomeAssistant, size: tuple[int, int]
    ) -> None:
        """A "j" begins left of its place, so it reaches into the empty edge."""
        use_services(hass)
        box = message_box(size, NO_MARGINS)

        image = await drawn(hass, message_element("jjjj jjjj", box), size)

        left, _, right, _ = ink_box(image)
        assert left > 0
        assert right <= box.right

    async def test_every_line_is_in_the_middle(self, hass: HomeAssistant) -> None:
        use_services(hass)
        element = message_element("I\nIIIIIII\nI", message_box(LANDSCAPE, NO_MARGINS))

        image = await drawn(hass, element, LANDSCAPE)

        pitch = image.height // 3
        for top in (0, pitch, 2 * pitch):
            left, _, right, _ = ink_box(image.crop((0, top, 800, top + pitch)))
            assert abs(left - (800 - right)) <= element["size"] // 10


class TestWhatDoesNotFit:
    @pytest.mark.parametrize("size", [SMALL, SMALL_UPRIGHT])
    async def test_a_long_text_ends_after_the_last_line_with_room(
        self, hass: HomeAssistant, size: tuple[int, int]
    ) -> None:
        use_services(hass)
        box = message_box(size, NO_MARGINS)

        element = message_element(SENTENCES, box)

        assert element["size"] == SMALLEST_SIZE
        *whole, last = lines_of(element)
        assert last.endswith("...")
        shown = " ".join([*whole, last.removesuffix("...")])
        assert SENTENCES.startswith(shown)
        assert is_inside(element, box)
        assert not is_inside(element, box, max_lines=len(whole) + 2)
        check_ink(await drawn(hass, element, size), box)

    async def test_a_word_that_is_too_long_goes_on_in_the_next_line(
        self, hass: HomeAssistant
    ) -> None:
        use_services(hass)
        box = message_box(SMALL_UPRIGHT, NO_MARGINS)

        element = message_element(f"The {LONG_WORD} calls again", box)

        assert element["size"] == SMALLEST_SIZE
        lines = lines_of(element)
        assert "".join(lines).replace(" ", "") == f"The{LONG_WORD}callsagain"
        assert lines[-1].endswith("calls again")
        # Only a letter without room begins another line.
        for line, following in itertools.pairwise(lines[1:]):
            longer = {**element, "value": line + following[0], "max_width": None}
            assert not is_inside(longer, box)
        assert is_inside(element, box)
        check_ink(await drawn(hass, element, SMALL_UPRIGHT), box)

    @pytest.mark.parametrize("message", ["W" * 500, "a\n" * 249 + "a", "ﷺ" * 60])
    @pytest.mark.parametrize("size", [*SIZES, (64, 64)])
    async def test_nothing_hangs_out_whatever_it_is(
        self, hass: HomeAssistant, message: str, size: tuple[int, int]
    ) -> None:
        use_services(hass)
        box = message_box(size, NO_MARGINS)

        element = message_element(message, box)

        assert element["size"] >= SMALLEST_SIZE
        assert is_inside(element, box)
        check_ink(await drawn(hass, element, size), box)

    def test_what_nobody_sees_of_a_long_word_is_not_measured(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        """Measuring holds one of the two render places."""
        fit = TextFitter.fit
        measured_lengths = []

        def counted(self: TextFitter, element: dict[str, Any], **limits: Any) -> Any:
            measured_lengths.append(len(element["value"]))
            return fit(self, element, **limits)

        monkeypatch.setattr(TextFitter, "fit", counted)
        # Room for one line of three or four letters.
        box = message_box((64, 64), Margins(16, 16, 16, 16))

        element = message_element("abcdefghij" * 50, box)

        assert lines_of(element)[0].endswith("...")
        assert len(lines_of(element)) == element["max_lines"] == 1
        assert len(measured_lengths) < 15
        # The whole text is only measured before it is broken, and to draw it.
        assert sum(length > 20 for length in measured_lengths) == 2

    def test_a_box_that_is_too_small_for_a_letter_is_no_error(self) -> None:
        box = message_box((8, 8), NO_MARGINS)

        assert message_element(SENTENCES, box)["max_lines"] == 1


class TestThePicture:
    @pytest.mark.parametrize("rotation", [0, 90, 180, 270])
    async def test_it_is_upright_and_beside_the_frame(
        self, hass: HomeAssistant, studio: OpenDisplayStudioData, rotation: int
    ) -> None:
        hall = add_display(hass, "Hall")
        await save(studio, **turned_display(rotation, deviceId=hall))
        await hide(studio, hall, top=100, right=30, bottom=10, left=60)
        # What the frame hides for who looks at the message, clockwise from the top.
        steps = rotation // 90
        hidden = Margins(*(100, 30, 10, 60)[steps:], *(100, 30, 10, 60)[:steps])
        canvas = LANDSCAPE if rotation in (0, 180) else (480, 800)

        png = await async_draw_message(hass, hall, SENTENCES, LANDSCAPE)

        sent = picture(png)
        assert sent.size == LANDSCAPE
        left, top, right, bottom = ink_box(sent)
        assert (left > 60, top > 100, right < 770, bottom < 470) == (True,) * 4
        seen = sent.rotate(rotation, expand=True)
        box = message_box(canvas, hidden)
        check_ink(seen, box)
        element = message_element(SENTENCES, box)
        assert seen.tobytes() == (await drawn(hass, element, canvas)).tobytes()

    @pytest.mark.usefixtures("studio")
    async def test_markup_is_plain_text(self, hass: HomeAssistant) -> None:
        hall = add_display(hass, "Hall")
        message = "[red]Stop[/red]"

        sent = picture(await async_draw_message(hass, hall, message, LANDSCAPE))

        box = message_box(LANDSCAPE, NO_MARGINS)
        check_ink(sent, box)
        assert lines_of(message_element(message, box)) == [message]

    async def test_fitting_the_text_takes_one_of_the_render_places(
        self,
        hass: HomeAssistant,
        studio: OpenDisplayStudioData,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        hall = add_display(hass, "Hall")
        studio.renderer = OdlRenderService(studio.renderer._session, concurrency=1)
        fit = message_picture.message_element
        seen = []

        def watched(message: str, box: Box) -> dict[str, Any]:
            is_main = threading.current_thread() is threading.main_thread()
            seen.append((studio.renderer._semaphore.locked(), is_main))
            return fit(message, box)

        monkeypatch.setattr(message_picture, "message_element", watched)

        await async_draw_message(hass, hall, "Pizza is ready", LANDSCAPE)

        assert seen == [(True, False)]
