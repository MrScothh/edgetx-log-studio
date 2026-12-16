# Radio pages

What the radio itself did: sticks, switches and the channels it sent. Zoom, cursor and exports work as on the [flight pages](Flight-pages.md#on-every-page).

## Sticks & switches

- **Switches and flight mode**: the flight mode first, then one row per physical switch, coloured by position (0, 1, 2 from top to bottom, as EdgeTX numbers them), with the position name (`SA0`, `SA1`, `SA2`) written where it fits. Since the flight mode is here, this page has no flight mode strip, and its charts sit side by side when the window is wide enough. Drag across the rows to zoom, double-click to reset.
- **Sticks**: aileron, elevator, rudder and throttle, in percent (-100 to 100).
- **Pots and sliders** that moved during the log, in percent.
- **Logical switches that changed**: one row for each logical switch (`L1` to `L64`) that was both on and off during the log, green while on.

## Channels

Every output channel (`CH1`, `CH2`…, in µs) that moved during the log, four per chart. Channels that kept one value are left out.

With a [profile](Aircraft-profiles.md), each channel carries its name from the radio model and the flight controller modes it drives, from the `diff all`: for example `CH5 · Arm · ARM` or `CH6 · Mode · ANGLE, NAV RTH`. Without a profile they are just `CH5`, `CH6` and so on.
