# Helmet arcade

Visitors can discover two games, start, pause and resume both games and get back to the site.

## Sub-features

- `arcade.reveal` Press Enter on the helmet or tap it three times, then once more while new script and stylesheet requests are blocked.
- `arcade.shooter` Choose Play Cosmic Arcade, Start, Pause, Resume, Pause, Leave run and Back to arcade.
- `arcade.knight` Start Cosmic Knight, pause and resume, visit the star chart and forge, relaunch First Watch and return to the selector.
- `arcade.leave` Choose Return to site.

## How to get to it (user POV)

Activate the helmet four times by keyboard or touch. Use the game selector to open each title.

## Driving it with Playwright

Preconditions: Use a fresh browser profile at the homepage with the helmet visible. Follow the parent skill’s Launch instructions.

- **Run.** `"$verify" arcade 1280` and `"$verify" arcade 390` perform these actions in order. Inspect `arcade.zip` and the matching screenshots.
- **Reveal.** Press Enter on the helmet or tap it three times, then once more while new script and stylesheet requests are blocked. No dialog opens on the third signal. The fourth opens Cosmic Archive games.
- **Shooter.** Choose Play Cosmic Arcade, Start, Pause, Resume, Pause, Leave run and Back to arcade. A live canvas appears. The pause menu shows Resume. After resuming, the pause control returns. Leaving the run restores the shooter selection.
- **Knight.** Choose Next game, Play Cosmic Knight and Enter the ramparts. Jump on touch or move right on desktop. Pause, resume and pause again. Choose Exit to star chart. Check for six sectors and First Watch. Open Forge, return via Star chart, select First Watch and launch the mission. Pause and choose Back to arcade. Check the playing, paused, resumed, chart and forge screenshots.
- **Leave.** Choose Return to site. The dialog closes and the home page is visible again.

## Extended shooter test

After the production build, run `node scripts/arcade-evidence.mjs` from the repository root with the same `PLAYWRIGHT_PATH` and `CHROME_CHANNEL` environment variables as the parent skill. The script opens fresh Chrome profiles at 1280 and 390 pixels and starts its own preview.

Check `media/verification/shooter-*/` for the new run. Both widths must pass movement, sound, sector navigation, pause, resume, guardian entry and exit. On desktop, verify the victory screenshot shows Score saved and the high scores screen shows A91 after a reload. The script also checks a Capacitor purchase. Expect an empty array in `errors.json` and no failure screenshots. Use the two trace ZIPs to investigate failures.

## Gotchas

Leave less than five seconds between activations. Capture with an unmodified save. Use Escape for the first desktop pause and tap Pause on touch. The second pause uses the button. Check the trace and screenshots for visible gameplay. The shared arcade test covers navigation and game controls. Use the extended test for shooter saves and the simulation tests for full campaign coverage.

After the build, `npm run arcade:mobile` runs the 390px journey with the same Playwright setup. It prints canvas bounds and fullscreen state for each game. The Knight journey rotates to 844×390, resumes, taps Jump, checks the edge-to-edge canvas, then returns to portrait and resumes. Browser fullscreen permission varies, so inspect the reported flag separately.

For game logic alone use `npm run -s arcade -- --help` or `npm run -s knight -- --help`. For example, `npm run -s arcade -- --json 'equip flash:4 lava:2' hit target 'fire 18'` exercises phasing and lava against a range target without launching a browser or changing a save.

For fast, repeatable gameplay checks, use `./play arcade` or `./play knight` from the project root. The launcher uses Node's compile cache and prints only the last result per batch. Keep stdin open to reuse the same process and game, with one batch per line. Use `--each --json` for the full trace. A failed check stops that batch and sets the exit code to 1.

- `./play arcade 'equip flash:4 lava:2; hit; target; until lava=1 60 fire; get phases foes.0.hp'`
- `./play knight 'duel duelist; right 12; expect hp>0'`
- `./play knight --pick tick,x,hp 'until x>50 120 right'`

For a lightweight check of the already-built UI, `npm run -s arcade:mobile -- --quick` skips trace recording and success screenshots. It keeps the JSON report and captures a screenshot on failure. Use the default journey when collecting visual evidence.
