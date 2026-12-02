# Cosmic Knight and the Vedalken cabinet

The cabinet uses the portfolio’s visor mark, six-color visor stripe, monospaced lettering and charcoal panels. Its shell, joystick and buttons stay fixed when the player switches games. The monitor shows a separate illustration for each title. Starting a game gives its session the viewport, audio and input listeners.

## What shaped the campaign

- Yacht Club Games shows the same room with different backgrounds and explains how a dark recess makes an interactable stand out. The six environments here use subdued parallax illustrations. Traversable ledges have lit top edges, hostile attacks get a visible wind-up and every secret wall has a mortar fault or a trail of shards. [Specter of Torment art breakdown](https://www.yachtclubgames.com/blog/specter-of-torment-level-design-deep-dive-4-5/)
- Nintendo describes building areas around Samus’s expanding movement abilities. The catacombs descend through rebound bulbs, the foundry climbs walls and exhaust shafts, the gardens use spring pods and charged shutters, and the citadel combines double jumps with dash-switched platforms. Each chapter introduces its new movement on safe ground before putting it over hazards. [Metroid Dread Report 10](https://www.nintendo.com/en-gb/News/2021/October/Metroid-Dread-Report-Vol-10-To-those-departing-for-ZDR-2053572.html) and [Report 11](https://metroid.nintendo.com/dread/news/metroid-dread-report-vol-11/)
- Konami describes branching routes in Rondo of Blood and equipment-driven exploration in Symphony of the Night. In Cosmic Knight, the route to the throne stays sequential. Optional upper galleries, false walls and sealed pockets hold ten permanent armor, blade and blaster upgrades. The energy sword, rechargeable wrist blaster and dash are available from the first room. [Konami series history](https://www.konami.com/games/castlevania/us/en-us/page/history_2018_x_son_rob)
- The Astral King marks columns before starfall, points its lance down a lane before lunging and spreads lights over its crown before firing a fan. Its shield drops during recovery. Each tell has a distinct shape and a caption so the fight remains readable with sound muted.

The cabinet illustrations and six background plates were generated for this project. The sprite silhouettes, armor, tiles, combat animation, score and sound effects are drawn or synthesized by the game.

## Timing and verification

The design target is 20–30 minutes for a first successful campaign, including discovery and retries. Human playthrough time has not been measured. The deterministic controller replay in the knight test takes about 5 minutes 20 seconds of simulated play to open all five gates, collect all ten upgrades and defeat the king. It knows the route, chooses combat inputs with look-ahead and spends no time in menus.

Run `node --test tests/knight.test.ts` to replay the campaign at full simulation speed. The input recording includes movement, aiming, jumping, sword strokes, dashes and blaster presses. Chapter transitions carry forward the campaign save through the same parser used for local storage.
