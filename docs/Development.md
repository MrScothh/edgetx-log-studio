# Development

## Architecture

```
src/core/        log reading and analysis in TypeScript, DOM-free (also runs in Node for the tests)
  csv.ts           EdgeTX/OpenTX CSV parser: column kinds and units, clocks, parts, GPS, logical switches,
                   rows without telemetry, content fingerprint
  flight.ts        armed state from the flight mode text or the ARM range, summary figures
  profile.ts       profiles, EdgeTX model files, INAV/Betaflight diff all, profile choices per log
  fcModes.ts       INAV and Betaflight mode names by permanent box id
  yaml.ts          minimal reader for EdgeTX model files
src/charts/      uPlot time charts (shared zoom and cursor, flight mode bands), Leaflet map
src/pages/       which columns each page charts; switch, logical switch and flight mode lanes
src/components/  lane rows (switches, flight mode strip)
src/app/         React 19 + Fluent UI React 9 (Windows 11 look, light and dark), state, SD card import,
                 platform layer (desktop or browser)
src-tauri/       Tauri 2 desktop shell (Rust): files given at start-up, save dialog, signed updater
docs/            this documentation (published to the wiki by .github/workflows/wiki.yml)
tests/           unit tests on synthetic data
```

The app is written once and shipped three ways: Tauri desktop app, PWA (GitHub Pages and the web zip) and single HTML file.

## Running

Node.js 24 (the version CI uses); Rust stable and the Tauri prerequisites for the desktop app.

```bash
npm ci
npm run dev            # web app on http://localhost:5174
npm run tauri dev      # desktop app
npm test               # unit tests (no logs needed)
npm run typecheck
npm run build:web      # PWA
npm run build:single   # single HTML file
npm run build:exe      # Windows installer (NSIS) in src-tauri/target/release/bundle/nsis
```

## Tests

`tests/core.test.ts` runs in CI on synthetic data only: CSV columns and units, clocks with and without a date, logging pauses and clock jumps, rows without telemetry, logical switches, armed state from INAV and Betaflight mode texts and from the `ARM` range, EdgeTX model files, INAV and Betaflight `diff all`, profile matching and the profile remembered per log.

Never commit real logs, `diff all` files or SD card contents: they hold positions, dates and personal settings. Write a synthetic case that reproduces the problem instead.

## Conventions

- Column names and formats follow EdgeTX's `radio/src/logs.cpp`; sensor names are EdgeTX's CRSF names; mode names follow the firmware's permanent box ids.
- UI: Fluent UI components and tokens, light and dark themes; check 100 / 125 / 150 % scaling.

## Releasing

Desktop updates are signed with a key that is **not** in the repository: it stays on the maintainer's machine.

```bash
npm version patch --no-git-tag-version   # the desktop app takes its version from package.json
git commit -am "Release x.y.z" && git push
node scripts/release.mjs --repo MrScothh/edgetx-log-studio --notes "What changed"
```

The script builds the installer, the single-file app and the web zip, creates the GitHub release and uploads `latest.json` (the updater manifest). Release builds replace the build machine's local paths (home folder, Cargo registry, repository) with neutral names, and the script refuses to publish an executable that still contains the home folder or the user name. Alternatively the *Release* workflow does the same on a `v*` tag once the signing key is stored as the `TAURI_SIGNING_PRIVATE_KEY` secret. The web app is redeployed to GitHub Pages on every push to `main`, and this documentation to the wiki on every change under `docs/`.
