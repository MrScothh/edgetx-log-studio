# Contributing

Thanks for helping! A few notes to keep the project healthy:

- **Logs are private by default.** Never commit radio logs (`.csv`) or model files from a real radio: they are git-ignored. Unit tests build their logs from synthetic rows in `tests/`.
- **Parsing and analysis live in `src/core/`** and stay DOM-free, so they run in Node for the tests. UI code lives in `src/app`, `src/pages`, `src/components`, `src/charts`.
- **Radio and firmware differences:** EdgeTX and OpenTX write different columns depending on the radio, the telemetry sensors and the logging period. Add a unit test with a synthetic log for every new column layout or firmware the code learns to read.
- Run `npm run typecheck` and `npm test` before opening a pull request; CI runs the same plus the web and desktop builds.
- UI: Fluent UI 2 components and tokens, light and dark themes, check 100/125/150 % scaling.
- When a change is visible to users, update the [documentation](docs/Home.md), the READMEs and the "Unreleased" part of [CHANGELOG.md](CHANGELOG.md) in the same pull request.
