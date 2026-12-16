# FAQ

**Is this an official EdgeTX tool?**
No. It is an independent viewer for the logs that EdgeTX and OpenTX radios write. It reads files only; it never connects to the radio or the aircraft.

**Which flight controllers?**
Any that sends telemetry to the radio: the log is the radio's, not the flight controller's. INAV and Betaflight get more: the armed time from their flight mode text, mode names on the channels from their `diff all`, a firmware badge.

**The Radio link page says "This log has none of these sensors".**
It charts the CRSF link sensors (ExpressLRS, TBS Crossfire). Other receivers name theirs differently; open them in the [Explorer](Explorer.md).

**A chart I expected is missing.**
The sensor was not discovered on the radio, or was renamed: see [Radio logging setup](Radio-logging-setup.md#telemetry-sensors). A sensor that never changes during the log (a current sensor reading 0 A) is left out.

**The map says there is no GPS position.**
The GPS had no fix in that part of the log, or the GPS sensor was not discovered on the radio. A position of 0, 0 counts as none.

**The armed time or the lowest cell is missing.**
Armed time needs the flight mode (`FM`) in the log or an `ARM` range in the profile: add the flight controller's [`diff all`](Aircraft-profiles.md#flight-controller-configuration-diff-all). The lowest cell needs a `Cell` column or the profile's [battery cells](Aircraft-profiles.md#battery-cells).

**The lines break in the middle of a flight.**
Rows without telemetry (link lost, receiver off) count as missing, so the lines break there instead of dropping to 0.

**The log opens on "Part 2".**
The file holds several logging sessions (see [Parts](Opening-logs.md#parts)) and opens on the longest one. Pick *Whole log* or another part in the header.

**The log does not open with its profile.**
The model name in the file name must match the profile's radio model name. Pick the profile in the log header: the choice is remembered for that log, also after renaming the file.

**"Could not save the profiles: the profile storage is full".**
Profiles, pictures included, live in the local storage of the browser or the app, which holds a few megabytes. Delete the profiles you no longer need.

**The SD card import found no models.**
Pick the root of the card (the folder with `MODELS`, `IMAGES` and `LOGS`), not one of its folders. Only EdgeTX model files (`model*.yml`) are read.

**The web app does not update.**
Reload the page; a new version is installed on the next load. In the installed web app, close and reopen the window.

**Where are my settings stored?**
In the browser's local storage (web app, single file) or the app's WebView profile (Windows app): profiles, the profile picked for each log, theme, basemap.

**How do I report a bug?**
[Open an issue](https://github.com/MrScothh/edgetx-log-studio/issues/new/choose). Please read [Privacy](Privacy.md) before attaching a log.
