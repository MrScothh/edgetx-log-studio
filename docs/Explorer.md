# Explorer

Any numeric column of the log on one chart, as the radio wrote it.

- The list on the left has every column with data, with its unit; *constant* marks one that never changes. **Filter columns** narrows the list.
- Tick a column to add it to the chart, untick it to remove it. The chart starts with `RxBt`, `Alt` and `RQly` when the log has them.
- All the columns share one vertical axis: pick columns with similar ranges, or hide one by clicking it in the legend.
- The chart has the flight mode bands, the shared zoom and cursor, and the PNG and CSV exports of every chart (see [Flight pages](Flight-pages.md#on-every-page)).
- The selection starts again when you leave the page.

Values are as logged: attitude in radians, sticks and pots from -1024 to 1024, channels in µs, rows without telemetry left empty. A second sensor with the same name is listed as `Alt#2`. The flight mode (a text column), the GPS position and the logical switches are not listed: they are on the strip, the [GPS & altitude](Flight-pages.md#gps--altitude) page and the [Sticks & switches](Radio-pages.md#sticks--switches) page.
