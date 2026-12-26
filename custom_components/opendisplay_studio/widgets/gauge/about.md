Shows the value of one numeric sensor on a half dial. A marker across the arc points
at the value (or, with **Style: Filled arc**, the arc is filled up to it), and the value is
written in the middle, with its unit.

**Style: Bar** draws a bar instead, filled up to the value. **Orientation** says how it lies: along
the longer side of the frame unless you choose. A horizontal bar fills to the right, under the name
and the value. A vertical one fills upwards, under the texts or in a wide frame beside them. A sensor
without a number, such as one that is unavailable, has no bar and only says so.

**Scale** sets the lowest and the highest value the dial shows. A value beyond either end
is drawn at that end, and the text still says the true value.

**Ranges** color the arc, as many as you want. Add one for each color and say where it
starts; it lasts until the next one starts. The first one has no start to give: it begins
at the lowest value. Green, then yellow from 40 and red from 80 is the usual load of a
processor; on a scale from 0 to 1 the same ranges start at 0.4 and 0.8. Leave out the
first range and the arc has no color before the second one starts. The colors are those
of your display. A filled arc or a bar takes the color of each range it passes. What a bar fills
before the first range has the color of the text.

On the dial the ticks are one for every tenth of the scale, and under the ends of the arc are the
lowest and the highest value. A bar has no ticks. In a small frame the ticks and the limits and
then the name are left out, so the dial or the bar and its value are as big as they can be. When a
vertical bar leaves no room for a long value in a small frame, the bar lies down.

**Attribute** shows an attribute of the entity instead of its state. A thermostat, water heater,
humidifier or weather entity needs one, such as the current humidity, because its state is a word.
