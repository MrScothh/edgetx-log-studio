# Aircraft profiles

A profile holds what the log alone does not say about an aircraft: its name and picture, the names of its channels, its flight phases, the flight controller's modes and arming range, the battery cell count, and your notes. Profiles are kept by the app on this computer (see [Privacy](Privacy.md)).

## Import from the radio's SD card

1. Connect the radio over USB in storage mode, so that its SD card appears as a drive.
2. Click **Radio SD card** (top bar) or **Import from radio SD card** (*Aircraft profiles* page) and pick the **root** of the card, the folder that holds `MODELS`, `IMAGES` and `LOGS`.
3. The browser may ask whether to upload the folder's files to the site: that is its standard wording when a page reads a folder. The files are read on this computer and nothing is sent.

Every EdgeTX model file (`MODELS/model*.yml`) with a name becomes a profile, or updates the profile with the same radio model name: the channel names, the flight phases and the picture (the model's image from `IMAGES`, scaled down). An updated profile keeps its name, flight controller data, cell count and notes. The card is only read, never written. Radios that keep their models in another format (OpenTX) give no profiles: make them by hand with **New profile**.

The app then shows **Logs on the SD card**: every model with its picture and its logs from `LOGS` (matched by the model name EdgeTX puts in the file name), newest first, with date, time and size. Click a log to open it. This list lasts until the app is closed; the profiles stay.

## The profile card

The *Aircraft profiles* page has a card for each profile:

- the **name** (edit it in place) and the radio model name its logs are matched with;
- a badge with the firmware (**INAV**, **Betaflight**, or *No FC config*) and the version line of the `diff all`;
- **Radio model**: load one model file (`model*.yml`) for the radio model name, channel names and flight phases;
- **FC config**: load the flight controller's `diff all` (below);
- **Picture**: any image file;
- **Battery cells** (below);
- *Modes on the channels* and *Channel names*, as folded tables, and the flight phases;
- **Notes** (setup, changes, what to try next).

**New profile** adds an empty one. The bin button deletes a profile after asking; its logs are not touched.

## Flight controller configuration (`diff all`)

In the CLI of the INAV or Betaflight Configurator, type `diff all`, save the output as a text file and load it with **FC config**. A `dump` works too. The app reads:

- the **firmware** and its version, from the first line;
- the **mode ranges** (`aux` lines): which mode each channel drives and in which range, named as that firmware names them (`ARM`, `ANGLE`, `NAV RTH`, `GPS RESCUE`…);
- the **battery cell count**: `bat_cells` of the active battery profile (INAV) or `force_battery_cell_count` (Betaflight); 0 (auto-detect) is ignored.

The modes name the channels on the [Channels](Radio-pages.md#channels) page. The `ARM` range gives the armed state where the log has no flight mode (see [Overview](Flight-pages.md#overview)). Loading another `diff all` replaces the modes and the version; the cell count is kept when the new file has none.

## Battery cells

The **Battery cells** field (0 to 14) gives a per-cell voltage when the log has no `Cell` column: the pack voltage (`RxBt`) divided by the cell count, in the Overview summary and on the Power page. The `diff all` fills it when it names the cells; 0 turns it off.

## Channel names

The radio model gives each output channel its name: the name of the output, or else the name of the first mixer line on that channel. Together with the modes of the `diff all`, they label the [Channels](Radio-pages.md#channels) page.

## Which profile a log uses

A log opens with the profile whose radio model name matches the model name in its file name (`Trainer-2026-01-10-101500.csv` belongs to the model `Trainer`; letters and digits are compared, case ignored), or else the profile with that name. The profile picker in the [log header](Opening-logs.md#the-log-header) chooses another one, or *No profile*.

## Profile remembered per log

A profile picked by hand, or *No profile*, is remembered for that log and used the next time it is opened. The log is recognised by its contents, not by its file name, so a renamed copy keeps its profile. The app keeps the latest 1000 choices; deleting a profile forgets the choices that pointed at it.
