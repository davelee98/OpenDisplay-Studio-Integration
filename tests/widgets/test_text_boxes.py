"""The position of a repeated label matters every time it appears."""

from tests.widgets.text_boxes import outside, overlapping


def test_an_earlier_copy_of_a_label_can_be_cut_off_and_cover_another_label() -> None:
    label = {"type": "text", "value": "+1", "size": 12, "y": 0}
    elements = [{**label, "x": x} for x in (-4, 0, 60)]

    assert outside(elements, (100, 25)) == ["+1"]
    assert overlapping(elements) == [("+1", "+1")]
