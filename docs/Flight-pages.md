# Flight pages

The pages of the *Flight* group. Each one shows only the charts whose sensors are in the log; a series that never changes (a current sensor stuck at 0, ground speed without a GPS fix) is left out of its chart. Figures and charts follow the part selected in the [log header](Opening-logs.md#the-log-header). Sensor names are the ones EdgeTX gives to CRSF telemetry; see [Radio logging setup](Radio-logging-setup.md#telemetry-sensors).

## On every page

- **Flight mode strip**: pinned under the log header, the flight mode the flight controller sent (the `FM` sensor), one colour per mode, lined up with the time axis of the charts. With the strip shown, the charts go one per row, so each instant sits under the strip. On [Sticks & switches](Radio-pages.md#sticks--switches) the flight mode is among the switches instead. The same colours are drawn behind every chart and along the GPS track.
- **Zoom**: drag across a chart or the strip; Ctrl+wheel (or Shift+wheel) zooms around the cursor; double-click, or the reset button in the chart's corner, shows the whole part again. The plain wheel scrolls the page. The zoom is shared by every chart of the log, on every page.
- **Cursor**: the same instant on every chart, the strip and the map. It stops on every logged row, and the legend shows the values under it. Click a legend entry to hide or show that series.
- **Export**: the corner buttons of a chart save it as **PNG** or export the plotted data of the zoomed range as **CSV**.

## Overview

- **Summary**: duration, armed time, maximum altitude, maximum ground speed, maximum climb and sink, lowest battery voltage, lowest cell (red below 3.5 V), maximum current, used capacity, lowest link quality (red below 50 %), weakest RSSI, satellites (red at 0, with a note when the GPS never saw one), distance flown along the GPS track, furthest distance from the first position. A figure the log has no data for, or whose sensor never moved, is left out.
- **Charts**: altitude (baro and GPS), battery (pack and cell), link quality (uplink and downlink), throttle stick and ground speed.

**Armed time** comes from the flight mode text: INAV sends `OK`, `WAIT` or `!ERR` instead of a mode while disarmed, Betaflight adds `*`, `!` or `?` to the mode (`!FS!`, failsafe, counts as armed). Rows without a mode (link lost) take the `ARM` range of the profile's [`diff all`](Aircraft-profiles.md#flight-controller-configuration-diff-all) when there is one, otherwise the last known state until a logging pause. For other firmware the `ARM` range comes first, since its mode text may not say.

## Radio link

The link statistics of a CRSF link (ExpressLRS, TBS Crossfire):

- **Uplink RSSI** of both receiver antennas (`1RSS`, `2RSS`, dBm);
- **Link quality**, uplink and downlink (`RQly`, `TQly`, %);
- **Signal to noise**, uplink and downlink (`RSNR`, `TSNR`, dB);
- **Downlink RSSI** at the radio (`TRSS`, dBm);
- **Transmit power and packet rate**: TX power (`TPWR`, mW), RF mode (`RFMD`), active antenna (`ANT`).

Other receivers name their link sensors differently: their columns are in the [Explorer](Explorer.md).

## Power

- **Battery voltage** (`RxBt`; over CRSF, the pack voltage the flight controller sends).
- **Cell voltage**: from a `Cell` column when the log has one, otherwise the pack voltage divided by the profile's [battery cells](Aircraft-profiles.md#battery-cells).
- **Current** (`Curr`), **used capacity** (`Capa`, mAh) and **remaining charge** (`Bat%`).
- **Radio battery** (`TxBat`).

## Attitude

- **Roll**, **pitch** and **yaw** (`Roll`, `Ptch`, `Yaw`) in degrees. EdgeTX logs the CRSF attitude in radians; the page converts it.
- **Vertical speed** (`VSpd`, m/s).

## GPS & altitude

- **GPS track** on a map, coloured by flight mode, with the start (green) and the end (red). Moving the mouse along the track moves the cursor on every chart; moving it over a chart shows the aircraft on the map, turned to its heading, with the time, the flight mode and the altitude.
- Basemap **Offline** (track only, nothing downloaded) or **Satellite** (Esri World Imagery, opt-in: downloading the tiles tells the provider which area you are looking at). The choice is remembered. Ctrl+wheel zooms the map, the plain wheel scrolls the page, the fit button shows the whole track.
- **Ground speed** (`GSpd`, km/h), **altitude** (baro `Alt` and GPS `GAlt`), **satellites** (`Sats`), **heading** (`Hdg`).

Without a `GPS` column the page says so. When the column is there but has no position in the selected part (no fix, or the GPS sensor not discovered on the radio), the map says that instead.
