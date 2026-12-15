# EdgeTX Log Studio

Offline viewer for the telemetry logs that EdgeTX and OpenTX radios write to their SD card. It works with any flight
controller that sends telemetry to the radio (INAV, Betaflight, ArduPilot through a CRSF or other receiver): the log is
the radio's, not the flight controller's.

Everything is read on your computer: nothing is uploaded.

## What it shows

- **Overview**: duration, armed time, altitude, speed, lowest battery and cell, current and used capacity, link quality,
  satellites, distance; altitude, battery, link and throttle charts.
- **Radio link**: RSSI of both antennas, uplink and downlink link quality and SNR, transmit power, packet rate, antenna.
- **Power**: pack and cell voltage, current, used capacity, remaining charge, radio battery.
- **Attitude**: roll, pitch and yaw in degrees, vertical speed.
- **GPS & altitude**: the track on a map (offline, or on satellite imagery if you choose it), ground speed, baro and GPS
  altitude, satellites, heading.
- **Sticks & switches**: sticks, pots and sliders, every switch and the flight mode on one time line, the logical
  switches that changed.
- **Channels**: every output channel that moved, named after the radio model and the flight controller's modes.
- **Explorer**: any column of the log, on one chart.

All charts share the time axis and the cursor: drag to zoom, double-click to reset, Ctrl+wheel to zoom around the
cursor. The cursor stops on every logged row.

The flight mode the flight controller sends also tells when the aircraft was armed (INAV sends OK, WAIT or !ERR while
disarmed; Betaflight adds `*`, `!` or `?` to the mode): the armed time and the armed bands on the charts come from it. A
pause in the log (logging switch off) starts a new part, and a log with several parts can be viewed one part at a time.
Rows the radio wrote without telemetry (link lost, receiver off) count as missing, not as zero.

## Aircraft profiles

Pick the root of the radio's SD card (with the radio connected over USB as a drive) and every model becomes a profile:
its name, its picture from `IMAGES/`, the names of its channels and its flight phases. Its logs are listed on the
"Logs on the SD card" page. A log opens with the profile whose model name starts its file name; a profile picked by
hand in the log's header is remembered for that file, renamed copies included.

Add the flight controller's `diff all` (INAV or Betaflight, saved as text) to a profile to see which mode each channel
drives. Its ARM range fills the armed state where the log has no flight mode (link lost, or a firmware whose mode text
does not say). A battery cell count gives the per-cell voltage when the log has none.

## Build

```
npm install
npm run dev          # in a browser, http://localhost:5174
npm test
npm run build:exe    # Windows installer (Tauri, NSIS) in src-tauri/target/release/bundle/nsis
```

## License

BSD-3-Clause, see [LICENSE](LICENSE).
