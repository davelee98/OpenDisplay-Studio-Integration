"""The entities of a template are found and replaced as whole ids, never as parts."""

from __future__ import annotations

import pytest

from custom_components.opendisplay_studio.template_entities import TemplateReader

READER = TemplateReader({"my_domain"})
CHOICE = {"sensor.hall": "sensor.kitchen"}


@pytest.mark.parametrize(
    ("template", "found", "replaced"),
    [
        (
            "{{ states('sensor.hall') }}",
            ["sensor.hall"],
            "{{ states('sensor.kitchen') }}",
        ),
        (
            '{{- state_attr("sensor.hall", "unit") -}}\n',
            ["sensor.hall"],
            '{{- state_attr("sensor.kitchen", "unit") -}}\n',
        ),
        (
            "{{ states.sensor.hall.state }}",
            ["sensor.hall"],
            "{{ states.sensor.kitchen.state }}",
        ),
        (
            "{{ states['sensor.hall'].state }}",
            ["sensor.hall"],
            "{{ states['sensor.kitchen'].state }}",
        ),
        (
            "{{ 'sensor.hall' | states }} {{ ('sensor.hall') is has_value }}",
            ["sensor.hall"],
            "{{ 'sensor.kitchen' | states }} {{ ('sensor.kitchen') is has_value }}",
        ),
        (
            "a  {%- for e in ['sensor.hall', 'light.hall'] %}{{ e }}{% endfor %}",
            ["sensor.hall", "light.hall"],
            "a  {%- for e in ['sensor.kitchen', 'light.hall'] %}{{ e }}{% endfor %}",
        ),
        ("{{ states('unknown.thing') }}", ["unknown.thing"], None),
        ("{{ e == 'my_domain.thing' }}", ["my_domain.thing"], None),
        (
            "{{ 'Hall: ' ~ states('sensor.hall') }}",
            ["sensor.hall"],
            "{{ 'Hall: ' ~ states('sensor.kitchen') }}",
        ),
        # A longer id, a text outside the code, a comment and a literal block.
        ("{{ states('sensor.hall_2') }}", ["sensor.hall_2"], None),
        ("{{ states.sensor.hall_2 }}", ["sensor.hall_2"], None),
        ("'sensor.hall' {# 'sensor.hall' #}", [], None),
        ("{% raw %}{{ states('sensor.hall') }}{% endraw %}", [], None),
        # Not entities.
        ("{{ 'example.com' }} {{ '12.5' }} {{ '/local/image.png' }}", [], None),
        ("{{ x.states.sensor.hall }} {{ states.sensor.items() }}", [], None),
        ("{{ states.sensor | list | count }}", [], None),
        ("{{ 'Look at the sensor.' }}", [], None),
    ],
)
def test_whole_ids_are_found_and_replaced(
    template: str, found: list[str], replaced: str | None
) -> None:
    result = READER.read(template)

    assert result.found == found
    assert not result.unclear
    assert result.replaced(CHOICE) == (replaced or template)
    assert result.replaced({}) == template


@pytest.mark.parametrize(
    "template",
    [
        "{{ states('sensor.' ~ name) }}",
        "{{ states('sensor.hall' ~ name) }}",
        "{{ states(('sensor.hall') + name) }}",
        "{{ states('sensor' ~ '.hall') }}",
        "{{ states('sensor.%s' % name) }}",
        "{{ states('sensor.{}'.format(name)) }}",
        "{{ states('sensor.%s' | format(name)) }}",
        "{{ states('sensor.hall' | replace('hall', name)) }}",
        "{{ states(['sensor', name] | join('.')) }}",
        "{{ states(prefix ~ '_power') }}",
        "{{ states('sensor.hall' '_2') }}",
        "{{ states('sensor\\x2ehall') }}",
        "{{ states.sensor[name].state }}",
        "{{ 'sensor.hall,sensor.attic'.split(',') }}",
        "{{ states('sensor.hall' }}{% if",
        "{{ 'open }}",
    ],
)
def test_an_id_made_of_parts_is_unclear_and_stays(template: str) -> None:
    result = READER.read(template)

    assert result.unclear
    assert result.found == []
    assert result.replaced(CHOICE) == template


def test_a_template_can_name_an_entity_and_make_up_another() -> None:
    template = "{{ states('sensor.hall') }} {{ states('sensor.' ~ name) }}"

    result = READER.read(template)

    assert result.unclear
    assert result.replaced(CHOICE) == (
        "{{ states('sensor.kitchen') }} {{ states('sensor.' ~ name) }}"
    )


def test_two_entities_can_change_places() -> None:
    template = "{{ states('sensor.a') }} {{ states . sensor.b }}"

    swapped = READER.read(template).replaced(
        {"sensor.a": "sensor.b", "sensor.b": "sensor.a"}
    )

    assert swapped == "{{ states('sensor.b') }} {{ states .sensor.a }}"


def test_a_name_that_starts_with_a_digit_is_written_as_text() -> None:
    result = READER.read("{{ states.sensor.hall.state }}")

    assert result.replaced({"sensor.hall": "sensor.3d_printer"}) == (
        "{{ states['sensor.3d_printer'].state }}"
    )
