# Cosmic Arcade flight guide

Start with Pathfinder in the Hangar. Watch the firing demo, then preview Trident to see how the centre bolt closes the gap between the twin guns. You can inspect any ship before unlocking it.

## Flying

Use the arrows or WASD to steer. Hold Space or Z to fire. On touch, drag to steer and fire together.

Watch the thin orange lines. They project incoming shots that would cross your current position in the next 0.65 seconds if they keep travelling straight. Moving early gives you time to set up at the next safe spot.

Hold fire while stationary for 0.8 seconds to turn the ring gold. You can carry one counter into another lane. It intercepts a bullet before Phase Veil spends a charge and launches a seeker if your weapons are online. Ramming and terrain still hurt.

Tap C for a quick secondary shot. Hold it for 0.8 seconds and release for full power. On touch, hold the secondary button with a second finger. Keep firing your primary while you charge.

Graze hostile shots and destroy enemies to fill your special. Press X or Shift, or tap the charge bar, to spend it. Press P to pause.

## Weapon evolutions

Fit both modules in a row to evolve that ship’s primary weapon automatically.

| Ship | Module pair | Evolution |
| --- | --- | --- |
| Pathfinder | Twin guns + Rapid cycler | Trident |
| Pale Comet | Thrusters + Rapid cycler | Afterburner |
| Reliquary | Piercing + Fan guns | Fault line |
| Wraith | Ricochet + Seekers | Poltergeist |
| Sunder Twins | Twin guns + Fan guns | Scissors |
| Iron Rook | Shield + Piercing | Portcullis |
| Luna Moth | Magnet + Wingman | Firefly |

At 2, 6 and 12 wave clears with a ship, choose a free starting module from that mastery row in the Hangar. Change your choices between runs. Daily runs leave mastery modules behind.

## Deep Run

Each run remixes enemy formations and routes through 90 waves and ten guardians. At each fork, choose which encounter comes first. You can recover a life and half a special charge, take a module immediately with a three-wave penalty, or fight for a module. Clearing the first encounter under the penalty earns 25 extra stardust.

A clean wave immediately before a fork or a guardian victory opens a vault opportunity. The vault adds a fight and keeps your next regular wave in the itinerary.

## Free ships

- **Iron Rook** unlocks when you beat a guardian in a campaign run. Use Sanctuary to clear a path through incoming fire.
- **Luna Moth** unlocks when you recover the plans from a Deep Run vault. Night bloom sends out twelve bursts of homing fire over four seconds.

Claim either hull in the Hangar and equip it there.

## Campaign verification

Run `./play verify arcade` to fly the 90 waves and 10 bosses from the start of each campaign. The pilot holds fire and picks one touch destination every 30 ticks. It uses the starter ship, Assist off and seed 1234. It starts with Flash and Lava, switches to Flash and Inferno in the Hive, and spends earned clears on level four Ghostwalk alongside Inferno for the final campaign.

Run `./play verify` to check both games. A failed run exits nonzero. These checks cover the authored campaigns. Random seeds, rotating challenges and human play require separate testing.
