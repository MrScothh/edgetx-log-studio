# Privacy

Telemetry logs contain GPS positions, dates and times; the radio's SD card holds your model names and pictures. EdgeTX Log Studio is built so that they stay on your machine.

- **No upload, no server.** Logs, model files and `diff all` files are read locally, by your browser or inside the desktop app. The SD card is only read, never written.
- **Profiles stay local.** Profiles (pictures included), the profile picked for each log (stored with a fingerprint of the log's contents, not the log), the theme and the basemap choice live in the app's local storage on this computer.
- **The map is offline by default** (track only). Satellite imagery is opt-in, because downloading the tiles tells the imagery provider (Esri) which area you are looking at.
- **The Windows app** contacts GitHub at start-up to check this repository's releases, and downloads signed updates from there.
- **The web app** is served by GitHub Pages; after the first visit it runs from the browser cache. Opening a log does not send it anywhere.
- **No analytics, no tracking, no accounts.**

When you report an issue, do not attach a log publicly unless you are fine with sharing it: describe the problem, attach screenshots (check what they show, the map in particular), or offer to share the log privately.
