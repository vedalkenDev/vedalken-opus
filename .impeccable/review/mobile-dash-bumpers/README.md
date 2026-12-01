# Mobile dash bumpers: capture evidence

These captures come from emulated touch in headless Chrome over CDP, run against `vite dev`. No physical device was used.

Run one Chrome at a time:

```
node capture.mjs <width> <height> <normal|reduced> <outdir> [hull]
```

| Run | Checks |
| --- | --- |
| 390x844-normal, 390x844-reduced | all pass |
| 320x568-normal, 320x568-reduced | all pass |
| 667x375-normal, 667x375-reduced | all pass |
| 320x568-normal-twin, 320x568-normal-dodger, 667x375-normal-dodger | all pass (layout with special button) |

Each run folder contains:
- `log.json`, which holds the checks, layout rects, per-frame state samples and pointer-event logs.
- Numbered JPEG sequences:
  - 01: unavailable
  - 02: pickup
  - 03: left press
  - 04: cooldown
  - 05: right press
  - 07: stick plus bumper
  - 08: expiry
  - 09: pause and resume
  - 10: Flight Boost
  - 11: downed ship

`contact-sheet.jpg` (390, 320 and 667 normal, plus 390 reduced) crops the control row for each state. `special-hulls-320.jpg` shows the Twin (Split) and Wraith (Evade) layouts.

The harness affects the captures in these ways:
- A conditional breakpoint in the frame loop exposes `game` as `window.__g`.
- While capturing, the wave is held still: the ship is invulnerable and does not fire, and enemies do not dive. Because of this the ship blinks in the frames.
- The pickup is a real D capsule placed on the ship.
- Expiry is simulated by shortening `powers.dash.remaining`.
- Flight Boost is set with `mods.boost = true`, which has the same effect as the upgrade.
- The downed state is set directly.
- A Twin or Wraith hull is chosen by seeding the stored progress record.
