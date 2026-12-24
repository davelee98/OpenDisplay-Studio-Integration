Use **History chart** to compare up to four entities. For a single reading in large type
with a small chart beside it, choose **Sensor chart**.

Choose the first two units in the order you want to read them. The first goes on the left
and the second on the right. A third unit appears only in the legend. The lines are solid,
dashed, dotted and dash-dot in the order you pick the entities, even on a black and white
display. You can set a name and a color for each one.

The chart shows the last 1 to 168 hours in Home Assistant’s time zone. Each value stays
level until the next recorded change. A gap means the value was unavailable. If there is
no history yet, check that Home Assistant’s recorder includes the entities you chose.
If the recorder stops answering, a clock warns you when the chart uses earlier data.
Each affected line stops at the last successful read or an earlier outage.

Both scales adjust to the data. Set either limit to extend them, for example down to zero.
Values beyond the limits remain visible.
