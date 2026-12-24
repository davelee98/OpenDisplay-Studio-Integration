"""Weather-specific limits of the temperature and rain scales."""

from typing import Final

from custom_components.opendisplay_studio.sdk.charts import round_numbers, round_scale

# The least that the top of the scale stands for, in hundredths of the unit. A few
# drops would look like a flood on a scale that ends at them.
LEAST_RAIN: Final = 100
LEAST_RAIN_IN_INCHES: Final = 5


def temperature_scale(lowest: float, highest: float, most_steps: int) -> list[int]:
    """
    Return the round temperatures to label, with both limits between them.

    There are at least two steps in `most_steps`, because zero may lie between the
    limits. When all temperatures are the same, theirs is in the middle.
    """
    # One degree more or less is no weather change.
    return round_scale(lowest, highest, most_steps, minimum=2)


def rain_scale(largest: float, unit: str) -> float:
    """Return the round amount of rain that the highest bar may reach."""
    least = LEAST_RAIN_IN_INCHES if unit == "in" else LEAST_RAIN
    needed = max(least, largest * 100)
    return next(number for number in round_numbers() if number >= needed) / 100
