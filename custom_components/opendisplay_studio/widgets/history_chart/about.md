Use **History chart** to compare up to four entities. For a single reading in large type
with a small chart beside it, choose **Sensor chart**.

Choose the first two units in the order you want to read them. The first goes on the left
and the second on the right. A third unit appears only in the legend. The lines are solid,
dashed, dotted and dash-dot in the order you pick the entities, even on a black and white
display. You can set a name and a color for each one.

**Time shown** starts with hours: the last 1 to 168 of them, in Home Assistant’s time zone.
Each value stays level until the next recorded change. A gap means the value was unavailable.
If there is no history yet, check that Home Assistant’s recorder includes the entities you
chose.

For a longer time, choose the last 4 weeks, 3 months, 12 months or 5 years. The chart then
shows the average of each day, of each week for 12 months, or of each month for 5 years, so a
short peak is not visible. A meter, such as energy in kWh, has no average. It shows its
reading at the end of each day, week or month. **Hours to show** has no effect then. The
legend always shows the current value.

These charts use Home Assistant’s long-term statistics, which it keeps for good. Only sensors
with a state class have them. Helpers, such as a number you set yourself, have none, and the
legend says so. A new sensor appears after its first full hour.

If the recorder stops answering, a clock warns you when the chart uses earlier data.
Each affected line stops at the last successful read or an earlier outage.

Both scales adjust to the data. Set either limit to extend them, for example down to zero.
Values beyond the limits remain visible.
