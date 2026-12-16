# Radio logging setup

EdgeTX writes a telemetry log to the SD card while a function **SD Logs** is active, in the model's *Special Functions* or in the radio's *Global Functions* (for every model).

## Turning logging on

1. Open *Special Functions* in the model settings (or *Global Functions* in the radio settings) and add a function.
2. **Trigger**: a switch, for example the arming switch, so that every flight is logged; `ON` logs all the time.
3. Function: **SD Logs**.
4. **Interval**: the logging period, from 0.1 s to 25.5 s (1 s for a new function). A short interval (0.1 to 0.2 s) shows quick changes such as stick moves and attitude; a long one makes smaller files.
5. Check that the function is enabled.

While the function is active the radio writes one row per interval. It does not log while it is connected to a computer over USB.

## Files

Logs go to the `LOGS` folder of the SD card, one file per logging session, named after the model and the date and time it started: `Trainer-2026-01-10-101500.csv`. With **One log per day** (radio settings) a model gets one file per day, `Trainer-2026-01-10.csv`, and every session is appended to it; the pauses between sessions split it into [parts](Opening-logs.md#parts). Radios without a clock write `Trainer.csv` and count the time in 10 ms ticks from power-on.

## What is in a row

| Columns | What |
|---|---|
| `Date`, `Time` | Radio clock (only `Time`, in ticks, on radios without a clock) |
| Telemetry sensors | One column per sensor, with the name and unit set on the radio: `RxBt(V)`, `Alt(m)`, `FM`, `GPS`… |
| `Rud`, `Ele`, `Thr`, `Ail` | Sticks, -1024 to 1024 |
| Pots and sliders | As the radio names them, -1024 to 1024 |
| `SA`, `SB`… | Switch positions: -1, 0, 1 |
| `LSW` | The 64 logical switches, as one hexadecimal number |
| `CH1(us)`… | Every output channel, in µs |
| `TxBat(V)` | Radio battery |

## Telemetry sensors

Only **discovered** sensors are logged. In the model's *Telemetry* page, with the aircraft powered and the link up, press **Discover new** and wait until the list stops growing. Each sensor has a **Logs** option, on by default.

The pages look for the names that EdgeTX gives to CRSF telemetry (ExpressLRS, TBS Crossfire), as sent by INAV or Betaflight:

| Page | Sensors |
|---|---|
| [Radio link](Flight-pages.md#radio-link) | `1RSS`, `2RSS`, `RQly`, `RSNR`, `ANT`, `RFMD`, `TPWR`, `TRSS`, `TQly`, `TSNR` |
| [Power](Flight-pages.md#power) | `RxBt`, `Curr`, `Capa`, `Bat%` |
| [Attitude](Flight-pages.md#attitude) | `Ptch`, `Roll`, `Yaw`, `VSpd` |
| [GPS & altitude](Flight-pages.md#gps--altitude) | `GPS`, `GSpd`, `Alt`, `GAlt`, `Sats`, `Hdg` |
| Flight mode strip, armed time | `FM` |

A sensor renamed on the radio is logged under its new name: the pages no longer find it, but the [Explorer](Explorer.md) shows it. A sensor that is not being received when a row is written is logged as 0 (or empty); EdgeTX Log Studio treats those rows as missing.
