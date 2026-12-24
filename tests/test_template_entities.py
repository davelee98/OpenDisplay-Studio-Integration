"""The entities of a template are found and replaced as whole ids, never as parts."""

from __future__ import annotations

from typing import TYPE_CHECKING

import jinja2
import pytest
from homeassistant.helpers.template import TemplateEnvironment

from custom_components.opendisplay_studio.template_entities import (
    HOME_FUNCTIONS,
    TemplateReader,
)

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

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
        ("{{ x.states.sensor.hall }} {{ x.labels }}", [], None),
        ("{{ 'Look at the sensor.' }}", [], None),
        # Several whole ids, and more after the first.
        (
            "{{ expand('sensor.hall', ('light.hall')) }}{{ expand(['light.a',]) }}",
            ["sensor.hall", "light.hall", "light.a"],
            "{{ expand('sensor.kitchen', ('light.hall')) }}{{ expand(['light.a',]) }}",
        ),
        (
            "{{ ['sensor.hall', 'light.hall'] | expand | map(attribute='state') }}",
            ["sensor.hall", "light.hall"],
            "{{ ['sensor.kitchen', 'light.hall'] | expand | map(attribute='state') }}",
        ),
        (
            "{{ is_state('sensor.hall', a) or 'sensor.hall' is not has_value }}",
            ["sensor.hall"],
            "{{ is_state('sensor.kitchen', a) or 'sensor.kitchen' is not has_value }}",
        ),
        (
            "{{ not states('sensor.hall') | float(0) | round(1) }}",
            ["sensor.hall"],
            "{{ not states('sensor.kitchen') | float(0) | round(1) }}",
        ),
        (
            "{{ x | select('eq', 1) | map('upper') | map(attribute='labels') }}",
            [],
            None,
        ),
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
        # Everything `states` can do but for a full path or a whole id.
        "{{ states }}",
        "{{ states() }}",
        "{{ states['sensor']['hall'].state }}",
        "{% set s = states.sensor %}{{ s.hall.state }}",
        "{{ states.sensor | selectattr('state', 'eq', 'on') | list | count }}",
        "{{ states | selectattr('domain', 'eq', 'sensor') | list }}",
        "{{ states.sensor.items() }}",
        "{% for s in states.light %}{{ s.name }}{% endfor %}",
        "{% set e = ['sensor', 'hall'] | join('.') %}{{ states(e) }}",
        "{{ states('sen' 'sor.a') }}",
        "{{ states(entity) }}",
        "{{ states(entity_id=entity) }}",
        "{{ states((a, b)) }}",
        # Other functions, filters and tests that get something else than a whole id.
        "{{ entity | states }}",
        "{{ (a or b) | has_value }}",
        "{{ entity is has_value }}",
        "{{ entity is not is_state('on') }}",
        "{{ x[0] | state_attr('unit') }}",
        "{{ expand(entity) }}",
        "{{ closest(52.1, 21.0) }}",
        "{{ device_id('Kitchen lamp') }}",
        "{{ labels() }}",
        "{% set f = is_state %}{{ f(e, 'on') }}",
        "{{ names | map('states') | list }}",
        "{{ names | select('is_state', 'on') | list }}",
        "{{ names | selectattr('id', 'has_value') | list }}",
        "{{ names | map(name) | list }}",
        "{{ names | map('sta' 'tes') | list }}",
        "{{ names | map('sta\\x74es') | list }}",
        # Areas, devices, floors, labels and integrations.
        "{{ area_entities('Kitchen') }}",
        "{{ 'Kitchen' | area_devices }}",
        "{{ floor_entities('ground') }}",
        "{{ label_entities('night') }}",
        "{{ device_entities('0a1b') }}",
        "{{ integration_entities('hue') }}",
        "{{ areas() | list }}",
        "{{ names | map('area_entities') | list }}",
        # What is in another file.
        "{% from 'tools.jinja' import power %}{{ power() }}",
        "{%- import 'tools.jinja' as tools -%}",
        "{% include 'tools.jinja' %}",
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


@pytest.mark.parametrize(
    ("template", "replaced"),
    [
        (
            "{% set s = states %}{{ s('sensor.hall') }}{{ s.sensor.hall.state }}",
            "{% set s = states %}{{ s('sensor.kitchen') }}{{ s.sensor.hall.state }}",
        ),
        (
            "{% set e = 'sensor.hall' %}{{ states(e) }}",
            "{% set e = 'sensor.kitchen' %}{{ states(e) }}",
        ),
        (
            "{{ expand('sensor.hall', others) }}",
            "{{ expand('sensor.kitchen', others) }}",
        ),
        (
            "{{ 'sensor.hall' | device_id | device_entities }}",
            "{{ 'sensor.kitchen' | device_id | device_entities }}",
        ),
        (
            "{{ ['sensor.hall'] | map('states') | list }}",
            "{{ ['sensor.kitchen'] | map('states') | list }}",
        ),
        (
            "{{ states.sensor.hall.state }}{{ states.sensor | count }}",
            "{{ states.sensor.kitchen.state }}{{ states.sensor | count }}",
        ),
    ],
)
def test_a_doubtful_part_beside_a_whole_id_is_unclear(
    template: str, replaced: str
) -> None:
    result = READER.read(template)

    assert result.unclear
    assert result.replaced(CHOICE) == replaced


# Functions, filters and tests Home Assistant adds to Jinja that say nothing about a
# home. A name that is neither here nor in `HOME_FUNCTIONS` is new: it belongs to one.
_NEUTRAL = """
acos add apply as_datetime as_function as_local as_timedelta as_timestamp asin atan
atan2 average base64_decode base64_encode bitwise_and bitwise_or bitwise_xor bool
clamp combine contains cos datetime difference e flatten float from_hex from_json iif
int intersect is_defined is_number list log match max md5 median merge_response min
multiply now ord ordinal pack pi random regex_findall regex_findall_index regex_match
regex_replace regex_search relative_time remap round search set sha1 sha256 sha512
shuffle sin slugify sqrt statistical_mode string_like strptime symmetric_difference
tan tau time_since time_until timedelta timedelta_string timestamp_custom
timestamp_local timestamp_utc to_json today_at tuple typeof union unpack urlencode
utcnow version wrap zip
"""
NEUTRAL_FUNCTIONS = frozenset(_NEUTRAL.split())


async def test_the_functions_are_those_of_home_assistant(hass: HomeAssistant) -> None:
    home, plain = TemplateEnvironment(hass), jinja2.Environment()  # noqa: S701
    names = {
        name
        for kind in ("globals", "filters", "tests")
        for name in getattr(home, kind).keys() - getattr(plain, kind).keys()
    }

    assert names - NEUTRAL_FUNCTIONS == HOME_FUNCTIONS.keys()


def test_line_ends_stay_as_they_are() -> None:
    template = (
        "{# a\r\n#}\r\n{{ states('sensor.hall')\r\n }}\r\n"
        "{{\r\nstates\r\n.sensor.hall }}\rb\n"
    )

    result = READER.read(template)

    assert result.replaced({}) == template
    assert result.replaced(CHOICE) == template.replace("sensor.hall", "sensor.kitchen")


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
