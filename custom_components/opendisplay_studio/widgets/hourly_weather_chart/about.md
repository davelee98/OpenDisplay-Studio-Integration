Shows how warm the next hours are and when it rains. The curve is the temperature, the bars below
it are the rain, and both have the same hours below each other. The first hour is the one of the
last refresh of the display, and the first hour of a new day has the name of that day.

**Rain** set to Automatic shows the amount, and the chance of rain if the forecast has no amount,
or only amounts of 0 although it may rain. The label beside the bars tells which one it is: `mm`
or `in` for the amount, in the unit of the weather entity, and `%` for the chance. The amount is
what falls during the hour of the bar, with snow counted as water. Few drops give a low bar,
because the scale is never shorter than 1 mm or 0.05 in.

The line below the bars is solid where the forecast knows about rain and dotted where it does not,
so an hour without data does not look dry. **Stays dry** appears only when the forecast knows
about every hour. The curve has a gap where hours are missing. When the forecast has fewer hours
than **Hours to show**, the chart ends with the forecast.

The weather entity needs an hourly forecast. **No hourly forecast** means that it has none: pick
another one, or use **Weather** with the daily forecast. Some services forecast every third hour
only, and then each bar is three hours wide.

The hours are in the time zone of Home Assistant. When the clocks change, one of them is missing
or there twice, as on a clock.
