# EdgeTX Log Studio

[![CI](https://github.com/MrScothh/edgetx-log-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/MrScothh/edgetx-log-studio/actions/workflows/ci.yml)
[![Web app](https://github.com/MrScothh/edgetx-log-studio/actions/workflows/pages.yml/badge.svg)](https://mrscothh.github.io/edgetx-log-studio/)
[![License: BSD-3-Clause](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](LICENSE)

Offline viewer for the telemetry logs that EdgeTX and OpenTX radios write to their SD card. It works with any flight
controller that sends telemetry to the radio (INAV, Betaflight, ArduPilot through a CRSF or other receiver): the log is
the radio's, not the flight controller's.

Everything is read on your computer: nothing is uploaded.

*Leggi in italiano: [README.it.md](README.it.md)*

## Get it

| | |
|---|---|
| **Windows app** | Installer from the [latest release](https://github.com/MrScothh/edgetx-log-studio/releases/latest) (`EdgeTX-Log-Studio_<version>_x64-setup.exe`). Per-user install (no admin rights), updates itself (signed updates from this repository's releases). |
| **Web app** | **<https://mrscothh.github.io/edgetx-log-studio/>**: install it as an app from the browser; after the first visit it works fully offline. Files you open are read locally in the browser. |
| **Single file** | `EdgeTX-Log-Studio-<version>.html` from the releases: one self-contained file, open it in Chrome or Edge from disk or a USB stick, no network needed. |

How to turn on logging on the radio, and how every page works: see the [documentation](https://github.com/MrScothh/edgetx-log-studio/wiki) (also in [`docs/`](docs/Home.md)).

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
cursor. The cursor stops on every logged row. On every page but Sticks & switches a flight mode strip stays pinned
under the log header, lined up with the charts. Several logs open in tabs, which can be reordered by dragging them or
with Ctrl+Shift+Left/Right.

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

## Development

```
npm ci
npm run dev           # in a browser, http://localhost:5174
npm test
npm run typecheck
npm run build:web     # offline web app (PWA) in dist-web/
npm run build:single  # single HTML file in dist-single/
npm run build:exe     # Windows installer (Tauri, NSIS) in src-tauri/target/release/bundle/nsis
```

The desktop build needs Rust (stable). Unit tests use synthetic logs only: never commit real logs, model files or
`diff all` files. More in [Development](docs/Development.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

### Releases (maintainer)

Desktop updates are signed with a minisign key that is **not** in the repository
(`%USERPROFILE%\.tauri\edgetx-log-studio.key` on the maintainer's machine). Bump the version in `package.json` and
`src-tauri/Cargo.toml`, add the changes to [CHANGELOG.md](CHANGELOG.md), then:

```
git commit -am "Release x.y.z" && git push
node scripts/release.mjs --repo MrScothh/edgetx-log-studio --notes "What changed"
```

The script builds the installer, the single-file app and the PWA zip, creates the GitHub release and uploads
`latest.json` (the updater manifest). Release builds replace the build machine's local paths (home folder, Cargo
registry, repository) with neutral names, and the script refuses to publish an executable that still contains the
home folder or the user name. The web app is redeployed to GitHub Pages on every push to `main`, and `docs/` to the
wiki.

## Help, contributing, security

- Questions and ideas: [Discussions](https://github.com/MrScothh/edgetx-log-studio/discussions); problems: [issues](https://github.com/MrScothh/edgetx-log-studio/issues/new/choose). See [SUPPORT.md](SUPPORT.md).
- Contributions: [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).
- Security problems: report them privately, see [SECURITY.md](SECURITY.md).
- Changes between versions: [CHANGELOG.md](CHANGELOG.md).

## License

BSD-3-Clause, see [LICENSE](LICENSE). Third-party components: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
