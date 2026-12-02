# Cosmic Arcade shooter review

The shooter opens from **Play Cosmic Arcade** in the cabinet. The run begins with three controls on its title screen. Eighteen formation clears each offer three choices drawn from eight effects. Planet bosses appear after waves 2, 5 and 8 in a seeded order.

## Between-screen information

The counts include visible controls beyond the playfield. A choice pairs its name with its effect and inline shortcut. The hangar, shop and score list use native selectors so a player can browse alternatives on demand.

| Screen | Visible information and actions | Maximum |
| --- | --- | --- |
| Title | Game identity, Start, Pilot menu, Back to arcade | 4 |
| Pilot menu | Loadout, High scores, Settings, Back | 4 |
| Loadout | Hangar, Upgrade shop, Stardust, Back | 4 |
| Hangar or shop | Selected item, defining trait or effect, equipment or purchase action with price when applicable, Back | 4 |
| Stardust | Balance, refund action if eligible, storage notice if needed, Back | 4 |
| First wave on keyboard | Wave, movement, firing, Pause | 4 |
| First wave on touch | Wave, drag instruction, stick, Pause | 4 |
| Regroup, sector, world or boss | Encounter identity, one actionable tell, Pause, stick on touch | 4 |
| Upgrade | Choose an upgrade, three choices with one effect each | 4 |
| Pause | Paused, Resume, Settings, Leave run | 4 |
| Settings | Sound, Flight controls, Back | 3 |
| Sound | Master, music and effects toggles, Back | 4 |
| Flight controls | How to fly, fire and dash, Back | 4 |
| Leave run | Restart, Quit to title, Back to arcade, Back | 4 |
| Defeat or victory transition | Outcome, Pause, stick on touch | 3 |
| Initials | High-score prompt, three-character field, Save, Skip | 4 |
| Results | Outcome, score, Play again, Run report | 4 |
| Run report | Encounter reached, stardust earned, High scores, Title | 4 |
| High scores | Rank, initials, points opening the record, Back | 4 |
| Score detail | Initials, points, encounter reached, Back | 4 |

During banners the ship can move and fire. Falling pickups wait for combat, and the score, lives, power timers, dash bumpers and hull-action controls return when combat begins. The same encounter text drives the banner and its live announcement.

## Boss decisions

- First encounters teach one recognizable weapon. Later slots combine familiar patterns. Each planet keeps its base health across slots. [Gradius II developer interview](https://shmuplations.com/gradiusii/) and [R-Type developer interview](https://shmuplations.com/rtype1/)
- The pilot can bait a mark, move after it locks and use recovery to fire at the exposed core. Warnings last 1.2–1.7 seconds and recoveries last 1.75–2.4 seconds. Tests exercise the heaviest ship and both halves of the split ship at the edges of the flight area. [Darius II developer interview](https://shmuplations.com/dariusii/)
- The Widow changes the angle of its glass, the Maw chains marked ground and the Bell moves the cloud that blocks its rings. Reading the next attack rewards moving to its opening. [DoDonPachi developer interview](https://shmuplations.com/dodonpachi/)

## Reproduction and limits

The browser capture enters through the helmet and cabinet, selects and equips a ship, buys and refunds an upgrade, starts play, pauses, resumes the same offer, picks a card, records a score and returns to the cabinet. Chrome exercised 1280 × 800 with a keyboard and 360 × 640 with touch under both motion preferences. The local Vite capture intercepts the simulation module in the test browser to select a seed, advance to rare states and hold frames for screenshots. Production code runs without these capture controls. [Capture script](../../../scripts/arcade-planetary-evidence.mjs)

Each of the four profiles captured 47 scenes. The sheets show 16 representative screens per profile and nine combat frames across the three planets. [Desktop](desktop-normal.webp) · [Desktop with reduced motion](desktop-reduced.webp) · [Touch](mobile-normal.webp) · [Touch with reduced motion](mobile-reduced.webp) · [Warning, strike and recovery](boss-cycles.webp)

The simulation tests enter each planetary encounter slot and exercise both health phases, both directions through the script, the two limiting hulls and five starting positions. After each fixture is staged, movement uses ordinary input and collision. The escape tests start vulnerable, with a 150 ms response delay and base movement. They verify reachable routes. First-time player recognition and perceived difficulty still need a human playtest. [Planet movement tests](../../../tests/planets.test.ts) · [Guardian and run tests](../../../tests/arcade.test.ts) · [Migration tests](../../../tests/progress.test.ts) · [Upgrade offers](../../../tests/upgrade-variety.test.ts)
