Shows the value of one numeric sensor on a half dial. A marker across the arc points
at the value (or, with **Style: arc**, the arc is filled up to it), and the value is
written in the middle, with its unit.

**Scale** sets the lowest and the highest value the dial shows. A value beyond either end
is drawn at that end.

**Ranges** color the arc, as many as you want. Add one for each color and say where it
starts; it lasts until the next one starts. The first one has no start to give: it begins
at the lowest value. Green, then yellow from 40 and red from 80 is the usual load of a
processor; on a scale from 0 to 1 the same ranges start at 0.4 and 0.8. Leave out the
first range and the arc has no color before the second one starts. The colors are those
of your display. A filled arc takes the color of each range it passes.

The ticks are one for every tenth of the scale, and under the ends of the arc are the
lowest and the highest value. In a small frame the ticks and then the limits and the name
are left out, so the dial itself is as big as it can be.

**Attribute** shows an attribute of the entity instead of its state. A thermostat, water heater,
humidifier or weather entity needs one, such as the current humidity, because its state is a word.
