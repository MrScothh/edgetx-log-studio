# Installation

EdgeTX Log Studio ships three ways from the same code. Pick whichever suits you; they show the same pages.

## Windows app (recommended)

1. Download `EdgeTX-Log-Studio_<version>_x64-setup.exe` from the [latest release](https://github.com/MrScothh/edgetx-log-studio/releases/latest).
2. Run it. The installer is per-user: no administrator rights are needed.
3. Open logs with the **Open** button, by drag & drop, or with *Open with* on a `.csv` file in File Explorer (see [Opening logs](Opening-logs.md)).

**Updates.** The app checks this repository's releases at start-up and offers to install a new version. Updates are signed: an installer that is not signed with the project key is refused.

Requirements: Windows 10 or 11, 64-bit. The app uses the Microsoft Edge WebView2 runtime that ships with Windows 10 and 11; the installer downloads it if it is missing.

## Web app

Open **<https://mrscothh.github.io/edgetx-log-studio/>** in Chrome or Edge.

- After the first visit the app is cached and works **fully offline**.
- Use the browser's *Install app* button to get a window and a Start-menu entry.
- Files you open are read by your browser on your computer; nothing is uploaded.
- The web app updates itself: a new version is picked up on the next load.

## Single HTML file

`EdgeTX-Log-Studio-<version>.html` from the releases is the whole app in one file. Open it from disk or from a USB stick in Chrome or Edge; no network and no installation needed. Handy on a field laptop.

## Web app package

`EdgeTX-Log-Studio-web-<version>.zip` from the releases holds the static files of the web app, to host on another web server. Served over HTTPS it installs and works offline like the copy on GitHub Pages.

## Which one?

| | Windows app | Web app | Single file |
|---|---|---|---|
| Works offline | yes | after the first visit | yes |
| *Open with* on a `.csv` | yes | no | no |
| Automatic updates | yes (signed) | yes | no (download the new file) |
| Install rights | per-user | none | none |

Each one keeps its own [profiles](Aircraft-profiles.md): a profile made in the web app is not in the Windows app.
