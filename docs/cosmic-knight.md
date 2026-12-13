# Cosmic Knight and the Vedalken cabinet

The cabinet uses the portfolio’s visor mark, six-color visor stripe, monospaced lettering and charcoal panels. Its shell, joystick and buttons stay fixed when the player switches games. The monitor shows a separate illustration for each title. Starting a game gives its session the viewport, audio and input listeners.

## What shaped the campaign

- Yacht Club Games shows the same room with different backgrounds and explains how a dark recess makes an interactable stand out. The six environments here use subdued parallax illustrations. Traversable ledges have lit top edges, hostile attacks get a visible wind-up and every secret wall has a mortar fault or a trail of shards. [Specter of Torment art breakdown](https://www.yachtclubgames.com/blog/specter-of-torment-level-design-deep-dive-4-5/)
- Nintendo describes building areas around Samus’s expanding movement abilities. The catacombs descend through rebound bulbs, the foundry climbs walls and exhaust shafts, the gardens use spring pods and charged shutters, and the citadel combines double jumps with dash-switched platforms. Each chapter introduces its new movement on safe ground before putting it over hazards. [Metroid Dread Report 10](https://www.nintendo.com/en-gb/News/2021/October/Metroid-Dread-Report-Vol-10-To-those-departing-for-ZDR-2053572.html) and [Report 11](https://metroid.nintendo.com/dread/news/metroid-dread-report-vol-11/)
- Konami describes branching routes in Rondo of Blood and equipment-driven exploration in Symphony of the Night. In Cosmic Knight, the route to the throne stays sequential. Optional upper galleries, false walls and sealed pockets hold ten permanent armor, blade and blaster upgrades. The energy sword, rechargeable wrist blaster and dash are available from the first room. [Konami series history](https://www.konami.com/games/castlevania/us/en-us/page/history_2018_x_son_rob)
- The Astral King marks columns before starfall, points its lance down a lane before lunging and spreads lights over its crown before firing a fan. Its shield drops during recovery. Each tell has a distinct shape and a caption so the fight remains readable with sound muted.

The cabinet illustrations and six background plates were generated for this project. The sprite silhouettes, armor, tiles, combat animation, score and sound effects are drawn or synthesized by the game.

## Mastery and controls

Open Forge from the title or star chart. Each new clear, par and feat counts once toward lifetime marks. The eight training points unlock at 1, 4, 9, 16, 26, 40, 60 and 90 marks. Previously earned marks count, including marks used to forge charms. Use the minus button to refund a rank for free. Changes apply on launch.

Edge rewards third cuts and melee kills. Aegis helps with dash recovery and surviving contact. Flux adds blaster capacity and makes the last cell pierce at rank four. Two paths can be maxed, or split points across all three. For practice, run `node scripts/knight.ts "build 4 2 2" "duel duelist" "right 20" "attack 25"`. The ranks are Edge, Aegis and Flux in that order. The command restarts the current encounter without touching the campaign.

Standard gamepads use the left stick or D-pad to move and aim, A to jump, X to attack, Y to fire and B or RB to dash. Use the keyboard or touch for menus.

## Headless controls

Run `npm run knight` for a prompt, or send a sequence in one process.

```sh
npm run knight -- "right 10" "right jump 4" "attack 3" map
printf 'start first-watch\nright 12\ndash 2\nstate\n' | node scripts/knight.ts --json
```

Each line holds exactly the listed controls for 1–600 ticks at 60 ticks per second. Use `wait 1` to release them between presses. The simulation sleeps between commands. Use `missions`, `start <id>`, `reset`, `state`, `map`, `help` or `quit`. JSON mode returns one object per line, including nearby enemies, hitboxes and cooldowns. Practice starts with the sector’s base gear and never writes a save. It tests the shared input handler and simulation. Browser event delivery and drawing are outside its scope.

### Single-enemy practice

Use `foes` to list opponents. Try `node scripts/knight.ts "duel duelist" "right 20" "attack 25" "wait 23"` to interrupt a lunge with the third cut. The readout shows facing direction, phase, remaining ticks and distance. A staggered foe cannot deal contact damage. Duelists brake at pits but can pursue down a step. Direct shooters track the opening of a wind-up and commit to their aim before firing. Use `reset` to repeat a duel or `start first-watch` to return to the regular mission.

## Timing and verification

The design target is 20–30 minutes for a first successful campaign, including discovery and retries. Human playthrough time has not been measured. The deterministic controller replay in the knight test takes about 5 minutes 20 seconds of simulated play to open all five gates, collect all ten upgrades and defeat the king. It knows the route, chooses combat inputs with look-ahead and spends no time in menus.

Run `node --test tests/knight.test.ts` to replay the campaign at full simulation speed. The input recording includes movement, aiming, jumping, sword strokes, dashes and blaster presses. Chapter transitions carry forward the campaign save through the same parser used for local storage.
