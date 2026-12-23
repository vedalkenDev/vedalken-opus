# Cosmic Knight and the Vedalken cabinet

The cabinet uses the portfolio’s visor mark, six-color visor stripe, monospaced lettering and charcoal panels. Its shell, joystick and buttons stay fixed when the player switches games. The monitor shows a separate illustration for each title. Starting a game gives its session the viewport, audio and input listeners.

## Start here when working on the game

The goal is fast, responsive combat with readable wind-ups and recoveries. Preserve fast reversals, buffered inputs, the three-cut combo and dash cancels. Keep the Knight's original pixel art and respect reduced motion. The portfolio and the other arcade game share the cabinet.

**Keep local work light.** Use the CLI below for movement and combat. Run `node --test --test-concurrency=1 tests/knight*.test.ts` for the Knight suite. The tests replay existing inputs. Do not record gameplay or regenerate campaign tapes for routine checks. Avoid repeated project-wide type checks and builds. For visual changes, inspect a few static poses or a paused layout. CLI success alone cannot establish frame rate, sound quality or touch feel.

### Where to make a change

- Enter through the homepage helmet with four activations less than five seconds apart. Select Cosmic Knight in [Arcade.svelte](../src/lib/components/Arcade.svelte). [CosmicKnight.svelte](../src/lib/components/CosmicKnight.svelte) owns the screens, input events, HUD, audio and frame loop.
- In [controls.ts](../src/lib/knight/controls.ts), each finger, key or gamepad control has a separate source. Preserve taps between ticks and clear pending inputs on pause. [physics.ts](../src/lib/knight/physics.ts) owns movement, collisions, attack timing and hitboxes.
- [world.ts](../src/lib/knight/world.ts) defines runtime state. [sim.ts](../src/lib/knight/sim.ts) advances it in fixed 1/60-second steps. Sword hits resolve before projectiles, enemies and bosses. Events and visual effects reset each tick. The browser scales elapsed time by 1.22 and adds hit-stop. The CLI advances simulation ticks directly.
- [foes.ts](../src/lib/knight/foes.ts) handles pursuit, sight lines, coordinated attacks and stagger. [bosses.ts](../src/lib/knight/bosses.ts) owns phase changes and attack patterns. Keep warning positions in sync with the actual attacks. [render.ts](../src/lib/knight/render.ts) draws the scene. [biomes.ts](../src/lib/knight/biomes.ts) paints the six landscapes and their terrain. [hero.ts](../src/lib/knight/hero.ts) draws the Knight and [art.ts](../src/lib/knight/art.ts) the enemies. [wardens.ts](../src/lib/knight/wardens.ts) draws bosses. [weapon-art.ts](../src/lib/knight/weapon-art.ts) draws the same equipment in the armory and in combat. [shots.ts](../src/lib/knight/shots.ts) draws projectiles and impacts.
- [missions.ts](../src/lib/knight/missions.ts) assembles six sectors of ten sorties and one keep each. Five distinct sortie clears open a keep. The regression suite checks all 198 marks with sector starting gear and a separate continuous campaign. If a replay breaks, inspect the first changed encounter before changing a fixture.
- [progress.ts](../src/lib/knight/progress.ts) parses and stores `cosmic-knight:campaign:v1`. Preserve old saves and beacon progress. Test the path from `parseCampaign` through `outfitFor`, `bank` and `settle`. Mastery uses lifetime marks. Charms spend the available balance.

### Mobile handoff

Portrait places controls below the arena. Landscape puts them beside it. The pause menu saves swapped sides and larger controls under `cosmic-knight:touch:v1`, independently of campaign progress. Rotation pauses touch play. Check simultaneous movement and jump, sliding from Jump to Sword, releasing one finger, cancellation and resuming after rotation. Previous checks used touch emulation with the game loop stopped. Physical phone and controller feel remain unverified.

## What shaped the campaign

- Yacht Club Games shows the same room with different backgrounds and explains how a dark recess makes an interactable stand out. The six environments here use subdued parallax illustrations. Traversable ledges have lit top edges, hostile attacks get a visible wind-up and every secret wall has a mortar fault or a trail of shards. [Specter of Torment art breakdown](https://www.yachtclubgames.com/blog/specter-of-torment-level-design-deep-dive-4-5/)
- Nintendo describes building areas around Samus’s expanding movement abilities. The catacombs descend through rebound bulbs, the foundry climbs walls and exhaust shafts, the gardens use spring pods and charged shutters, and the citadel combines double jumps with dash-switched platforms. Each chapter introduces its new movement on safe ground before putting it over hazards. [Metroid Dread Report 10](https://www.nintendo.com/en-gb/News/2021/October/Metroid-Dread-Report-Vol-10-To-those-departing-for-ZDR-2053572.html) and [Report 11](https://metroid.nintendo.com/dread/news/metroid-dread-report-vol-11/)
- Konami describes branching routes in Rondo of Blood and equipment-driven exploration in Symphony of the Night. In Cosmic Knight, the route to the throne stays sequential. Optional upper galleries, false walls and sealed pockets hold ten permanent armor, blade and blaster upgrades. The energy sword, rechargeable wrist blaster and dash are available from the first room. [Konami series history](https://www.konami.com/games/castlevania/us/en-us/page/history_2018_x_son_rob)
- The Astral King marks columns before starfall, points its lance down a lane before lunging and spreads lights over its crown before firing a fan. Its shield drops during recovery. Each tell has a distinct shape and a caption so the fight remains readable with sound muted.

The cabinet illustrations and six background plates were generated for this project. The sprite silhouettes, armor, tiles, combat animation, score and sound effects are drawn or synthesized by the game.

## Choose a weapon

Open **Armory** on the title screen or in **Forge**. Select the sword, lance, hammer, twin blades, or scythe. All five are available at the start. Your choice applies when you launch a mission.

The Armory shows a light combo and a charged finisher, or a quick shot and a charged volley. The demonstration uses practice targets and lends you the Arc Cell. It spends no campaign cells and grants no rewards. Use the game’s sound switch to listen. With reduced motion enabled, select **Play** to start the demonstration.

Tap **X** or **J** three times for a ground combo. The second hit rises or sweeps back, and the third triggers your weapon’s finisher. Hold any of those presses to charge after the initial hit. Release when the gold star appears for a heavier finisher, or dash to cancel. Aim up as you release to strike overhead. On touch, hold the weapon button until it reads **Release**. Press **C** to fire the blaster.

Select up to two runes to enhance the sword. Select a fitted rune again to free its socket. If you switch weapons, the sword keeps its runes. Their effects resume when you equip the sword again.

## Guns and sigils

Open **Armory → Guns**. Tap **C**, **K**, gamepad **Y** or the fire button to spend one cell per volley. With the Arc Cell, hold and release to spend another cell on a charged shot.

- **Star Bolter** recovers its first spent cell fastest.
- **Nova Fan** spreads three short rays that overlap up close.
- **Prism Rail** pierces guards and enemies in a line.
- **Wisp Choir** curves toward targets above or below you.
- **Moon Disc** can hit again on its return flight.

Each gun remembers two sigils. Ember burns, Frost chills, Seeker steers and Echo adds a weaker trailing shot. Try Seeker and Echo on the disc, or Ember and Frost on the fan.

A full pair adds a bonus in either socket order. **Thermal Shock** works on both the sword and guns. Ember and Frost together add one damage on a follow-up hit while the target is burning and chilled. Gun pair bonuses trigger at most once per volley.

| Pair | Sword bonus |
| --- | --- |
| Ember + Storm | Sunstrike adds one damage to lightning. |
| Frost + Storm | Thunder Snow reaches a third nearby foe. |
| Ember + Void | Supernova widens the rift explosion. |
| Frost + Void | Glacier pulls from farther away. |
| Storm + Void | Event Horizon fires lightning as the rift closes. |

| Pair | Gun bonus |
| --- | --- |
| Ember + Seeker | Wildfire spreads fire to a nearby foe. |
| Frost + Seeker | Icebound chills up to two nearby foes. |
| Ember + Echo | Afterburn adds a burn tick on the echo. |
| Frost + Echo | Deep Freeze doubles the echo’s chill duration. |
| Seeker + Echo | Ricochet arcs from the echo to one more foe. |

The Rift starts with your Armory selection. Changing it at the Rift entrance only affects that run. The daily challenge assigns everyone the same gun without sigils.

## Counters and hit streaks

If a keep checkpoint leaves you stuck, choose **Start at entrance** on pause, after falling or on the star chart. You keep your upgrades and can still resume at your saved beacon until you light a different one.

Double-tap **←**, **→**, **A** or **D** to dash in that direction. You can also press **Shift** or **L**. Dash toward an incoming shot just before contact. The first shot you meet in the opening four simulation ticks flies back without spending a cell. Bombs and mines do not reflect. The double chevron beside your hearts lights up when you can dash.

Land another hit within two seconds of game time to extend your streak. Every fifth hit restores one missing blaster cell. Burn ticks do not count. Taking damage breaks the streak. Watch for **Guard down** when a shielded boss recovers.

After a defeat, select **Change weapon** to retry the same mission with another loadout.

## Mastery and controls

Open Forge from the title or star chart. Each new clear, par and feat counts once toward lifetime marks. The eight training points unlock at 1, 4, 9, 16, 26, 40, 60 and 90 marks. Previously earned marks count, including marks used to forge charms. Select **Refund** on a path to recover one point for free. Changes apply on launch.

Edge rewards third cuts and melee kills. Aegis helps with dash recovery and surviving contact. Flux adds blaster capacity and makes the last cell pierce at rank four. Two paths can be maxed, or split points across all three. For practice, run `node scripts/knight.ts "build 4 2 2" "duel duelist" "right 20" "attack 30" "wait 6"`. The ranks are Edge, Aegis and Flux in that order. The command restarts the current encounter without touching the campaign.

Standard gamepads use the left stick or D-pad to move and aim, A to jump, X to attack, Y to fire and B or RB to dash. Use the keyboard or touch for menus.

## Holding ground

Hold down while standing still to raise the shield. When the bars turn gold, the next ordinary projectile reflects back. Keep holding to prepare another counter. Moving, attacking or leaving the ground breaks the stance. Bombs and mines still demand a change of position.

## Headless controls

Run `./play verify knight` to replay all 66 campaign missions in unlock order with sector gear. Each command in `tests/fixtures/knight-orders.txt` chooses a direction and optional actions together. At 1.22× speed, each decision lasts at least 37 simulation ticks. For example, `RJX37` presses right, jump and dash together and lets the normal input buffer resolve the jump after the dash. L, R, U and D steer, J jumps, X dashes, S taps the sword, B taps fire, C charges fire and a dash alone waits. A command can require multiple fingers. The test limits how often the player changes course.

Run `npm run knight` for a prompt, or send a sequence in one process.

```sh
npm run knight -- "right 10" "right jump 4" "attack 3" map
printf 'start first-watch\nright 12\ndash 2\nstate\n' | node scripts/knight.ts --json
```

Each line holds exactly the listed controls for 1–600 ticks at 60 ticks per second. Use `wait 1` to release them between presses. The simulation sleeps between commands. Use `missions`, `start <id>`, `reset`, `state`, `map`, `help` or `quit`. JSON mode returns one object per line, including nearby enemies, hitboxes and cooldowns. Practice starts with the sector’s base gear and never writes a save. It tests the shared input handler and simulation. Browser event delivery and drawing are outside its scope.

### Single-enemy practice

Use `foes` to list opponents. Try `node scripts/knight.ts "duel duelist" "right 20" "attack 1" "wait 9" "attack 1" "wait 9" "attack 5" "wait 23"` to interrupt a lunge with the third cut. The readout shows facing direction, phase, remaining ticks and distance. A staggered foe cannot deal contact damage. Duelists brake at pits but can pursue down a step. Direct shooters track the opening of a wind-up and commit to their aim before firing. Use `reset` to repeat a duel or `start first-watch` to return to the regular mission.

## Timing and verification

The design target is 20–30 minutes for a first successful campaign, including discovery and retries. Human playthrough time has not been measured. The deterministic controller replay in the knight test takes about 5 minutes 20 seconds of simulated play to open all five gates, collect all ten upgrades and defeat the king. It knows the route, chooses combat inputs with look-ahead and spends no time in menus.

Run `node --test tests/knight.test.ts` to replay the campaign at full simulation speed. The input recording includes movement, aiming, jumping, sword strokes, dashes and blaster presses. Chapter transitions carry forward the campaign save through the same parser used for local storage.
