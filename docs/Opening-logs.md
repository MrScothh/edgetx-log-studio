# Opening logs

## Ways to open

- **Drag & drop** one or more `.csv` files anywhere on the window.
- **Open** button (top left): pick one or more files.
- **Logs on the SD card** page: after [importing the radio's SD card](Aircraft-profiles.md#import-from-the-radios-sd-card), every model lists its logs, newest first; click one to open it.
- **Open with** or the **command line** (Windows app): the `.csv` files given to the app open at start-up.

Other files are ignored. Each log opens in its own tab, named after the file; close it with its ×. Drag a tab to move it, or give it focus and press **Ctrl+Shift+Left/Right**. Switching tab keeps the page you are on.

## The log header

At the top of every log page:

- the aircraft picture and name from its [profile](Aircraft-profiles.md) (without one, the model name from the file name), and an **INAV** or **Betaflight** badge when the profile or the flight mode texts tell the firmware;
- date and time of the first row (radios with a clock), duration, number of rows, file name;
- the **profile** picker: the profile this log uses, or *No profile*. A choice made here is [remembered for this log](Aircraft-profiles.md#profile-remembered-per-log);
- the **part** picker, when the log has more than one part.

Under the header, the [flight mode strip](Flight-pages.md#on-every-page).

## Parts

When logging stops and starts again in the same file (*One log per day* on the radio, or a radio without a clock), the pause splits the log into parts. A pause is a gap longer than five logging intervals, and at least 3 s; a jump of the radio clock (backwards, or more than 10 minutes forwards) also starts a new part. A log with several parts opens on the longest one; the part picker shows another part or the *Whole log*. The summary, the charts and the map follow the selected part.

## What is read

- EdgeTX and OpenTX SD card logs (`.csv`), with `Date` and `Time` columns, or only `Time` (10 ms ticks) on radios without a clock.
- Column names and units from the header (`RxBt(V)`, `Alt(m)`), the GPS position, switch positions, the logical switches `L1` to `L64`, the output channels, the radio battery. See [Radio logging setup](Radio-logging-setup.md#what-is-in-a-row).
- **Rows without telemetry** (link lost, receiver off, sensor not received yet), which the radio writes as zeros, count as missing, not as 0. When only the link statistics arrive, the link figures are kept and the flight controller's sensors are left out.
- Two sensors with the same name are both kept; the second one is `Alt#2` in the [Explorer](Explorer.md).

A file that is not a radio log is refused with a message, for example *not an EdgeTX log: no Time column*.
