# Changelog

## 0.2.0 - 2026-12-16

- **Flight mode strip.** On every page except Sticks & switches (which shows the flight mode among the switches) a strip with the flight modes stays pinned under the log header while the page scrolls. Its time axis lines up with the charts, which go one per row so each instant sits under the strip, and it shares their cursor and zoom.
- **Tabs can be reordered** by dragging them, or with Ctrl+Shift+Left/Right on the selected tab.
- **The profile picked by hand is remembered** for that log, found by the file's contents: a renamed copy of the same log opens with the same profile.
- Switch and mode names are drawn only where they fit, instead of squeezed.
- **Updates (Windows app):** the app checks the GitHub Releases at start and installs a new version on request; the installer's signature is checked first.
- **Web app** on GitHub Pages: installable, works offline after the first load, and opens `.csv` logs with the installed app. Every release also carries a single HTML file that works from disk.
- The start page shows the version and which flavour is running.
- Documentation: user guide and wiki, issue forms, security policy, code of conduct, support page.

## 0.1.0 - 2026-12-15

- First public version: EdgeTX and OpenTX telemetry logs (`.csv`) with overview, radio link, power, attitude, GPS and altitude, sticks and switches, channels and a free explorer; aircraft profiles from the radio's SD card (models, pictures, channel names, flight phases) and from the flight controller's `diff all` (INAV or Betaflight); armed time, flights split by pauses, exports of charts and data.
